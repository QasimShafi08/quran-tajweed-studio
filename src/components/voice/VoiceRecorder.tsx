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
} from 'lucide-react';
import { getTajweedClient, getTajweedModel, prefetchTajweedModel } from '@/lib/quranlab/client';
import { runFeedbackEngine, type EngineResult } from '@/lib/feedback/engine';
import {
  analyzeAyahTajweed,
  extract20msFrameTelemetry,
  computeCompositeWordScore,
  type DetectedTajweedRule,
  type TajweedRuleFamily,
  type FrameTelemetry,
  type TelemetryEmaState,
  type CompositeWordScore,
} from '@/lib/tajweedRules';
import type { TajweedModel, TajweedSession, TajweedClip, TajweedWord } from '@quran-lab/tajweedformer';
import { cn } from '@/lib/utils';
import { PitchContourChart, type PitchComparisonData } from './PitchContourChart';

interface VoiceRecorderProps {
  surahNumber: number;
  ayahNumber: number;
  totalAyahs?: number;
  ayahText: string;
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
    ghunnah: 'GHUNNAH',
    iqlab: 'IQLAB',
    idgham_ghunnah: 'IDGHAM',
    idgham_bila_ghunnah: 'IDGHAM',
    ikhfa: 'IKHFA',
    izhar: 'IZHAR',
    qalqalah: 'QALQALAH',
    tafkheem: 'TAFKHEEM',
    madd_tabii: 'MADD',
    madd_farai: 'MADD',
  };
  const base = shortKind[rule.kind] ?? rule.nameEn.toUpperCase();
  if (rule.targetBeats !== null) {
    return `${base} · ${rule.targetBeats >= 4 ? '4B' : `${rule.targetBeats}B`}`;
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
  masterAudioUrl,
  onNavigateAyah,
}: VoiceRecorderProps) {
  const [isListening, setIsListening] = useState(false);
  const [isModelLoading, setIsModelLoading] = useState(false);
  const [modelReady, setModelReady] = useState(false);
  const [sdkError, setSdkError] = useState<string | null>(null);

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
  const [inspectedRuleWordIdx, setInspectedRuleWordIdx] = useState<number | null>(null);
  const [telemetry, setTelemetry] = useState<FrameTelemetry | null>(null);
  const [compositeScores, setCompositeScores] = useState<CompositeWordScore[]>([]);

  // Segmented Hifz mode + Auto-Shadow + Peek-on-Tap
  const [hifzMode, setHifzMode] = useState<'full' | 'harakat' | 'words'>('full');
  const hideHarakat = hifzMode === 'harakat';
  const hideWords = hifzMode === 'words';
  const [peekWordIdx, setPeekWordIdx] = useState<number | null>(null);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [autoShadowMode, setAutoShadowMode] = useState(false);

  // Mastery persistence
  const [masteryRecords, setMasteryRecords] = useState<AyahMasteryRecord[]>([]);

  // Calibrated feedback engine output
  const [engineResult, setEngineResult] = useState<EngineResult | null>(null);
  const [noCalibrationNote, setNoCalibrationNote] = useState(false);
  const [sampleClips, setSampleClips] = useState<readonly TajweedClip[]>([]);

  // Master reciter imitation & pitch contour overlay
  const [selectedReciterId, setSelectedReciterId] = useState<string>('husary');
  const [userAudioBlob, setUserAudioBlob] = useState<Blob | null>(null);
  const [userAudioUrl, setUserAudioUrl] = useState<string | null>(null);
  const [isComparingPitch, setIsComparingPitch] = useState(false);
  const [pitchData, setPitchData] = useState<PitchComparisonData | null>(null);
  const [pitchServerOffline, setPitchServerOffline] = useState(false);
  const [pitchError, setPitchError] = useState<string | null>(null);
  const [isPlayingRef, setIsPlayingRef] = useState(false);
  const [refAudioError, setRefAudioError] = useState<string | null>(null);

  // A/B Loop ear training state
  const [abLoopActive, setAbLoopActive] = useState(false);
  const [abPhase, setAbPhase] = useState<'idle' | 'reference' | 'user'>('idle');

  // Rail sub-view tab
  const [railTab, setRailTab] = useState<'telemetry' | 'pitch'>('telemetry');

  const sessionRef = useRef<TajweedSession | null>(null);
  const modelRef = useRef<TajweedModel | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<BlobPart[]>([]);
  const refAudioElRef = useRef<HTMLAudioElement | null>(null);
  const userAudioElRef = useRef<HTMLAudioElement | null>(null);
  const abLoopActiveRef = useRef(false);
  const autoShadowRef = useRef(false);
  const sliceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const peekTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const emaRef = useRef<TelemetryEmaState>({ ghunnah: null, tafkheem: null });
  const wordTelemetrySnapshotsRef = useRef<Map<number, FrameTelemetry>>(new Map());

  autoShadowRef.current = autoShadowMode;

  const selectedReciter =
    REFERENCE_RECITERS.find((r) => r.id === selectedReciterId) ?? REFERENCE_RECITERS[0];
  const referenceAudioUrl =
    buildReferenceUrl(selectedReciter.baseUrl, surahNumber, ayahNumber) || masterAudioUrl;

  const ayahWords = useMemo(
    () => (ayahText.trim() ? ayahText.trim().split(/\s+/) : []),
    [ayahText]
  );

  const ayahAnalysis = useMemo(() => analyzeAyahTajweed(ayahWords), [ayahWords]);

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
    prefetchTajweedModel()
      .then(() => getTajweedModel())
      .then((m) => {
        if (!mounted) return;
        modelRef.current = m;
        setSampleClips(m.sampleClips);
        setModelReady(true);
      })
      .catch((err) => {
        if (!mounted) return;
        setSdkError(err?.message ?? 'Failed to initialize TajweedFormer model.');
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    saveJsonStorage(SHOW_RULES_STORAGE_KEY, showTajweedRules);
  }, [showTajweedRules]);

  useEffect(() => {
    return () => {
      abLoopActiveRef.current = false;
      if (sliceTimerRef.current) clearTimeout(sliceTimerRef.current);
      if (peekTimerRef.current) clearTimeout(peekTimerRef.current);
      refAudioElRef.current?.pause();
      userAudioElRef.current?.pause();
      if (userAudioUrl) URL.revokeObjectURL(userAudioUrl);
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    stopAbLoop();
    setIsPlayingRef(false);
    setRefAudioError(null);
    setPitchData(null);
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
    setInspectedRuleWordIdx(null);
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

  function stopMediaRecorder() {
    const mr = mediaRecorderRef.current;
    if (mr && mr.state !== 'inactive') {
      try {
        mr.stop();
      } catch {
        // ignore
      }
    }
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    mediaStreamRef.current = null;
  }

  async function startMediaRecorder() {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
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
        stream.getTracks().forEach((t) => t.stop());
      };
      mediaRecorderRef.current = mr;
      mr.start();
    } catch {
      // Non-fatal
    }
  }

  async function ensureModel(): Promise<TajweedModel> {
    if (modelRef.current) return modelRef.current;
    setIsModelLoading(true);
    try {
      const m = await getTajweedModel();
      modelRef.current = m;
      setSampleClips(m.sampleClips);
      setModelReady(true);
      return m;
    } finally {
      setIsModelLoading(false);
    }
  }

  const startTake = useCallback(
    async (fromClip?: TajweedClip) => {
      stopAbLoop();
      if (refAudioElRef.current) {
        refAudioElRef.current.pause();
        setIsPlayingRef(false);
      }
      setRefAudioError(null);
      setSdkError(null);
      setEngineResult(null);
      setCompositeScores([]);
      setNoCalibrationNote(false);
      setSettledText('');
      setTailText('');
      setIsFinalTake(false);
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
          await startMediaRecorder();
        }

        const session = await model.listen({
          ...(fromClip ? { from: fromClip, pace: 'realTime' as const } : { endOnSilenceMs: 1500 }),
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
        setIsListening(true);

        let finalSettledWordsCount = 0;

        for await (const chunk of session.chunks) {
          const tokens = chunk.decoded.tokens;
          const settledCount = chunk.decoded.settled;
          const decodedWords = chunk.decoded.words ?? [];

          setLiveWordCount(decodedWords.length);
          setWordTimings(decodedWords);

          const activeWordIdx = Math.max(0, Math.min(ayahWords.length - 1, decodedWords.length - 1));
          const activeRules = ayahAnalysis.words[activeWordIdx]?.rules ?? [];
          const snap = extract20msFrameTelemetry(chunk, activeRules, emaRef.current);
          emaRef.current = snap.ema;
          setTelemetry(snap);
          if (ayahWords.length > 0) {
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

          if (chunk.decoded.isFinal) {
            setIsFinalTake(true);
            break;
          }
        }

        const heads = await session.finish();
        stopMediaRecorder();
        sessionRef.current = null;
        setIsListening(false);
        setIsFinalTake(true);

        if (!model.calibration) {
          setNoCalibrationNote(true);
          return;
        }

        if (model.reference) {
          const logProbs = heads.get('log_probs');
          const inter1 = heads.get('inter1_log_probs');
          const timing = heads.get('timing_log_probs');
          const qal = heads.get('attr_qalqalah');
          const gem = heads.get('gem');

          if (logProbs && inter1 && timing) {
            const refUnits = await model.reference.units(surahNumber, ayahNumber);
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

            const wordCount = Math.max(ayahWords.length, result.words.length);
            const scores: CompositeWordScore[] = [];
            for (let wi = 0; wi < wordCount; wi++) {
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
                  rules: ayahAnalysis.words[wi]?.rules ?? [],
                  phonemeSettled: wi < finalSettledWordsCount || true,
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

            const avgAccuracy =
              scores.length > 0
                ? Math.round(scores.reduce((acc, s) => acc + s.score, 0) / scores.length)
                : 100;
            const flaggedWordsCount = scores.filter((s) => s.status !== 'mastered').length;

            recordMastery(surahNumber, ayahNumber, avgAccuracy, flaggedWordsCount);

            session.reportRecited(surahNumber, ayahNumber, ayahNumber, {
              outcome:
                flaggedWordsCount === 0
                  ? { correct: true }
                  : { correct: false, mistakes: flaggedWordsCount },
            });

            if (
              autoShadowRef.current &&
              flaggedWordsCount === 0 &&
              onNavigateAyah &&
              (!totalAyahs || ayahNumber < totalAyahs)
            ) {
              setTimeout(() => {
                onNavigateAyah(ayahNumber + 1);
              }, 900);
            }
          }
        }
      } catch (err: any) {
        stopMediaRecorder();
        sessionRef.current = null;
        setIsListening(false);
        setSdkError(err?.fix ? `${err.message} (${err.fix})` : err?.message ?? 'Recitation error.');
      }
    },
    [ayahAnalysis.words, ayahNumber, ayahWords.length, onNavigateAyah, recordMastery, surahNumber, totalAyahs]
  );

  const stopTake = useCallback(async () => {
    stopMediaRecorder();
    if (!sessionRef.current) return;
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
      const refResp = await fetch(referenceAudioUrl);
      if (!refResp.ok) throw new Error(`Reference audio unavailable (${refResp.status})`);
      const refBlob = await refResp.blob();

      const formData = new FormData();
      formData.append('user_audio', userAudioBlob, 'user_recording.webm');
      formData.append('ref_audio', refBlob, `${selectedReciter.id}_${surahNumber}_${ayahNumber}.mp3`);

      let res: Response;
      try {
        res = await fetch(`${DSP_URL}/compare-pitch`, {
          method: 'POST',
          body: formData,
        });
      } catch {
        setPitchServerOffline(true);
        return;
      }

      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(text || `Pitch server returned ${res.status}`);
      }

      const json = (await res.json()) as PitchComparisonData;
      setPitchData(json);
    } catch (err: any) {
      setPitchError(err?.message ?? 'Failed to compare pitch.');
    } finally {
      setIsComparingPitch(false);
    }
  }

  const handlePlayReference = useCallback(() => {
    stopAbLoop();
    setRefAudioError(null);
    const refEl = refAudioElRef.current;
    if (!refEl) return;
    if (isPlayingRef) {
      refEl.pause();
      setIsPlayingRef(false);
    } else {
      refEl.currentTime = 0;
      refEl.onended = () => {
        setIsPlayingRef(false);
        if (autoShadowRef.current) startTake();
      };
      refEl.onerror = () => {
        setIsPlayingRef(false);
        setRefAudioError('Reference audio unavailable for this ayah.');
      };
      refEl
        .play()
        .then(() => setIsPlayingRef(true))
        .catch(() => {
          setIsPlayingRef(false);
          setRefAudioError('Could not start reference playback.');
        });
    }
  }, [isPlayingRef, startTake]);

  function handleWordButtonClick(wordIdx: number, isMasked: boolean) {
    if (isMasked) {
      if (peekTimerRef.current) clearTimeout(peekTimerRef.current);
      setPeekWordIdx(wordIdx);
      setHintsUsed((h) => h + 1);
      peekTimerRef.current = setTimeout(() => setPeekWordIdx(null), 1500);
      return;
    }

    if (isListening || !userAudioUrl) return;
    const timing = wordTimings[wordIdx];
    const audioEl = userAudioElRef.current;
    if (!timing || !audioEl) return;

    stopAbLoop();
    if (sliceTimerRef.current) clearTimeout(sliceTimerRef.current);

    const startSec = Math.max(0, timing.firstMs / 1000);
    const durationMs = Math.max(180, timing.lastMs - timing.firstMs + 80);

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
      setIsPlayingRef(false);
      setRefAudioError(null);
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
    if (compositeScores.length === 0) return null;
    return Math.round(compositeScores.reduce((sum, s) => sum + s.score, 0) / compositeScores.length);
  }, [compositeScores]);

  const maddBeatsRounded = telemetry?.maddBeats ?? 0;
  const flaggedComposite = compositeScores.filter((c) => c.reasons.length > 0);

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
          </div>

          {/* Reference Reciter Selector */}
          <select
            value={selectedReciterId}
            onChange={(e) => setSelectedReciterId(e.target.value)}
            aria-label="Master Reference Reciter"
            className="bg-[#F6F3EC] dark:bg-[#121110] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] px-2.5 py-1 font-mono text-[11px] text-[#181715] dark:text-[#EDE8DE] focus:outline-none focus:border-[#B57C24] cursor-pointer"
          >
            {REFERENCE_RECITERS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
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
              <span>Show Tajweed Rules</span>
            </label>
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

        {/* Centerpiece Ayah Canvas */}
        <div className="flex-1 p-6 sm:p-10 flex flex-col justify-center">
          {ayahWords.length > 0 ? (
            <div
              className="flex flex-wrap justify-center items-start gap-x-4 gap-y-5"
              dir="rtl"
              lang="ar"
            >
              {ayahWords.map((rawWord, idx) => {
                const displayWord = hideHarakat ? stripHarakat(rawWord) : rawWord;
                const isActiveLive = isListening && idx === liveWordCount - 1;
                const isSettled = idx < settledWordCount || isFinalTake;
                const composite = scoreByWord.get(idx);
                const isMissed = isFinalTake && composite?.status === 'missed';
                const isPolish = isFinalTake && composite?.status === 'needs_polish';
                const isMasked =
                  hideWords && idx >= liveWordCount && !isFinalTake && peekWordIdx !== idx;
                const canReplaySlice = !isListening && !!userAudioUrl && !!wordTimings[idx];
                const isPlayingThisSlice = activeSliceIdx === idx;

                const wordRules = ayahAnalysis.words[idx]?.rules ?? [];
                const displayedRule =
                  activeRuleFilter === 'all'
                    ? wordRules[0] ?? null
                    : wordRules.find((r) => r.family === activeRuleFilter) ?? null;
                const isDimmed =
                  showTajweedRules && activeRuleFilter !== 'all' && !displayedRule;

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
                      type="button"
                      disabled={!canReplaySlice && !isMasked}
                      onClick={() => handleWordButtonClick(idx, isMasked)}
                      title={
                        isMasked
                          ? 'Tap to peek for 1.5s'
                          : canReplaySlice
                          ? 'Tap to replay your recorded word slice'
                          : undefined
                      }
                      className={cn(
                        'font-quran text-3xl sm:text-4xl leading-[2.35] px-1 transition-colors border-b-2',
                        canReplaySlice || isMasked ? 'cursor-pointer' : 'cursor-default',
                        isMasked && 'blur-sm opacity-30 select-none',
                        isPlayingThisSlice
                          ? 'border-[#B57C24] text-[#B57C24]'
                          : isActiveLive
                          ? 'border-[#B57C24] text-[#181715] dark:text-[#EDE8DE]'
                          : isMissed
                          ? 'border-[#A8382B] text-[#A8382B]'
                          : isPolish
                          ? 'border-[#B57C24] text-[#B57C24]'
                          : isSettled && (isListening || isFinalTake)
                          ? 'border-[#236B4E] text-[#236B4E]'
                          : 'border-transparent text-[#181715] dark:text-[#EDE8DE]'
                      )}
                    >
                      {displayWord}
                    </button>

                    {showTajweedRules && displayedRule && (
                      <div dir="ltr" className="relative">
                        <button
                          type="button"
                          onClick={() =>
                            setInspectedRuleWordIdx((cur) => (cur === idx ? null : idx))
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

                        {inspectedRuleWordIdx === idx && (
                          <div
                            dir="ltr"
                            role="dialog"
                            aria-label="Rule details"
                            className="absolute z-30 left-1/2 -translate-x-1/2 top-full mt-1.5 w-60 p-3 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] text-left rounded-[2px] space-y-2"
                          >
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-xs font-semibold text-[#181715] dark:text-[#EDE8DE]">
                                {displayedRule.nameEn}
                              </span>
                              <span
                                className="font-quran text-base text-[#B57C24]"
                                dir="rtl"
                                lang="ar"
                              >
                                {displayedRule.nameAr}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#635E56] dark:text-[#968E82] leading-relaxed">
                              {displayedRule.cue}
                            </p>
                            <div className="flex items-center justify-between pt-1.5 border-t border-[#DCD6C8] dark:border-[#2B2824]">
                              {canReplaySlice && (
                                <button
                                  type="button"
                                  onClick={() => handleWordButtonClick(idx, false)}
                                  className="font-mono text-[10px] uppercase tracking-wider text-[#B57C24] hover:underline cursor-pointer"
                                >
                                  Replay Slice
                                </button>
                              )}
                              <Link
                                href={`/tajweed-atlas#${displayedRule.kind}`}
                                className="font-mono text-[10px] uppercase tracking-wider text-[#236B4E] hover:underline ml-auto"
                              >
                                Atlas →
                              </Link>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-center text-[#635E56] dark:text-[#968E82]">
              Select a surah and ayah to begin recitation practice.
            </p>
          )}

          {!isListening && userAudioUrl && wordTimings.length > 0 && ayahWords.length > 0 && (
            <p className="text-center font-mono text-[10px] text-[#635E56] dark:text-[#968E82] mt-6">
              Tap any word to replay your audio slice
              {hintsUsed > 0 ? ` · ${hintsUsed} hint${hintsUsed === 1 ? '' : 's'} used` : ''}
            </p>
          )}
        </div>

        {(sdkError || refAudioError) && (
          <div className="px-5 py-3 bg-[#EFECE3] dark:bg-[#1A1816] flex items-center gap-2 text-xs text-[#A8382B]">
            <AlertCircle className="w-4 h-4 shrink-0 pointer-events-none" strokeWidth={1.5} />
            <span>{sdkError || refAudioError}</span>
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
              {modelReady ? 'TajweedFormer V4' : 'Loading Model'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => (isListening ? stopTake() : startTake())}
              disabled={isModelLoading}
              aria-label={isListening ? 'Stop Reciting' : 'Start Reciting'}
              className={cn(
                'inline-flex items-center justify-center gap-2 px-3 py-2.5 border rounded-[2px] text-xs font-medium transition-colors cursor-pointer disabled:opacity-40',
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
                'inline-flex items-center justify-center gap-2 px-3 py-2.5 border rounded-[2px] text-xs font-medium transition-colors cursor-pointer disabled:opacity-40',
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
            {/* Live 20ms Telemetry Hair-Gauges */}
            <div className="space-y-3">
              <div className="font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
                20ms Acoustic Readout
              </div>

              {/* Ghunnah Resonance */}
              <div className="space-y-1">
                <div className="flex justify-between font-mono text-[11px] tabular-nums">
                  <span className="text-[#635E56] dark:text-[#968E82]">Ghunnah Resonance</span>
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

              {/* Tafkheem Elevation */}
              <div className="space-y-1">
                <div className="flex justify-between font-mono text-[11px] tabular-nums">
                  <span className="text-[#635E56] dark:text-[#968E82]">Tafkheem Elevation</span>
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

            {/* Decoded Phonemes */}
            {(settledText || tailText) && (
              <div className="p-3.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] space-y-1">
                <div className="font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
                  Heard · {isFinalTake ? 'Final' : 'Live'}
                </div>
                <p className="font-quran text-xl leading-[2.2] text-right" dir="rtl" lang="ar">
                  <span>{settledText}</span>
                  {tailText && <span className="opacity-50">{tailText}</span>}
                </p>
              </div>
            )}

            {noCalibrationNote && (
              <p className="text-xs text-[#635E56] dark:text-[#968E82]">
                Calibrated feedback unavailable for this model build; showing decoded output.
              </p>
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

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#DCD6C8] dark:border-[#2B2824]">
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
    </div>
  );
}
