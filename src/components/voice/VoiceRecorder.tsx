'use client';
import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
  Mic,
  Square,
  AlertCircle,
  Loader2,
  Play,
  Activity,
  Repeat,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  BookOpen,
} from 'lucide-react';
import { getTajweedClient, getTajweedModel, prefetchTajweedModel } from '@/lib/quranlab/client';
import { runFeedbackEngine, type EngineResult } from '@/lib/feedback/engine';
import {
  analyzeAyahTajweed,
  detectWordTajweedRules,
  segmentWordByTajweedRules,
  extract20msFrameTelemetry,
  computeCompositeWordScore,
  detectWaqfMarksInAyah,
  computeIbtidaResumptionIndex,
  shouldShowIbtidaGuidance,
  stripOpeningBasmalahFromAyah,
  resolvePhraseAnchoredWordIndex,
  type DetectedTajweedRule,
  type TajweedRuleFamily,
  type FrameTelemetry,
  type TelemetryEmaState,
  type CompositeWordScore,
  type IbtidaRecommendation,
} from '@/lib/tajweedRules';
import { findMutashabihatForAyah, computeMutashabihDiffMask } from '@/data/mutashabihat';
import { unlockWebAudio, unlockAudioSync, formatMicErrorMessage } from '@/lib/audio/iosUnlock';
import { playQariAyahSync, stopQariPlayback } from '@/lib/audio/qariPlaybackController';
import {
  getFocusedVocalStream,
  createVocalFocusChain,
  AdaptiveRmsNormalizer,
  TakePcm16kRetainer,
  type VocalFocusChain,
  type MicSignalStatus,
} from '@/lib/audio/micStreamManager';
import { MicSignalMeter } from './MicSignalMeter';
import { OnnxAsrOptInCard } from '@/components/audio/OnnxAsrOptInCard';
import {
  isTilawaEnabled,
  startTilawaMemorization,
  startTilawaFreeRecitation,
  closeTilawaSession,
  forwardTilawaPositionToStore,
  primeTilawaSessionWithPreRoll,
  recordWarmPreRoll16k,
  triggerMistakeCue,
  TilawaPcmBatcher,
  LostStateRecoveryTracker,
} from '@/lib/audio/tilawaEngine';
import {
  evaluateRecitationTake,
  createInitialTilawaTrackingState,
  applyTilawaEvent,
  type TilawaSessionTrackingState,
  type TilawaEventLike,
} from '@/lib/audio/unifiedRecitationEvaluator';
import { getEngineSettingsSnapshot } from '@/lib/stores/engineSettingsStore';
import { DualTimingTracker } from '@/components/mushaf/DualTimingTracker';
import {
  estimateAyahWordTimings,
  findWordIndexAtTime,
  buildWordDurationComparisons,
} from '@/lib/audio/ayahTimingEstimator';
import type { TajweedModel, TajweedSession, TajweedClip, TajweedWord } from '@quran-lab/tajweedformer';
import { cn } from '@/lib/utils';
import { useAudioStore } from '@/store/audioStore';
import { useQuranStore } from '@/store/quranStore';
import { useDevConsoleStore } from '@/lib/stores/devConsoleStore';
import { PitchContourChart, type PitchComparisonData } from './PitchContourChart';
import {
  MistakeSnippetCompareList,
  PostTakePronunciationBreakdown,
} from '@/components/coach/RecitationFeedbackCard';
import type { PostTakePronunciationReport } from '@/lib/audio/postTakePronunciationAnalyzer';
import { saveMistakeSnippet, type MistakeAudioSnippet } from '@/lib/offline/storage';
import {
  extractPitchFromBlob,
  fetchAndExtractRefPitch,
  computePitchComparison,
  fetchOptionalPraatComparison,
  extractLPCFormantsFromBlob,
  fetchOptionalPraatAnalyze,
  RollingPCMRingBuffer,
  downsampleMonoPCM,
  encodePCMToWavBlob,
  type FormantAnalysisResult,
} from '@/lib/audio/pitchEngine';

export interface StudioAyahPageItem {
  numberInSurah: number;
  text: string;
  textUthmani?: string;
  page: number;
  juz: number;
}

interface VoiceRecorderProps {
  surahNumber: number;
  ayahNumber: number;
  totalAyahs?: number;
  ayahText: string;
  surahAyahs?: StudioAyahPageItem[];
  masterAudioUrl: string;
  onNavigateAyah?: (nextAyah: number) => void;
}

interface ReferenceReciter {
  id: string;
  name: string;
  baseUrl: string;
}

type AyahMasteryLevel = 'unpracticed' | 'needs_review' | 'mastered';

interface AyahMasteryRecord {
  surah: number;
  ayah: number;
  status: AyahMasteryLevel;
  accuracy: number;
  mistakes: number;
  updatedAt: number;
}

const DSP_URL = process.env.NEXT_PUBLIC_DSP_URL || 'http://localhost:8000';
const REVIEW_STORAGE_KEY = 'quranlab_needs_review_v1';
const MASTERY_STORAGE_KEY = 'quranlab_ayah_mastery_v1';
const SHOW_RULES_STORAGE_KEY = 'quranlab_show_tajweed_rules_v1';

const REFERENCE_RECITERS: ReferenceReciter[] = [
  { id: 'husary', name: 'Al-Husary', baseUrl: 'https://everyayah.com/data/Husary_128kbps' },
  { id: 'minshawi', name: 'Al-Minshawi Murattal', baseUrl: 'https://everyayah.com/data/Minshawy_Murattal_128kbps' },
  { id: 'muaiqly', name: 'Maher Al-Muaiqly', baseUrl: 'https://everyayah.com/data/MaherAlMuaiqly128kbps' },
];

const SITE_CLASS_LABELS: Record<string, string> = {
  vowel_sub: 'Vowel substitution',
  short_to_long: 'Short vowel lengthened',
  long_to_short: 'Long vowel shortened',
  vowel_del: 'Vowel omitted',
  vowel_ins: 'Extra vowel',
  cons_sub: 'Letter substitution',
  cons_del: 'Letter omitted',
};

const FAMILY_TICK_COLOR: Record<TajweedRuleFamily, string> = {
  nasal: 'bg-[#236B4E]',
  madd: 'bg-[#B57C24]',
  heavy: 'bg-[#3B5278]',
  echo: 'bg-[#9E473B]',
  clear: 'bg-[#635E56]',
};

const FAMILY_TEXT_COLOR: Record<TajweedRuleFamily, string> = {
  nasal: 'text-[#236B4E]',
  madd: 'text-[#B57C24]',
  heavy: 'text-[#3B5278] dark:text-[#7A94BD]',
  echo: 'text-[#9E473B] dark:text-[#C86E62]',
  clear: 'text-[#635E56] dark:text-[#968E82]',
};

const RULE_LEGEND_ITEMS: Array<{ family: TajweedRuleFamily | 'all'; label: string; dotColor?: string }> = [
  { family: 'all', label: 'All' },
  { family: 'nasal', label: 'Ghunnah / Ikhfa', dotColor: 'bg-[#236B4E]' },
  { family: 'madd', label: 'Madd', dotColor: 'bg-[#B57C24]' },
  { family: 'heavy', label: 'Tafkheem', dotColor: 'bg-[#3B5278]' },
  { family: 'echo', label: 'Qalqalah', dotColor: 'bg-[#9E473B]' },
  { family: 'clear', label: 'Izhar', dotColor: 'bg-[#635E56]' },
];

function formatMicroRuleLabel(rule: DetectedTajweedRule): string {
  const shortKind: Record<string, string> = {
    istiadhah_basmalah: 'BASMALAH',
    izhar_halqi: 'IZHAR',
    idgham_bi_ghunnah: 'IDGHAM',
    idgham_bila_ghunnah: 'IDGHAM',
    iqlab: 'IQLAB',
    ikhfa_haqiqi: 'IKHFA',
    ikhfa_shafawi: 'IKHFA SH.',
    idgham_mithlayn_saghir: 'IDGHAM SH.',
    izhar_shafawi: 'IZHAR SH.',
    ghunnah_mushaddadah: 'GHUNNAH',
    qalqalah_sughra: 'QALQALAH',
    qalqalah_kubra: 'QALQALAH',
    tafkheem_istila: 'TAFKHEEM',
    lam_jalalah: 'LAM',
    raa_ahkam: 'RAA',
    alif_maddiyah: 'ALIF',
    lam_shamsiyyah: 'SHAMS',
    lam_qamariyyah: 'QAMAR',
    lam_fiil_ism_harf: 'LAM',
    idgham_relations: 'IDGHAM',
    madd_tabii: 'MADD',
    madd_wajib_muttasil: 'MUTTASIL',
    madd_jaiz_munfasil: 'MUNFASIL',
    madd_lazim_kalimi: 'LAZIM',
    madd_lazim_harfi: 'HARFI',
    madd_arid_lissukun: 'AARED',
    sakt_hafs: 'SAKT',
    imalah_kubra: 'IMALAH',
    tashil: 'TASHIL',
    ishmam_rawm: 'ISHMAM',
    naql_qasr_specials: 'HAFS',
  };
  const base = shortKind[rule.kind] ?? rule.nameEn.toUpperCase();
  if (rule.targetBeats !== null) {
    return `${base} · ${rule.targetBeats === 6 ? '6B' : rule.targetBeats >= 4 ? '4B' : `${rule.targetBeats}B`}`;
  }
  return base;
}

function buildReferenceUrl(baseUrl: string, surah: number, ayah: number): string {
  const sss = String(surah).padStart(3, '0');
  const aaa = String(ayah).padStart(3, '0');
  return `${baseUrl}/${sss}${aaa}.mp3`;
}

function stripHarakat(text: string): string {
  return text.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '');
}

function loadJsonStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveJsonStorage(key: string, value: unknown) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
}

export function VoiceRecorder({
  surahNumber,
  ayahNumber,
  totalAyahs,
  ayahText,
  surahAyahs = [],
  masterAudioUrl,
  onNavigateAyah,
}: VoiceRecorderProps) {
  const [isListening, setIsListening] = useState(false);
  const [isModelLoading, setIsModelLoading] = useState(false);
  const [modelReady, setModelReady] = useState(false);
  const [wasmProgress, setWasmProgress] = useState<{ bytesDone: number; bytesTotal: number } | null>(
    null
  );
  const [sdkError, setSdkError] = useState<string | null>(null);

  // Studio display layout: Ayah Stream vs Madani Page (1-604)
  const [viewLayout, setViewLayout] = useState<'stream' | 'mushaf'>('stream');
  const [showMutashabihDrawer, setShowMutashabihDrawer] = useState(false);
  const [copiedReport, setCopiedReport] = useState(false);
  const [ibtidaHint, setIbtidaHint] = useState<IbtidaRecommendation | null>(null);
  const { openWordInspector, showComprehension, toggleComprehension } = useQuranStore();

  // Live streaming transcript & word-by-word alignment
  const [settledText, setSettledText] = useState('');
  const [tailText, setTailText] = useState('');
  const [isFinalTake, setIsFinalTake] = useState(false);
  const [liveWordCount, setLiveWordCount] = useState(0);
  const [settledWordCount, setSettledWordCount] = useState(0);
  const [wordTimings, setWordTimings] = useState<TajweedWord[]>([]);
  const [activeSliceIdx, setActiveSliceIdx] = useState<number | null>(null);

  // 20ms Acoustic Telemetry & Tajweed Rule Inspector
  const [showTajweedRules, setShowTajweedRules] = useState(true);
  const [activeRuleFilter, setActiveRuleFilter] = useState<TajweedRuleFamily | 'all'>('all');
  const [telemetry, setTelemetry] = useState<FrameTelemetry | null>(null);
  const [compositeScores, setCompositeScores] = useState<CompositeWordScore[]>([]);

  // Segmented Hifz mode + Auto-Shadow + Peek-on-Tap
  const [hifzMode, setHifzMode] = useState<'full' | 'harakat' | 'words'>('full');
  const hideHarakat = hifzMode === 'harakat';
  const hideWords = hifzMode === 'words';
  const [peekWordIdx, setPeekWordIdx] = useState<number | null>(null);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [autoShadowMode, setAutoShadowMode] = useState(false);
  const [continuousFlow, setContinuousFlow] = useState(true);
  const [takeMistakeSnippets, setTakeMistakeSnippets] = useState<MistakeAudioSnippet[]>([]);

  // Mastery persistence
  const [masteryRecords, setMasteryRecords] = useState<AyahMasteryRecord[]>([]);

  // Calibrated feedback engine output
  const [engineResult, setEngineResult] = useState<EngineResult | null>(null);
  const [noCalibrationNote, setNoCalibrationNote] = useState(false);
  const [postTakeReport, setPostTakeReport] = useState<PostTakePronunciationReport | null>(null);
  const [sampleClips, setSampleClips] = useState<readonly TajweedClip[]>([]);

  // Master reciter imitation & pitch contour overlay
  const [selectedReciterId, setSelectedReciterId] = useState<string>('husary');
  const [userAudioBlob, setUserAudioBlob] = useState<Blob | null>(null);
  const [userAudioUrl, setUserAudioUrl] = useState<string | null>(null);
  const [isComparingPitch, setIsComparingPitch] = useState(false);
  const [pitchData, setPitchData] = useState<PitchComparisonData | null>(null);
  const [formantData, setFormantData] = useState<FormantAnalysisResult | null>(null);
  const [pitchServerOffline, setPitchServerOffline] = useState(false);
  const [pitchError, setPitchError] = useState<string | null>(null);
  const [isPlayingRef, setIsPlayingRef] = useState(false);
  const [refAudioError, setRefAudioError] = useState<string | null>(null);
  const [refAutoplayBlocked, setRefAutoplayBlocked] = useState(false);
  const [refActiveWordIdx, setRefActiveWordIdx] = useState<number | null>(null);
  const [refDurationSec, setRefDurationSec] = useState<number>(0);
  const [refCurrentSec, setRefCurrentSec] = useState<number>(0);
  const [takeElapsedSec, setTakeElapsedSec] = useState<number>(0);
  const [paceGhostEnabled, setPaceGhostEnabled] = useState<boolean>(true);
  const [micLevelPct, setMicLevelPct] = useState(0);
  const [micSignalStatus, setMicSignalStatus] = useState<MicSignalStatus>('Too Quiet');
  const [tilawaFramesSent, setTilawaFramesSent] = useState(0);
  const [tilawaLiveDiag, setTilawaLiveDiag] = useState<{
    state: string;
    ayah?: number;
    word?: number;
  } | null>(null);
  const tilawaBatcherRef = useRef<TilawaPcmBatcher>(new TilawaPcmBatcher(2048));
  const takePcmRetainerRef = useRef<TakePcm16kRetainer>(new TakePcm16kRetainer());
  const tilawaLostTrackerRef = useRef<LostStateRecoveryTracker>(
    new LostStateRecoveryTracker(2500, 5000)
  );

  // A/B Loop ear training state
  const [abLoopActive, setAbLoopActive] = useState(false);
  const [abPhase, setAbPhase] = useState<'idle' | 'reference' | 'user'>('idle');

  // Rail sub-view tab
  const [railTab, setRailTab] = useState<'telemetry' | 'pitch'>('telemetry');

  const sessionRef = useRef<TajweedSession | null>(null);
  const modelRef = useRef<TajweedModel | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const pcmAudioCtxRef = useRef<AudioContext | null>(null);
  const pcmProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const vocalChainRef = useRef<VocalFocusChain | null>(null);
  const pcmRingBufferRef = useRef<RollingPCMRingBuffer>(new RollingPCMRingBuffer(4.0, 16000));
  const activePcmSessionRef = useRef<TajweedSession | null>(null);
  const continuousRunActiveRef = useRef(false);
  const continuousFlowRef = useRef(true);
  const activeLoopAyahRef = useRef(ayahNumber);
  const surahAyahsRef = useRef(surahAyahs);
  const audioChunksRef = useRef<BlobPart[]>([]);
  const refAudioElRef = useRef<HTMLAudioElement | null>(null);
  const userAudioElRef = useRef<HTMLAudioElement | null>(null);
  const abLoopActiveRef = useRef(false);
  const autoShadowRef = useRef(false);
  const sliceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const peekTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ibtidaPauseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastWordChangeAtRef = useRef<number>(Date.now());
  const emaRef = useRef<TelemetryEmaState>({ ghunnah: null, tafkheem: null });
  const wordTelemetrySnapshotsRef = useRef<Map<number, FrameTelemetry>>(new Map());
  const tilawaSessionRef = useRef<Awaited<ReturnType<typeof startTilawaMemorization>> | null>(null);
  const tilawaTrackRef = useRef<TilawaSessionTrackingState>(createInitialTilawaTrackingState());
  const liveWordCountRef = useRef<number>(0);
  const wordButtonRefs = useRef<Map<number, HTMLButtonElement>>(new Map());

  autoShadowRef.current = autoShadowMode;
  continuousFlowRef.current = continuousFlow;
  surahAyahsRef.current = surahAyahs;
  if (!continuousRunActiveRef.current) {
    activeLoopAyahRef.current = ayahNumber;
  }

  const selectedReciter =
    REFERENCE_RECITERS.find((r) => r.id === selectedReciterId) ?? REFERENCE_RECITERS[0];
  const referenceAudioUrl =
    buildReferenceUrl(selectedReciter.baseUrl, surahNumber, ayahNumber) || masterAudioUrl;

  const ayahWords = useMemo(() => {
    const clean = stripOpeningBasmalahFromAyah(surahNumber, ayahNumber, ayahText).trim();
    return clean ? clean.split(/\s+/) : [];
  }, [ayahText, surahNumber, ayahNumber]);

  const ayahAnalysis = useMemo(
    () => analyzeAyahTajweed(ayahWords, { surahNumber, ayahNumber }),
    [ayahWords, surahNumber, ayahNumber]
  );
  const estimatedWordTimings = useMemo(
    () =>
      estimateAyahWordTimings(
        ayahWords,
        refDurationSec,
        260,
        { surahNumber, ayahNumber }
      ),
    [ayahWords, refDurationSec, surahNumber, ayahNumber]
  );
  const waqfMap = useMemo(() => detectWaqfMarksInAyah(ayahWords), [ayahWords]);
  const mutashabihatMatches = useMemo(
    () => findMutashabihatForAyah(surahNumber, ayahNumber),
    [surahNumber, ayahNumber]
  );

  const activeMushafPageInfo = useMemo(() => {
    if (!surahAyahs || surahAyahs.length === 0) return null;
    const activeObj = surahAyahs.find((a) => a.numberInSurah === ayahNumber);
    if (!activeObj) return null;
    const samePage = surahAyahs.filter((a) => a.page === activeObj.page);
    return {
      page: activeObj.page,
      juz: activeObj.juz,
      ayahs: samePage,
    };
  }, [surahAyahs, ayahNumber]);

  const currentMastery = useMemo<AyahMasteryLevel>(() => {
    const rec = masteryRecords.find((r) => r.surah === surahNumber && r.ayah === ayahNumber);
    return rec?.status ?? 'unpracticed';
  }, [masteryRecords, surahNumber, ayahNumber]);

  useEffect(() => {
    const savedShowRules = loadJsonStorage<boolean | null>(SHOW_RULES_STORAGE_KEY, null);
    if (typeof savedShowRules === 'boolean') setShowTajweedRules(savedShowRules);

    const savedMastery = loadJsonStorage<AyahMasteryRecord[]>(MASTERY_STORAGE_KEY, []);
    if (Array.isArray(savedMastery) && savedMastery.length > 0) {
      setMasteryRecords(savedMastery);
    }

    let mounted = true;
    prefetchTajweedModel((p) => {
      if (mounted) setWasmProgress(p);
    })
      .then(() => getTajweedModel())
      .then((m) => {
        if (!mounted) return;
        modelRef.current = m;
        setSampleClips(m.sampleClips);
        setWasmProgress(null);
        setModelReady(true);
      })
      .catch((err) => {
        if (!mounted) return;
        setSdkError(formatMicErrorMessage(err));
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    saveJsonStorage(SHOW_RULES_STORAGE_KEY, showTajweedRules);
  }, [showTajweedRules]);

  // Dual-Tier Offline LPC -> Async Praat Upgrade whenever userAudioBlob changes
  useEffect(() => {
    if (!userAudioBlob) {
      setFormantData(null);
      return;
    }
    let active = true;
    extractLPCFormantsFromBlob(userAudioBlob)
      .then((lpc) => {
        if (!active) return;
        setFormantData(lpc);
        const configuredDsp = process.env.NEXT_PUBLIC_DSP_URL;
        if (!configuredDsp) return;
        fetchOptionalPraatAnalyze(userAudioBlob, configuredDsp)
          .then((praat) => {
            if (!active || !praat) return;
            setFormantData((prev) =>
              prev
                ? {
                    ...prev,
                    ...praat,
                    source: 'praat-dsp',
                  }
                : null
            );
          })
          .catch(() => {
            // Silently retain On-Device LPC formants
          });
      })
      .catch(() => {
        // Ignore un-decodable empty clip
      });

    return () => {
      active = false;
    };
  }, [userAudioBlob]);

  useEffect(() => {
    return () => {
      abLoopActiveRef.current = false;
      if (sliceTimerRef.current) clearTimeout(sliceTimerRef.current);
      if (peekTimerRef.current) clearTimeout(peekTimerRef.current);
      if (ibtidaPauseTimerRef.current) clearTimeout(ibtidaPauseTimerRef.current);
      refAudioElRef.current?.pause();
      userAudioElRef.current?.pause();
      if (userAudioUrl) URL.revokeObjectURL(userAudioUrl);
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    stopAbLoop();
    if (ibtidaPauseTimerRef.current) clearTimeout(ibtidaPauseTimerRef.current);
    setIbtidaHint(null);
    setShowMutashabihDrawer(false);
    setCopiedReport(false);
    setIsPlayingRef(false);
    setRefAudioError(null);
    setPitchData(null);
    setFormantData(null);
    setPitchError(null);
    setPitchServerOffline(false);
    setLiveWordCount(0);
    setSettledWordCount(0);
    setWordTimings([]);
    setActiveSliceIdx(null);
    setTelemetry(null);
    setEngineResult(null);
    setCompositeScores([]);
    setSettledText('');
    setTailText('');
    setIsFinalTake(false);
    setPeekWordIdx(null);
    setHintsUsed(0);
    emaRef.current = { ghunnah: null, tafkheem: null };
    wordTelemetrySnapshotsRef.current.clear();
  }, [surahNumber, ayahNumber, selectedReciterId]);

  useEffect(() => {
    function handleVisibilityChange() {
      if (document.hidden && sessionRef.current) {
        sessionRef.current.cancel().catch(() => {});
        sessionRef.current = null;
        stopMediaRecorder();
        setIsListening(false);
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  const recordMastery = useCallback(
    (surah: number, ayah: number, accuracy: number, mistakes: number) => {
      const status: AyahMasteryLevel = mistakes === 0 && accuracy >= 88 ? 'mastered' : 'needs_review';
      setMasteryRecords((prev) => {
        const filtered = prev.filter((item) => !(item.surah === surah && item.ayah === ayah));
        const next: AyahMasteryRecord[] = [
          { surah, ayah, status, accuracy, mistakes, updatedAt: Date.now() },
          ...filtered,
        ].slice(0, 60);
        saveJsonStorage(MASTERY_STORAGE_KEY, next);
        return next;
      });
      // Keep legacy key synced for compatibility
      if (status === 'needs_review') {
        const legacy = loadJsonStorage<Array<{ surah: number; ayah: number; mistakes: number; updatedAt: number }>>(
          REVIEW_STORAGE_KEY,
          []
        ).filter((i) => !(i.surah === surah && i.ayah === ayah));
        saveJsonStorage(REVIEW_STORAGE_KEY, [{ surah, ayah, mistakes, updatedAt: Date.now() }, ...legacy].slice(0, 30));
      }
    },
    []
  );

  function stopTakeRecorderOnly() {
    const mr = mediaRecorderRef.current;
    if (mr && mr.state !== 'inactive') {
      try {
        mr.stop();
      } catch {
        // ignore
      }
    }
    mediaRecorderRef.current = null;
  }

  function startTakeRecorderOnStream(stream: MediaStream) {
    stopTakeRecorderOnly();
    try {
      audioChunksRef.current = [];
      const mr = new MediaRecorder(stream);
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      mr.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: mr.mimeType || 'audio/webm' });
        if (blob.size > 0) {
          setUserAudioBlob(blob);
          setUserAudioUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return URL.createObjectURL(blob);
          });
        }
      };
      mediaRecorderRef.current = mr;
      mr.start();
    } catch {
      // Non-fatal
    }
  }

  function stopMediaRecorder() {
    stopTakeRecorderOnly();
    if (pcmProcessorRef.current) {
      pcmProcessorRef.current.disconnect();
      pcmProcessorRef.current.onaudioprocess = null;
      pcmProcessorRef.current = null;
    }
    if (pcmAudioCtxRef.current) {
      pcmAudioCtxRef.current.close().catch(() => {});
      pcmAudioCtxRef.current = null;
    }
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    mediaStreamRef.current = null;
    activePcmSessionRef.current = null;
    continuousRunActiveRef.current = false;
  }

  function releasePersistentMicCapture() {
    if (vocalChainRef.current) {
      vocalChainRef.current.disconnect();
      vocalChainRef.current = null;
    }
    if (pcmProcessorRef.current) {
      pcmProcessorRef.current.disconnect();
      pcmProcessorRef.current = null;
    }
    if (pcmAudioCtxRef.current && pcmAudioCtxRef.current.state !== 'closed') {
      pcmAudioCtxRef.current.close().catch(() => {});
      pcmAudioCtxRef.current = null;
    }
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    mediaStreamRef.current = null;
    activePcmSessionRef.current = null;
    continuousRunActiveRef.current = false;
  }

  async function ensurePersistentMicCapture(): Promise<MediaStream | null> {
    if (mediaStreamRef.current && mediaStreamRef.current.active) {
      if (pcmAudioCtxRef.current?.state === 'suspended') {
        await pcmAudioCtxRef.current.resume().catch(() => {});
      }
      return mediaStreamRef.current;
    }
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return null;
    try {
      const stream = await getFocusedVocalStream();
      mediaStreamRef.current = stream;
      pcmRingBufferRef.current.clear();
      takePcmRetainerRef.current.clear();
      useAudioStore.getState().clearLastTakeBuffer();

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }
      pcmAudioCtxRef.current = ctx;
      const chain = createVocalFocusChain(ctx, stream);
      vocalChainRef.current = chain;
      const rmsNormalizer = new AdaptiveRmsNormalizer({ targetRms: 0.22, maxGain: 3.0 });
      const proc = ctx.createScriptProcessor(2048, 1, 1);
      proc.onaudioprocess = (ev) => {
        const raw = ev.inputBuffer.getChannelData(0);
        const pcm16k = rmsNormalizer.process(downsampleMonoPCM(raw, ctx.sampleRate, 16000));
        pcmRingBufferRef.current.push(pcm16k);
        if (activePcmSessionRef.current) {
          takePcmRetainerRef.current.push(pcm16k);
        }
        const level = chain.readSignalLevel();
        setMicLevelPct(level.percent);
        setMicSignalStatus(level.status);
        const liveDb = level.rms > 1e-6 ? Math.round(20 * Math.log10(level.rms)) : -60;
        useDevConsoleStore.getState().pulseMicPcm({
          hardwareSampleRate: ctx.sampleRate,
          liveDb,
          liveRms: level.rms,
        });
        recordWarmPreRoll16k(pcm16k);
        if (activePcmSessionRef.current) {
          if (tilawaSessionRef.current && tilawaSessionRef.current.state === 'active') {
            // Adaptive batching: 64ms (1,024 samples) for first 1.5s, then 128ms (2,048 samples)
            tilawaBatcherRef.current.push(pcm16k, (chunk) => {
              const activeSession = tilawaSessionRef.current;
              if (activeSession && activeSession.state === 'active') {
                const sent = tilawaBatcherRef.current.getFramesSent();
                setTilawaFramesSent(sent);
                useDevConsoleStore.getState().pulseBatch16k({
                  chunksSent: sent,
                  lastChunkMs: Math.round((chunk.length / 16000) * 1000),
                });
                void activeSession.pushAudio(chunk, 16000).catch((err) => {
                  useDevConsoleStore
                    .getState()
                    .logEvent(
                      'ERRORS',
                      'tilawaV2',
                      'Mushaf pushAudio failed',
                      err instanceof Error ? err.message : String(err)
                    );
                });
              }
            });
            if (tilawaLostTrackerRef.current.shouldRecover(level.rms)) {
              const prev = tilawaSessionRef.current;
              void closeTilawaSession(prev);
              startTilawaFreeRecitation()
                .then((fallbackSession) => {
                  tilawaSessionRef.current = fallbackSession;
                  fallbackSession.subscribe((tev) => {
                    tilawaLostTrackerRef.current.observeState(
                      (tev as { state?: string }).state ?? 'acquiring'
                    );
                    forwardTilawaPositionToStore(tev, []);
                    if (tev.type === 'position') {
                      const top = tev.observed?.[0]?.word;
                      setTilawaLiveDiag({
                        state: tev.state,
                        ayah: top?.ayah,
                        word: top?.word,
                      });
                    }
                  });
                })
                .catch(() => {});
            }
          }
          try {
            activePcmSessionRef.current.push(pcm16k);
          } catch {
            // ignore closed session
          }
        }
      };
      chain.outputNode.connect(proc);
      proc.connect(ctx.destination);
      pcmProcessorRef.current = proc;
      return stream;
    } catch (err) {
      if ((err as { name?: string })?.name) {
        setSdkError((prev) => prev ?? formatMicErrorMessage(err));
      }
      return null;
    }
  }

  async function ensureModel(): Promise<TajweedModel> {
    if (modelRef.current) return modelRef.current;
    setIsModelLoading(true);
    try {
      await prefetchTajweedModel((p) => setWasmProgress(p));
      const m = await getTajweedModel();
      modelRef.current = m;
      setSampleClips(m.sampleClips);
      setWasmProgress(null);
      setModelReady(true);
      return m;
    } finally {
      setIsModelLoading(false);
    }
  }

  const startTake = useCallback(
    async (fromClip?: TajweedClip) => {
      stopAbLoop();
      if (ibtidaPauseTimerRef.current) clearTimeout(ibtidaPauseTimerRef.current);
      setIbtidaHint(null);
      setCopiedReport(false);
      await unlockWebAudio();
      if (refAudioElRef.current) {
        refAudioElRef.current.pause();
        setIsPlayingRef(false);
      }
      setRefAudioError(null);
      setSdkError(null);
      setEngineResult(null);
      setCompositeScores([]);
      setNoCalibrationNote(false);
      setTakeMistakeSnippets([]);
      setSettledText('');
      setTailText('');
      setIsFinalTake(false);
      tilawaTrackRef.current = createInitialTilawaTrackingState();
      liveWordCountRef.current = 0;
      setLiveWordCount(0);
      setSettledWordCount(0);
      setWordTimings([]);
      setActiveSliceIdx(null);
      setTelemetry(null);
      setPitchData(null);
      setPitchError(null);
      setPitchServerOffline(false);
      setRailTab('telemetry');
      emaRef.current = { ghunnah: null, tafkheem: null };
      wordTelemetrySnapshotsRef.current.clear();

      try {
        const model = await ensureModel();
        const client = await getTajweedClient();
        const diag = await client.diagnose();

        if (!fromClip) {
          const stream = await ensurePersistentMicCapture();
          if (!stream) {
            setIsListening(false);
            return;
          }
          continuousRunActiveRef.current = true;
          activeLoopAyahRef.current = ayahNumber;
        } else {
          continuousRunActiveRef.current = false;
        }

        setIsListening(true);

        let keepLooping = true;
        while (keepLooping) {
          keepLooping = false;
          const curAyah = fromClip ? ayahNumber : activeLoopAyahRef.current;
          const curAyahObj = surahAyahsRef.current.find((a) => a.numberInSurah === curAyah);
          const curText =
            curAyah === ayahNumber && ayahText.trim()
              ? ayahText
              : curAyahObj?.text ?? curAyahObj?.textUthmani ?? ayahText;
          const curWords = curText.trim() ? curText.trim().split(/\s+/) : ayahWords;
          const curAnalysis = analyzeAyahTajweed(curWords, {
            surahNumber,
            ayahNumber: curAyah,
          });

          if (!fromClip && mediaStreamRef.current) {
            startTakeRecorderOnStream(mediaStreamRef.current);
          }

          emaRef.current = { ghunnah: null, tafkheem: null };
          wordTelemetrySnapshotsRef.current.clear();
          const takeStartElapsedMs = pcmRingBufferRef.current.currentElapsedMs;

          const session = fromClip
            ? await model.listen({
                from: fromClip,
                pace: 'realTime' as const,
                heads: [
                  'log_probs',
                  'inter1_log_probs',
                  'timing_log_probs',
                  'attr_qalqalah',
                  'gem',
                  'attr_ghunna',
                  'attr_tafkheem',
                ],
              })
            : model.session({
                sampleRate: 16000,
                endOnSilenceMs: 1600,
                heads: [
                  'log_probs',
                  'inter1_log_probs',
                  'timing_log_probs',
                  'attr_qalqalah',
                  'gem',
                  'attr_ghunna',
                  'attr_tafkheem',
                ],
              });

          sessionRef.current = session;
          if (!fromClip) {
            activePcmSessionRef.current = session;
            tilawaBatcherRef.current.reset();
            tilawaLostTrackerRef.current.reset();
            setTilawaFramesSent(0);
            if (isTilawaEnabled()) {
              const totalInSurah = useAudioStore.getState().totalAyahsInSurah || 286;
              const expandedToAyah = continuousRunActiveRef.current
                ? totalInSurah
                : Math.min(totalInSurah, curAyah + 5);
              startTilawaMemorization({
                surah: surahNumber,
                fromAyah: curAyah,
                toAyah: expandedToAyah,
              })
                .then((tSession) => {
                  tilawaSessionRef.current = tSession;
                  void primeTilawaSessionWithPreRoll(tSession).catch(() => {});
                  setTilawaLiveDiag({ state: 'acquiring', ayah: curAyah, word: 1 });
                  tSession.subscribe((ev) => {
                    if (ev.type === 'position') {
                      tilawaLostTrackerRef.current.observeState(ev.state);
                      const top = ev.observed?.[0]?.word;
                      setTilawaLiveDiag({
                        state: ev.state,
                        ayah: top?.ayah ?? curAyah,
                        word: top?.word,
                      });
                      // Automatically transition into the next ayah (e.g. Al-Fatihah Ayah 1 -> Ayah 2)
                      if (
                        top &&
                        top.surah === surahNumber &&
                        top.ayah > curAyah &&
                        top.ayah <= (totalAyahs ?? 286) &&
                        onNavigateAyah
                      ) {
                        onNavigateAyah(top.ayah);
                      }
                    }
                    const engineFlags = getEngineSettingsSnapshot();
                    const audioState = useAudioStore.getState();
                    let baseTrack = tilawaTrackRef.current;
                    if (audioState.dismissedMistakeIds.length > baseTrack.dismissedMistakeIds.length) {
                      baseTrack = {
                        ...baseTrack,
                        dismissedMistakeIds: audioState.dismissedMistakeIds,
                      };
                    }
                    const next = applyTilawaEvent(
                      baseTrack,
                      ev as unknown as TilawaEventLike,
                      curWords,
                      {
                        haltOnMistake: engineFlags.haltOnMistake,
                        surah: surahNumber,
                        fromAyah: curAyah,
                      }
                    );
                    tilawaTrackRef.current = next;
                    audioState.setLivePreambleState(next.ayahLocked ? 'none' : next.preambleState);
                    const errIndices = next.confirmedMistakes.map((m) => m.wordIndex0);
                    const suspectedIndices = next.suspectedMistakes.map((m) => m.wordIndex0);
                    const resolvedIndices = next.resolvedMistakeIndices;
                    forwardTilawaPositionToStore(ev, errIndices, {
                      suspectedErrorIndices: suspectedIndices,
                      resolvedWordIndices: resolvedIndices,
                      haltedWordIndex: next.haltedAtWordIndex0,
                      steppedWordIndex0: next.activeWordIndex0,
                    });
                    if (ev.type === 'checker') {
                      const chkEv = ev as { state?: string };
                      if (
                        engineFlags.instantMistakeMode &&
                        (chkEv.state === 'suspected' || chkEv.state === 'confirmed')
                      ) {
                        triggerMistakeCue();
                      }
                      audioState.setSessionMistakes(
                        next.confirmedMistakes.map((m) => ({
                          id: m.id,
                          surah: m.location?.surah ?? surahNumber,
                          ayah: m.location?.ayah ?? curAyah,
                          wordIndex0: m.wordIndex0,
                          expectedWord: m.expectedWord,
                          observedWord: m.observed,
                          errorClass: m.errorClass,
                          state: m.state,
                          letterDiff: m.letterDiff,
                        }))
                      );
                      if (next.activeWordIndex0 !== null) {
                        const charMap: Record<number, number> = {};
                        for (const m of next.confirmedMistakes) {
                          if (m.letterDiff?.charIndexInWord !== undefined && m.letterDiff.charIndexInWord >= 0) {
                            charMap[m.wordIndex0] = m.letterDiff.charIndexInWord;
                          }
                        }
                        audioState.setLiveRecitedWord({
                          surah: surahNumber,
                          ayah: curAyah,
                          wordIndex: next.activeWordIndex0,
                          confidence: 0.9,
                          flaggedErrorIndices: errIndices,
                          suspectedErrorIndices: suspectedIndices,
                          resolvedWordIndices: resolvedIndices,
                          haltedWordIndex: next.haltedAtWordIndex0,
                          flaggedCharIndicesByWord: charMap,
                        });
                      }
                    }
                    if (next.activeWordIndex0 !== null) {
                      const nextCount = next.activeWordIndex0 + 1;
                      liveWordCountRef.current = nextCount;
                      setLiveWordCount(nextCount);
                    }
                  });
                })
                .catch(() => {});
            }
          }

          let finalSettledWordsCount = 0;
          let lastObservedWordCount = 0;
          let latestDecodedWords: TajweedWord[] = [];
          let triggeredContinuousRollover = false;

          for await (const chunk of session.chunks) {
            if (!fromClip && !continuousRunActiveRef.current) break;

            const tokens = chunk.decoded.tokens;
            const settledCount = chunk.decoded.settled;
            const decodedWords = chunk.decoded.words ?? [];
            latestDecodedWords = decodedWords;

            liveWordCountRef.current = decodedWords.length;
            setLiveWordCount(decodedWords.length);
            setWordTimings(decodedWords);

            if (decodedWords.length !== lastObservedWordCount) {
              lastObservedWordCount = decodedWords.length;
              lastWordChangeAtRef.current = Date.now();
              setIbtidaHint(null);
              if (ibtidaPauseTimerRef.current) clearTimeout(ibtidaPauseTimerRef.current);
              // Require >= 1200ms of continuous mid-phrase silence before surfacing non-punitive Ibtida Guidance,
              // and avoid firing mid-phrase alerts on short Basmalah-length phrases (<= 4 words).
              if (decodedWords.length > 0 && decodedWords.length < curWords.length && curWords.length > 4) {
                const pausedIdx = Math.min(curWords.length - 1, decodedWords.length - 1);
                ibtidaPauseTimerRef.current = setTimeout(() => {
                  setIbtidaHint(shouldShowIbtidaGuidance(curWords, pausedIdx));
                }, 1250);
              }
            }

            const breathPause = Date.now() - lastWordChangeAtRef.current > 450;
            const activeWordIdx = resolvePhraseAnchoredWordIndex(
              curWords,
              decodedWords.length,
              breathPause,
              lastObservedWordCount - 1
            );
            // Acoustic syllable-onset fallback when Tilawa Neural ASR is disabled
            if (!tilawaSessionRef.current && decodedWords.length > 0) {
              useAudioStore.getState().setLiveRecitedWord({
                surah: surahNumber,
                ayah: curAyah,
                wordIndex: activeWordIdx,
                confidence: 0.78,
              });
            }
            const activeRules = curAnalysis.words[activeWordIdx]?.rules ?? [];
            const snap = extract20msFrameTelemetry(chunk, activeRules, emaRef.current);
            emaRef.current = snap.ema;
            setTelemetry(snap);
            useDevConsoleStore.getState().pulseTajweedDsp({
              lastFormantMs: Date.now(),
              activeRule: snap.activeRule?.nameEn ?? null,
            });
            if (curWords.length > 0) {
              wordTelemetrySnapshotsRef.current.set(activeWordIdx, snap);
            }

            let cumTokens = 0;
            let settledWords = 0;
            for (const w of decodedWords) {
              cumTokens += w.tokens.length;
              if (cumTokens <= settledCount) settledWords++;
              else break;
            }
            finalSettledWordsCount = chunk.decoded.isFinal ? decodedWords.length : settledWords;
            setSettledWordCount(finalSettledWordsCount);

            if (tokens.length > 0 && settledCount >= 0) {
              if (settledCount === tokens.length || chunk.decoded.isFinal) {
                setSettledText(chunk.decoded.text);
                setTailText('');
              } else {
                const fullText = chunk.decoded.text;
                const splitIdx = Math.min(
                  fullText.length,
                  Math.floor((settledCount / tokens.length) * fullText.length)
                );
                setSettledText(fullText.slice(0, splitIdx));
                setTailText(fullText.slice(splitIdx));
              }
            } else {
              setSettledText(chunk.decoded.text);
              setTailText('');
            }

            // Seamless Continuous Multi-Ayah Rollover trigger when final word of current ayah settles
            if (
              !fromClip &&
              continuousFlowRef.current &&
              continuousRunActiveRef.current &&
              onNavigateAyah &&
              curWords.length > 0 &&
              settledWords >= curWords.length &&
              (!totalAyahs || curAyah < totalAyahs)
            ) {
              triggeredContinuousRollover = true;
              break;
            }

            if (chunk.decoded.isFinal) {
              setIsFinalTake(true);
              break;
            }
          }

          activePcmSessionRef.current = null;
          if (takePcmRetainerRef.current.getTotalSamples() >= 1600) {
            const fullPcm16k = takePcmRetainerRef.current.merge();
            useAudioStore.getState().setLastTakeBuffer({
              pcm16k: fullPcm16k,
              audioUrl: null,
              surah: surahNumber,
              ayah: curAyah,
              expectedWords: curWords,
            });
          }
          const heads = await session.finish();
          if (ibtidaPauseTimerRef.current) clearTimeout(ibtidaPauseTimerRef.current);
          if (!fromClip) stopTakeRecorderOnly();
          sessionRef.current = null;

          const silenceDurationMs = Date.now() - lastWordChangeAtRef.current;
          if (
            lastObservedWordCount > 0 &&
            lastObservedWordCount < curWords.length &&
            !triggeredContinuousRollover &&
            curWords.length > 4 &&
            silenceDurationMs >= 1200
          ) {
            setIbtidaHint(
              shouldShowIbtidaGuidance(
                curWords,
                Math.min(curWords.length - 1, lastObservedWordCount - 1)
              )
            );
          } else {
            setIbtidaHint(null);
          }

          let flaggedWordsCount = 0;

          if (!model.calibration) {
            setNoCalibrationNote(true);
          } else if (model.reference) {
            const logProbs = heads.get('log_probs');
            const inter1 = heads.get('inter1_log_probs');
            const timing = heads.get('timing_log_probs');
            const qal = heads.get('attr_qalqalah');
            const gem = heads.get('gem');

            if (logProbs && inter1 && timing) {
              const refUnits = await model.reference.units(surahNumber, curAyah);
              const result = runFeedbackEngine({
                heads: {
                  log_probs: logProbs,
                  inter1_log_probs: inter1,
                  timing_log_probs: timing,
                  attr_qalqalah: qal,
                  gem,
                },
                calibration: model.calibration.json,
                context: diag.context ?? model.defaultContext,
                input: {
                  units: refUnits.units,
                  words: refUnits.words,
                },
              });
              setEngineResult(result);
              if (tilawaSessionRef.current) {
                void closeTilawaSession(tilawaSessionRef.current);
                tilawaSessionRef.current = null;
              }
              const tajweedFormerFlagsByWord: Record<number, {
                wordFlagged?: boolean;
                qalqalahFlagged?: boolean;
                maddFlagged?: boolean;
                reasons?: string[];
              }> = {};
              for (let wi = 0; wi < curWords.length; wi++) {
                const wEng = result.words.find((w) => w.word === wi);
                const reasons: string[] = [];
                for (const [siteIdx, cls] of result.must_flag.strict) {
                  const site = result.sites.find((s) => s.i === siteIdx);
                  if (site && site.word === wi) {
                    reasons.push(SITE_CLASS_LABELS[cls] ?? cls);
                  }
                }
                const maddOnWord = result.madd.items.find((m) => result.path_word[m.i] === wi);
                const qalOnWord = result.qalqalah.find((q) => result.path_word[q.i] === wi);
                tajweedFormerFlagsByWord[wi] = {
                  wordFlagged: Boolean(wEng?.flagged.strict),
                  qalqalahFlagged: Boolean(qalOnWord?.flagged),
                  maddFlagged: Boolean(maddOnWord?.flagged),
                  reasons,
                };
              }
              const takeEndMs = pcmRingBufferRef.current.currentElapsedMs;
              const takePcm =
                !fromClip && pcmRingBufferRef.current.totalSamplesPushed > 1600
                  ? pcmRingBufferRef.current.sliceAroundMs(
                      (takeStartElapsedMs + takeEndMs) / 2,
                      Math.max(400, takeEndMs - takeStartElapsedMs)
                    )
                  : undefined;
              const postEval = evaluateRecitationTake({
                expectedWords: curWords,
                surahNumber,
                ayahNumber: curAyah,
                tilawaTrackingState: tilawaTrackRef.current,
                tajweedFormerFlagsByWord,
                deepPronunciationCheckEnabled: useAudioStore.getState().deepPronunciationCheckEnabled,
                isLiveRecordingTick: false,
                postTakePcm16k: takePcm,
              });
              setPostTakeReport(postEval.postTakePronunciationReport);

              const wordCount = Math.max(curWords.length, result.words.length);
              const spokenCutoff =
                lastObservedWordCount > 0
                  ? Math.max(lastObservedWordCount, finalSettledWordsCount)
                  : wordCount;
              const scores: CompositeWordScore[] = [];
              for (let wi = 0; wi < wordCount; wi++) {
                const isUngradedTrailing = wi >= spokenCutoff;
                const wEngine = result.words.find((w) => w.word === wi);
                const siteReasons: string[] = [];
                for (const [siteIdx, cls] of result.must_flag.strict) {
                  const site = result.sites.find((s) => s.i === siteIdx);
                  if (site && site.word === wi) {
                    siteReasons.push(SITE_CLASS_LABELS[cls] ?? cls);
                  }
                }
                const maddOnWord = result.madd.items.find((m) => result.path_word[m.i] === wi);
                const qalOnWord = result.qalqalah.find((q) => result.path_word[q.i] === wi);

                scores.push(
                  computeCompositeWordScore({
                    wordIndex: wi,
                    rules: curAnalysis.words[wi]?.rules ?? [],
                    phonemeSettled: !isUngradedTrailing,
                    ungraded: isUngradedTrailing,
                    engineWordFlagged: Boolean(wEngine?.flagged.strict),
                    engineSiteReasons: siteReasons,
                    engineMaddRatio: maddOnWord?.ratio ?? null,
                    engineMaddFlagged: Boolean(maddOnWord?.flagged.strict),
                    engineQalqalahFlagged: Boolean(qalOnWord?.flagged.strict),
                    telemetrySnapshot: wordTelemetrySnapshotsRef.current.get(wi) ?? null,
                  })
                );
              }
              setCompositeScores(scores);

              const gradedScores = scores.filter((s) => s.status !== 'ungraded');
              const avgAccuracy =
                gradedScores.length > 0
                  ? Math.round(gradedScores.reduce((acc, s) => acc + s.score, 0) / gradedScores.length)
                  : 100;
              flaggedWordsCount = gradedScores.filter((s) => s.status !== 'mastered').length;

              recordMastery(surahNumber, curAyah, avgAccuracy, flaggedWordsCount);

              session.reportRecited(surahNumber, curAyah, curAyah, {
                outcome:
                  flaggedWordsCount === 0
                    ? { correct: true }
                    : { correct: false, mistakes: flaggedWordsCount },
              });

              // Capture 2-second WAV mistake snippets from rolling 4s PCM ring buffer
              if (!fromClip && pcmRingBufferRef.current.totalSamplesPushed > 1600) {
                const takeEndMs = pcmRingBufferRef.current.currentElapsedMs;
                const createdSnippets: MistakeAudioSnippet[] = [];
                const flaggedItems = gradedScores
                  .filter((s) => s.status !== 'mastered')
                  .slice(0, 4);

                for (const fc of flaggedItems) {
                  const primaryRule = curAnalysis.words[fc.wordIndex]?.rules[0];
                  const wordTiming = latestDecodedWords[fc.wordIndex];
                  const estMidMs = wordTiming
                    ? (wordTiming.firstMs + wordTiming.lastMs) / 2
                    : ((fc.wordIndex + 0.5) / Math.max(1, wordCount)) *
                      Math.max(400, takeEndMs - takeStartElapsedMs);
                  const slicePcm = pcmRingBufferRef.current.sliceAroundMs(
                    takeStartElapsedMs + estMidMs,
                    2.0
                  );
                  if (slicePcm.length > 800) {
                    const wavBlob = encodePCMToWavBlob(slicePcm, 16000);
                    const snippet: MistakeAudioSnippet = {
                      id: `${surahNumber}:${curAyah}:${fc.wordIndex}:${primaryRule?.kind ?? 'rule'}:${Date.now()}-${fc.wordIndex}`,
                      surah: surahNumber,
                      ayah: curAyah,
                      wordIndex: fc.wordIndex,
                      wordArabic: curWords[fc.wordIndex] ?? '',
                      ruleKind: primaryRule?.kind ?? 'tajweed',
                      ruleLabel: primaryRule?.nameEn ?? 'Tajweed Rule',
                      reason: fc.reasons[0] ?? 'Acoustic check flagged',
                      score: fc.score,
                      audioBlob: wavBlob,
                      createdAt: Date.now(),
                    };
                    createdSnippets.push(snippet);
                    saveMistakeSnippet(snippet).catch(() => {});
                  }
                }
                if (createdSnippets.length > 0) {
                  setTakeMistakeSnippets((prev) => [...createdSnippets, ...prev].slice(0, 8));
                }
              }
            }
          }

          if (
            !fromClip &&
            continuousFlowRef.current &&
            continuousRunActiveRef.current &&
            triggeredContinuousRollover &&
            onNavigateAyah &&
            (!totalAyahs || curAyah < totalAyahs)
          ) {
            const nextAyah = curAyah + 1;
            activeLoopAyahRef.current = nextAyah;
            tilawaTrackRef.current = createInitialTilawaTrackingState();
      liveWordCountRef.current = 0;
      setLiveWordCount(0);
            setSettledWordCount(0);
            setWordTimings([]);
            setSettledText('');
            setTailText('');
            setCompositeScores([]);
            setIsFinalTake(false);
            onNavigateAyah(nextAyah);
            keepLooping = true;
          } else {
            setIsFinalTake(true);
            if (
              autoShadowRef.current &&
              flaggedWordsCount === 0 &&
              onNavigateAyah &&
              (!totalAyahs || curAyah < totalAyahs)
            ) {
              setTimeout(() => {
                onNavigateAyah(curAyah + 1);
              }, 900);
            }
          }
        }

        if (!fromClip) stopMediaRecorder();
        setIsListening(false);
      } catch (err: any) {
        if (ibtidaPauseTimerRef.current) clearTimeout(ibtidaPauseTimerRef.current);
        stopMediaRecorder();
        sessionRef.current = null;
        setIsListening(false);
        setSdkError(formatMicErrorMessage(err));
      }
    },
    [ayahNumber, ayahText, ayahWords, onNavigateAyah, recordMastery, surahNumber, totalAyahs]
  );

  const stopTake = useCallback(async () => {
    continuousRunActiveRef.current = false;
    activePcmSessionRef.current = null;
    useAudioStore.getState().setLiveRecitedWord(null);
    if (tilawaSessionRef.current) {
      void closeTilawaSession(tilawaSessionRef.current);
      tilawaSessionRef.current = null;
    }
    stopMediaRecorder();
    if (!sessionRef.current) {
      setIsListening(false);
      return;
    }
    try {
      await sessionRef.current.finish();
    } catch {
      // ignore
    }
    sessionRef.current = null;
    setIsListening(false);
  }, []);

  async function handleComparePitch() {
    if (!userAudioBlob) return;
    setRailTab('pitch');
    setIsComparingPitch(true);
    setPitchError(null);
    setPitchServerOffline(false);

    try {
      const cacheKey = `${selectedReciter.id}:${surahNumber}:${ayahNumber}`;
      const [userContour, refResult] = await Promise.all([
        extractPitchFromBlob(userAudioBlob),
        fetchAndExtractRefPitch(referenceAudioUrl, cacheKey),
      ]);

      const localComparison = computePitchComparison(userContour, refResult.contour);
      useAudioStore.getState().setLiveMaqamTelemetry({
        refMaqam: localComparison.refMaqam,
        userMaqam: localComparison.userMaqam,
        matchPct: localComparison.maqamMatchPct,
      });

      let finalChartData: PitchComparisonData = {
        aligned_ref_semitones: localComparison.aligned_ref_semitones,
        aligned_user_semitones: localComparison.aligned_user_semitones,
        mean_semitone_error: localComparison.mean_semitone_error,
        pacing_ratio: localComparison.pacing_ratio,
        contourMatchPct: localComparison.contourMatchPct,
        detectedMaqamLabel: localComparison.detectedMaqam.label,
        source: localComparison.source,
      };

      // Optionally enrich with Praat DSP server when configured & reachable
      if (refResult.blob) {
        const praatPatch = await fetchOptionalPraatComparison(
          userAudioBlob,
          refResult.blob,
          DSP_URL
        );
        if (praatPatch && praatPatch.aligned_ref_semitones && praatPatch.aligned_user_semitones) {
          finalChartData = {
            ...finalChartData,
            aligned_ref_semitones: praatPatch.aligned_ref_semitones,
            aligned_user_semitones: praatPatch.aligned_user_semitones,
            mean_semitone_error: praatPatch.mean_semitone_error ?? finalChartData.mean_semitone_error,
            pacing_ratio: praatPatch.pacing_ratio ?? finalChartData.pacing_ratio,
            contourMatchPct: praatPatch.contourMatchPct ?? finalChartData.contourMatchPct,
            source: 'praat-dsp',
          };
        }
      }

      setPitchData(finalChartData);
    } catch (err: any) {
      setPitchError(err?.message ?? 'Failed to compare vocal pitch locally.');
    } finally {
      setIsComparingPitch(false);
    }
  }

  const handlePlayReference = useCallback(() => {
    stopAbLoop();
    setRefAudioError(null);
    setRefAutoplayBlocked(false);
    if (isPlayingRef) {
      stopQariPlayback();
      refAudioElRef.current?.pause();
      setIsPlayingRef(false);
      setRefActiveWordIdx(null);
      setRefCurrentSec(0);
      return;
    }

    setRefCurrentSec(0);
    setIsPlayingRef(true);
    setRefActiveWordIdx(0);

    const reciterSlug =
      selectedReciter.baseUrl.replace(/\/$/, '').split('/').pop() ||
      useAudioStore.getState().activeReciter.subfolder ||
      'Husary_128kbps';

    playQariAyahSync({
      reciterIdOrSlug: reciterSlug,
      surah: surahNumber,
      ayah: ayahNumber,
      showOfflineToast: true,
      onMetadata: (dur) => {
        if (dur > 0) setRefDurationSec(dur);
      },
      onTimeUpdate: (time, dur) => {
        setRefCurrentSec(time);
        if (dur > 0) {
          if (refDurationSec <= 0) setRefDurationSec(dur);
          setRefActiveWordIdx(findWordIndexAtTime(estimatedWordTimings, time));
        }
      },
      onPlaying: () => {
        setIsPlayingRef(true);
        setRefAutoplayBlocked(false);
      },
      onEnded: () => {
        setIsPlayingRef(false);
        setRefActiveWordIdx(null);
        setRefCurrentSec(0);
        if (autoShadowRef.current) startTake();
      },
      onBlocked: () => {
        setIsPlayingRef(false);
        setRefActiveWordIdx(null);
        setRefCurrentSec(0);
        setRefAutoplayBlocked(true);
        setRefAudioError('Playback blocked by browser autoplay policy—tap Play again.');
      },
      onError: (msg) => {
        setIsPlayingRef(false);
        setRefActiveWordIdx(null);
        setRefCurrentSec(0);
        setRefAutoplayBlocked(false);
        setRefAudioError(msg);
      },
    });
  }, [ayahNumber, estimatedWordTimings, isPlayingRef, refDurationSec, selectedReciter.baseUrl, startTake, surahNumber]);

  // Track elapsed recording time smoothly for DualTimingTracker & Pace Ghost
  useEffect(() => {
    if (!isListening) return;
    const startedAt = Date.now();
    setTakeElapsedSec(0);
    const id = setInterval(() => {
      setTakeElapsedSec((Date.now() - startedAt) / 1000);
    }, 100);
    return () => clearInterval(id);
  }, [isListening]);

  // Smoothly scroll the active word into center view on multi-line ayahs
  useEffect(() => {
    const activeIdx =
      isListening && liveWordCount > 0
        ? Math.min(ayahWords.length - 1, liveWordCount - 1)
        : refActiveWordIdx;
    if (activeIdx === null || activeIdx < 0) return;
    const btn = wordButtonRefs.current.get(activeIdx);
    btn?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }, [isListening, liveWordCount, refActiveWordIdx, ayahWords.length]);

  function handleWordButtonClick(
    wordIdx: number,
    isMasked: boolean,
    rawWord = '',
    ruleKind: string | null = null
  ) {
    if (isMasked) {
      if (peekTimerRef.current) clearTimeout(peekTimerRef.current);
      setPeekWordIdx(wordIdx);
      setHintsUsed((h) => h + 1);
      peekTimerRef.current = setTimeout(() => setPeekWordIdx(null), 1500);
      return;
    }

    if (rawWord && !isListening) {
      openWordInspector({
        arabicWord: rawWord,
        surahNumber,
        ayahNumber,
        wordIndex: wordIdx,
        initialRuleKind: ruleKind,
      });
    }

    if (isListening || !userAudioUrl) return;
    const timing = wordTimings[wordIdx];
    const audioEl = userAudioElRef.current;
    if (!timing || !audioEl) return;

    stopAbLoop();
    if (sliceTimerRef.current) clearTimeout(sliceTimerRef.current);

    const startSec = Math.max(0, timing.firstMs / 1000);
    const durationMs = Math.max(180, timing.lastMs - timing.firstMs + 80);

    unlockAudioSync();
    setActiveSliceIdx(wordIdx);
    audioEl.pause();
    audioEl.currentTime = startSec;
    audioEl
      .play()
      .then(() => {
        sliceTimerRef.current = setTimeout(() => {
          audioEl.pause();
          setActiveSliceIdx(null);
        }, durationMs);
      })
      .catch(() => setActiveSliceIdx(null));
  }

  function stopAbLoop() {
    abLoopActiveRef.current = false;
    setAbLoopActive(false);
    setAbPhase('idle');
    if (refAudioElRef.current) {
      refAudioElRef.current.pause();
      refAudioElRef.current.onended = null;
    }
    if (userAudioElRef.current) {
      userAudioElRef.current.pause();
      userAudioElRef.current.onended = null;
    }
  }

  function playAbStep(step: 'reference' | 'user') {
    if (!abLoopActiveRef.current) return;
    const refEl = refAudioElRef.current;
    const userEl = userAudioElRef.current;
    if (!refEl || !userEl || !userAudioUrl) {
      stopAbLoop();
      return;
    }
    if (step === 'reference') {
      setAbPhase('reference');
      refEl.currentTime = 0;
      refEl.onended = () => {
        if (abLoopActiveRef.current) playAbStep('user');
      };
      refEl.play().catch(() => {
        stopAbLoop();
        setRefAudioError('Could not play reference audio in loop.');
      });
    } else {
      setAbPhase('user');
      userEl.currentTime = 0;
      userEl.onended = () => {
        if (abLoopActiveRef.current) playAbStep('reference');
      };
      userEl.play().catch(() => stopAbLoop());
    }
  }

  function handleToggleAbLoop() {
    if (abLoopActive) {
      stopAbLoop();
    } else if (userAudioUrl) {
      unlockAudioSync();
      setIsPlayingRef(false);
      setRefAudioError(null);
      setRefAutoplayBlocked(false);
      abLoopActiveRef.current = true;
      setAbLoopActive(true);
      playAbStep('reference');
    }
  }

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key.toLowerCase();
      if (key === 'r') {
        e.preventDefault();
        if (isListening) stopTake();
        else startTake();
      } else if (key === 'p') {
        e.preventDefault();
        if (!isListening) handlePlayReference();
      } else if (key === 'h') {
        e.preventDefault();
        setHifzMode((cur) => (cur === 'full' ? 'harakat' : cur === 'harakat' ? 'words' : 'full'));
      } else if (key === 't') {
        e.preventDefault();
        setShowTajweedRules((v) => !v);
      } else if (key === 'ArrowLeft' && onNavigateAyah && ayahNumber > 1) {
        e.preventDefault();
        onNavigateAyah(ayahNumber - 1);
      } else if (
        key === 'ArrowRight' &&
        onNavigateAyah &&
        (!totalAyahs || ayahNumber < totalAyahs)
      ) {
        e.preventDefault();
        onNavigateAyah(ayahNumber + 1);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [ayahNumber, handlePlayReference, isListening, onNavigateAyah, startTake, stopTake, totalAyahs]);

  const scoreByWord = useMemo(() => {
    const map = new Map<number, CompositeWordScore>();
    for (const s of compositeScores) map.set(s.wordIndex, s);
    return map;
  }, [compositeScores]);

  const sessionAccuracy = useMemo(() => {
    const graded = compositeScores.filter((s) => s.status !== 'ungraded');
    if (graded.length === 0) return null;
    return Math.round(graded.reduce((sum, s) => sum + s.score, 0) / graded.length);
  }, [compositeScores]);

  const maddBeatsRounded = telemetry?.maddBeats ?? 0;
  const flaggedComposite = compositeScores.filter(
    (c) => c.status !== 'ungraded' && c.reasons.length > 0
  );

  return (
    <div
      dir="ltr"
      className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] text-[#181715] dark:text-[#EDE8DE] grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#DCD6C8] dark:divide-[#2B2824]"
    >
      {/* ── PRIMARY ZONE: The Mushaf Stage (7 cols) ────────────────────────── */}
      <section className="lg:col-span-7 flex flex-col divide-y divide-[#DCD6C8] dark:divide-[#2B2824]">
        {/* Top Utility Bar */}
        <div className="px-5 py-3 bg-[#EFECE3] dark:bg-[#1A1816] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {onNavigateAyah ? (
              <div className="inline-flex items-center border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px]">
                <button
                  type="button"
                  disabled={ayahNumber <= 1}
                  onClick={() => onNavigateAyah(ayahNumber - 1)}
                  aria-label="Previous Ayah"
                  className="p-1.5 text-[#635E56] dark:text-[#968E82] hover:text-[#181715] dark:hover:text-[#EDE8DE] disabled:opacity-30 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5 pointer-events-none" strokeWidth={1.5} />
                </button>
                <span className="px-2.5 font-mono text-[11px] tabular-nums">
                  Ayah {ayahNumber}
                  {totalAyahs ? ` / ${totalAyahs}` : ''}
                </span>
                <button
                  type="button"
                  disabled={Boolean(totalAyahs && ayahNumber >= totalAyahs)}
                  onClick={() => onNavigateAyah(ayahNumber + 1)}
                  aria-label="Next Ayah"
                  className="p-1.5 text-[#635E56] dark:text-[#968E82] hover:text-[#181715] dark:hover:text-[#EDE8DE] disabled:opacity-30 cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5 pointer-events-none" strokeWidth={1.5} />
                </button>
              </div>
            ) : (
              <span className="font-mono text-[11px] tabular-nums">
                {String(surahNumber).padStart(3, '0')}:{String(ayahNumber).padStart(3, '0')}
              </span>
            )}

            <span
              className={cn(
                'font-mono text-[10px] uppercase tracking-widest px-2 py-0.5 border rounded-[2px]',
                currentMastery === 'mastered'
                  ? 'border-[#236B4E] text-[#236B4E]'
                  : currentMastery === 'needs_review'
                  ? 'border-[#B57C24] text-[#B57C24]'
                  : 'border-[#DCD6C8] dark:border-[#2B2824] text-[#635E56] dark:text-[#968E82]'
              )}
            >
              {currentMastery === 'mastered'
                ? 'Mastered'
                : currentMastery === 'needs_review'
                ? 'Needs Review'
                : 'Unpracticed'}
            </span>

            {mutashabihatMatches.length > 0 && (
              <button
                type="button"
                onClick={() => setShowMutashabihDrawer((v) => !v)}
                className={cn(
                  'font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 border rounded-[2px] cursor-pointer transition-colors',
                  showMutashabihDrawer
                    ? 'border-[#B57C24] bg-[#B57C24]/10 text-[#B57C24]'
                    : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] text-[#635E56] dark:text-[#968E82] hover:border-[#B57C24]'
                )}
              >
                {mutashabihatMatches.length} Similar Ayah{mutashabihatMatches.length > 1 ? 's' : ''}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Compact Stream vs Madani Page Toggle */}
            <div
              role="group"
              aria-label="Studio Reading Layout"
              className="inline-flex border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setViewLayout('stream')}
                className={cn(
                  'px-2 py-1 font-mono text-[10px] transition-colors cursor-pointer',
                  viewLayout === 'stream'
                    ? 'bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110]'
                    : 'bg-[#F6F3EC] dark:bg-[#121110] text-[#635E56] dark:text-[#968E82]'
                )}
              >
                Ayah Stream
              </button>
              <button
                type="button"
                onClick={() => setViewLayout('mushaf')}
                className={cn(
                  'px-2 py-1 font-mono text-[10px] transition-colors cursor-pointer border-l border-[#DCD6C8] dark:border-[#2B2824]',
                  viewLayout === 'mushaf'
                    ? 'bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110]'
                    : 'bg-[#F6F3EC] dark:bg-[#121110] text-[#635E56] dark:text-[#968E82]'
                )}
              >
                Mushaf Page{activeMushafPageInfo ? ` (${activeMushafPageInfo.page})` : ' (1–604)'}
              </button>
            </div>

            {/* Global Neural Word & Letter Tracker Engine Pill */}
            <OnnxAsrOptInCard variant="pill" />

            {/* Reference Reciter Selector */}
            <select
              value={selectedReciterId}
              onChange={(e) => setSelectedReciterId(e.target.value)}
              aria-label="Master Reference Reciter"
              className="bg-[#F6F3EC] dark:bg-[#121110] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] px-2.5 py-1.5 font-mono text-[16px] md:text-[11px] text-[#181715] dark:text-[#EDE8DE] focus:outline-none focus:border-[#B57C24] cursor-pointer max-w-full"
            >
              {REFERENCE_RECITERS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Mode Bar: Hifz Segmented Control, Auto-Shadow, Show Tajweed Rules */}
        <div className="px-5 py-2.5 bg-[#F6F3EC] dark:bg-[#121110] flex flex-wrap items-center justify-between gap-2.5">
          <div
            role="group"
            aria-label="Hifz Mode"
            className="inline-flex border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] overflow-hidden"
          >
            {(
              [
                { id: 'full', label: 'Full' },
                { id: 'harakat', label: 'No Harakat' },
                { id: 'words', label: 'Masked' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setHifzMode(opt.id)}
                className={cn(
                  'px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer',
                  hifzMode === opt.id
                    ? 'bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110]'
                    : 'bg-[#EFECE3] dark:bg-[#1A1816] text-[#635E56] dark:text-[#968E82] hover:text-[#181715] dark:hover:text-[#EDE8DE]'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setContinuousFlow((v) => !v)}
              title="Automatically roll over to the next ayah (and turn Madani pages) without stopping your mic"
              className={cn(
                'px-2.5 py-1 border rounded-[2px] text-[11px] font-medium transition-colors cursor-pointer',
                continuousFlow
                  ? 'border-[#236B4E] bg-[#236B4E]/10 text-[#236B4E]'
                  : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] text-[#635E56] dark:text-[#968E82]'
              )}
            >
              Continuous Flow
            </button>

            <button
              type="button"
              onClick={() => setAutoShadowMode((v) => !v)}
              className={cn(
                'px-2.5 py-1 border rounded-[2px] text-[11px] font-medium transition-colors cursor-pointer',
                autoShadowMode
                  ? 'border-[#236B4E] bg-[#236B4E]/10 text-[#236B4E]'
                  : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] text-[#635E56] dark:text-[#968E82]'
              )}
            >
              Auto-Shadow
            </button>

            <label className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] rounded-[2px] text-[11px] text-[#181715] dark:text-[#EDE8DE] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showTajweedRules}
                onChange={(e) => setShowTajweedRules(e.target.checked)}
                className="accent-[#236B4E] cursor-pointer"
              />
              <span>Tajweed Colors</span>
            </label>

            <button
              type="button"
              onClick={toggleComprehension}
              className={cn(
                'px-2.5 py-1 border rounded-[2px] text-[11px] font-medium transition-colors cursor-pointer',
                showComprehension
                  ? 'border-[#236B4E] bg-[#236B4E] text-[#F6F3EC]'
                  : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] text-[#635E56] dark:text-[#968E82]'
              )}
            >
              Word Comprehension
            </button>
          </div>
        </div>

        {/* Rule Family Filter Bar */}
        {showTajweedRules && (
          <div className="px-5 py-2 bg-[#EFECE3]/60 dark:bg-[#1A1816]/60 flex flex-wrap items-center gap-2">
            {RULE_LEGEND_ITEMS.map((item) => (
              <button
                key={item.family}
                type="button"
                onClick={() => setActiveRuleFilter(item.family)}
                className={cn(
                  'inline-flex items-center gap-1.5 px-2 py-0.5 border rounded-[2px] font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer',
                  activeRuleFilter === item.family
                    ? 'border-[#181715] dark:border-[#EDE8DE] text-[#181715] dark:text-[#EDE8DE]'
                    : 'border-[#DCD6C8] dark:border-[#2B2824] text-[#635E56] dark:text-[#968E82]'
                )}
              >
                {item.dotColor && <span className={cn('w-1.5 h-1.5 inline-block', item.dotColor)} />}
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        )}

        {/* Mutashabihat Micro-Drawer */}
        {showMutashabihDrawer && mutashabihatMatches.length > 0 && (
          <div className="px-5 py-4 bg-[#EFECE3] dark:bg-[#1A1816] space-y-3" dir="ltr">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-[#B57C24]">
                <BookOpen className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>Mutashabihat Comparison · Word-Diff Highlighter</span>
              </div>
              <button
                type="button"
                onClick={() => setShowMutashabihDrawer(false)}
                className="font-mono text-[10px] text-[#635E56] dark:text-[#968E82] hover:underline cursor-pointer"
              >
                Close
              </button>
            </div>
            {mutashabihatMatches.map((m) => {
              const diffMask = computeMutashabihDiffMask(m.current.arabic, m.twin.arabic);
              const twinWords = m.twin.arabic.trim().split(/\s+/).filter(Boolean);
              return (
                <div
                  key={m.id}
                  className="p-3 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] space-y-2 rounded-[2px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">{m.topic}</span>
                    <span className="font-mono text-[10px] text-[#635E56] dark:text-[#968E82]">
                      Twin: {m.twin.surahName} {m.twin.surah}:{m.twin.ayah}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#635E56] dark:text-[#968E82] leading-relaxed">
                    {m.note}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-[#DCD6C8] dark:border-[#2B2824]">
                    <div>
                      <div className="font-mono text-[9px] uppercase tracking-wider text-[#236B4E]">
                        Current ({m.current.surah}:{m.current.ayah})
                      </div>
                      <p dir="rtl" lang="ar" className="font-quran text-xl leading-[2.1]">
                        {m.current.arabic}
                      </p>
                    </div>
                    <div>
                      <div className="font-mono text-[9px] uppercase tracking-wider text-[#B57C24]">
                        Similar ({m.twin.surah}:{m.twin.ayah} · Diff Highlighted)
                      </div>
                      <p dir="rtl" lang="ar" className="font-quran text-xl leading-[2.1]">
                        {twinWords.map((w, wi) => (
                          <React.Fragment key={wi}>
                            <span
                              className={
                                diffMask[wi]
                                  ? 'border-b-2 border-[#A8382B] text-[#A8382B] px-0.5'
                                  : undefined
                              }
                            >
                              {w}
                            </span>
                            {wi < twinWords.length - 1 ? ' ' : ''}
                          </React.Fragment>
                        ))}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Centerpiece Ayah Canvas */}
        <div className="flex-1 p-6 sm:p-10 flex flex-col justify-center space-y-5">
          {viewLayout === 'mushaf' && activeMushafPageInfo && (
            <div className="space-y-4 pb-4 border-b border-[#DCD6C8] dark:border-[#2B2824]">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
                <span>
                  Juz {activeMushafPageInfo.juz} · Madani Page {activeMushafPageInfo.page}
                </span>
                <span>{activeMushafPageInfo.ayahs.length} Ayahs from Surah on Page</span>
              </div>
              <div dir="rtl" lang="ar" className="flex flex-wrap items-center gap-2">
                {activeMushafPageInfo.ayahs.map((pgAyah) => {
                  const isCurrent = pgAyah.numberInSurah === ayahNumber;
                  return (
                    <button
                      key={pgAyah.numberInSurah}
                      type="button"
                      onClick={() => onNavigateAyah?.(pgAyah.numberInSurah)}
                      className={cn(
                        'font-quran text-lg leading-relaxed px-2 py-0.5 border rounded-[2px] transition-colors cursor-pointer',
                        isCurrent
                          ? 'border-[#236B4E] bg-[#236B4E]/10 text-[#236B4E]'
                          : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3]/60 dark:bg-[#1A1816]/60 text-[#635E56] dark:text-[#968E82] hover:border-[#181715]'
                      )}
                    >
                      {hideHarakat ? stripHarakat(pgAyah.text) : pgAyah.text} ﴿{pgAyah.numberInSurah}﴾
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {ayahWords.length > 0 ? (
            <div className="space-y-4">
              {/* Dual-Track Qari vs. Your Voice Pacing Bar & Pace Ghost */}
              <DualTimingTracker
                timings={estimatedWordTimings}
                isPlayingQari={isPlayingRef}
                qariCurrentSec={refCurrentSec}
                isListeningUser={isListening}
                userActiveWordIdx={Math.max(0, liveWordCount - 1)}
                userElapsedSec={takeElapsedSec}
                isFinalTake={isFinalTake}
                gradedCount={compositeScores.filter((s) => s.status !== 'ungraded').length}
                paceGhostEnabled={paceGhostEnabled}
                onTogglePaceGhost={() => setPaceGhostEnabled((v) => !v)}
              />

              <div
                className="flex flex-wrap justify-center items-start gap-x-4 gap-y-5"
                dir="rtl"
                lang="ar"
              >
              {ayahWords.map((rawWord, idx) => {
                const displayWord = hideHarakat ? stripHarakat(rawWord) : rawWord;
                const isActiveLive =
                  (isListening && idx === liveWordCount - 1) || refActiveWordIdx === idx;
                const isSettled =
                  idx < settledWordCount ||
                  (refActiveWordIdx !== null && idx < refActiveWordIdx) ||
                  (isFinalTake && compositeScores[idx]?.status !== 'ungraded');
                const composite = scoreByWord.get(idx);
                const isMissed = isFinalTake && composite?.status === 'missed';
                const isPolish = isFinalTake && composite?.status === 'needs_polish';
                const isMasked =
                  hideWords && idx >= liveWordCount && !isFinalTake && peekWordIdx !== idx;
                const canReplaySlice = !isListening && !!userAudioUrl && !!wordTimings[idx];
                const isPlayingThisSlice = activeSliceIdx === idx;
                const waqfHere = waqfMap.get(idx);
                const isIbtidaTarget = ibtidaHint?.resumeWordIndex === idx;

                const wordRules = ayahAnalysis.words[idx]?.rules ?? [];
                const displayRules = hideHarakat
                  ? detectWordTajweedRules(
                      displayWord,
                      idx,
                      ayahWords[idx + 1],
                      ayahWords[idx - 1],
                      idx === ayahWords.length - 1,
                      { surahNumber, ayahNumber }
                    )
                  : wordRules;
                const letterSegments =
                  showTajweedRules && !isMasked
                    ? segmentWordByTajweedRules(displayWord, displayRules, activeRuleFilter)
                    : null;
                const displayedRule =
                  activeRuleFilter === 'all'
                    ? wordRules[0] ?? null
                    : wordRules.find((r) => r.family === activeRuleFilter) ?? null;
                const isDimmed =
                  showTajweedRules && activeRuleFilter !== 'all' && !displayedRule;
                const canInspectRules = showTajweedRules && wordRules.length > 0 && !isMasked;

                return (
                  <div
                    key={idx}
                    role="group"
                    className={cn(
                      'inline-flex flex-col items-center gap-1 relative',
                      isDimmed && 'opacity-30'
                    )}
                  >
                    <button
                      ref={(el) => {
                        if (el) wordButtonRefs.current.set(idx, el);
                        else wordButtonRefs.current.delete(idx);
                      }}
                      type="button"
                      onClick={() =>
                        handleWordButtonClick(idx, isMasked, rawWord, displayedRule?.kind ?? null)
                      }
                      title={
                        isMasked
                          ? 'Tap to peek for 1.5s'
                          : 'Tap to inspect Tajweed mechanics, 3-letter root, or replay slice'
                      }
                      className={cn(
                        'font-quran text-[26px] sm:text-[32px] md:text-[36px] leading-[2.2] min-h-[44px] py-1.5 px-1.5 rounded-[2px] transition-colors border-b-2 cursor-pointer',
                        isMasked && 'blur-sm opacity-30 select-none',
                        isIbtidaTarget
                          ? 'border-[#B57C24] bg-[#B57C24]/10 text-[#181715] dark:text-[#EDE8DE]'
                          : isPlayingThisSlice
                          ? 'border-[#B57C24] text-[#B57C24]'
                          : isActiveLive
                          ? 'border-[#B57C24] bg-[#B57C24]/10 text-[#181715] dark:text-[#EDE8DE]'
                          : isMissed
                          ? 'border-[#A8382B] text-[#A8382B]'
                          : isPolish
                          ? 'border-[#B57C24] text-[#B57C24]'
                          : isSettled && (isListening || isFinalTake)
                          ? 'border-[#236B4E] text-[#236B4E]'
                          : 'border-transparent text-[#181715] dark:text-[#EDE8DE]'
                      )}
                    >
                      {letterSegments && letterSegments.length > 0 ? (
                        letterSegments.map((seg, sIdx) => (
                          <span
                            key={sIdx}
                            style={{
                              display: 'inline',
                              color:
                                isMissed || isPolish || (isSettled && (isListening || isFinalTake))
                                  ? undefined
                                  : seg.colorHex ?? undefined,
                            }}
                          >
                            {seg.text}
                          </span>
                        ))
                      ) : (
                        displayWord
                      )}
                    </button>

                    {/* Live 1-6 Harakah / Madd Beat Segment Bar under active word */}
                    {isListening &&
                      isActiveLive &&
                      displayedRule?.targetBeats &&
                      displayedRule.targetBeats >= 2 && (
                        <div
                          dir="ltr"
                          className="flex items-center gap-0.5 pt-0.5"
                          aria-label={`Beat gauge target ${displayedRule.targetBeats}`}
                        >
                          {Array.from({
                            length: Math.min(6, displayedRule.targetBeats),
                          }).map((_, bIdx) => {
                            const filled = (telemetry?.maddBeats ?? 0) >= bIdx + 0.7;
                            return (
                              <span
                                key={bIdx}
                                className={cn(
                                  'w-2.5 h-1 rounded-[1px] transition-colors',
                                  filled
                                    ? 'bg-[#B57C24]'
                                    : 'bg-[#DCD6C8] dark:bg-[#2B2824]'
                                )}
                              />
                            );
                          })}
                        </div>
                      )}

                    {(isIbtidaTarget || (showTajweedRules && (displayedRule || waqfHere))) && (
                      <div dir="ltr" className="relative flex flex-wrap items-center justify-center gap-1">
                        {isIbtidaTarget && (
                          <span className="font-mono text-[9px] uppercase tracking-wider px-1 border border-[#B57C24] text-[#B57C24] rounded-[2px]">
                            Resume Here
                          </span>
                        )}
                        {showTajweedRules && waqfHere && (
                          <span
                            title={waqfHere.label}
                            className={cn(
                              'font-quran text-xs px-1 border rounded-[2px]',
                              waqfHere.recommendation === 'forbid_stop'
                                ? 'border-[#A8382B] text-[#A8382B]'
                                : waqfHere.recommendation === 'stop'
                                ? 'border-[#236B4E] text-[#236B4E]'
                                : 'border-[#DCD6C8] dark:border-[#2B2824] text-[#635E56] dark:text-[#968E82]'
                            )}
                          >
                            {waqfHere.glyph}
                          </span>
                        )}
                        {showTajweedRules && displayedRule && (
                          <button
                            type="button"
                            onClick={() =>
                              openWordInspector({
                                arabicWord: rawWord,
                                surahNumber,
                                ayahNumber,
                                wordIndex: idx,
                                initialRuleKind: displayedRule.kind,
                              })
                            }
                            className={cn(
                              'inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider cursor-pointer hover:underline',
                              FAMILY_TEXT_COLOR[displayedRule.family]
                            )}
                          >
                            <span
                              className={cn(
                                'w-1.5 h-1.5 inline-block',
                                FAMILY_TICK_COLOR[displayedRule.family]
                              )}
                            />
                            <span>{formatMicroRuleLabel(displayedRule)}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              </div>
            </div>
          ) : (
            <p className="text-sm text-center text-[#635E56] dark:text-[#968E82]">
              Select a surah and ayah to begin recitation practice.
            </p>
          )}

          {ibtidaHint && (
            <div
              dir="ltr"
              className="mx-auto max-w-xl px-3.5 py-2 border border-[#B57C24]/70 bg-[#B57C24]/5 text-xs text-[#181715] dark:text-[#EDE8DE] rounded-[2px] flex items-center justify-between gap-2"
            >
              <div>
                <strong className="font-mono text-[10px] uppercase tracking-wider text-[#B57C24] mr-2">
                  Ibtida Guidance (Tip · No Score Penalty):
                </strong>
                <span>{ibtidaHint.reason}</span>
              </div>
              <button
                type="button"
                onClick={() => setIbtidaHint(null)}
                aria-label="Dismiss Ibtida guidance"
                className="font-mono text-[10px] text-[#635E56] hover:text-[#181715] dark:hover:text-[#EDE8DE] shrink-0 px-1.5 py-0.5"
              >
                Clear
              </button>
            </div>
          )}

          {!isListening && userAudioUrl && wordTimings.length > 0 && ayahWords.length > 0 && (
            <p className="text-center font-mono text-[10px] text-[#635E56] dark:text-[#968E82] mt-6">
              Tap any word to replay your audio slice
              {hintsUsed > 0 ? ` · ${hintsUsed} hint${hintsUsed === 1 ? '' : 's'} used` : ''}
            </p>
          )}
        </div>

        {(sdkError || refAudioError) && (
          <div className="px-5 py-3 bg-[#EFECE3] dark:bg-[#1A1816] flex items-center justify-between gap-2 text-xs text-[#A8382B]">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 pointer-events-none" strokeWidth={1.5} />
              <span>{sdkError || refAudioError}</span>
            </div>
            {refAutoplayBlocked && (
              <button
                type="button"
                onClick={handlePlayReference}
                className="shrink-0 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] px-2.5 py-1 border border-[#A8382B] bg-transparent hover:bg-[#A8382B]/10 rounded-[2px] cursor-pointer"
              >
                Tap to Play
              </button>
            )}
          </div>
        )}
      </section>

      {/* ── SECONDARY ZONE: Acoustic Telemetry & Coaching Rail (5 cols) ─────── */}
      <aside
        dir="ltr"
        className="lg:col-span-5 flex flex-col divide-y divide-[#DCD6C8] dark:divide-[#2B2824] bg-[#EFECE3]/40 dark:bg-[#1A1816]/40"
      >
        {/* Tactile Transport Controls */}
        <div className="p-5 space-y-3">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
            <span>Transport</span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className={cn(
                  'w-1.5 h-1.5 inline-block',
                  modelReady ? 'bg-[#236B4E]' : 'bg-[#B57C24] animate-pulse'
                )}
              />
              {modelReady
                ? 'TajweedFormer V4'
                : wasmProgress && wasmProgress.bytesTotal > 0
                ? `Loading Acoustic Engine ${Math.round(
                    (wasmProgress.bytesDone / wasmProgress.bytesTotal) * 100
                  )}%`
                : 'Loading Acoustic Engine…'}
            </span>
          </div>

          {!modelReady && wasmProgress && wasmProgress.bytesTotal > 0 && (
            <div className="space-y-1">
              <div className="flex justify-between font-mono text-[10px] text-[#635E56] dark:text-[#968E82] tabular-nums">
                <span>Downloading WASM Acoustic Weights</span>
                <span>
                  {(wasmProgress.bytesDone / (1024 * 1024)).toFixed(1)} /{' '}
                  {(wasmProgress.bytesTotal / (1024 * 1024)).toFixed(1)} MB
                </span>
              </div>
              <div className="h-[3px] bg-[#DCD6C8] dark:bg-[#2B2824]">
                <div
                  className="h-full bg-[#B57C24] transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round((wasmProgress.bytesDone / wasmProgress.bytesTotal) * 100)
                    )}%`,
                  }}
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => (isListening ? stopTake() : startTake())}
              disabled={isModelLoading}
              aria-label={isListening ? 'Stop Reciting' : 'Start Reciting'}
              className={cn(
                'w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-3 py-2.5 border rounded-[2px] text-xs font-medium transition-colors cursor-pointer disabled:opacity-40',
                isListening
                  ? 'bg-[#A8382B] border-[#A8382B] text-[#F6F3EC]'
                  : 'bg-[#236B4E] border-[#236B4E] text-[#F6F3EC]'
              )}
            >
              {isModelLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin pointer-events-none" />
              ) : isListening ? (
                <Square className="w-3.5 h-3.5 pointer-events-none" fill="currentColor" />
              ) : (
                <Mic className="w-3.5 h-3.5 pointer-events-none" strokeWidth={1.5} />
              )}
              <span>{isListening ? 'Stop (R)' : 'Recite (R)'}</span>
            </button>

            <button
              type="button"
              onClick={handlePlayReference}
              disabled={isListening}
              className={cn(
                'w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-3 py-2.5 border rounded-[2px] text-xs font-medium transition-colors cursor-pointer disabled:opacity-40',
                isPlayingRef
                  ? 'border-[#B57C24] text-[#B57C24] bg-[#F6F3EC] dark:bg-[#121110]'
                  : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] text-[#181715] dark:text-[#EDE8DE]'
              )}
            >
              {isPlayingRef ? (
                <Square className="w-3.5 h-3.5 pointer-events-none" fill="currentColor" />
              ) : (
                <Play className="w-3.5 h-3.5 text-[#B57C24] pointer-events-none" strokeWidth={1.5} />
              )}
              <span>{isPlayingRef ? 'Stop Ref' : 'Play Ref (P)'}</span>
            </button>

            <div className="sm:col-span-2 flex flex-col gap-1.5">
              <MicSignalMeter
                levelPct={micLevelPct}
                status={micSignalStatus}
                isListening={isListening}
                onModeChange={() => {
                  if (!isListening) releasePersistentMicCapture();
                }}
              />
              {isListening && tilawaLiveDiag && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-2 py-1 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px] font-mono text-[10px] text-[#635E56] dark:text-[#968E82] tabular-nums">
                  <span>Frames Sent: {tilawaFramesSent} (128ms)</span>
                  <span className="text-[#236B4E]">
                    Tilawa: {tilawaLiveDiag.state}
                    {tilawaLiveDiag.ayah && tilawaLiveDiag.word
                      ? ` · Ayah ${tilawaLiveDiag.ayah}:Word ${tilawaLiveDiag.word}`
                      : ''}
                  </span>
                  <Link
                    href="/maqam"
                    className="px-1.5 py-0.5 border border-[#B57C24]/50 text-[#B57C24] rounded-[2px] hover:underline"
                  >
                    Maqam: {useAudioStore.getState().detectedUserMaqam?.primaryMaqam ?? useAudioStore.getState().activeMaqam.id}
                  </Link>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleToggleAbLoop}
              disabled={!userAudioUrl || isListening}
              className={cn(
                'inline-flex items-center justify-center gap-2 px-3 py-2 border rounded-[2px] text-xs font-medium transition-colors cursor-pointer disabled:opacity-40',
                abLoopActive
                  ? 'border-[#236B4E] text-[#236B4E] bg-[#F6F3EC] dark:bg-[#121110]'
                  : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] text-[#181715] dark:text-[#EDE8DE]'
              )}
            >
              <Repeat className={cn('w-3.5 h-3.5 pointer-events-none', abLoopActive && 'animate-spin')} strokeWidth={1.5} />
              <span>
                {abLoopActive ? (abPhase === 'reference' ? 'Loop: Ref' : 'Loop: You') : 'A/B Loop'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleComparePitch}
              disabled={!userAudioBlob || isListening || isComparingPitch}
              className={cn(
                'inline-flex items-center justify-center gap-2 px-3 py-2 border rounded-[2px] text-xs font-medium transition-colors cursor-pointer disabled:opacity-40',
                pitchData
                  ? 'border-[#B57C24] text-[#B57C24] bg-[#F6F3EC] dark:bg-[#121110]'
                  : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] text-[#181715] dark:text-[#EDE8DE]'
              )}
            >
              {isComparingPitch ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin pointer-events-none" />
              ) : (
                <Activity className="w-3.5 h-3.5 text-[#B57C24] pointer-events-none" strokeWidth={1.5} />
              )}
              <span>{isComparingPitch ? 'Analyzing' : 'Compare Pitch'}</span>
            </button>
          </div>

          {process.env.NODE_ENV === 'development' && sampleClips.length > 0 && !isListening && (
            <button
              type="button"
              onClick={() => startTake(sampleClips[0])}
              className="w-full py-1.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] font-mono text-[10px] uppercase tracking-wider text-[#635E56] dark:text-[#968E82] hover:text-[#181715] dark:hover:text-[#EDE8DE] cursor-pointer"
            >
              Run Sample Clip ({sampleClips[0].name})
            </button>
          )}
        </div>

        {/* Rail Tabs: Telemetry vs Pitch */}
        <div className="grid grid-cols-2 border-b border-[#DCD6C8] dark:border-[#2B2824]">
          <button
            type="button"
            onClick={() => setRailTab('telemetry')}
            className={cn(
              'py-2.5 text-xs font-medium border-b-2 transition-colors cursor-pointer',
              railTab === 'telemetry'
                ? 'border-[#236B4E] text-[#181715] dark:text-[#EDE8DE]'
                : 'border-transparent text-[#635E56] dark:text-[#968E82]'
            )}
          >
            20ms Telemetry &amp; Take
          </button>
          <button
            type="button"
            onClick={() => setRailTab('pitch')}
            className={cn(
              'py-2.5 text-xs font-medium border-b-2 transition-colors cursor-pointer',
              railTab === 'pitch'
                ? 'border-[#B57C24] text-[#181715] dark:text-[#EDE8DE]'
                : 'border-transparent text-[#635E56] dark:text-[#968E82]'
            )}
          >
            Pitch Contour
          </button>
        </div>

        {/* Rail Content */}
        {railTab === 'telemetry' ? (
          <div className="p-5 space-y-5 flex-1">
            {/* Plain-English Tajweed Coaching Gauges */}
            <div className="space-y-3">
              <div className="font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
                Tajweed Clarity &amp; Timing
              </div>

              {/* Nasal Hold (Ghunnah) */}
              <div className="space-y-1">
                <div className="flex justify-between font-mono text-[11px] tabular-nums">
                  <span className="text-[#635E56] dark:text-[#968E82]">Nasal Hold (Ghunnah)</span>
                  <span>{telemetry?.ghunnahPct !== null && telemetry?.ghunnahPct !== undefined ? `${telemetry.ghunnahPct}%` : '—'}</span>
                </div>
                <div className="h-[3px] bg-[#DCD6C8] dark:bg-[#2B2824] relative">
                  <div className="absolute top-0 bottom-0 left-[40%] w-px bg-[#181715]/40 dark:bg-[#EDE8DE]/40" />
                  <div
                    className="h-full bg-[#236B4E] transition-all duration-150"
                    style={{ width: `${telemetry?.ghunnahPct ?? 0}%` }}
                  />
                </div>
              </div>

              {/* Heavy Letter Depth (Tafkheem) */}
              <div className="space-y-1">
                <div className="flex justify-between font-mono text-[11px] tabular-nums">
                  <span className="text-[#635E56] dark:text-[#968E82]">Heavy Letter Depth (Tafkheem)</span>
                  <span>{telemetry?.tafkheemPct !== null && telemetry?.tafkheemPct !== undefined ? `${telemetry.tafkheemPct}%` : '—'}</span>
                </div>
                <div className="h-[3px] bg-[#DCD6C8] dark:bg-[#2B2824] relative">
                  <div className="absolute top-0 bottom-0 left-[40%] w-px bg-[#181715]/40 dark:bg-[#EDE8DE]/40" />
                  <div
                    className="h-full bg-[#3B5278] transition-all duration-150"
                    style={{ width: `${telemetry?.tafkheemPct ?? 0}%` }}
                  />
                </div>
              </div>

              {/* 6-Segment Madd Beat Bar */}
              <div className="space-y-1">
                <div className="flex justify-between font-mono text-[11px] tabular-nums">
                  <span className="text-[#635E56] dark:text-[#968E82]">Madd Hold Duration</span>
                  <span className="text-[#B57C24]">
                    {telemetry?.maddBeats !== null && telemetry?.maddBeats !== undefined
                      ? `${telemetry.maddBeats.toFixed(1)} beats`
                      : '—'}
                  </span>
                </div>
                <div className="grid grid-cols-6 gap-1">
                  {[1, 2, 3, 4, 5, 6].map((beat) => (
                    <div
                      key={beat}
                      className={cn(
                        'h-1.5 transition-colors',
                        maddBeatsRounded >= beat - 0.3
                          ? 'bg-[#B57C24]'
                          : 'bg-[#DCD6C8] dark:bg-[#2B2824]'
                      )}
                    />
                  ))}
                </div>
              </div>

              {/* Consonant Clarity */}
              <div className="space-y-1">
                <div className="flex justify-between font-mono text-[11px] tabular-nums">
                  <span className="text-[#635E56] dark:text-[#968E82]">Consonant Clarity</span>
                  <span>
                    {telemetry?.consonantClarityPct !== null &&
                    telemetry?.consonantClarityPct !== undefined
                      ? `${telemetry.consonantClarityPct}%`
                      : '—'}
                  </span>
                </div>
                <div className="h-[3px] bg-[#DCD6C8] dark:bg-[#2B2824]">
                  <div
                    className="h-full bg-[#236B4E] transition-all duration-150"
                    style={{ width: `${telemetry?.consonantClarityPct ?? 0}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Active Rule Coaching Box */}
            <div className="p-3.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#B57C24]">
                  Active Rule Coaching
                </span>
                {telemetry?.activeRule && (
                  <Link
                    href={`/tajweed-atlas#${telemetry.activeRule.kind}`}
                    className="font-mono text-[10px] text-[#236B4E] hover:underline"
                  >
                    Atlas →
                  </Link>
                )}
              </div>
              <p className="text-xs text-[#181715] dark:text-[#EDE8DE] leading-relaxed">
                {telemetry?.coachingMessage ??
                  'Press Recite (R) to receive real-time Makhraj and Tajweed duration coaching.'}
              </p>
            </div>

            {/* Human-Readable Word-Grouped Heard Transcript */}
            {(settledText || tailText || liveWordCount > 0 || isFinalTake) && (
              <div className="p-3.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] space-y-2">
                <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
                  <span>Heard · {isFinalTake ? 'Final' : 'Live'}</span>
                  {userAudioUrl && <span>Tap word to replay</span>}
                </div>
                <div dir="rtl" lang="ar" className="font-quran text-xl leading-[2.2] text-right flex flex-wrap justify-start gap-x-1.5 gap-y-1">
                  {(() => {
                    const gradedList = compositeScores.filter((s) => s.status !== 'ungraded');
                    const visibleCount = isFinalTake
                      ? Math.max(gradedList.length, liveWordCount, settledWordCount)
                      : Math.max(liveWordCount, settledWordCount);
                    const visibleWords = ayahWords.slice(0, Math.min(ayahWords.length, visibleCount));
                    if (visibleWords.length === 0) {
                      return (
                        <span className="text-sm font-sans text-[#635E56]">
                          {isListening ? 'Listening…' : 'Ready — press Recite (R) to begin'}
                        </span>
                      );
                    }
                    return visibleWords.map((w, wi) => {
                      const comp = scoreByWord.get(wi);
                      const tone =
                        comp?.status === 'missed'
                          ? 'text-[#A8382B]'
                          : comp?.status === 'needs_polish'
                          ? 'text-[#B57C24]'
                          : comp?.status === 'mastered'
                          ? 'text-[#236B4E]'
                          : 'text-[#181715] dark:text-[#EDE8DE]';
                      return (
                        <React.Fragment key={wi}>
                          <button
                            type="button"
                            onClick={() => handleWordButtonClick(wi, false, w, null)}
                            className={cn('hover:underline cursor-pointer', tone)}
                          >
                            {w}
                          </button>
                          {wi < visibleWords.length - 1 && (
                            <span className="text-[#635E56] dark:text-[#968E82]">·</span>
                          )}
                        </React.Fragment>
                      );
                    });
                  })()}
                </div>

                {!formantData && (settledText || tailText) && (
                  <details className="pt-1 border-t border-[#DCD6C8] dark:border-[#2B2824]">
                    <summary className="cursor-pointer font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82] select-none">
                      Phoneme Stream
                    </summary>
                    <p className="font-mono text-xs text-[#635E56] dark:text-[#968E82] pt-1.5 break-words" dir="rtl">
                      <span>{settledText}</span>
                      {tailText && <span className="opacity-50">{tailText}</span>}
                    </p>
                  </details>
                )}
              </div>
            )}

            {noCalibrationNote && (
              <p className="text-xs text-[#635E56] dark:text-[#968E82]">
                Calibrated feedback unavailable for this model build; showing decoded output.
              </p>
            )}

            {formantData && formantData.f1MeanHz !== null && (
              <details className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] p-3.5 rounded-[2px]">
                <summary className="cursor-pointer font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82] flex items-center justify-between gap-2 select-none">
                  <span>Acoustic Details (F₁/F₂ · Cavity DSP)</span>
                  <span className="text-[#B57C24]">
                    {formantData.tafkheemIndexPct !== null
                      ? `Depth ${formantData.tafkheemIndexPct}%`
                      : 'Expand'}
                  </span>
                </summary>
                <div className="pt-3 mt-2 border-t border-[#DCD6C8] dark:border-[#2B2824] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[#635E56] dark:text-[#968E82]">
                      {formantData.tafkheemLabel}
                    </span>
                    <span
                      className={cn(
                        'font-mono text-[10px] uppercase tracking-wider px-1.5 py-0.5 border rounded-[2px]',
                        formantData.source === 'praat-dsp'
                          ? 'border-[#236B4E] text-[#236B4E]'
                          : 'border-[#B57C24] text-[#B57C24]'
                      )}
                    >
                      {formantData.source === 'praat-dsp' ? 'Praat DSP' : 'On-Device LPC'}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 font-mono text-xs tabular-nums">
                    <div>
                      <div className="text-[9px] text-[#635E56] dark:text-[#968E82]">F1 MEAN</div>
                      <div className="font-semibold">{formantData.f1MeanHz} Hz</div>
                    </div>
                    <div>
                      <div className="text-[9px] text-[#635E56] dark:text-[#968E82]">F2 MEAN</div>
                      <div className="font-semibold">{formantData.f2MeanHz ?? '—'} Hz</div>
                    </div>
                    <div>
                      <div className="text-[9px] text-[#635E56] dark:text-[#968E82]">F2 − F1</div>
                      <div className="font-semibold text-[#B57C24]">
                        {formantData.f2MinusF1Hz !== null ? `${formantData.f2MinusF1Hz} Hz` : '—'}
                      </div>
                    </div>
                  </div>
                  {(settledText || tailText) && (
                    <details className="pt-2 border-t border-[#DCD6C8] dark:border-[#2B2824]">
                      <summary className="cursor-pointer font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82] select-none">
                        Phoneme Stream
                      </summary>
                      <p className="font-mono text-xs text-[#635E56] dark:text-[#968E82] pt-1.5 break-words" dir="rtl">
                        <span>{settledText}</span>
                        {tailText && <span className="opacity-50">{tailText}</span>}
                      </p>
                    </details>
                  )}
                </div>
              </details>
            )}

            {/* End-of-Ayah Take Summary */}
            {engineResult && (
              <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] p-4 space-y-3">
                <div className="flex items-baseline justify-between border-b border-[#DCD6C8] dark:border-[#2B2824] pb-2">
                  <span className="font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
                    Take Summary
                  </span>
                  <span
                    className={cn(
                      'font-mono tabular-nums text-base font-semibold',
                      (sessionAccuracy ?? 100) >= 88 ? 'text-[#236B4E]' : 'text-[#B57C24]'
                    )}
                  >
                    {sessionAccuracy !== null ? `${sessionAccuracy}%` : '—'}
                  </span>
                </div>

                {flaggedComposite.length === 0 ? (
                  <p className="text-xs text-[#236B4E]">All words verified cleanly.</p>
                ) : (
                  <div className="divide-y divide-[#DCD6C8] dark:divide-[#2B2824]">
                    {flaggedComposite.map((fc) => (
                      <div key={fc.wordIndex} className="py-1.5 flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono tabular-nums text-[#635E56] dark:text-[#968E82]">
                          W{String(fc.wordIndex + 1).padStart(2, '0')}
                        </span>
                        <span className="text-[#B57C24] truncate flex-1">{fc.reasons[0]}</span>
                        <span className="font-mono tabular-nums">{fc.score}%</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Post-Take Word Duration Comparison Bars (Qari vs. Your Duration) */}
                {isFinalTake && wordTimings.length > 0 && (
                  <details className="pt-2 border-t border-[#DCD6C8] dark:border-[#2B2824]">
                    <summary className="cursor-pointer font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82] select-none">
                      Word Duration Comparison (Qari vs. You)
                    </summary>
                    <div className="pt-2 space-y-2">
                      {buildWordDurationComparisons(
                        estimatedWordTimings,
                        wordTimings,
                        compositeScores
                      )
                        .filter((row) => row.status !== 'ungraded')
                        .map((row) => {
                          const maxSec = Math.max(
                            0.5,
                            row.qariDurationSec,
                            row.userDurationSec ?? 0
                          );
                          const qariPct = Math.round((row.qariDurationSec / maxSec) * 100);
                          const userPct =
                            row.userDurationSec !== null
                              ? Math.round((row.userDurationSec / maxSec) * 100)
                              : 0;
                          return (
                            <div key={row.wordIndex} className="space-y-1 text-[11px]">
                              <div className="flex items-center justify-between gap-2 font-mono tabular-nums">
                                <span dir="rtl" className="font-quran text-base">
                                  {row.word}
                                </span>
                                <span className="text-[#635E56] dark:text-[#968E82]">
                                  Qari {row.qariDurationSec.toFixed(1)}s · You{' '}
                                  {row.userDurationSec !== null
                                    ? `${row.userDurationSec.toFixed(1)}s`
                                    : '—'}
                                  {row.score !== null ? ` · ${row.score}%` : ''}
                                </span>
                              </div>
                              <div className="space-y-0.5">
                                <div className="h-1 bg-[#DCD6C8] dark:bg-[#2B2824] rounded-[1px] overflow-hidden">
                                  <div
                                    className="h-full bg-[#B57C24]"
                                    style={{ width: `${qariPct}%` }}
                                  />
                                </div>
                                <div className="h-1 bg-[#DCD6C8] dark:bg-[#2B2824] rounded-[1px] overflow-hidden">
                                  <div
                                    className="h-full bg-[#236B4E]"
                                    style={{ width: `${userPct}%` }}
                                  />
                                </div>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </details>
                )}

                {isFinalTake && postTakeReport && (
                  <PostTakePronunciationBreakdown report={postTakeReport} />
                )}

                {takeMistakeSnippets.length > 0 && (
                  <div className="pt-2 space-y-1.5 border-t border-[#DCD6C8] dark:border-[#2B2824]">
                    <div className="font-mono text-[10px] uppercase tracking-widest text-[#A8382B]">
                      2-Second Mistake Audio Replay
                    </div>
                    <MistakeSnippetCompareList
                      snippets={takeMistakeSnippets}
                      reciterSubfolder={selectedReciter.baseUrl.replace('https://everyayah.com/data/', '')}
                      compact
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#DCD6C8] dark:border-[#2B2824]">
                  <button
                    type="button"
                    onClick={() => {
                      const lines = [
                        `Tajweed Studio — Ustadh Recitation Summary`,
                        `Verse: Surah ${surahNumber}, Ayah ${ayahNumber} (${selectedReciter.name})`,
                        `Accuracy Score: ${sessionAccuracy !== null ? `${sessionAccuracy}%` : 'N/A'}`,
                        `Telemetry: Ghunnah ${telemetry?.ghunnahPct ?? '—'}% · Tafkheem ${
                          telemetry?.tafkheemPct ?? '—'
                        }% · Madd ${maddBeatsRounded.toFixed(1)}b · Clarity ${
                          telemetry?.consonantClarityPct ?? '—'
                        }%`,
                        flaggedComposite.length === 0
                          ? `Flagged Words: None (All words verified)`
                          : `Flagged Words:\n${flaggedComposite
                              .map(
                                (fc) =>
                                  `- W${String(fc.wordIndex + 1).padStart(2, '0')} (${fc.score}%): ${fc.reasons.join('; ')}`
                              )
                              .join('\n')}`,
                      ];
                      navigator.clipboard?.writeText(lines.join('\n')).then(() => {
                        setCopiedReport(true);
                        setTimeout(() => setCopiedReport(false), 2000);
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-[#DCD6C8] dark:border-[#2B2824] text-[11px] font-medium rounded-[2px] cursor-pointer hover:border-[#236B4E]"
                  >
                    {copiedReport ? (
                      <>
                        <Check className="w-3 h-3 text-[#236B4E]" strokeWidth={1.5} />
                        <span className="text-[#236B4E]">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" strokeWidth={1.5} />
                        <span>Copy Report for Ustadh</span>
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-2 ml-auto">
                    <button
                      type="button"
                      onClick={() => startTake()}
                      className="px-3 py-1.5 border border-[#DCD6C8] dark:border-[#2B2824] text-xs font-medium rounded-[2px] cursor-pointer"
                    >
                      Retry
                    </button>
                    {onNavigateAyah && (!totalAyahs || ayahNumber < totalAyahs) && (
                      <button
                        type="button"
                        onClick={() => onNavigateAyah(ayahNumber + 1)}
                        className="px-3 py-1.5 bg-[#236B4E] text-[#F6F3EC] text-xs font-medium rounded-[2px] cursor-pointer"
                      >
                        Next Ayah →
                      </button>
                    )}
                  </div>
                </div>

                <p className="text-[10px] text-[#635E56] dark:text-[#968E82]">
                  Automatic tajweed feedback can be wrong. It does not replace a qualified teacher.
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="p-5 space-y-3 flex-1">
            {pitchServerOffline && (
              <div className="p-3 border border-[#B57C24] bg-[#F6F3EC] dark:bg-[#121110] font-mono text-[11px] text-[#B57C24]">
                Praat pitch backend offline ({DSP_URL})
              </div>
            )}
            {pitchError && <p className="text-xs text-[#A8382B]">{pitchError}</p>}
            {pitchData ? (
              <PitchContourChart data={pitchData} reciterName={selectedReciter.name} />
            ) : (
              !pitchServerOffline && (
                <p className="text-xs text-[#635E56] dark:text-[#968E82] py-8 text-center">
                  {userAudioBlob
                    ? 'Click Compare Pitch to plot your melody contour against the reference reciter.'
                    : 'Record an ayah first, then click Compare Pitch to inspect melody and pacing.'}
                </p>
              )
            )}
          </div>
        )}
      </aside>

      <audio ref={refAudioElRef} src={referenceAudioUrl} preload="none" className="hidden" />
      <audio ref={userAudioElRef} src={userAudioUrl ?? undefined} preload="none" className="hidden" />

      {/* Tarteel-Style Floating Center Mic Dock */}
      <div
        dir="ltr"
        className="fixed bottom-[calc(3.75rem+env(safe-area-inset-bottom))] md:bottom-5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 border border-[#181715] dark:border-[#EDE8DE] bg-[#F6F3EC] dark:bg-[#121110] p-1 rounded-[2px]"
      >
        <button
          type="button"
          onClick={() => (isListening ? stopTake() : startTake())}
          disabled={isModelLoading}
          className={cn(
            'min-h-[52px] inline-flex items-center justify-center gap-2 px-5 py-2.5 font-mono text-xs uppercase tracking-wider font-semibold rounded-[2px] cursor-pointer transition-colors disabled:opacity-40 whitespace-nowrap',
            isListening
              ? 'bg-[#A8382B] text-[#F6F3EC]'
              : 'bg-[#236B4E] text-[#F6F3EC]'
          )}
        >
          {isModelLoading ? (
            <Loader2 className="w-4 h-4 animate-spin pointer-events-none" />
          ) : isListening ? (
            <Square className="w-4 h-4 pointer-events-none" fill="currentColor" />
          ) : (
            <Mic className="w-4 h-4 pointer-events-none" strokeWidth={1.5} />
          )}
          <span>{isListening ? 'Stop Reciting' : 'Recite Live (R)'}</span>
        </button>

        <button
          type="button"
          onClick={handlePlayReference}
          disabled={isListening}
          aria-label="Hear Reference Qari"
          className="min-h-[52px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] font-mono text-[11px] uppercase tracking-wider rounded-[2px] cursor-pointer disabled:opacity-40 whitespace-nowrap"
        >
          {isPlayingRef ? (
            <Square className="w-3.5 h-3.5 text-[#B57C24] fill-current" />
          ) : (
            <Play className="w-3.5 h-3.5 text-[#B57C24]" strokeWidth={1.5} />
          )}
          <span className="hidden sm:inline">{isPlayingRef ? 'Stop Qari' : 'Hear Qari'}</span>
        </button>
      </div>
    </div>
  );
}
