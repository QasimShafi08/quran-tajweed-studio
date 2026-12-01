'use client';

import React, { Suspense, useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Play,
  Square,
  Mic,
  Repeat,
  Users,
  Activity,
  Volume2,
  Loader2,
  ShieldCheck,
  AlertCircle,
  AlertTriangle,
  X,
} from 'lucide-react';
import { unlockWebAudio, unlockAudioSync, formatMicErrorMessage } from '@/lib/audio/iosUnlock';
import { getFocusedVocalStream, createVocalFocusChain } from '@/lib/audio/micStreamManager';
import { DualTimingTracker } from '@/components/mushaf/DualTimingTracker';
import { estimateAyahWordTimings } from '@/lib/audio/ayahTimingEstimator';
import { fetchSurahList, fetchSurah } from '@/lib/api/quran';
import { RECITERS, type Surah, type Ayah, type Reciter } from '@/types/quran';
import { useQuranStore } from '@/store/quranStore';
import { useAudioStore } from '@/store/audioStore';
import { ReciterSelector } from '@/components/audio/ReciterSelector';
import { MaqamBadge } from '@/components/audio/MaqamBadge';
import {
  PitchContourChart,
  type PitchComparisonData,
  type PitchHoldZone,
  type PlainEnglishTelemetrySummary,
} from '@/components/voice/PitchContourChart';
import {
  extractPitchFromBlob,
  fetchAndExtractRefPitch,
  computePitchComparison,
  identifyMaqam,
  fetchOptionalPraatComparison,
  extractLPCFormantsFromBlob,
  fetchOptionalPraatAnalyze,
  matchVoiceToQaris,
  type PitchContourResult,
  type LocalPitchComparison,
  type FormantAnalysisResult,
  type QariVocalMatchResult,
} from '@/lib/audio/pitchEngine';
import { getTajweedClient, getTajweedModel, prefetchTajweedModel } from '@/lib/quranlab/client';
import { runFeedbackEngine, type EngineResult } from '@/lib/feedback/engine';
import {
  analyzeAyahTajweed,
  extract20msFrameTelemetry,
  computeCompositeWordScore,
  detectWaqfMarksInAyah,
  type FrameTelemetry,
  type TelemetryEmaState,
} from '@/lib/tajweedRules';
import { UstadhGuideBanner } from '@/components/ui/UstadhGuideBanner';
import { MaqamTeacherStudio } from '@/components/voice/MaqamTeacherStudio';
import { logVocalImitationTelemetry } from '@/lib/planner/studyPlannerEngine';

type TrainingStudioMode = 'imitate' | 'matcher' | 'maqam-teacher';

function TrainingGroundQuerySync({
  onSync,
}: {
  onSync: (mode: TrainingStudioMode) => void;
}) {
  const sp = useSearchParams();
  const tab = sp.get('tab');
  const onSyncRef = React.useRef(onSync);
  onSyncRef.current = onSync;

  useEffect(() => {
    if (tab === 'maqam-teacher' || tab === 'maqam') {
      onSyncRef.current('maqam-teacher');
    } else if (tab === 'matcher') {
      onSyncRef.current('matcher');
    } else if (tab === 'imitate' || tab === 'imitation') {
      onSyncRef.current('imitate');
    }
  }, [tab]);

  return null;
}

const STARTER_SURAHS: Surah[] = [
  { number: 1, name: 'سُورَةُ ٱلْفَاتِحَةِ', englishName: 'Al-Fatihah', englishNameTranslation: 'The Opening', numberOfAyahs: 7, revelationType: 'Meccan' },
  { number: 93, name: 'سُورَةُ الضُّحَىٰ', englishName: 'Ad-Duha', englishNameTranslation: 'The Morning Hours', numberOfAyahs: 11, revelationType: 'Meccan' },
  { number: 97, name: 'سُورَةُ الْقَدْرِ', englishName: 'Al-Qadr', englishNameTranslation: 'The Power', numberOfAyahs: 5, revelationType: 'Meccan' },
  { number: 105, name: 'سُورَةُ الْفِيلِ', englishName: 'Al-Fil', englishNameTranslation: 'The Elephant', numberOfAyahs: 5, revelationType: 'Meccan' },
  { number: 112, name: 'سُورَةُ الْإِخْلَاصِ', englishName: 'Al-Ikhlas', englishNameTranslation: 'The Sincerity', numberOfAyahs: 4, revelationType: 'Meccan' },
];

const FALLBACK_FATIHAAH: Ayah[] = [
  { number: 1, numberInSurah: 1, surah: 1, text: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', textUthmani: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', juz: 1, manzil: 1, page: 1, ruku: 1, hizbQuarter: 1, sajda: false },
  { number: 2, numberInSurah: 2, surah: 1, text: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ', textUthmani: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ', juz: 1, manzil: 1, page: 1, ruku: 1, hizbQuarter: 1, sajda: false },
  { number: 3, numberInSurah: 3, surah: 1, text: 'الرَّحْمَٰنِ الرَّحِيمِ', textUthmani: 'الرَّحْمَٰنِ الرَّحِيمِ', juz: 1, manzil: 1, page: 1, ruku: 1, hizbQuarter: 1, sajda: false },
  { number: 4, numberInSurah: 4, surah: 1, text: 'مَالِكِ يَوْمِ الدِّينِ', textUthmani: 'مَالِكِ يَوْمِ الدِّينِ', juz: 1, manzil: 1, page: 1, ruku: 1, hizbQuarter: 1, sajda: false },
  { number: 5, numberInSurah: 5, surah: 1, text: 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ', textUthmani: 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ', juz: 1, manzil: 1, page: 1, ruku: 1, hizbQuarter: 1, sajda: false },
  { number: 6, numberInSurah: 6, surah: 1, text: 'اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ', textUthmani: 'اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ', juz: 1, manzil: 1, page: 1, ruku: 1, hizbQuarter: 1, sajda: false },
  { number: 7, numberInSurah: 7, surah: 1, text: 'صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ', textUthmani: 'صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ', juz: 1, manzil: 1, page: 1, ruku: 1, hizbQuarter: 1, sajda: false },
];

const SITE_CLASS_LABELS: Record<string, string> = {
  vowel_sub: 'Vowel substitution',
  short_to_long: 'Short Harakah vowel stretched to sustain note',
  long_to_short: 'Long Madd cut short',
  vowel_del: 'Short vowel omitted',
  vowel_ins: 'Extra vowel added',
  cons_sub: 'Letter Makhraj shift',
  cons_del: 'Consonant dropped',
};

const TRAINING_RULE_HISTORY_KEY = 'quranlab_training_rule_history_v1';

interface LongitudinalRuleStat {
  attempts: number;
  avgAccuracy: number;
  lastScore: number;
}

type LongitudinalRuleStats = Record<'ghunnah' | 'madd' | 'tafkheem' | 'qalqalah' | 'vowels', LongitudinalRuleStat>;

const EMPTY_RULE_STATS: LongitudinalRuleStats = {
  ghunnah: { attempts: 0, avgAccuracy: 0, lastScore: 0 },
  madd: { attempts: 0, avgAccuracy: 0, lastScore: 0 },
  tafkheem: { attempts: 0, avgAccuracy: 0, lastScore: 0 },
  qalqalah: { attempts: 0, avgAccuracy: 0, lastScore: 0 },
  vowels: { attempts: 0, avgAccuracy: 0, lastScore: 0 },
};

const RULE_CATEGORY_LABELS: Array<{ key: keyof LongitudinalRuleStats; label: string }> = [
  { key: 'madd', label: 'Madd Durations' },
  { key: 'ghunnah', label: 'Ghunnah Resonance' },
  { key: 'tafkheem', label: 'Tafkheem / Heavy' },
  { key: 'qalqalah', label: 'Qalqalah Echo' },
  { key: 'vowels', label: 'Harakat / Short Vowels' },
];

interface TajweedGuardrailResult {
  tajweedIntegrityPct: number;
  flaggedWords: Array<{
    wordIndex: number;
    word: string;
    score: number;
    reasons: string[];
  }>;
  harakatTempoMsPerBeat: number | null;
}

function buildEveryAyahUrl(reciter: Reciter, surah: number, ayah: number): string {
  const s = String(surah).padStart(3, '0');
  const a = String(ayah).padStart(3, '0');
  return `${reciter.baseUrl}/${s}${a}.${reciter.fileExtension}`;
}

export default function TrainingGroundPage() {
  const { playback, updatePlayback } = useQuranStore();

  const [surahs, setSurahs] = useState<Surah[]>(STARTER_SURAHS);
  const [selectedSurah, setSelectedSurah] = useState<number>(1);
  const [ayahs, setAyahs] = useState<Ayah[]>(FALLBACK_FATIHAAH);
  const [selectedAyah, setSelectedAyah] = useState<number>(1);
  const [loopStartAyah, setLoopStartAyah] = useState<number>(1);
  const [loopEndAyah, setLoopEndAyah] = useState<number>(1);
  const [isReciterModalOpen, setIsReciterModalOpen] = useState(false);

  // Playback controls (100% pure Qari human audio)
  const [slowMode, setSlowMode] = useState(false);
  const [loopPhrase, setLoopPhrase] = useState(false);
  const [selectedWordRange, setSelectedWordRange] = useState<[number, number] | null>(null);
  const [isPlayingRef, setIsPlayingRef] = useState(false);
  const [playbackProgressNorm, setPlaybackProgressNorm] = useState<number | null>(null);
  const [paceGhostEnabled, setPaceGhostEnabled] = useState(true);
  const [refError, setRefError] = useState<string | null>(null);
  const [refAutoplayBlocked, setRefAutoplayBlocked] = useState(false);

  // Curve analysis state
  const [isAnalyzingRef, setIsAnalyzingRef] = useState(false);
  const [refContour, setRefContour] = useState<PitchContourResult | null>(null);
  const [refBlob, setRefBlob] = useState<Blob | null>(null);

  // User vocal recording, pitch overlay & simultaneous TajweedFormer 20ms state
  const [isRecording, setIsRecording] = useState(false);
  const [liveMicLevelPct, setLiveMicLevelPct] = useState(0);
  const [isComparingUser, setIsComparingUser] = useState(false);
  const [userAudioUrl, setUserAudioUrl] = useState<string | null>(null);
  const [userBreathStaminaSec, setUserBreathStaminaSec] = useState<number | null>(null);
  const [isPlayingUser, setIsPlayingUser] = useState(false);
  const [comparison, setComparison] = useState<LocalPitchComparison | null>(null);
  const [formantData, setFormantData] = useState<FormantAnalysisResult | null>(null);
  const [tajweedGuardrail, setTajweedGuardrail] = useState<TajweedGuardrailResult | null>(null);
  const [ruleHistory, setRuleHistory] = useState<LongitudinalRuleStats>(EMPTY_RULE_STATS);
  const [modelReady, setModelReady] = useState(false);
  const [recError, setRecError] = useState<string | null>(null);

  // "Who Do You Sound Like?" Qari Vocal Matcher mode state
  const [studioMode, setStudioMode] = useState<TrainingStudioMode>('imitate');
  const [isMatcherRecording, setIsMatcherRecording] = useState(false);
  const [isAnalyzingMatch, setIsAnalyzingMatch] = useState(false);
  const [matcherMatches, setMatcherMatches] = useState<QariVocalMatchResult[]>([]);
  const [matcherMetrics, setMatcherMetrics] = useState<{
    medianF0Hz: number;
    semitoneRange: number;
    f1MeanHz: number | null;
    f2MeanHz: number | null;
    harakahMsPerBeat: number;
  } | null>(null);
  const [matcherError, setMatcherError] = useState<string | null>(null);
  const matcherRecorderRef = useRef<MediaRecorder | null>(null);
  const matcherChunksRef = useRef<Blob[]>([]);
  const matcherStreamRef = useRef<MediaStream | null>(null);

  const refAudioElRef = useRef<HTMLAudioElement | null>(null);
  const userAudioElRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const micAnalyserCtxRef = useRef<AudioContext | null>(null);
  const levelRafRef = useRef<number | null>(null);
  const progressRafRef = useRef<number | null>(null);

  // TajweedFormer live refs
  const modelRef = useRef<Awaited<ReturnType<typeof getTajweedModel>> | null>(null);
  const tajweedSessionRef = useRef<any>(null);
  const emaRef = useRef<TelemetryEmaState>({ ghunnah: null, tafkheem: null });
  const wordSnapshotsRef = useRef<Map<number, FrameTelemetry>>(new Map());
  const finalSettledCountRef = useRef(0);

  const selectedReciter: Reciter = useMemo(
    () =>
      RECITERS.find((r) => r.id === playback.reciterId) ??
      RECITERS.find((r) => r.id === 'mahmoud_khalil_husary') ??
      RECITERS[0],
    [playback.reciterId]
  );

  // Load 114 surah index + longitudinal rule history + TajweedFormer model silently
  useEffect(() => {
    let active = true;
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const surahParam = Number(sp.get('surah'));
      if (!Number.isNaN(surahParam) && surahParam >= 1 && surahParam <= 114) {
        setSelectedSurah(surahParam);
      }
    }
    fetchSurahList()
      .then((list) => {
        if (active && list.length > 0) setSurahs(list);
      })
      .catch(() => {});

    try {
      const raw = window.localStorage.getItem(TRAINING_RULE_HISTORY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<LongitudinalRuleStats>;
        setRuleHistory({ ...EMPTY_RULE_STATS, ...parsed });
      }
    } catch {
      // ignore storage errors
    }

    prefetchTajweedModel()
      .then(() => getTajweedModel())
      .then((m) => {
        if (!active) return;
        modelRef.current = m;
        setModelReady(true);
      })
      .catch(() => {
        // Offline pitch imitation continues cleanly without TajweedFormer
      });

    return () => {
      active = false;
    };
  }, []);

  // Load Ayahs when selectedSurah changes
  useEffect(() => {
    let active = true;
    fetchSurah(selectedSurah)
      .then((res) => {
        if (!active || res.ayahs.length === 0) return;
        setAyahs(res.ayahs);
        setSelectedAyah(1);
        setLoopStartAyah(1);
        setLoopEndAyah(1);
      })
      .catch(() => {
        if (active && selectedSurah === 1) {
          setAyahs(FALLBACK_FATIHAAH);
        }
      });
    return () => {
      active = false;
    };
  }, [selectedSurah]);

  // Reset per-ayah overlays when ayah or reciter changes
  useEffect(() => {
    setRefContour(null);
    setRefBlob(null);
    setComparison(null);
    setFormantData(null);
    setTajweedGuardrail(null);
    setUserBreathStaminaSec(null);
    setSelectedWordRange(null);
    setPlaybackProgressNorm(null);
    setRefError(null);
    if (refAudioElRef.current) {
      refAudioElRef.current.pause();
      setIsPlayingRef(false);
    }
  }, [selectedSurah, selectedAyah, selectedReciter.id]);

  useEffect(() => {
    return () => {
      if (progressRafRef.current) cancelAnimationFrame(progressRafRef.current);
      if (levelRafRef.current) cancelAnimationFrame(levelRafRef.current);
      if (tajweedSessionRef.current) {
        try {
          tajweedSessionRef.current.finish();
        } catch {}
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (micAnalyserCtxRef.current) {
        micAnalyserCtxRef.current.close().catch(() => {});
      }
      if (refAudioElRef.current) refAudioElRef.current.pause();
      if (userAudioElRef.current) userAudioElRef.current.pause();
    };
  }, []);

  const currentAyahObj = useMemo(
    () => ayahs.find((a) => a.numberInSurah === selectedAyah) ?? ayahs[0],
    [ayahs, selectedAyah]
  );

  const ayahWords = useMemo(
    () => (currentAyahObj?.textUthmani ? currentAyahObj.textUthmani.trim().split(/\s+/).filter(Boolean) : []),
    [currentAyahObj?.textUthmani]
  );

  const ayahAnalysis = useMemo(
    () => analyzeAyahTajweed(ayahWords, { surahNumber: selectedSurah, ayahNumber: selectedAyah }),
    [ayahWords, selectedSurah, selectedAyah]
  );

  const holdZones: PitchHoldZone[] = useMemo(() => {
    const zones: PitchHoldZone[] = [];
    for (const wa of ayahAnalysis.words) {
      const madd = wa.rules.find((r) => r.family === 'madd' && r.targetBeats !== null);
      if (madd && madd.targetBeats) {
        zones.push({
          wordIndex: wa.wordIndex,
          kind: 'madd',
          beats: madd.targetBeats,
          label: `${madd.nameEn} (${madd.targetBeats} beats)`,
        });
      }
      const nasal = wa.rules.find((r) => r.family === 'nasal');
      if (nasal) {
        zones.push({
          wordIndex: wa.wordIndex,
          kind: 'ghunnah',
          beats: 2,
          label: `${nasal.nameEn} (2 beats)`,
        });
      }
    }
    return zones;
  }, [ayahAnalysis.words]);

  const referenceUrl = useMemo(
    () => buildEveryAyahUrl(selectedReciter, selectedSurah, selectedAyah),
    [selectedReciter, selectedSurah, selectedAyah]
  );

  const ensureRefCurveLoaded = useCallback(async (): Promise<{
    contour: PitchContourResult;
    blob: Blob | null;
  } | null> => {
    if (refContour) return { contour: refContour, blob: refBlob };
    setIsAnalyzingRef(true);
    setRefError(null);
    try {
      const cacheKey = `${selectedReciter.id}:${selectedSurah}:${selectedAyah}`;
      const res = await fetchAndExtractRefPitch(referenceUrl, cacheKey);
      setRefContour(res.contour);
      if (res.blob) setRefBlob(res.blob);
      const qariMaqam = identifyMaqam(res.contour.f0Hz);
      useAudioStore.getState().setLiveMaqamTelemetry({ refMaqam: qariMaqam });
      return res;
    } catch (err: any) {
      setRefError(err?.message ?? 'Could not decode reference Qari audio.');
      return null;
    } finally {
      setIsAnalyzingRef(false);
    }
  }, [refBlob, refContour, referenceUrl, selectedReciter.id, selectedSurah, selectedAyah]);

  const trackPlaybackScrubber = useCallback(() => {
    const audio = refAudioElRef.current;
    if (!audio || audio.paused || !Number.isFinite(audio.duration) || audio.duration <= 0) {
      return;
    }
    if (selectedWordRange && ayahWords.length > 0) {
      const startSec = (selectedWordRange[0] / ayahWords.length) * audio.duration;
      const endSec = ((selectedWordRange[1] + 1) / ayahWords.length) * audio.duration;
      if (audio.currentTime >= endSec) {
        if (loopPhrase) {
          audio.currentTime = startSec;
        } else {
          audio.pause();
          setIsPlayingRef(false);
          setPlaybackProgressNorm(null);
          return;
        }
      }
    }
    setPlaybackProgressNorm(Math.max(0, Math.min(1, audio.currentTime / audio.duration)));
    progressRafRef.current = requestAnimationFrame(trackPlaybackScrubber);
  }, [ayahWords.length, loopPhrase, selectedWordRange]);

  const handlePlayAndStudyQari = useCallback(() => {
    setRefError(null);
    setRefAutoplayBlocked(false);
    // Unlock HTMLAudioElement + AudioContext synchronously inside user click stack
    unlockAudioSync();
    const audio = refAudioElRef.current;
    if (!audio) return;

    if (isPlayingRef) {
      audio.pause();
      setIsPlayingRef(false);
      if (progressRafRef.current) cancelAnimationFrame(progressRafRef.current);
      setPlaybackProgressNorm(null);
      return;
    }

    // Fire curve decoding in the background; never await before audio.play()
    void ensureRefCurveLoaded();

    try {
      audio.src = referenceUrl;
      audio.playbackRate = slowMode ? 0.85 : 1.0;

      const seekToSelectionIfReady = () => {
        if (selectedWordRange && ayahWords.length > 0 && Number.isFinite(audio.duration) && audio.duration > 0) {
          audio.currentTime = (selectedWordRange[0] / ayahWords.length) * audio.duration;
        } else {
          audio.currentTime = 0;
        }
      };

      audio.onloadedmetadata = seekToSelectionIfReady;
      if (audio.readyState >= 1) seekToSelectionIfReady();

      audio.onended = () => {
        if (progressRafRef.current) cancelAnimationFrame(progressRafRef.current);
        setPlaybackProgressNorm(null);

        if (loopPhrase) {
          const minAyah = Math.min(loopStartAyah, loopEndAyah);
          const maxAyah = Math.max(loopStartAyah, loopEndAyah);
          if (!selectedWordRange && selectedAyah < maxAyah) {
            setSelectedAyah(selectedAyah + 1);
            return;
          }
          if (!selectedWordRange && minAyah !== selectedAyah) {
            setSelectedAyah(minAyah);
            return;
          }
          seekToSelectionIfReady();
          audio.playbackRate = slowMode ? 0.85 : 1.0;
          audio.play().catch(() => setIsPlayingRef(false));
          progressRafRef.current = requestAnimationFrame(trackPlaybackScrubber);
          return;
        }
        setIsPlayingRef(false);
      };

      audio.onerror = () => {
        setIsPlayingRef(false);
        setPlaybackProgressNorm(null);
        setRefAutoplayBlocked(false);
        setRefError('Qari audio stream unavailable for this ayah.');
      };

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            setIsPlayingRef(true);
            setRefAutoplayBlocked(false);
            progressRafRef.current = requestAnimationFrame(trackPlaybackScrubber);
          })
          .catch((err: unknown) => {
            setIsPlayingRef(false);
            const name = err && typeof err === 'object' && 'name' in err ? String((err as { name?: string }).name) : '';
            if (name === 'NotAllowedError') {
              setRefAutoplayBlocked(true);
              setRefError('Playback blocked by browser autoplay policy—tap Play again.');
            } else {
              setRefError('Qari audio stream unavailable for this ayah.');
            }
          });
      } else {
        setIsPlayingRef(true);
        progressRafRef.current = requestAnimationFrame(trackPlaybackScrubber);
      }
    } catch {
      setIsPlayingRef(false);
      setRefAutoplayBlocked(true);
      setRefError('Playback blocked by browser autoplay policy—tap Play again.');
    }
  }, [
    ayahWords.length,
    ensureRefCurveLoaded,
    isPlayingRef,
    loopEndAyah,
    loopPhrase,
    loopStartAyah,
    referenceUrl,
    selectedAyah,
    selectedWordRange,
    slowMode,
    trackPlaybackScrubber,
  ]);

  useEffect(() => {
    if (refAudioElRef.current) {
      refAudioElRef.current.playbackRate = slowMode ? 0.85 : 1.0;
    }
  }, [slowMode]);

  const recordLongitudinalRules = useCallback(
    (
      engineResult: EngineResult | null,
      snaps: FrameTelemetry[],
      overallIntegrity: number
    ) => {
      setRuleHistory((prev) => {
        const updateStat = (key: keyof LongitudinalRuleStats, sampleScore: number | null) => {
          if (sampleScore === null) return prev[key];
          const cur = prev[key];
          const nextAttempts = cur.attempts + 1;
          const nextAvg = Math.round(
            (cur.avgAccuracy * cur.attempts + sampleScore) / nextAttempts
          );
          return {
            attempts: nextAttempts,
            avgAccuracy: nextAvg,
            lastScore: Math.round(sampleScore),
          };
        };

        const ghunnahHits = snaps.filter((s) => s.ghunnahAssessment !== 'neutral');
        const ghunnahScore =
          ghunnahHits.length > 0
            ? (ghunnahHits.filter((s) => s.ghunnahAssessment === 'on_target').length /
                ghunnahHits.length) *
              100
            : null;

        const tafkheemHits = snaps.filter((s) => s.tafkheemAssessment !== 'neutral');
        const tafkheemScore =
          tafkheemHits.length > 0
            ? (tafkheemHits.filter((s) => s.tafkheemAssessment === 'on_target').length /
                tafkheemHits.length) *
              100
            : null;

        let maddScore: number | null = null;
        if (engineResult && engineResult.madd.items.length > 0) {
          maddScore =
            (engineResult.madd.items.filter((m) => !m.flagged.strict).length /
              engineResult.madd.items.length) *
            100;
        }

        let qalqalahScore: number | null = null;
        if (engineResult && engineResult.qalqalah.length > 0) {
          qalqalahScore =
            (engineResult.qalqalah.filter((q) => !q.flagged.strict).length /
              engineResult.qalqalah.length) *
            100;
        }

        const shortStretchCount = engineResult
          ? engineResult.must_flag.strict.filter(([, cls]) => cls === 'short_to_long').length
          : 0;
        const vowelsScore = engineResult
          ? Math.max(20, Math.min(100, overallIntegrity - shortStretchCount * 15))
          : null;

        const next: LongitudinalRuleStats = {
          ghunnah: updateStat('ghunnah', ghunnahScore),
          madd: updateStat('madd', maddScore),
          tafkheem: updateStat('tafkheem', tafkheemScore),
          qalqalah: updateStat('qalqalah', qalqalahScore),
          vowels: updateStat('vowels', vowelsScore),
        };
        try {
          window.localStorage.setItem(TRAINING_RULE_HISTORY_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    []
  );

  const finalizeSimultaneousTajweed = useCallback(async () => {
    const session = tajweedSessionRef.current;
    const model = modelRef.current;
    if (!session || !model) return;
    tajweedSessionRef.current = null;

    try {
      const heads = await session.finish();
      const snaps = Array.from(wordSnapshotsRef.current.values());
      if (!model.calibration || !model.reference) return;

      const client = await getTajweedClient();
      const diag = await client.diagnose();
      const logProbs = heads.get('log_probs');
      const inter1 = heads.get('inter1_log_probs');
      const timing = heads.get('timing_log_probs');
      const qal = heads.get('attr_qalqalah');
      const gem = heads.get('gem');

      if (!logProbs || !inter1 || !timing) return;
      const refUnits = await model.reference.units(selectedSurah, selectedAyah);
      const engineResult = runFeedbackEngine({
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

      const wordCount = Math.max(ayahWords.length, engineResult.words.length);
      const wordScores: number[] = [];
      const flaggedWords: TajweedGuardrailResult['flaggedWords'] = [];

      for (let wi = 0; wi < wordCount; wi++) {
        const wEngine = engineResult.words.find((w) => w.word === wi);
        const siteReasons: string[] = [];
        for (const [siteIdx, cls] of engineResult.must_flag.strict) {
          const site = engineResult.sites.find((s) => s.i === siteIdx);
          if (site && site.word === wi) {
            siteReasons.push(SITE_CLASS_LABELS[cls] ?? cls);
          }
        }
        const maddOnWord = engineResult.madd.items.find((m) => engineResult.path_word[m.i] === wi);
        const qalOnWord = engineResult.qalqalah.find((q) => engineResult.path_word[q.i] === wi);

        const composite = computeCompositeWordScore({
          wordIndex: wi,
          rules: ayahAnalysis.words[wi]?.rules ?? [],
          phonemeSettled: wi < finalSettledCountRef.current || true,
          engineWordFlagged: Boolean(wEngine?.flagged.strict),
          engineSiteReasons: siteReasons,
          engineMaddRatio: maddOnWord?.ratio ?? null,
          engineMaddFlagged: Boolean(maddOnWord?.flagged.strict),
          engineQalqalahFlagged: Boolean(qalOnWord?.flagged.strict),
          telemetrySnapshot: wordSnapshotsRef.current.get(wi) ?? null,
        });

        wordScores.push(composite.score);
        if (composite.reasons.length > 0 || composite.status !== 'mastered') {
          flaggedWords.push({
            wordIndex: wi,
            word: ayahWords[wi] ?? `Word ${wi + 1}`,
            score: composite.score,
            reasons: composite.reasons,
          });
        }
      }

      const tajweedIntegrityPct =
        wordScores.length > 0
          ? Math.round(wordScores.reduce((a, b) => a + b, 0) / wordScores.length)
          : 100;

      // Harakat tempo in ms/beat derived cleanly from calibrated short vowel baseline or telemetry beats
      const tempoFrames = (engineResult as unknown as { short_vowel_median_frames?: number })
        .short_vowel_median_frames;
      const observedBeats = snaps
        .map((s) => s.maddBeats)
        .filter((b): b is number => b !== null && b > 0);
      const harakatTempoMsPerBeat = tempoFrames
        ? Math.round(tempoFrames * 20)
        : observedBeats.length > 0
        ? Math.round(120 * (comparison?.pacing_ratio ?? 1))
        : 120;

      setTajweedGuardrail({
        tajweedIntegrityPct,
        flaggedWords,
        harakatTempoMsPerBeat,
      });

      recordLongitudinalRules(engineResult, snaps, tajweedIntegrityPct);
    } catch {
      // Non-fatal: pitch comparison remains visible
    }
  }, [
    ayahAnalysis.words,
    ayahWords,
    comparison?.pacing_ratio,
    recordLongitudinalRules,
    selectedAyah,
    selectedSurah,
  ]);

  const stopRecordingAndAnalyze = useCallback(() => {
    if (levelRafRef.current) cancelAnimationFrame(levelRafRef.current);
    setLiveMicLevelPct(0);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    finalizeSimultaneousTajweed();
    setIsRecording(false);
  }, [finalizeSimultaneousTajweed]);

  const startVocalImitationTake = useCallback(async () => {
    if (isRecording) {
      stopRecordingAndAnalyze();
      return;
    }

    await unlockWebAudio();
    setRecError(null);
    setFormantData(null);
    setTajweedGuardrail(null);
    emaRef.current = { ghunnah: null, tafkheem: null };
    wordSnapshotsRef.current.clear();
    finalSettledCountRef.current = 0;

    if (refAudioElRef.current) {
      refAudioElRef.current.pause();
      setIsPlayingRef(false);
      setPlaybackProgressNorm(null);
    }

    try {
      const stream = await getFocusedVocalStream();
      mediaStreamRef.current = stream;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      micAnalyserCtxRef.current = ctx;
      const chain = createVocalFocusChain(ctx, stream);

      const updateLevel = () => {
        setLiveMicLevelPct(chain.readSignalLevel().percent);
        levelRafRef.current = requestAnimationFrame(updateLevel);
      };
      levelRafRef.current = requestAnimationFrame(updateLevel);

      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        if (levelRafRef.current) cancelAnimationFrame(levelRafRef.current);
        setLiveMicLevelPct(0);
        stream.getTracks().forEach((t) => t.stop());
        ctx.close().catch(() => {});

        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (userAudioUrl) URL.revokeObjectURL(userAudioUrl);
        const url = URL.createObjectURL(blob);
        setUserAudioUrl(url);

        setIsComparingUser(true);
        try {
          const [userContour, lpcFormants, refData] = await Promise.all([
            extractPitchFromBlob(blob),
            extractLPCFormantsFromBlob(blob),
            ensureRefCurveLoaded(),
          ]);

          setFormantData(lpcFormants);
          setUserBreathStaminaSec(userContour.voicedDurationSec || userContour.durationSec);

          // Async Praat /analyze formant upgrade when NEXT_PUBLIC_DSP_URL is configured
          const configuredDsp = process.env.NEXT_PUBLIC_DSP_URL;
          if (configuredDsp) {
            fetchOptionalPraatAnalyze(blob, configuredDsp)
              .then((praatAnalyze) => {
                if (!praatAnalyze) return;
                setFormantData((prev) =>
                  prev ? { ...prev, ...praatAnalyze, source: 'praat-dsp' } : null
                );
              })
              .catch(() => {});
          }

          if (refData) {
            const localResult = computePitchComparison(userContour, refData.contour);
            let finalResult = localResult;

            if (refData.blob) {
              const praat = await fetchOptionalPraatComparison(blob, refData.blob);
              if (praat && praat.aligned_ref_semitones && praat.aligned_user_semitones) {
                finalResult = {
                  ...localResult,
                  ...praat,
                  source: 'praat-dsp',
                };
              }
            }
            setComparison(finalResult);
            useAudioStore.getState().setLiveMaqamTelemetry({
              refMaqam: finalResult.refMaqam,
              userMaqam: finalResult.userMaqam,
              matchPct: finalResult.maqamMatchPct,
            });
            logVocalImitationTelemetry({
              contourMatchPct: finalResult.contourMatchPct,
              harakatTempoMsPerBeat: Math.round(120 * finalResult.pacing_ratio),
              maqamMatchPct: finalResult.maqamMatchPct ?? null,
              latestMaqam: finalResult.userMaqam?.primaryMaqam ?? null,
            });
          }
        } catch (err: any) {
          setRecError(err?.message ?? 'Could not extract vocal pitch contour from recording.');
        } finally {
          setIsComparingUser(false);
        }
      };

      recorder.start(200);
      setIsRecording(true);

      // Concurrently launch TajweedFormer V4 20ms monitoring when ready
      const model = modelRef.current;
      if (model) {
        model
          .listen({
            endOnSilenceMs: 1850,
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
          .then(async (session) => {
            tajweedSessionRef.current = session;
            for await (const chunk of session.chunks) {
              const decodedWords = chunk.decoded.words ?? [];
              const activeWordIdx = Math.max(
                0,
                Math.min(ayahWords.length - 1, decodedWords.length - 1)
              );
              const activeRules = ayahAnalysis.words[activeWordIdx]?.rules ?? [];
              const snap = extract20msFrameTelemetry(chunk, activeRules, emaRef.current);
              emaRef.current = snap.ema;
              if (ayahWords.length > 0) {
                wordSnapshotsRef.current.set(activeWordIdx, snap);
              }
              finalSettledCountRef.current = decodedWords.length;
              if (chunk.decoded.isFinal) break;
            }
          })
          .catch(() => {
            // Gracefully fall back to pitch-only if TajweedFormer stream cannot start
          });
      }
    } catch (err: any) {
      setIsRecording(false);
      setRecError(formatMicErrorMessage(err));
    }
  }, [
    ayahAnalysis.words,
    ayahWords.length,
    ensureRefCurveLoaded,
    isRecording,
    stopRecordingAndAnalyze,
    userAudioUrl,
  ]);

  const togglePlayUserTake = useCallback(() => {
    if (!userAudioUrl || !userAudioElRef.current) return;
    unlockAudioSync();
    const el = userAudioElRef.current;
    if (isPlayingUser) {
      el.pause();
      setIsPlayingUser(false);
      return;
    }
    el.src = userAudioUrl;
    el.currentTime = 0;
    el.onended = () => setIsPlayingUser(false);
    el.play()
      .then(() => setIsPlayingUser(true))
      .catch(() => setIsPlayingUser(false));
  }, [isPlayingUser, userAudioUrl]);

  const chartData: PitchComparisonData | null = useMemo(() => {
    if (comparison) {
      return {
        aligned_ref_semitones: comparison.aligned_ref_semitones,
        aligned_user_semitones: comparison.aligned_user_semitones,
        mean_semitone_error: comparison.mean_semitone_error,
        pacing_ratio: comparison.pacing_ratio,
        contourMatchPct: comparison.contourMatchPct,
        detectedMaqamLabel: comparison.detectedMaqam.label,
        source: comparison.source,
      };
    }
    if (refContour) {
      const previewMaqam = identifyMaqam(refContour.f0Hz);
      return {
        aligned_ref_semitones: refContour.semitones,
        aligned_user_semitones: [],
        mean_semitone_error: 0,
        pacing_ratio: 1,
        detectedMaqamLabel: previewMaqam.primaryMaqam,
        source: 'local-yin',
      };
    }
    return null;
  }, [comparison, refContour]);

  const refOnlyMaqam = useMemo(
    () => (refContour ? identifyMaqam(refContour.f0Hz) : null),
    [refContour]
  );

  const plainTelemetry: PlainEnglishTelemetrySummary = useMemo(
    () => ({
      melodyShapePct: comparison ? comparison.contourMatchPct : null,
      tajweedIntegrityPct: tajweedGuardrail ? tajweedGuardrail.tajweedIntegrityPct : null,
      harakatTempoMsPerBeat:
        tajweedGuardrail?.harakatTempoMsPerBeat ??
        (comparison ? Math.round(120 * comparison.pacing_ratio) : null),
      breathStaminaSec: userBreathStaminaSec ?? (refContour ? refContour.voicedDurationSec : null),
    }),
    [comparison, refContour, tajweedGuardrail, userBreathStaminaSec]
  );

  const isMelodyOverTajweedViolation = Boolean(
    comparison &&
      comparison.contourMatchPct >= 80 &&
      tajweedGuardrail &&
      (tajweedGuardrail.tajweedIntegrityPct < 88 || tajweedGuardrail.flaggedWords.length > 0)
  );

  const handleToggleQariMatcherRecording = async () => {
    if (isMatcherRecording) {
      if (matcherRecorderRef.current && matcherRecorderRef.current.state !== 'inactive') {
        matcherRecorderRef.current.stop();
      }
      setIsMatcherRecording(false);
      return;
    }

    setMatcherError(null);
    setMatcherMatches([]);
    setMatcherMetrics(null);
    await unlockWebAudio();

    try {
      const stream = await getFocusedVocalStream();
      matcherStreamRef.current = stream;
      matcherChunksRef.current = [];

      const mr = new MediaRecorder(stream);
      matcherRecorderRef.current = mr;
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) matcherChunksRef.current.push(ev.data);
      };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        matcherStreamRef.current = null;

        const blob = new Blob(matcherChunksRef.current, { type: mr.mimeType || 'audio/webm' });
        if (blob.size === 0) return;

        setIsAnalyzingMatch(true);
        try {
          const [contour, formants] = await Promise.all([
            extractPitchFromBlob(blob),
            extractLPCFormantsFromBlob(blob),
          ]);
          const voicedSemitones = contour.semitones
            .filter((s): s is number => s !== null && Number.isFinite(s))
            .sort((a, b) => a - b);

          if (voicedSemitones.length < 6) {
            setMatcherError('Recording too short. Please recite Al-Fatihah clearly for 5–20 seconds.');
            return;
          }

          const p05 = voicedSemitones[Math.floor(voicedSemitones.length * 0.05)] ?? 0;
          const p95 = voicedSemitones[Math.floor(voicedSemitones.length * 0.95)] ?? 6;
          const semitoneRange = Number(Math.max(2.0, Math.min(18, p95 - p05)).toFixed(1));
          const estHarakahMs = Math.round(
            Math.max(85, Math.min(200, (contour.voicedDurationSec / Math.max(12, voicedSemitones.length / 8)) * 125))
          );

          const bio = {
            medianF0Hz: contour.tonicHz,
            semitoneRange,
            f1MeanHz: formants.f1MeanHz,
            f2MeanHz: formants.f2MeanHz,
            harakahMsPerBeat: estHarakahMs,
          };
          setMatcherMetrics(bio);
          setMatcherMatches(matchVoiceToQaris(bio));
        } catch (err: unknown) {
          setMatcherError(
            err instanceof Error ? err.message : 'Unable to analyze vocal profile.'
          );
        } finally {
          setIsAnalyzingMatch(false);
        }
      };

      mr.start(250);
      setIsMatcherRecording(true);
    } catch (err: unknown) {
      setMatcherError(formatMicErrorMessage(err));
    }
  };

  const handlePracticeImitatingMatchedQari = (reciterId: string) => {
    updatePlayback({ reciterId });
    useAudioStore.getState().setReciter(reciterId);
    setSelectedSurah(1);
    setSelectedAyah(1);
    setLoopStartAyah(1);
    setLoopEndAyah(1);
    setStudioMode('imitate');
  };

  return (
    <div className="min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--ink-primary)] pb-24">
      <audio ref={refAudioElRef} preload="none" playsInline />
      <audio ref={userAudioElRef} preload="none" playsInline />

      <ReciterSelector isOpen={isReciterModalOpen} onClose={() => setIsReciterModalOpen(false)} />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 space-y-6">
        {/* Editorial Workstation Header */}
        <header className="border-b border-[var(--border-hairline)] pb-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-[var(--accent-brass)]">
              Vocal Studio · Human A Cappella Qari Melody &amp; Tone
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-[-0.02em]">
              Vocal Studio
            </h1>
            <p className="text-sm text-[var(--ink-secondary)] max-w-2xl leading-relaxed">
              Follow your Qari&apos;s melodic phrasing along the Arabic words while preserving Tajweed hold counts and calm breathing. Zero instruments or synth tones.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0" dir="ltr">
            <UstadhGuideBanner
              storageKey="vocal_studio"
              pillarLabel="Vocal Studio"
              accent="ochre"
              steps={[
                {
                  title: 'Listen & Study Ribbon',
                  detail: 'Hear the Qari’s pure human melody and see highlighted hold zones.',
                },
                {
                  title: 'Drag Words to Loop',
                  detail: 'Tap or swipe across 2–4 Arabic words to repeat a specific phrase.',
                },
                {
                  title: 'Recite & Match Calmly',
                  detail: 'Trace the melody without stretching short vowels or clipping holds.',
                },
              ]}
            />
            <div className="inline-flex border border-[var(--border-hairline)] rounded-[4px] overflow-hidden bg-[var(--bg-elevated)]">
              <button
                type="button"
                onClick={() => setStudioMode('imitate')}
                className={`px-3 py-2 min-h-[38px] font-mono text-[11px] uppercase tracking-wider transition-colors ${
                  studioMode === 'imitate'
                    ? 'bg-[var(--ink-primary)] text-[var(--bg-elevated)]'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                Qari Melody
              </button>
              <button
                type="button"
                onClick={() => setStudioMode('matcher')}
                className={`px-3 py-2 min-h-[38px] font-mono text-[11px] uppercase tracking-wider border-l border-[var(--border-hairline)] transition-colors ${
                  studioMode === 'matcher'
                    ? 'bg-[#236B4E] text-[#FAF8F2]'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                Qari Matcher
              </button>
              <button
                type="button"
                onClick={() => setStudioMode('maqam-teacher')}
                className={`px-3 py-2 min-h-[38px] font-mono text-[11px] uppercase tracking-wider border-l border-[var(--border-hairline)] transition-colors ${
                  studioMode === 'maqam-teacher'
                    ? 'bg-[#B57C24] text-[#FAF8F2]'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                Maqam Teacher
              </button>
            </div>
          </div>
        </header>

        {studioMode === 'maqam-teacher' && <MaqamTeacherStudio />}

        {/* ── MODE B: "Who Do You Sound Like?" 10-Qari Vocal Matcher ───────── */}
        {studioMode === 'matcher' && (
          <section
            dir="ltr"
            className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] rounded-[2px] p-5 sm:p-6 space-y-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#DCD6C8] dark:border-[#2B2824] pb-4">
              <div className="space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#B57C24]">
                  10-Qari Biometric Vocal Profile Matcher
                </span>
                <h2 className="text-xl font-semibold">Who Do You Sound Like?</h2>
                <p className="text-xs text-[#635E56] dark:text-[#968E82] max-w-2xl">
                  Recite <strong>Surah Al-Fatihah (1–7)</strong> cleanly in your natural tone. Your median F₀ register, semitone span, LPC F₁/F₂ warmth, and Harakah pace are compared against 10 classical Qaris.
                </p>
              </div>

              <button
                type="button"
                onClick={handleToggleQariMatcherRecording}
                disabled={isAnalyzingMatch}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-[2px] font-mono text-xs uppercase tracking-wider cursor-pointer transition-colors ${
                  isMatcherRecording
                    ? 'bg-[#A8382B] text-[#F6F3EC]'
                    : 'bg-[#236B4E] text-[#F6F3EC] hover:opacity-95'
                }`}
              >
                {isAnalyzingMatch ? (
                  <Loader2 className="w-4 h-4 animate-spin pointer-events-none" strokeWidth={1.5} />
                ) : isMatcherRecording ? (
                  <Square className="w-3.5 h-3.5 pointer-events-none" strokeWidth={1.5} />
                ) : (
                  <Mic className="w-4 h-4 pointer-events-none" strokeWidth={1.5} />
                )}
                <span>
                  {isAnalyzingMatch
                    ? 'Matching Vocal Profile...'
                    : isMatcherRecording
                    ? 'Finish Al-Fatihah & Match'
                    : 'Recite Al-Fatihah (1–7)'}
                </span>
              </button>
            </div>

            {/* Full Al-Fatihah 1-7 Reference Text */}
            <div className="p-4 sm:p-5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px]">
              <p
                dir="rtl"
                lang="ar"
                className="font-quran text-2xl sm:text-3xl leading-[2.3] text-right text-[#181715] dark:text-[#EDE8DE]"
              >
                {FALLBACK_FATIHAAH.map((a) => `${a.text} ﴿${a.numberInSurah}﴾ `).join('')}
              </p>
            </div>

            {matcherError && (
              <div className="p-3 border border-[#A8382B] bg-[#F6F3EC] dark:bg-[#121110] text-xs text-[#A8382B] rounded-[2px]">
                {matcherError}
              </div>
            )}

            {/* User Biometrics + Top 2 Vocal Matches */}
            {matcherMetrics && matcherMatches.length > 0 && (
              <div className="space-y-5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs tabular-nums">
                  <div className="p-3 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px]">
                    <div className="text-[9px] uppercase text-[#635E56] dark:text-[#968E82]">Median F₀</div>
                    <div className="text-base font-semibold mt-0.5">{matcherMetrics.medianF0Hz} Hz</div>
                  </div>
                  <div className="p-3 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px]">
                    <div className="text-[9px] uppercase text-[#635E56] dark:text-[#968E82]">Dynamic Span</div>
                    <div className="text-base font-semibold mt-0.5">{matcherMetrics.semitoneRange} st</div>
                  </div>
                  <div className="p-3 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px]">
                    <div className="text-[9px] uppercase text-[#635E56] dark:text-[#968E82]">LPC F₁ / F₂</div>
                    <div className="text-base font-semibold mt-0.5">
                      {matcherMetrics.f1MeanHz ?? '—'} / {matcherMetrics.f2MeanHz ?? '—'}
                    </div>
                  </div>
                  <div className="p-3 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px]">
                    <div className="text-[9px] uppercase text-[#635E56] dark:text-[#968E82]">Est. Tempo</div>
                    <div className="text-base font-semibold mt-0.5">{matcherMetrics.harakahMsPerBeat} ms/b</div>
                  </div>
                </div>

                <div>
                  <div className="font-mono text-[10px] uppercase tracking-widest text-[#236B4E] mb-2.5">
                    Top 2 Vocal Matches Across 10 Classical Qaris
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {matcherMatches.slice(0, 2).map((match, rankIdx) => (
                      <div
                        key={match.reciterId}
                        className="p-4 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px] flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="font-mono text-[10px] uppercase tracking-wider text-[#B57C24]">
                                Match #{rankIdx + 1}
                              </span>
                              <h3 className="text-base font-semibold mt-0.5">{match.name}</h3>
                              <span dir="rtl" lang="ar" className="font-quran text-lg text-[#635E56] dark:text-[#968E82]">
                                {match.arabicName}
                              </span>
                            </div>
                            <span className="font-mono text-2xl font-semibold text-[#236B4E] tabular-nums">
                              {match.matchPct}%
                            </span>
                          </div>

                          <p className="text-xs text-[#635E56] dark:text-[#968E82] leading-relaxed">
                            {match.vocalStyleNote}
                          </p>

                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {match.matchingTraits.map((trait) => (
                              <span
                                key={trait}
                                className="px-2 py-0.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] font-mono text-[10px] rounded-[2px]"
                              >
                                {trait}
                              </span>
                            ))}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handlePracticeImitatingMatchedQari(match.reciterId)}
                          className="w-full py-2 px-3 bg-[#236B4E] text-[#F6F3EC] font-mono text-xs uppercase tracking-wider rounded-[2px] hover:opacity-95 cursor-pointer"
                        >
                          Practice Imitating {match.name} →
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {studioMode !== 'maqam-teacher' && (
          <>
            {/* Controls Ledger Bar */}
        <section
          className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
          dir="ltr"
        >
          <div className="md:col-span-3 space-y-1">
            <label
              htmlFor="tg-surah"
              className="block font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]"
            >
              Surah
            </label>
            <select
              id="tg-surah"
              value={selectedSurah}
              onChange={(e) => setSelectedSurah(Number(e.target.value))}
              className="w-full px-3 py-2 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] text-[16px] md:text-xs rounded-[2px]"
            >
              {surahs.map((s) => (
                <option key={s.number} value={s.number}>
                  {String(s.number).padStart(3, '0')} · {s.englishName}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2 space-y-1">
            <label
              htmlFor="tg-ayah"
              className="block font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]"
            >
              Active Ayah
            </label>
            <select
              id="tg-ayah"
              value={selectedAyah}
              onChange={(e) => {
                const v = Number(e.target.value);
                setSelectedAyah(v);
                setLoopStartAyah(v);
                if (loopEndAyah < v) setLoopEndAyah(v);
              }}
              className="w-full px-3 py-2 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] text-[16px] md:text-xs font-mono tabular-nums rounded-[2px]"
            >
              {ayahs.map((a) => (
                <option key={a.numberInSurah} value={a.numberInSurah}>
                  Ayah {a.numberInSurah}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2 space-y-1">
            <label
              htmlFor="tg-loop-end"
              className="block font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]"
            >
              Phrase Loop To
            </label>
            <select
              id="tg-loop-end"
              value={loopEndAyah}
              onChange={(e) => setLoopEndAyah(Number(e.target.value))}
              className="w-full px-3 py-2 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] text-[16px] md:text-xs font-mono tabular-nums rounded-[2px]"
            >
              {ayahs
                .filter((a) => a.numberInSurah >= loopStartAyah)
                .map((a) => (
                  <option key={a.numberInSurah} value={a.numberInSurah}>
                    Ayah {a.numberInSurah}
                  </option>
                ))}
            </select>
          </div>

          <div className="md:col-span-5 space-y-1">
            <label
              htmlFor="tg-qari"
              className="block font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]"
            >
              Reference Qari ({selectedReciter.qiraat.replace('_', ' ')})
            </label>
            <div className="flex gap-2">
              <select
                id="tg-qari"
                value={selectedReciter.id}
                onChange={(e) => updatePlayback({ reciterId: e.target.value })}
                className="flex-1 min-w-0 px-3 py-2 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] text-[16px] md:text-xs rounded-[2px]"
              >
                {RECITERS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setIsReciterModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] text-xs font-medium rounded-[2px] shrink-0 hover:border-[#181715] dark:hover:border-[#EDE8DE]"
              >
                <Users className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>Browse Qaris</span>
              </button>
            </div>
          </div>
        </section>

        {/* Tajweed Integrity Guardrail Warning (Melody > 80% + Rule Violated) */}
        {isMelodyOverTajweedViolation && tajweedGuardrail && (
          <section
            dir="ltr"
            className="border border-[#A8382B] bg-[#EFECE3] dark:bg-[#1A1816] p-4 space-y-2 rounded-[2px]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#A8382B]">
                <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                <span>Melody Matched · Tajweed Rule Violated</span>
              </div>
              <span className="font-mono text-[11px] tabular-nums text-[#635E56] dark:text-[#968E82]">
                Melody {comparison?.contourMatchPct}% vs. Tajweed {tajweedGuardrail.tajweedIntegrityPct}%
              </span>
            </div>
            <p className="text-xs text-[#635E56] dark:text-[#968E82]">
              Your pitch curve tracked {selectedReciter.name}, but a rule violation occurred—never
              stretch a short Harakah or clip a Madd just to match a note:
            </p>
            <div className="flex flex-wrap gap-2">
              {tajweedGuardrail.flaggedWords.map((fw) => (
                <div
                  key={fw.wordIndex}
                  className="px-2.5 py-1.5 border border-[#A8382B]/40 bg-[#F6F3EC] dark:bg-[#121110] text-xs flex items-center gap-2 rounded-[2px]"
                >
                  <span dir="rtl" lang="ar" className="font-quran text-base text-[#A8382B]">
                    {fw.word}
                  </span>
                  <span className="text-[11px] text-[#635E56] dark:text-[#968E82]">
                    {fw.reasons[0] ?? `Integrity ${fw.score}%`}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Active Ayah Text & Action Strip */}
        <section className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] p-6 sm:p-8 space-y-6">
          <div
            className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCD6C8] dark:border-[#2B2824] pb-3"
            dir="ltr"
          >
            <span className="font-mono text-[11px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
              Surah {String(selectedSurah).padStart(3, '0')} : Ayah{' '}
              {String(selectedAyah).padStart(3, '0')} · {selectedReciter.name}
            </span>
            {selectedWordRange ? (
              <button
                type="button"
                onClick={() => setSelectedWordRange(null)}
                className="inline-flex items-center gap-1 px-2 py-0.5 border border-[#236B4E] text-[#236B4E] font-mono text-[10px] rounded-[2px] cursor-pointer"
              >
                <span>
                  Looping Words {selectedWordRange[0] + 1}–{selectedWordRange[1] + 1}
                </span>
                <X className="w-3 h-3" />
              </button>
            ) : loopPhrase ? (
              <span className="font-mono text-[11px] text-[#B57C24]">
                Looping Ayah {loopStartAyah}–{loopEndAyah}
              </span>
            ) : null}
          </div>

          <p
            dir="rtl"
            lang="ar"
            className="font-quran text-[26px] sm:text-[32px] md:text-[36px] leading-[2.2] py-1 text-center text-[#181715] dark:text-[#EDE8DE]"
          >
            {currentAyahObj?.textUthmani ?? ''}
          </p>

          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5 pt-2" dir="ltr">
            <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
              <button
                type="button"
                onClick={handlePlayAndStudyQari}
                className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-[#B57C24] bg-[#EFECE3] dark:bg-[#1A1816] text-[#181715] dark:text-[#EDE8DE] text-xs font-semibold uppercase tracking-wider rounded-[2px] hover:border-[#181715] dark:hover:border-[#EDE8DE]"
              >
                {isPlayingRef ? (
                  <Square className="w-3.5 h-3.5 text-[#B57C24] fill-current" />
                ) : (
                  <Play className="w-3.5 h-3.5 text-[#B57C24]" strokeWidth={1.5} />
                )}
                <span>{isPlayingRef ? 'Pause Qari' : 'Listen & Study Curve'}</span>
              </button>

              <button
                type="button"
                onClick={() => setSlowMode((v) => !v)}
                className={`flex-1 sm:flex-none min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2.5 border text-xs font-mono rounded-[2px] ${
                  slowMode
                    ? 'border-[#B57C24] bg-[#B57C24]/10 text-[#B57C24]'
                    : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] text-[#635E56] dark:text-[#968E82]'
                }`}
              >
                <span>0.85x Slow Ref</span>
              </button>

              <button
                type="button"
                onClick={() => setLoopPhrase((v) => !v)}
                className={`flex-1 sm:flex-none min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2.5 border text-xs font-mono rounded-[2px] ${
                  loopPhrase
                    ? 'border-[#236B4E] bg-[#236B4E]/10 text-[#236B4E]'
                    : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] text-[#635E56] dark:text-[#968E82]'
                }`}
              >
                <Repeat className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>Loop Phrase</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
              <button
                type="button"
                onClick={startVocalImitationTake}
                disabled={isComparingUser}
                className={`w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider rounded-[2px] disabled:opacity-50 ${
                  isRecording
                    ? 'bg-[#A8382B] text-white'
                    : 'bg-[#236B4E] text-[#F6F3EC] hover:opacity-90'
                }`}
              >
                {isComparingUser ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : isRecording ? (
                  <Square className="w-3.5 h-3.5 fill-current" />
                ) : (
                  <Mic className="w-4 h-4" strokeWidth={1.5} />
                )}
                <span>
                  {isComparingUser
                    ? 'Aligning Pitch Curve…'
                    : isRecording
                    ? 'Stop & Overlay Take'
                    : 'Imitate & Overlay'}
                </span>
              </button>

              {userAudioUrl && (
                <button
                  type="button"
                  onClick={togglePlayUserTake}
                  disabled={isRecording}
                  className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] text-xs font-medium rounded-[2px] disabled:opacity-40"
                >
                  <Volume2 className="w-3.5 h-3.5 text-[#236B4E]" strokeWidth={1.5} />
                  <span>{isPlayingUser ? 'Pause Take' : 'Replay Take'}</span>
                </button>
              )}
            </div>
          </div>

          {isRecording && (
            <div className="space-y-1 pt-2 border-t border-[#DCD6C8] dark:border-[#2B2824]" dir="ltr">
              <div className="flex justify-between font-mono text-[10px] uppercase tracking-wider text-[#635E56] dark:text-[#968E82]">
                <span>Live Vocal Input + Simultaneous 20ms Tajweed Monitoring</span>
                <span>{liveMicLevelPct}%</span>
              </div>
              <div className="h-1.5 bg-[#DCD6C8] dark:bg-[#2B2824] overflow-hidden">
                <div
                  className="h-full bg-[#236B4E] transition-all duration-75"
                  style={{ width: `${liveMicLevelPct}%` }}
                />
              </div>
            </div>
          )}

          {(refError || recError) && (
            <div
              className="p-3 border border-[#A8382B] bg-[#A8382B]/5 text-xs text-[#A8382B] flex items-center justify-between gap-2 rounded-[2px]"
              dir="ltr"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
                <span>{refError || recError}</span>
              </div>
              {refAutoplayBlocked && (
                <button
                  type="button"
                  onClick={handlePlayAndStudyQari}
                  className="shrink-0 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] px-2.5 py-1 border border-[#A8382B] bg-transparent hover:bg-[#A8382B]/10 rounded-[2px] cursor-pointer"
                >
                  Tap to Play
                </button>
              )}
            </div>
          )}
        </section>

        {/* Word-Aligned Pitch Graph & Longitudinal Rule Telemetry */}
        {/* Centerpiece: Interactive Pitch Ribbon Timeline + 4 Separated Telemetry Cards */}
        <section className="space-y-4" dir="ltr">
          {/* Interactive Word-Aligned Pitch Ribbon Timeline (Full Width Workstation) */}
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] p-5 space-y-4">
            <div className="border-b border-[var(--border-hairline)] pb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] uppercase tracking-widest text-[var(--ink-secondary)]">
                Interactive Pitch Ribbon Timeline (±1.5st Target Corridor · Drag Words to Loop)
              </span>
              {isAnalyzingRef && (
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#B57C24]">
                  <Loader2 className="w-3 h-3 animate-spin" /> Decoding Qari F₀…
                </span>
              )}
            </div>

            {ayahWords.length > 0 && (
              <DualTimingTracker
                timings={estimateAyahWordTimings(
                  ayahWords,
                  refContour?.durationSec ?? 0,
                  tajweedGuardrail?.harakatTempoMsPerBeat ?? 260,
                  { surahNumber: selectedSurah, ayahNumber: selectedAyah }
                )}
                isPlayingQari={isPlayingRef}
                qariCurrentSec={
                  (playbackProgressNorm ?? 0) * (refContour?.durationSec ?? ayahWords.length * 1.15)
                }
                isListeningUser={isRecording}
                userActiveWordIdx={
                  isRecording
                    ? Math.min(ayahWords.length - 1, Math.floor((playbackProgressNorm ?? 0) * ayahWords.length))
                    : 0
                }
                userElapsedSec={0}
                paceGhostEnabled={paceGhostEnabled}
                onTogglePaceGhost={() => setPaceGhostEnabled((v) => !v)}
              />
            )}

            {chartData ? (
              <PitchContourChart
                data={chartData}
                reciterName={selectedReciter.name}
                playbackProgressNorm={playbackProgressNorm}
                ayahWords={ayahWords}
                holdZones={holdZones}
                flaggedWordIndices={tajweedGuardrail?.flaggedWords.map((w) => w.wordIndex) ?? []}
                selectedWordRange={selectedWordRange}
                onSelectWordRange={(startIdx, endIdx) => setSelectedWordRange([startIdx, endIdx])}
                plainTelemetry={plainTelemetry}
              />
            ) : (
              <div className="border border-dashed border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] p-10 text-center space-y-2">
                <p className="text-sm text-[var(--ink-secondary)]">
                  Tap <strong>Listen &amp; Study Curve</strong> to align{' '}
                  <strong>{selectedReciter.name}</strong>’s ±1.5 semitone ribbon beneath every
                  Arabic word, or tap <strong>Imitate &amp; Overlay</strong> to trace melody + Tajweed
                  together.
                </p>
              </div>
            )}
          </div>

          {/* 4 Separated Telemetry Cards (Plain English on Surface; Acoustic Details tucked cleanly below) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: Tajweed Integrity */}
            <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] p-5 space-y-2">
              <div className="text-xs font-medium text-[#236B4E]">
                Tajweed Integrity
              </div>
              <div className="font-mono text-2xl font-semibold tabular-nums">
                {plainTelemetry.tajweedIntegrityPct !== null
                  ? `${plainTelemetry.tajweedIntegrityPct}%`
                  : '—'}
              </div>
              <p className="text-xs text-[var(--ink-secondary)] leading-snug">
                {tajweedGuardrail && tajweedGuardrail.flaggedWords.length > 0
                  ? `${tajweedGuardrail.flaggedWords.length} hold/vowel adjustments needed`
                  : 'Rule holds measured independently of melody.'}
              </p>
            </div>

            {/* Card 2: Qari Melody & Tone */}
            <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] p-5 space-y-2">
              <div className="text-xs font-medium text-[#B57C24]">
                Qari Melody &amp; Tone
              </div>
              <div className="font-mono text-2xl font-semibold tabular-nums">
                {comparison ? `${comparison.contourMatchPct}%` : '—'}
              </div>
              <p className="text-xs text-[var(--ink-secondary)] tabular-nums">
                {comparison
                  ? `Pace ${comparison.pacing_ratio.toFixed(2)}x relative to Qari`
                  : 'Record a take to align melody curve'}
              </p>
            </div>

            {/* Card 3: Maqam Identification */}
            <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] p-5 space-y-2">
              <div className="text-xs font-medium text-[var(--accent-brass)]">
                Maqam &amp; Mood
              </div>
              <div className="font-serif text-xl font-semibold">
                {comparison?.refMaqam?.primaryMaqam ??
                  refOnlyMaqam?.primaryMaqam ??
                  'Ready to Identify'}
              </div>
              <p className="text-xs text-[var(--ink-secondary)] truncate">
                {(comparison?.refMaqam ?? refOnlyMaqam)
                  ? `Also near ${(comparison?.refMaqam ?? refOnlyMaqam)!.runnerUp.maqam}`
                  : 'Identifies tonal family across 8 Maqamat'}
              </p>
            </div>

            {/* Card 4: Closest Qari Style */}
            <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] p-5 space-y-2">
              <div className="text-xs font-medium text-[#236B4E]">
                Closest Qari Match
              </div>
              <div className="font-serif text-xl font-semibold truncate">
                {matcherMatches[0]?.name ?? selectedReciter.name}
              </div>
              <button
                type="button"
                onClick={() => setStudioMode('matcher')}
                className="font-mono text-[11px] text-[#236B4E] hover:underline"
              >
                Compare Across 10 Qaris →
              </button>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6" dir="ltr">
          {/* Left: Prosody, Breath Checkpoints & Collapsible Advanced DSP Details */}
          <div className="lg:col-span-5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] p-5 space-y-5">
            <div className="border-b border-[var(--border-hairline)] pb-3 flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-widest text-[var(--ink-secondary)]">
                Maqam Character &amp; Breath Coaching
              </span>
              <Activity className="w-4 h-4 text-[#B57C24]" strokeWidth={1.5} />
            </div>

            {/* Phrasing & Breath Coach + Maqam Mood */}
            <div className="p-4 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#B57C24]">
                  Phrasing &amp; Breath Coach
                </span>
              </div>

              {comparison?.refMaqam || refOnlyMaqam ? (
                <>
                  <MaqamBadge
                    refMaqam={comparison?.refMaqam ?? refOnlyMaqam}
                    userMaqam={comparison?.userMaqam ?? null}
                    matchPct={comparison?.maqamMatchPct ?? null}
                    variant="surface"
                  />

                  <p className="text-xs leading-relaxed">
                    {(comparison?.refMaqam ?? refOnlyMaqam)!.characterNote}
                  </p>

                  {(() => {
                    const waqfStops = Array.from(detectWaqfMarksInAyah(ayahWords).values());
                    return (
                      <div className="p-2.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] text-[11px] space-y-1">
                        <div className="font-mono text-[10px] uppercase text-[#236B4E]">
                          Breath &amp; Waqf Checkpoints
                        </div>
                        {waqfStops.length > 0 ? (
                          <div className="text-[var(--ink-secondary)]">
                            {waqfStops.slice(0, 3).map((w, i) => (
                              <span key={i} className="mr-2">
                                <span dir="rtl" lang="ar" className="font-quran text-sm text-[var(--ink-primary)]">
                                  {w.glyph}
                                </span>{' '}
                                ({w.label})
                              </span>
                            ))}
                          </div>
                        ) : (
                          <div className="text-[var(--ink-secondary)]">
                            Sustain this short ayah on one steady breath from chest support cleanly to the verse stop.
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  <details className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-2.5 rounded-[4px]">
                    <summary className="cursor-pointer font-mono text-[10px] uppercase tracking-wider text-[var(--ink-secondary)] select-none">
                      Advanced DSP Details (F₀ Hz · LPC F₁/F₂ · Jins Cents · Praat)
                    </summary>
                    <div className="pt-2 mt-2 border-t border-[var(--border-hairline)] space-y-2 font-mono text-[10px] text-[var(--ink-secondary)] tabular-nums">
                      <div>
                        Ref Qarar: {(comparison?.refMaqam ?? refOnlyMaqam)!.tonicHz} Hz · Alt:{' '}
                        {(comparison?.refMaqam ?? refOnlyMaqam)!.runnerUp.maqam}
                      </div>
                      {comparison?.userMaqam && (
                        <div>
                          Your Qarar: {comparison.userMaqam.tonicHz} Hz · Conf:{' '}
                          {comparison.userMaqam.confidence}% · Match:{' '}
                          {comparison.maqamMatchPct ?? comparison.userMaqam.confidence}%
                        </div>
                      )}
                      <div>
                        Jins Degrees:{' '}
                        {(comparison?.refMaqam ?? refOnlyMaqam)!.jinsDegreesCents
                          .map((c) => `${c === 0 ? '0' : `+${c}`}¢`)
                          .join(' → ')}
                      </div>
                      {formantData && formantData.f1MeanHz !== null && (
                        <div className="pt-1 border-t border-[var(--border-hairline)]">
                          DSP Engine: {formantData.source === 'praat-dsp' ? 'Praat DSP' : 'On-Device LPC'} · F₁ {formantData.f1MeanHz} Hz · F₂ {formantData.f2MeanHz ?? '—'} Hz · Depth {formantData.tafkheemIndexPct ?? '—'}%
                        </div>
                      )}
                    </div>
                  </details>
                </>
              ) : (
                <>
                  <div className="text-sm font-semibold">
                    Tap “Listen &amp; Study Curve”
                  </div>
                  <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                    Reveals the active Maqam mood, Qari breath pauses, and natural Waqf stopping guidance.
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Right: Longitudinal Per-Rule Accuracy & Breath Stops */}
          <div className="lg:col-span-7 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] p-5 space-y-5">
            {formantData && formantData.f1MeanHz !== null && (
              <div className="p-3.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] flex items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-widest text-[var(--ink-muted)] block">
                    Vocal Depth &amp; Heavy Resonance
                  </span>
                  <span className="text-xs font-medium">{formantData.tafkheemLabel}</span>
                </div>
                <span className="font-mono text-sm font-semibold text-[#B57C24] tabular-nums">
                  {formantData.tafkheemIndexPct !== null ? `${formantData.tafkheemIndexPct}%` : '—'}
                </span>
              </div>
            )}

            <div className="space-y-2.5">
              <div className="font-mono text-[10px] uppercase tracking-widest text-[var(--ink-muted)]">
                Longitudinal Per-Rule Accuracy (Saved Across Takes)
              </div>
              <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px]">
                {RULE_CATEGORY_LABELS.map((item) => {
                  const stat = ruleHistory[item.key];
                  return (
                    <div
                      key={item.key}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="truncate">{item.label}</span>
                      <span className="font-mono tabular-nums text-[11px] text-[var(--ink-secondary)] shrink-0">
                        {stat.attempts > 0 ? (
                          <strong
                            className={
                              stat.avgAccuracy >= 85 ? 'text-[#236B4E]' : 'text-[#B57C24]'
                            }
                          >
                            {stat.avgAccuracy}%
                          </strong>
                        ) : (
                          '—'
                        )}{' '}
                        <span className="opacity-70">({stat.attempts})</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {refContour && (
              <div className="space-y-2">
                <div className="font-mono text-[10px] uppercase tracking-widest text-[var(--ink-muted)]">
                  Qari Breath Pauses ({refContour.breathPauses.length})
                </div>
                {refContour.breathPauses.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
                    {refContour.breathPauses.map((bp, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] tabular-nums"
                      >
                        @ {Math.round(bp.startNorm * 100)}% ({bp.durationSec}s)
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="text-xs text-[var(--ink-secondary)]">
                    Continuous single-breath phrase.
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
          </>
        )}
      </div>

      <Suspense fallback={null}>
        <TrainingGroundQuerySync onSync={(m) => setStudioMode(m)} />
      </Suspense>
    </div>
  );
}
