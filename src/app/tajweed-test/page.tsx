'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Mic,
  Square,
  RotateCcw,
  SkipForward,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Volume2,
  Compass,
  History,
  SlidersHorizontal,
  Target,
  Copy,
  Check,
} from 'lucide-react';
import { unlockAudioSync, unlockWebAudio, formatMicErrorMessage, playAudioUrlSync, stopSharedAudio } from '@/lib/audio/iosUnlock';
import { getTajweedClient, getTajweedModel, prefetchTajweedModel } from '@/lib/quranlab/client';
import { runFeedbackEngine, type EngineResult } from '@/lib/feedback/engine';
import {
  analyzeAyahTajweed,
  extract20msFrameTelemetry,
  computeCompositeWordScore,
  PersonalHarakahBeatTimer,
  TAJWEED_DRILL_DECKS,
  loadTajweedMasteryTracker,
  recordTajweedDrillResult,
  type FrameTelemetry,
  type TelemetryEmaState,
  type TajweedMasteryMap,
  type TajweedDrillDeckId,
} from '@/lib/tajweedRules';
import { MakhrajTrainerPanel } from '@/components/tajweed/MakhrajTrainerPanel';
import {
  getStagesForMode,
  buildTajweedTestReport,
  loadTajweedTestStorage,
  saveTajweedTestReport,
  type TajweedTestMode,
  type TajweedTestStage,
  type TajweedTestStageResult,
  type TajweedTestReport,
  type TajweedTestStorageData,
} from '@/lib/tajweedTest';
import { UstadhGuideBanner } from '@/components/ui/UstadhGuideBanner';
import { HafsExceptionsPanel } from '@/components/tajweed/HafsExceptionsPanel';
import { getRuleAudioExample } from '@/data/tajweedRuleAudioExamples';
import { playQariAyahSync, stopQariPlayback } from '@/lib/audio/qariPlaybackController';
import { fetchSurah } from '@/lib/api/quran';
import { OnnxAsrOptInCard } from '@/components/audio/OnnxAsrOptInCard';
import {
  getFocusedVocalStream,
  createVocalFocusChain,
  AdaptiveRmsNormalizer,
} from '@/lib/audio/micStreamManager';
import {
  isTilawaEnabled,
  startTilawaMemorization,
  closeTilawaSession,
  type TilawaSessionHandle,
} from '@/lib/audio/tilawaEngine';
import {
  evaluateRecitationTake,
  createInitialTilawaTrackingState,
  applyTilawaEvent,
  type TilawaSessionTrackingState,
  type TilawaEventLike,
} from '@/lib/audio/unifiedRecitationEvaluator';
import { MistakeSnippetCompareList } from '@/components/coach/RecitationFeedbackCard';
import {
  deleteMistakeSnippet,
  getMistakeSnippets,
  type MistakeAudioSnippet,
} from '@/lib/offline/storage';
import { TAJWEED_SYLLABUS, type TajweedLesson } from '@/data/tajweedSyllabus';
import { X } from 'lucide-react';

const SITE_CLASS_LABELS: Record<string, string> = {
  vowel_sub: 'Vowel substitution',
  short_to_long: 'Short vowel lengthened',
  long_to_short: 'Long vowel shortened',
  missing_long: 'Dropped elongation',
  cons_sub: 'Consonant makhraj shift',
  extra: 'Added articulation',
  missed: 'Skipped letter / unit',
};

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function scoreTone(score: number | null): string {
  if (score === null) return 'text-[#635E56] dark:text-[#968E82]';
  if (score >= 85) return 'text-[#236B4E] dark:text-[#3FA37A]';
  if (score >= 65) return 'text-[#B57C24] dark:text-[#D19B41]';
  return 'text-[#A8382B] dark:text-[#E05E54]';
}

function barTone(score: number | null): string {
  if (score === null) return 'bg-[#DCD6C8] dark:bg-[#2B2824]';
  if (score >= 85) return 'bg-[#236B4E] dark:bg-[#3FA37A]';
  if (score >= 65) return 'bg-[#B57C24] dark:bg-[#D19B41]';
  return 'bg-[#A8382B] dark:bg-[#E05E54]';
}

function getEveryAyahHusaryUrl(surah: number, ayah: number): string {
  const s = String(surah).padStart(3, '0');
  const a = String(ayah).padStart(3, '0');
  return `https://everyayah.com/data/Husary_128kbps/${s}${a}.mp3`;
}

interface RemediationTarget {
  title: string;
  issue: string;
  score: number | null;
  surah: number;
  ayah: number;
  atlasAnchor: string;
}

function findLessonForAnchor(atlasAnchor: string): TajweedLesson | null {
  for (const mod of TAJWEED_SYLLABUS) {
    for (const lesson of mod.lessons) {
      if (
        lesson.id.includes(atlasAnchor) ||
        atlasAnchor.includes(lesson.id.split('-')[0]) ||
        (atlasAnchor.includes('madd') && mod.id.includes('madd')) ||
        (atlasAnchor.includes('ghunnah') && mod.id.includes('noon')) ||
        (atlasAnchor.includes('qalqalah') && lesson.id.includes('qalqalah')) ||
        (atlasAnchor.includes('tafkheem') && mod.id.includes('tafkheem'))
      ) {
        return lesson;
      }
    }
  }
  return TAJWEED_SYLLABUS[0].lessons[0] ?? null;
}

export default function ComprehensiveTajweedTestPage() {
  const [testMode, setTestMode] = useState<TajweedTestMode>('comprehensive');
  const [storage, setStorage] = useState<TajweedTestStorageData>({ history: [], latest: null });
  const [viewMode, setViewMode] = useState<'exam' | 'report' | 'makhraj' | 'decks'>('exam');
  const [masteryMap, setMasteryMap] = useState<TajweedMasteryMap>(() => loadTajweedMasteryTracker());
  const [acousticOverlayMistakeId, setAcousticOverlayMistakeId] = useState<string | null>(null);
  const beatTimerRef = useRef<PersonalHarakahBeatTimer>(new PersonalHarakahBeatTimer(155));
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const [stageResults, setStageResults] = useState<Record<string, TajweedTestStageResult>>({});
  const [activeReport, setActiveReport] = useState<TajweedTestReport | null>(null);
  const [mistakeSnippets, setMistakeSnippets] = useState<MistakeAudioSnippet[]>([]);
  const [remediationTarget, setRemediationTarget] = useState<RemediationTarget | null>(null);

  // Model & streaming state
  const [modelReady, setModelReady] = useState(false);
  const [isLoadingModel, setIsLoadingModel] = useState(false);
  const [wasmProgress, setWasmProgress] = useState<{ bytesDone: number; bytesTotal: number } | null>(
    null
  );
  const [copiedUstadhReport, setCopiedUstadhReport] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [sdkError, setSdkError] = useState<string | null>(null);
  const [noCalibrationNote, setNoCalibrationNote] = useState(false);

  // Live capture state
  const [settledText, setSettledText] = useState('');
  const [tailText, setTailText] = useState('');
  const [telemetry, setTelemetry] = useState<FrameTelemetry | null>(null);

  // Post-take & inline rule reference playback
  const [isPlayingRef, setIsPlayingRef] = useState(false);
  const [playingRuleMode, setPlayingRuleMode] = useState<'example' | 'contrast' | null>(null);
  const [exampleSliceMode, setExampleSliceMode] = useState<'phrase' | 'full'>('phrase');
  const [refAudioError, setRefAudioError] = useState<string | null>(null);

  const modelRef = useRef<Awaited<ReturnType<typeof getTajweedModel>> | null>(null);
  const sessionRef = useRef<any>(null);
  const emaRef = useRef<TelemetryEmaState>({ ghunnah: null, tafkheem: null });
  const stageSnapshotsRef = useRef<FrameTelemetry[]>([]);
  const tilawaSessionRef = useRef<TilawaSessionHandle | null>(null);
  const tilawaTrackRef = useRef<TilawaSessionTrackingState>(createInitialTilawaTrackingState());
  const [tilawaTracking, setTilawaTracking] = useState<TilawaSessionTrackingState>(
    createInitialTilawaTrackingState
  );
  const refAudioRef = useRef<HTMLAudioElement | null>(null);

  const stages = useMemo(() => getStagesForMode(testMode), [testMode]);
  const currentStage: TajweedTestStage = stages[activeStageIdx] ?? stages[0];
  const currentResult = stageResults[currentStage.id] ?? null;
  const [verifiedStageArabicMap, setVerifiedStageArabicMap] = useState<Record<string, string>>({});

  useEffect(() => {
    const key = `${currentStage.surah}:${currentStage.ayah}`;
    if (verifiedStageArabicMap[key]) return;
    let active = true;
    fetchSurah(currentStage.surah)
      .then((res) => {
        if (!active) return;
        const found = res.ayahs.find((a) => a.numberInSurah === currentStage.ayah);
        if (found?.text) {
          setVerifiedStageArabicMap((prev) => ({ ...prev, [key]: found.text }));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [currentStage.surah, currentStage.ayah, verifiedStageArabicMap]);

  const displayedStageArabic =
    verifiedStageArabicMap[`${currentStage.surah}:${currentStage.ayah}`] ?? currentStage.arabic;

  const ayahWords = useMemo(
    () => displayedStageArabic.trim().split(/\s+/).filter(Boolean),
    [displayedStageArabic]
  );

  const ayahAnalysis = useMemo(
    () =>
      analyzeAyahTajweed(ayahWords, {
        surahNumber: currentStage.surah,
        ayahNumber: currentStage.ayah,
      }),
    [ayahWords, currentStage.surah, currentStage.ayah]
  );

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const modeParam = new URLSearchParams(window.location.search).get('mode');
      if (modeParam === 'quick' || modeParam === 'comprehensive') {
        setTestMode(modeParam);
      }
    }
    const loaded = loadTajweedTestStorage();
    setStorage(loaded);
    if (loaded.latest) {
      setActiveReport(loaded.latest);
    }
    getMistakeSnippets().then(setMistakeSnippets).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setIsLoadingModel(true);
    prefetchTajweedModel((p) => {
      if (active) setWasmProgress(p);
    })
      .then(() => getTajweedModel())
      .then((m) => {
        if (!active) return;
        modelRef.current = m;
        setWasmProgress(null);
        setModelReady(true);
      })
      .catch(() => {
        // Defer error surface until user starts recording
      })
      .finally(() => {
        if (active) setIsLoadingModel(false);
      });

    return () => {
      active = false;
      if (sessionRef.current) {
        try {
          sessionRef.current.finish();
        } catch {
          // ignore
        }
      }
      if (refAudioRef.current) {
        refAudioRef.current.pause();
        refAudioRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (refAudioRef.current) {
      refAudioRef.current.pause();
      refAudioRef.current = null;
    }
    setIsPlayingRef(false);
    setRefAudioError(null);
    setSettledText('');
    setTailText('');
    setTelemetry(null);
    setSdkError(null);
    setNoCalibrationNote(false);
  }, [activeStageIdx, testMode]);

  const ensureModel = useCallback(async () => {
    if (modelRef.current) return modelRef.current;
    setIsLoadingModel(true);
    try {
      await prefetchTajweedModel();
      const m = await getTajweedModel();
      modelRef.current = m;
      setModelReady(true);
      return m;
    } finally {
      setIsLoadingModel(false);
    }
  }, []);

  const scoreStageCapture = useCallback(
    (
      stage: TajweedTestStage,
      heardText: string,
      snaps: FrameTelemetry[],
      engineResult: EngineResult | null,
      settledCountWords: number
    ): TajweedTestStageResult => {
      const words = stage.arabic.trim().split(/\s+/).filter(Boolean);
      const analysis = analyzeAyahTajweed(words, {
        surahNumber: stage.surah,
        ayahNumber: stage.ayah,
      });

      const weakPoints: string[] = [];
      let compositeAvg = 82;

      if (engineResult) {
        const wordCount = Math.max(words.length, engineResult.words.length);
        const scores: number[] = [];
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
          const snap =
            snaps.length > 0
              ? snaps[Math.min(snaps.length - 1, Math.floor((wi / Math.max(1, wordCount)) * snaps.length))]
              : null;

          const comp = computeCompositeWordScore({
            wordIndex: wi,
            rules: analysis.words[wi]?.rules ?? [],
            phonemeSettled: wi < settledCountWords || true,
            engineWordFlagged: Boolean(wEngine?.flagged.strict),
            engineSiteReasons: siteReasons,
            engineMaddRatio: maddOnWord?.ratio ?? null,
            engineMaddFlagged: Boolean(maddOnWord?.flagged.strict),
            engineQalqalahFlagged: Boolean(qalOnWord?.flagged.strict),
            telemetrySnapshot: snap,
          });
          scores.push(comp.score);
          for (const r of comp.reasons) {
            if (!weakPoints.includes(r)) weakPoints.push(r);
          }
        }
        compositeAvg =
          scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 82;
      } else {
        const clarities = snaps
          .map((s) => s.consonantClarityPct)
          .filter((v): v is number => v !== null);
        compositeAvg =
          clarities.length > 0
            ? clampScore(clarities.reduce((a, b) => a + b, 0) / clarities.length)
            : heardText.trim().length > 0
              ? 78
              : 0;
        weakPoints.push('Scored using 20ms acoustic telemetry (model calibration unavailable).');
      }

      const avg = (vals: Array<number | null>): number | null => {
        const valid = vals.filter((v): v is number => v !== null && Number.isFinite(v));
        if (valid.length === 0) return null;
        return Math.round(valid.reduce((a, b) => a + b, 0) / valid.length);
      };

      const ghunnahPct = avg(snaps.map((s) => s.ghunnahPct));
      const tafkheemPct = avg(snaps.map((s) => s.tafkheemPct));
      const consonantClarityPct = avg(snaps.map((s) => s.consonantClarityPct));

      const maddValues = snaps
        .map((s) => s.maddBeats)
        .filter((v): v is number => v !== null && v > 0);
      const maddBeatsObserved =
        maddValues.length > 0 ? Number(Math.max(...maddValues).toFixed(1)) : null;

      const targetMaddRule = analysis.words
        .flatMap((w) => w.rules)
        .find((r) => r.family === 'madd' && r.targetBeats !== null);
      const targetMaddBeats = targetMaddRule?.targetBeats ?? null;

      if (targetMaddBeats !== null && maddBeatsObserved !== null && maddBeatsObserved < targetMaddBeats - 0.7) {
        const msg = `${targetMaddRule?.nameEn ?? 'Madd'} cut short at ${maddBeatsObserved.toFixed(1)}/${targetMaddBeats} beats`;
        if (!weakPoints.includes(msg)) weakPoints.unshift(msg);
      }

      if (stage.axis === 'ghunnah' && ghunnahPct !== null && ghunnahPct < 40) {
        const msg = `Low Ghunnah resonance (${ghunnahPct}%) on nasal sites`;
        if (!weakPoints.includes(msg)) weakPoints.unshift(msg);
      }

      if (stage.axis === 'tafkheem' && tafkheemPct !== null && tafkheemPct < 40) {
        const msg = `Tafkheem too light (${tafkheemPct}%) on heavy letters`;
        if (!weakPoints.includes(msg)) weakPoints.unshift(msg);
      }

      if (weakPoints.length === 0) {
        weakPoints.push('Clean rule execution across detected Tajweed sites.');
      }

      return {
        stageId: stage.id,
        stageNumber: stage.stageNumber,
        title: stage.title,
        axis: stage.axis,
        atlasAnchor: stage.atlasAnchor,
        surah: stage.surah,
        ayah: stage.ayah,
        skipped: false,
        score: compositeAvg,
        ghunnahPct,
        tafkheemPct,
        maddBeatsObserved,
        targetMaddBeats,
        consonantClarityPct,
        heardText: heardText.trim() || '—',
        weakPoints: weakPoints.slice(0, 4),
      };
    },
    []
  );

  const startStageTake = useCallback(async () => {
    if (isListening) return;
    await unlockWebAudio();
    setSdkError(null);
    setNoCalibrationNote(false);
    setSettledText('');
    setTailText('');
    setTelemetry(null);
    emaRef.current = { ghunnah: null, tafkheem: null };
    stageSnapshotsRef.current = [];
    tilawaTrackRef.current = createInitialTilawaTrackingState();
    setTilawaTracking(createInitialTilawaTrackingState());

    if (refAudioRef.current) {
      refAudioRef.current.pause();
      setIsPlayingRef(false);
    }

    let micStream: MediaStream | null = null;
    let micCtx: AudioContext | null = null;
    let micProc: ScriptProcessorNode | null = null;
    let micChain: ReturnType<typeof createVocalFocusChain> | null = null;

    const cleanupMic = () => {
      try {
        micProc?.disconnect();
        micChain?.disconnect();
        micStream?.getTracks().forEach((t) => t.stop());
        if (micCtx && micCtx.state !== 'closed') {
          void micCtx.close().catch(() => {});
        }
      } catch {
        // ignore
      }
      if (tilawaSessionRef.current) {
        void closeTilawaSession(tilawaSessionRef.current);
        tilawaSessionRef.current = null;
      }
    };

    try {
      const [model, stream] = await Promise.all([ensureModel(), getFocusedVocalStream()]);
      micStream = stream;
      const client = await getTajweedClient();
      const diag = await client.diagnose();

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      micCtx = ctx;
      const chain = createVocalFocusChain(ctx, stream);
      micChain = chain;
      const rmsNormalizer = new AdaptiveRmsNormalizer({ targetRms: 0.18, maxGain: 3.0 });

      const session = model.session({
        sampleRate: 16000,
        endOnSilenceMs: 1650,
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

      if (isTilawaEnabled()) {
        startTilawaMemorization({
          surah: currentStage.surah,
          fromAyah: currentStage.ayah,
          toAyah: currentStage.ayah,
        })
          .then((tSession) => {
            tilawaSessionRef.current = tSession;
            tSession.subscribe((ev) => {
              const next = applyTilawaEvent(
                tilawaTrackRef.current,
                ev as unknown as TilawaEventLike,
                ayahWords
              );
              tilawaTrackRef.current = next;
              setTilawaTracking(next);
            });
          })
          .catch(() => {});
      }

      const proc = ctx.createScriptProcessor(2048, 1, 1);
      micProc = proc;
      proc.onaudioprocess = (ev) => {
        const raw = ev.inputBuffer.getChannelData(0);
        const ratio = ctx.sampleRate / 16000;
        const len = Math.max(1, Math.floor(raw.length / ratio));
        const downsampled = new Float32Array(len);
        for (let i = 0; i < len; i++) {
          downsampled[i] = raw[Math.floor(i * ratio)] ?? 0;
        }
        const pcm16k = rmsNormalizer.process(downsampled);
        if (tilawaSessionRef.current && tilawaSessionRef.current.state === 'active') {
          void tilawaSessionRef.current.pushAudio(pcm16k, 16000).catch(() => {});
        }
        try {
          session.push(pcm16k);
        } catch {
          // ignore
        }
      };
      chain.outputNode.connect(proc);
      proc.connect(ctx.destination);
      setIsListening(true);

      let finalText = '';
      let finalSettledWordsCount = 0;

      for await (const chunk of session.chunks) {
        const tokens = chunk.decoded.tokens;
        const settledCount = chunk.decoded.settled;
        const decodedWords = chunk.decoded.words ?? [];

        const activeWordIdx =
          tilawaTrackRef.current.activeWordIndex0 !== null
            ? Math.max(0, Math.min(ayahWords.length - 1, tilawaTrackRef.current.activeWordIndex0))
            : Math.max(0, Math.min(ayahWords.length - 1, decodedWords.length - 1));
        const activeRules = ayahAnalysis.words[activeWordIdx]?.rules ?? [];
        const snap = extract20msFrameTelemetry(chunk, activeRules, emaRef.current);
        emaRef.current = snap.ema;
        setTelemetry(snap);
        stageSnapshotsRef.current.push(snap);

        let cumTokens = 0;
        let settledWords = 0;
        for (const w of decodedWords) {
          cumTokens += w.tokens.length;
          if (cumTokens <= settledCount) settledWords++;
          else break;
        }
        finalSettledWordsCount = chunk.decoded.isFinal ? decodedWords.length : settledWords;
        finalText = chunk.decoded.text;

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

        if (chunk.decoded.isFinal) break;
      }

      const heads = await session.finish();
      sessionRef.current = null;
      setIsListening(false);

      let engineResult: EngineResult | null = null;
      if (!model.calibration) {
        setNoCalibrationNote(true);
      } else if (model.reference) {
        const logProbs = heads.get('log_probs');
        const inter1 = heads.get('inter1_log_probs');
        const timing = heads.get('timing_log_probs');
        const qal = heads.get('attr_qalqalah');
        const gem = heads.get('gem');

        if (logProbs && inter1 && timing) {
          const refUnits = await model.reference.units(currentStage.surah, currentStage.ayah);
          engineResult = runFeedbackEngine({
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
        }
      }

      const captured = scoreStageCapture(
        currentStage,
        finalText,
        stageSnapshotsRef.current,
        engineResult,
        finalSettledWordsCount
      );

      evaluateRecitationTake({
        expectedWords: ayahWords,
        surahNumber: currentStage.surah,
        ayahNumber: currentStage.ayah,
        spokenText: finalText || undefined,
      });

      session.reportRecited(currentStage.surah, currentStage.ayah, currentStage.ayah, {
        outcome:
          captured.score >= 85
            ? { correct: true }
            : { correct: false, mistakes: Math.max(1, Math.round((100 - captured.score) / 20)) },
      });

      cleanupMic();
      setStageResults((prev) => ({
        ...prev,
        [currentStage.id]: captured,
      }));
    } catch (err: any) {
      cleanupMic();
      sessionRef.current = null;
      setIsListening(false);
      setSdkError(formatMicErrorMessage(err));
    }
  }, [
    ayahAnalysis.words,
    ayahWords.length,
    currentStage,
    ensureModel,
    isListening,
    scoreStageCapture,
  ]);

  const stopStageTake = useCallback(async () => {
    if (!sessionRef.current) return;
    try {
      await sessionRef.current.finish();
    } catch {
      // ignore
    }
    sessionRef.current = null;
    setIsListening(false);
  }, []);

  const finalizeAndSave = useCallback(
    (resultsMap: Record<string, TajweedTestStageResult>) => {
      const ordered: TajweedTestStageResult[] = stages.map(
        (s) =>
          resultsMap[s.id] ?? {
            stageId: s.id,
            stageNumber: s.stageNumber,
            title: s.title,
            axis: s.axis,
            atlasAnchor: s.atlasAnchor,
            surah: s.surah,
            ayah: s.ayah,
            skipped: true,
            score: 0,
            ghunnahPct: null,
            tafkheemPct: null,
            maddBeatsObserved: null,
            targetMaddBeats: null,
            consonantClarityPct: null,
            heardText: 'Skipped',
            weakPoints: ['Stage skipped by learner.'],
          }
      );
      const report = buildTajweedTestReport(testMode, ordered, storage.history.length + 1);
      const updated = saveTajweedTestReport(report);
      setStorage(updated);
      setActiveReport(report);
      setViewMode('report');
    },
    [stages, storage.history.length, testMode]
  );

  const handleSkipStage = useCallback(() => {
    if (isListening) return;
    const skippedResult: TajweedTestStageResult = {
      stageId: currentStage.id,
      stageNumber: currentStage.stageNumber,
      title: currentStage.title,
      axis: currentStage.axis,
      atlasAnchor: currentStage.atlasAnchor,
      surah: currentStage.surah,
      ayah: currentStage.ayah,
      skipped: true,
      score: 0,
      ghunnahPct: null,
      tafkheemPct: null,
      maddBeatsObserved: null,
      targetMaddBeats: null,
      consonantClarityPct: null,
      heardText: 'Skipped',
      weakPoints: ['Stage skipped by learner.'],
    };

    const nextResults = { ...stageResults, [currentStage.id]: skippedResult };
    setStageResults(nextResults);

    if (activeStageIdx < stages.length - 1) {
      setActiveStageIdx((idx) => idx + 1);
    } else {
      finalizeAndSave(nextResults);
    }
  }, [activeStageIdx, currentStage, finalizeAndSave, isListening, stageResults, stages.length]);

  const handleNextOrFinish = useCallback(() => {
    if (isListening) return;
    if (activeStageIdx < stages.length - 1) {
      setActiveStageIdx((idx) => idx + 1);
      return;
    }
    finalizeAndSave(stageResults);
  }, [activeStageIdx, finalizeAndSave, isListening, stageResults, stages.length]);

  const handleSwitchMode = useCallback(
    (mode: TajweedTestMode) => {
      if (isListening) return;
      setTestMode(mode);
      setActiveStageIdx(0);
      setStageResults({});
      setViewMode('exam');
    },
    [isListening]
  );

  useEffect(() => {
    return () => {
      stopQariPlayback();
    };
  }, []);

  useEffect(() => {
    stopQariPlayback();
    setPlayingRuleMode(null);
    setIsPlayingRef(false);
  }, [currentStage.id, currentStage.surah, currentStage.ayah, testMode]);

  const currentRuleAudio = useMemo(
    () => getRuleAudioExample(currentStage.id, currentStage.surah, currentStage.ayah),
    [currentStage.id, currentStage.surah, currentStage.ayah]
  );

  const handlePlayRuleAudio = useCallback(
    (which: 'example' | 'contrast') => {
      setRefAudioError(null);
      if (playingRuleMode === which) {
        stopQariPlayback();
        setPlayingRuleMode(null);
        return;
      }
      stopQariPlayback();
      setIsPlayingRef(false);

      // Always bind 'example' playback directly to the currently displayed stage's (surah, ayah)
      const isContrast = which === 'contrast' && Boolean(currentRuleAudio.contrastAyah);
      const targetSurah = isContrast ? currentRuleAudio.contrastAyah!.surah : currentStage.surah;
      const targetAyah = isContrast ? currentRuleAudio.contrastAyah!.ayah : currentStage.ayah;

      const canUseRuleSlice =
        exampleSliceMode === 'phrase' &&
        (isContrast ||
          (currentRuleAudio.surah === currentStage.surah &&
            currentRuleAudio.ayah === currentStage.ayah));

      const sliceTarget = isContrast ? currentRuleAudio.contrastAyah! : currentRuleAudio;
      const total = Math.max(1, sliceTarget.totalWordsInAyah);

      setPlayingRuleMode(which);
      refAudioRef.current = playQariAyahSync({
        reciterIdOrSlug: 'Husary_128kbps',
        surah: targetSurah,
        ayah: targetAyah,
        showOfflineToast: true,
        sliceRatio: canUseRuleSlice
          ? {
              startRatio: sliceTarget.startWordIndex / total,
              endRatio: Math.min(1, (sliceTarget.endWordIndex + 1) / total),
            }
          : undefined,
        onPlaying: () => setPlayingRuleMode(which),
        onEnded: () => setPlayingRuleMode(null),
        onBlocked: () => {
          setPlayingRuleMode(null);
          setRefAudioError('Playback blocked by browser autoplay policy—tap Hear Rule Example again.');
        },
        onError: (msg) => {
          setPlayingRuleMode(null);
          setRefAudioError(msg);
        },
      });
    },
    [
      currentRuleAudio,
      currentStage.ayah,
      currentStage.surah,
      exampleSliceMode,
      playingRuleMode,
    ]
  );

  const toggleReferenceAudio = useCallback(() => {
    setRefAudioError(null);
    if (isPlayingRef) {
      refAudioRef.current?.pause();
      stopQariPlayback();
      setIsPlayingRef(false);
      return;
    }
    setIsPlayingRef(true);
    refAudioRef.current = playQariAyahSync({
      reciterIdOrSlug: 'Husary_128kbps',
      surah: currentStage.surah,
      ayah: currentStage.ayah,
      showOfflineToast: true,
      onEnded: () => setIsPlayingRef(false),
      onError: (msg) => {
        setIsPlayingRef(false);
        setRefAudioError(msg);
      },
      onBlocked: () => {
        setIsPlayingRef(false);
        setRefAudioError('Playback blocked by browser autoplay policy—tap Play again.');
      },
    });
  }, [currentStage.ayah, currentStage.surah, isPlayingRef]);

  const firstAttempt = storage.history.length > 0 ? storage.history[0] : null;
  const loggedCount = stages.filter((s) => Boolean(stageResults[s.id])).length;

  return (
    <div className="min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--ink-primary)] pb-24">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 space-y-6">
        {/* Header */}
        <header className="border-b border-[var(--border-hairline)] pb-5 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#236B4E]">
              Tajweed Lab · Rule Assessment &amp; Practice
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-[-0.02em]">
              Tajweed Lab
            </h1>
            <p className="text-sm text-[var(--ink-secondary)] max-w-2xl leading-relaxed">
              Check recitation rule accuracy, compare your saved takes alongside a Qari, and practice three targeted verses per rule.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0" dir="ltr">
            <OnnxAsrOptInCard variant="pill" />
            <UstadhGuideBanner
              storageKey="tajweed_lab"
              pillarLabel="Tajweed Lab"
              accent="emerald"
              steps={[
                {
                  title: 'Run 6 or 12 Stages',
                  detail: 'Pick the Quick 6-Stage check or Full 12-Stage Hafs exam and recite each verse cold.',
                },
                {
                  title: 'Compare Mistakes',
                  detail: 'Listen to saved 2-second takes side-by-side with Al-Husary in the replay ledger.',
                },
                {
                  title: 'Practice Targeted Verses',
                  detail: 'Tap any flagged rule to inspect its mouth mechanics, minimal pairs, and 3 targeted verses.',
                },
              ]}
            />
            {storage.latest && (
              <button
                type="button"
                onClick={() => {
                  setActiveReport(storage.latest);
                  setViewMode(viewMode === 'report' ? 'exam' : 'report');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs font-medium rounded-[4px] hover:border-[var(--accent-brass)] transition-colors"
              >
                <History className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>
                  {viewMode === 'report'
                    ? 'Back to Diagnostic Exam'
                    : `Verses to Fix (#${storage.latest.attemptNumber} · ${storage.latest.overallScore}%)`}
                </span>
              </button>
            )}
          </div>
        </header>

        {/* Assessment Launcher Mode Bar */}
        <div
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] p-3"
          dir="ltr"
        >
          <div className="inline-flex flex-wrap border border-[var(--border-hairline)] rounded-[4px] overflow-hidden bg-[var(--bg-canvas)]">
            <button
              type="button"
              disabled={isListening}
              onClick={() => {
                setViewMode('exam');
                handleSwitchMode('quick');
              }}
              className={`px-3 py-2 min-h-[38px] text-xs font-medium transition-colors disabled:opacity-50 ${
                viewMode === 'exam' && testMode === 'quick'
                  ? 'bg-[var(--ink-primary)] text-[var(--bg-elevated)]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              6-Stage Quick Diagnostic
            </button>
            <button
              type="button"
              disabled={isListening}
              onClick={() => {
                setViewMode('exam');
                handleSwitchMode('comprehensive');
              }}
              className={`px-3 py-2 min-h-[38px] text-xs font-medium transition-colors border-l border-[var(--border-hairline)] disabled:opacity-50 ${
                viewMode === 'exam' && testMode === 'comprehensive'
                  ? 'bg-[var(--ink-primary)] text-[var(--bg-elevated)]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              12-Stage Comprehensive (Mufradat Hafs)
            </button>
            <button
              type="button"
              disabled={isListening}
              onClick={() => {
                if (storage.latest) {
                  setActiveReport(storage.latest);
                  setViewMode('report');
                } else {
                  setRemediationTarget({
                    title: 'Targeted Rule Remediation',
                    issue: 'Inspect articulatory placement, minimal pairs & 3 targeted verses.',
                    score: null,
                    surah: 1,
                    ayah: 7,
                    atlasAnchor: 'ghunnah',
                  });
                }
              }}
              className={`px-3 py-2 min-h-[38px] text-xs font-medium transition-colors border-l border-[var(--border-hairline)] disabled:opacity-50 ${
                viewMode === 'report'
                  ? 'bg-[#236B4E] text-[#FAF8F2]'
                  : 'text-[#236B4E] hover:bg-[#236B4E]/10'
              }`}
            >
              Targeted Weak-Rule Drills
            </button>
            <button
              type="button"
              disabled={isListening}
              onClick={() => setViewMode('makhraj')}
              className={`px-3 py-2 min-h-[38px] text-xs font-medium transition-colors border-l border-[var(--border-hairline)] disabled:opacity-50 ${
                viewMode === 'makhraj'
                  ? 'bg-[#236B4E] text-[#FAF8F2]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Makhraj Drills
            </button>
            <button
              type="button"
              disabled={isListening}
              onClick={() => setViewMode('decks')}
              className={`px-3 py-2 min-h-[38px] text-xs font-medium transition-colors border-l border-[var(--border-hairline)] disabled:opacity-50 ${
                viewMode === 'decks'
                  ? 'bg-[#B57C24] text-[#FAF8F2]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Rule Drill Decks
            </button>
          </div>

          <div className="font-mono text-[11px] tabular-nums text-[var(--ink-secondary)]">
            {loggedCount} / {stages.length} STAGES CAPTURED
          </div>
        </div>

        {/* MAKHRAJ DRILLS VIEW */}
        {viewMode === 'makhraj' && <MakhrajTrainerPanel />}

        {/* RULE DRILL DECKS & PERSISTENT MASTERY TRACKER */}
        {viewMode === 'decks' && (
          <section className="space-y-4" dir="ltr">
            <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] p-5 space-y-4">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#B57C24] block">
                  Rule-Specific Drill Queues
                </span>
                <h2 className="text-lg font-semibold">
                  Persistent Tajweed Mastery Tracker
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {TAJWEED_DRILL_DECKS.map((deck) => {
                  const stats = masteryMap[deck.id] ?? { attempts: 0, passed: 0, accuracyPct: 0 };
                  return (
                    <div
                      key={deck.id}
                      className="p-4 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[3px] space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold">{deck.title}</div>
                          <div className="text-xs text-[var(--ink-secondary)]">{deck.subtitle}</div>
                        </div>
                        <span className="font-mono text-xs tabular-nums text-[#236B4E] font-semibold">
                          {stats.attempts > 0 ? `${stats.accuracyPct}%` : '—'}
                        </span>
                      </div>

                      <div className="h-1.5 w-full bg-[var(--border-hairline)] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#236B4E] transition-all"
                          style={{ width: `${stats.accuracyPct}%` }}
                        />
                      </div>

                      <div className="space-y-2">
                        {deck.sampleVerses.map((v) => (
                          <div
                            key={`${deck.id}-${v.surah}-${v.ayah}`}
                            className="p-2 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[3px] flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="px-1.5 py-0.5 border border-[#236B4E]/40 bg-[#236B4E]/10 text-[#236B4E] rounded-[2px] font-mono text-[9px] uppercase tracking-wider">
                                  Surah {v.surah}:{v.ayah}
                                </span>
                                <span className="font-mono text-[10px] text-[var(--ink-secondary)] truncate">
                                  {v.label}
                                </span>
                              </div>
                              <div dir="rtl" lang="ar" className="font-quran text-base text-[var(--ink-primary)] truncate">
                                {v.arabicText}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                stopQariPlayback();
                                void playQariAyahSync({
                                  reciterIdOrSlug: 'Husary_128kbps',
                                  surah: v.surah,
                                  ayah: v.ayah,
                                });
                              }}
                              className="px-2.5 py-1.5 border border-[#236B4E] text-[#236B4E] rounded-[2px] font-mono text-[10px] hover:bg-[#236B4E]/10 cursor-pointer shrink-0"
                            >
                              Play ▸
                            </button>
                          </div>
                        ))}
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-[var(--border-hairline)] font-mono text-[10px]">
                        <span className="text-[var(--ink-muted)]">
                          {stats.passed}/{stats.attempts} drills mastered
                        </span>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => setMasteryMap(recordTajweedDrillResult(deck.id as TajweedDrillDeckId, true))}
                            className="px-2 py-0.5 border border-[#236B4E] text-[#236B4E] rounded-[2px] cursor-pointer"
                          >
                            Log Pass
                          </button>
                          <button
                            type="button"
                            onClick={() => setMasteryMap(recordTajweedDrillResult(deck.id as TajweedDrillDeckId, false))}
                            className="px-2 py-0.5 border border-[#A8382B] text-[#A8382B] rounded-[2px] cursor-pointer"
                          >
                            Log Slip
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* REPORT LEDGER VIEW */}
        {viewMode === 'report' && activeReport ? (
          <section className="space-y-8" dir="ltr">
            <div className="grid grid-cols-1 md:grid-cols-4 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] divide-y md:divide-y-0 md:divide-x divide-[#DCD6C8] dark:divide-[#2B2824]">
              <div className="p-5 space-y-1">
                <div className="font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
                  Attempt &amp; Mode
                </div>
                <div className="text-2xl font-mono font-semibold tabular-nums">
                  #{activeReport.attemptNumber}
                </div>
                <div className="text-xs text-[#635E56] dark:text-[#968E82] capitalize">
                  {activeReport.mode} ({activeReport.stages.length} stages)
                </div>
              </div>

              <div className="p-5 space-y-1">
                <div className="font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
                  Mastery Score
                </div>
                <div className={`text-2xl font-mono font-semibold tabular-nums ${scoreTone(activeReport.overallScore)}`}>
                  {activeReport.overallScore}%
                </div>
                <div className="text-xs text-[#635E56] dark:text-[#968E82]">
                  {firstAttempt && activeReport.attemptNumber > 1
                    ? `${activeReport.overallScore - firstAttempt.overallScore >= 0 ? '+' : ''}${
                        activeReport.overallScore - firstAttempt.overallScore
                      }% vs Attempt #1`
                    : 'Baseline benchmark stored'}
                </div>
              </div>

              <div className="p-5 space-y-1">
                <div className="font-mono text-[10px] uppercase tracking-widest text-[#B57C24]">
                  Flagged Weak Points
                </div>
                <div className="text-2xl font-mono font-semibold tabular-nums text-[#B57C24]">
                  {activeReport.weakPointsSummary.length}
                </div>
                <div className="text-xs text-[#635E56] dark:text-[#968E82] truncate">
                  {activeReport.lowestStage
                    ? `Lowest: ${activeReport.lowestStage.title}`
                    : 'No weak stages detected'}
                </div>
              </div>

              <div className="p-5 flex flex-col justify-between gap-2">
                {activeReport.lowestStage ? (
                  <Link
                    href={`/surah/${activeReport.lowestStage.surah}?ayah=${activeReport.lowestStage.ayah}&studio=1`}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#236B4E] text-[#F6F3EC] text-xs font-medium rounded-[2px] hover:opacity-90 transition-opacity"
                  >
                    <Target className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span>Drill My Weakest Rules</span>
                  </Link>
                ) : (
                  <Link
                    href="/tajweed-atlas"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#236B4E] text-[#F6F3EC] text-xs font-medium rounded-[2px]"
                  >
                    <span>Open Tajweed Atlas</span>
                  </Link>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const lines = [
                      `Tajweed Studio — Comprehensive Hafs 'an 'Asim Diagnostic Report`,
                      `Attempt #${activeReport.attemptNumber} (${activeReport.mode})`,
                      `Overall Mastery Score: ${activeReport.overallScore}%`,
                      `Rule Breakdown:`,
                      ...activeReport.stages.map((s) =>
                        s.skipped
                          ? `- Rule ${s.stageNumber} (${s.title}): SKIPPED`
                          : `- Rule ${s.stageNumber} (${s.title}): ${s.score}% | Ghunnah ${s.ghunnahPct ?? '—'}% · Tafkheem ${s.tafkheemPct ?? '—'}% · Madd ${s.maddBeatsObserved ?? '—'}b`
                      ),
                      activeReport.weakPointsSummary.length > 0
                        ? `Pinpointed Weak Points:\n${activeReport.weakPointsSummary
                            .map((w) => `- ${w.title} (${w.score}%): ${w.issue}`)
                            .join('\n')}`
                        : `Pinpointed Weak Points: None`,
                    ];
                    navigator.clipboard?.writeText(lines.join('\n')).then(() => {
                      setCopiedUstadhReport(true);
                      setTimeout(() => setCopiedUstadhReport(false), 2000);
                    });
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] text-xs font-medium rounded-[2px] hover:border-[#236B4E]"
                >
                  {copiedUstadhReport ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#236B4E]" strokeWidth={1.5} />
                      <span className="text-[#236B4E]">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
                      <span>Copy Report for Ustadh</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setStageResults({});
                    setActiveStageIdx(0);
                    setViewMode('exam');
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] text-xs font-medium rounded-[2px] hover:border-[#181715] dark:hover:border-[#EDE8DE]"
                >
                  <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>Retake Diagnostic</span>
                </button>
              </div>
            </div>

            {/* Weak Points Priority Callout */}
            <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] p-6 space-y-4">
              <div className="border-b border-[#DCD6C8] dark:border-[#2B2824] pb-3 flex items-center justify-between">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-widest text-[#A8382B]">
                    Pinpointed Weak Points
                  </div>
                  <h2 className="text-base font-semibold mt-0.5">
                    Specific Acoustic &amp; Tajweed Deviations Found
                  </h2>
                </div>
              </div>

              {activeReport.weakPointsSummary.length > 0 ? (
                <div className="divide-y divide-[#DCD6C8] dark:divide-[#2B2824]">
                  {activeReport.weakPointsSummary.map((wp) => (
                    <div
                      key={wp.stageId}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs font-mono">
                          <span className={scoreTone(wp.score)}>{wp.score}%</span>
                          <span>·</span>
                          <span className="font-sans font-semibold text-sm">{wp.title}</span>
                        </div>
                        <div className="text-xs text-[#635E56] dark:text-[#968E82]">{wp.issue}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setRemediationTarget({
                              title: wp.title,
                              issue: wp.issue,
                              score: wp.score,
                              surah: wp.surah,
                              ayah: wp.ayah,
                              atlasAnchor: wp.atlasAnchor,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#B57C24] text-[#B57C24] bg-[#EFECE3] dark:bg-[#1A1816] text-xs font-medium rounded-[2px] cursor-pointer hover:bg-[#B57C24] hover:text-white transition-colors"
                        >
                          <span>Remediate Rule</span>
                        </button>
                        <Link
                          href={`/surah/${wp.surah}?ayah=${wp.ayah}&studio=1`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#236B4E] text-[#236B4E] text-xs font-medium rounded-[2px] hover:bg-[#236B4E] hover:text-white transition-colors"
                        >
                          <span>Drill {wp.surah}:{wp.ayah}</span>
                          <ArrowRight className="w-3 h-3" strokeWidth={1.5} />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#635E56] dark:text-[#968E82]">
                  No specific rule deviations flagged in recorded stages. Complete all stages cleanly to build your mastery history.
                </p>
              )}
            </div>

            {/* Complete Rule-by-Rule Mastery Ledger */}
            <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816]">
              <div className="px-5 py-4 border-b border-[#DCD6C8] dark:border-[#2B2824] flex items-center justify-between">
                <h2 className="text-base font-semibold">Rule-by-Rule Mastery Ledger</h2>
                <span className="font-mono text-[11px] text-[#635E56] dark:text-[#968E82]">
                  {storage.history.length} saved run{storage.history.length === 1 ? '' : 's'}
                </span>
              </div>

              <div className="divide-y divide-[#DCD6C8] dark:divide-[#2B2824]">
                {activeReport.stages.map((st) => (
                  <div
                    key={st.stageId}
                    className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center"
                  >
                    <div className="lg:col-span-5 space-y-1">
                      <div className="font-mono text-[10px] text-[#635E56] dark:text-[#968E82]">
                        RULE {String(st.stageNumber).padStart(2, '0')} · {st.surah}:{st.ayah}
                      </div>
                      <div className="text-sm font-semibold">{st.title}</div>
                      <div className="text-xs text-[#635E56] dark:text-[#968E82]">
                        {st.weakPoints[0]}
                      </div>
                    </div>

                    <div className="lg:col-span-4 space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                        <span className={st.skipped ? 'text-[#635E56]' : scoreTone(st.score)}>
                          {st.skipped ? 'SKIPPED' : `${st.score}%`}
                        </span>
                        {!st.skipped && st.maddBeatsObserved !== null && (
                          <span className="text-[11px] text-[#635E56] dark:text-[#968E82]">
                            Madd: {st.maddBeatsObserved}
                            {st.targetMaddBeats ? `/${st.targetMaddBeats}` : ''}b
                          </span>
                        )}
                      </div>
                      <div className="h-1.5 w-full bg-[#DCD6C8] dark:bg-[#2B2824] rounded-[1px] overflow-hidden">
                        <div
                          className={`h-full ${st.skipped ? 'bg-[#DCD6C8]' : barTone(st.score)}`}
                          style={{ width: `${st.skipped ? 0 : st.score}%` }}
                        />
                      </div>
                    </div>

                    <div className="lg:col-span-3 flex flex-wrap lg:justify-end gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setRemediationTarget({
                            title: st.title,
                            issue: st.weakPoints[0] ?? 'Inspect articulatory cue and minimal pair contrast.',
                            score: st.skipped ? null : st.score,
                            surah: st.surah,
                            ayah: st.ayah,
                            atlasAnchor: st.atlasAnchor,
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#B57C24] text-[#B57C24] bg-[#F6F3EC] dark:bg-[#121110] text-xs rounded-[2px] cursor-pointer hover:bg-[#B57C24] hover:text-white transition-colors"
                      >
                        Remediate
                      </button>
                      <Link
                        href={`/surah/${st.surah}?ayah=${st.ayah}&studio=1`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] text-xs rounded-[2px] hover:border-[#236B4E]"
                      >
                        Practice
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Embedded Mistake Audio Replay Ledger (Hear My Take vs. Hear Qari) */}
            <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] p-5 space-y-3 rounded-[2px]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCD6C8] dark:border-[#2B2824] pb-3">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-widest text-[#A8382B] block">
                    Mistake Audio Replay Ledger ({mistakeSnippets.length} Cached Clips)
                  </span>
                  <h2 className="text-base font-semibold">
                    Hear My Take vs. Hear Qari Reference
                  </h2>
                </div>
              </div>
              {mistakeSnippets.length > 0 ? (
                <MistakeSnippetCompareList
                  snippets={mistakeSnippets.slice(0, 6)}
                  reciterSubfolder="Husary_128kbps"
                  onDelete={(id) => {
                    deleteMistakeSnippet(id)
                      .then(() => setMistakeSnippets((cur) => cur.filter((s) => s.id !== id)))
                      .catch(() => {});
                  }}
                />
              ) : (
                <p className="text-xs text-[#635E56] dark:text-[#968E82]">
                  2-second mistake audio snippets recorded during Recitation Studio takes will appear here automatically for side-by-side Qari comparison.
                </p>
              )}
            </div>
          </section>
        ) : (
          /* EXAM STAGE INTERFACE */
          <section className="space-y-6">
            {/* Stage Index Grid */}
            <div
              className={`grid grid-cols-2 sm:grid-cols-3 ${
                stages.length === 6 ? 'lg:grid-cols-6' : 'lg:grid-cols-6'
              } border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816]`}
              dir="ltr"
            >
              {stages.map((st, idx) => {
                const res = stageResults[st.id];
                const isActive = idx === activeStageIdx;
                return (
                  <button
                    key={st.id}
                    type="button"
                    disabled={isListening}
                    onClick={() => setActiveStageIdx(idx)}
                    className={`p-3 text-left border-b border-r border-[#DCD6C8] dark:border-[#2B2824] transition-colors ${
                      isActive
                        ? 'bg-[#181715] text-[#F6F3EC] dark:bg-[#EDE8DE] dark:text-[#121110]'
                        : 'hover:bg-[#E7E2D6] dark:hover:bg-[#23201C]'
                    } disabled:opacity-60`}
                  >
                    <div className="flex items-center justify-between gap-1 font-mono text-[10px] uppercase tracking-wider opacity-75">
                      <span>R{String(st.stageNumber).padStart(2, '0')}</span>
                      <span>{res ? (res.skipped ? 'SKIP' : `${res.score}%`) : 'PENDING'}</span>
                    </div>
                    <div className="text-xs font-medium mt-1 truncate">{st.title}</div>
                  </button>
                );
              })}
            </div>

            {/* Cold Diagnostic Integrity Notice */}
            <div
              className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              dir="ltr"
            >
              <div className="flex items-center gap-2 text-[#635E56] dark:text-[#968E82]">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#B57C24] shrink-0" strokeWidth={1.5} />
                <span>
                  <strong className="text-[#181715] dark:text-[#EDE8DE]">Cold Acoustic Grading:</strong>{' '}
                  {currentStage.diagnosticCue}
                </span>
              </div>
              <span className="font-mono text-[11px] shrink-0 text-[#635E56] dark:text-[#968E82]">
                {currentStage.surahLabel}
              </span>
            </div>

            {!modelReady && wasmProgress && wasmProgress.bytesTotal > 0 && (
              <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] p-3 space-y-1.5" dir="ltr">
                <div className="flex justify-between font-mono text-[11px] text-[#635E56] dark:text-[#968E82] tabular-nums">
                  <span>Loading Acoustic Engine...</span>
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

            {/* Stage Card */}
            <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] p-6 sm:p-8 space-y-6">
              <div
                className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-[#DCD6C8] dark:border-[#2B2824] pb-4"
                dir="ltr"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[#635E56] dark:text-[#968E82]">
                    <span>
                      Rule Pillar {String(currentStage.stageNumber).padStart(2, '0')} /{' '}
                      {String(stages.length).padStart(2, '0')}
                    </span>
                    {currentStage.optionalForBeginners && (
                      <span className="px-1.5 py-0.5 border border-[#B57C24] text-[#B57C24] rounded-[2px] text-[10px]">
                        Optional · Advanced Riwayah
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-baseline gap-3">
                    <h2 className="text-xl font-semibold">{currentStage.title}</h2>
                    <span dir="rtl" lang="ar" className="font-quran text-lg text-[#635E56] dark:text-[#968E82]">
                      {currentStage.arabicTitle}
                    </span>
                  </div>
                  {tilawaTracking.confirmedMistakes.length > 0 && (
                    <div className="mt-2 flex flex-col gap-1.5">
                      {tilawaTracking.confirmedMistakes.map((m) => (
                        <div
                          key={m.id}
                          className="px-2.5 py-1.5 border border-[#A8382B]/60 bg-[#A8382B]/10 text-[#A8382B] rounded-[2px] font-mono text-[10px] space-y-0.5"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-1.5 py-0.5 bg-[#A8382B] text-[#FAF8F2] rounded-[2px] text-[9px] font-bold uppercase">
                              {m.letterDiff?.badge ?? 'LETTER SWAP'}
                            </span>
                            <span className="font-semibold">
                              {m.letterDiff
                                ? `Expected ${m.letterDiff.expectedChar} · Heard ${m.letterDiff.spokenChar} (${m.expectedWord})`
                                : `${m.errorClass.replace('_', ' ')}: ${m.expectedWord}`}
                            </span>
                          </div>
                          {m.letterDiff?.makhrajTip && (
                            <div className="text-[#635E56] dark:text-[#968E82]">
                              Makhraj Tip: {m.letterDiff.makhrajTip}
                            </div>
                          )}
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() =>
                                setAcousticOverlayMistakeId(
                                  acousticOverlayMistakeId === m.id ? null : m.id
                                )
                              }
                              className="px-2 py-0.5 border border-[#B57C24] text-[#B57C24] rounded-[2px] text-[10px] cursor-pointer"
                            >
                              {acousticOverlayMistakeId === m.id
                                ? 'Hide Acoustic Overlay'
                                : 'Acoustic Overlay (Me vs. Qari)'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void playQariAyahSync({
                                  reciterIdOrSlug: 'Husary_128kbps',
                                  surah: currentStage.surah,
                                  ayah: currentStage.ayah,
                                })
                              }
                              className="px-2 py-0.5 border border-[#236B4E] text-[#236B4E] rounded-[2px] text-[10px] cursor-pointer"
                            >
                              Play Qari Slice ▸
                            </button>
                          </div>
                          {acousticOverlayMistakeId === m.id && (
                            <div className="mt-1.5 p-2.5 border border-[#B57C24]/40 bg-[var(--bg-canvas)] rounded-[2px] space-y-1 text-[10px] text-[var(--ink-primary)]">
                              <div className="font-semibold text-[#B57C24] uppercase">
                                Acoustic Overlay (Me vs. Qari · {currentStage.surah}:{currentStage.ayah})
                              </div>
                              <div>
                                Amplitude &amp; Qalqalah Burst: Word {m.wordIndex0 + 1} · Personal Beat:{' '}
                                {beatTimerRef.current.getHarakahMs()}ms/harakah
                              </div>
                              <div>
                                F₁/F₂ Bark Curve: Target Isti‘la Z₂−Z₁ ≤ 4.2 Bark vs. Observed{' '}
                                {telemetry?.tafkheemPct !== null && telemetry?.tafkheemPct !== undefined
                                  ? `${telemetry.tafkheemPct}% Tafkheem depth`
                                  : 'Pending acoustic frame'}
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Live 2 / 4 / 6 Beat Fill Meter */}
                  {isListening && telemetry && (
                    <div className="mt-2 p-2.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[3px] space-y-1.5 font-mono text-[10px]" dir="ltr">
                      {(() => {
                        const targetBeats = (telemetry.activeRule?.targetBeats ?? 2) as 2 | 4 | 6;
                        const sustainedMs = (telemetry.maddBeats ?? (telemetry.ghunnahProb ? telemetry.ghunnahProb * 2 : 0)) * beatTimerRef.current.getHarakahMs();
                        const scored = beatTimerRef.current.scoreSustainedDuration(sustainedMs, targetBeats);
                        const lockedEmerald = scored.fillPct >= 100 || scored.status === 'on_target';
                        return (
                          <>
                            <div className="flex items-center justify-between">
                              <span className="uppercase text-[var(--ink-secondary)]">
                                Live Beat Fill Meter ({targetBeats}-Beat Target · {beatTimerRef.current.getHarakahMs()}ms/beat)
                              </span>
                              <span className={lockedEmerald ? 'text-[#236B4E] font-semibold' : 'text-[#B57C24]'}>
                                {scored.actualBeats} / {targetBeats} beats ({scored.fillPct}%)
                              </span>
                            </div>
                            <div className="h-2 w-full bg-[var(--border-hairline)] rounded-full overflow-hidden">
                              <div
                                className={
                                  lockedEmerald
                                    ? 'h-full bg-[#236B4E] transition-all duration-100'
                                    : 'h-full bg-[#B57C24] transition-all duration-100'
                                }
                                style={{ width: `${scored.fillPct}%` }}
                              />
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {currentStage.targetRules.map((rule) => (
                    <span
                      key={rule}
                      className="px-2 py-1 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] font-mono text-[11px] rounded-[2px]"
                    >
                      {rule}
                    </span>
                  ))}
                </div>
              </div>

              {/* Unbroken Uthmani Verse Reading Frame + Inline Qari Rule Example */}
              <div className="py-6 sm:py-8 px-4 sm:px-6 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] space-y-4">
                <div dir="ltr" className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 border border-[#236B4E]/40 bg-[#236B4E]/10 text-[#236B4E] rounded-[2px] font-mono text-[10px] uppercase tracking-wider">
                    Surah {currentStage.surah}:{currentStage.ayah}
                  </span>
                  <span className="font-mono text-[10px] text-[var(--ink-muted)]">
                    EveryAyah {String(currentStage.surah).padStart(3, '0')}
                    {String(currentStage.ayah).padStart(3, '0')}.mp3
                  </span>
                </div>
                <p
                  dir="rtl"
                  lang="ar"
                  className="font-quran text-[26px] sm:text-[32px] md:text-[36px] leading-[2.2] py-1 text-center text-[#181715] dark:text-[#EDE8DE]"
                >
                  {ayahWords.map((word, idx) => (
                    <React.Fragment key={`${currentStage.id}-w-${idx}`}>
                      <span className="inline py-1">{word}</span>
                      {idx < ayahWords.length - 1 ? ' ' : ''}
                    </React.Fragment>
                  ))}
                </p>

                <div
                  dir="ltr"
                  className="pt-3 border-t border-[#DCD6C8] dark:border-[#2B2824] flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handlePlayRuleAudio('example')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] border border-[#236B4E] bg-[#236B4E] text-[#F6F3EC] font-mono text-[11px] uppercase tracking-wider rounded-[2px] hover:opacity-90"
                    >
                      <Volume2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                      <span>
                        {playingRuleMode === 'example'
                          ? 'Stop Rule Example'
                          : 'Hear Rule Example'}
                      </span>
                    </button>

                    {currentRuleAudio.contrastAyah && (
                      <button
                        type="button"
                        onClick={() => handlePlayRuleAudio('contrast')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] border border-[#B57C24] bg-transparent text-[#B57C24] font-mono text-[11px] uppercase tracking-wider rounded-[2px] hover:bg-[#B57C24]/10"
                      >
                        <Volume2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                        <span>
                          {playingRuleMode === 'contrast'
                            ? 'Stop Contrast'
                            : `Compare Contrast (${currentRuleAudio.contrastAyah.label.replace('Contrast: ', '')})`}
                        </span>
                      </button>
                    )}
                  </div>

                  <div className="inline-flex border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setExampleSliceMode('phrase')}
                      className={`px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider ${
                        exampleSliceMode === 'phrase'
                          ? 'bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110]'
                          : 'bg-[#F6F3EC] dark:bg-[#121110] text-[#635E56]'
                      }`}
                    >
                      Rule Phrase
                    </button>
                    <button
                      type="button"
                      onClick={() => setExampleSliceMode('full')}
                      className={`px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider border-l border-[#DCD6C8] dark:border-[#2B2824] ${
                        exampleSliceMode === 'full'
                          ? 'bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110]'
                          : 'bg-[#F6F3EC] dark:bg-[#121110] text-[#635E56]'
                      }`}
                    >
                      Full Ayah
                    </button>
                  </div>
                </div>
              </div>

              {/* Reference Examples (for Mufradat / Saktat / Mutlaq / Lazim) */}
              {currentStage.referenceExamples && currentStage.referenceExamples.length > 0 && (
                <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] p-4 space-y-2" dir="ltr">
                  <div className="font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
                    Canonical Companions Tested Under This Pillar (Click to Drill Individually)
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {currentStage.referenceExamples.map((ex) => (
                      <Link
                        key={ex.label}
                        href={`/surah/${ex.surah}?ayah=${ex.ayah}&studio=1`}
                        className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px] text-xs hover:border-[#236B4E] transition-colors"
                      >
                        <span className="font-mono text-[10px] text-[#635E56] dark:text-[#968E82]">
                          {ex.label}
                        </span>
                        <span dir="rtl" lang="ar" className="font-quran text-base">
                          {ex.arabic}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* Controls */}
              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5" dir="ltr">
                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
                  {!isListening ? (
                    <button
                      type="button"
                      onClick={startStageTake}
                      disabled={isLoadingModel && !modelReady}
                      className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110] text-xs font-semibold uppercase tracking-wider rounded-[2px] hover:opacity-90 disabled:opacity-50 transition-opacity"
                    >
                      <Mic className="w-4 h-4" strokeWidth={1.5} />
                      <span>
                        {isLoadingModel && !modelReady
                          ? 'Loading TajweedFormer V4…'
                          : currentResult && !currentResult.skipped
                            ? 'Retake Stage'
                            : 'Record Stage Take'}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopStageTake}
                      className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#A8382B] text-white text-xs font-semibold uppercase tracking-wider rounded-[2px]"
                    >
                      <Square className="w-4 h-4 fill-current" strokeWidth={1.5} />
                      <span>Stop &amp; Grade Take</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleSkipStage}
                    disabled={isListening}
                    className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] text-xs font-medium rounded-[2px] hover:border-[#181715] dark:hover:border-[#EDE8DE] disabled:opacity-50"
                  >
                    <SkipForward className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span>{currentStage.optionalForBeginners ? 'Skip Optional Stage' : 'Skip Stage'}</span>
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
                  {currentResult && (
                    <button
                      type="button"
                      onClick={toggleReferenceAudio}
                      className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] text-xs font-medium rounded-[2px] hover:border-[#B57C24]"
                    >
                      <Volume2 className="w-3.5 h-3.5 text-[#B57C24]" strokeWidth={1.5} />
                      <span>{isPlayingRef ? 'Pause Al-Husary' : 'Compare w/ Al-Husary'}</span>
                    </button>
                  )}

                  {activeStageIdx < stages.length - 1 ? (
                    <button
                      type="button"
                      onClick={handleNextOrFinish}
                      disabled={isListening || !currentResult}
                      className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 border border-[#236B4E] text-[#236B4E] text-xs font-semibold uppercase tracking-wider rounded-[2px] disabled:opacity-40 hover:bg-[#236B4E] hover:text-white transition-colors"
                    >
                      <span>Next Rule Stage</span>
                      <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleNextOrFinish}
                      disabled={isListening}
                      className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#236B4E] text-white text-xs font-semibold uppercase tracking-wider rounded-[2px] disabled:opacity-40 hover:opacity-90"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                      <span>Generate Weak-Points Ledger</span>
                    </button>
                  )}
                </div>
              </div>

              {sdkError && (
                <div
                  className="p-3 border border-[#A8382B] bg-[#A8382B]/5 text-xs text-[#A8382B] flex items-start gap-2 rounded-[2px]"
                  dir="ltr"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
                  <span>{sdkError}</span>
                </div>
              )}

              {refAudioError && (
                <div className="text-xs text-[#B57C24] flex items-center gap-2 flex-wrap" dir="ltr">
                  <span>{refAudioError}</span>
                  {refAudioError.toLowerCase().includes('blocked') && (
                    <button
                      type="button"
                      onClick={toggleReferenceAudio}
                      className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] px-2 py-0.5 border border-[#B57C24] hover:bg-[#B57C24]/10 rounded-[2px] cursor-pointer"
                    >
                      Tap to Play
                    </button>
                  )}
                </div>
              )}

              {noCalibrationNote && (
                <div className="text-xs text-[#B57C24]" dir="ltr">
                  Calibration metadata absent; graded using TajweedFormer V4 20ms frame telemetry.
                </div>
              )}

              {/* Live 20ms Frame Telemetry */}
              {(isListening || telemetry || settledText || tailText) && (
                <div
                  className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] p-4 space-y-3"
                  dir="ltr"
                >
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-[#635E56] dark:text-[#968E82]">
                        Ghunnah (20ms)
                      </div>
                      <div className="text-sm font-semibold mt-0.5">
                        {telemetry?.ghunnahPct !== null && telemetry?.ghunnahPct !== undefined
                          ? `${telemetry.ghunnahPct}%`
                          : '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-[#635E56] dark:text-[#968E82]">
                        Tafkheem (20ms)
                      </div>
                      <div className="text-sm font-semibold mt-0.5">
                        {telemetry?.tafkheemPct !== null && telemetry?.tafkheemPct !== undefined
                          ? `${telemetry.tafkheemPct}%`
                          : '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-[#635E56] dark:text-[#968E82]">
                        Madd Window
                      </div>
                      <div className="text-sm font-semibold mt-0.5">
                        {telemetry?.maddBeats !== null && telemetry?.maddBeats !== undefined
                          ? `${telemetry.maddBeats.toFixed(1)} beats`
                          : '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-[#635E56] dark:text-[#968E82]">
                        Consonant Clarity
                      </div>
                      <div className="text-sm font-semibold mt-0.5">
                        {telemetry?.consonantClarityPct !== null &&
                        telemetry?.consonantClarityPct !== undefined
                          ? `${telemetry.consonantClarityPct}%`
                          : '—'}
                      </div>
                    </div>
                  </div>

                  {(settledText || tailText) && (
                    <div className="pt-2 border-t border-[#DCD6C8] dark:border-[#2B2824] space-y-1.5">
                      <div dir="rtl" lang="ar" className="font-quran text-xl text-[#236B4E] text-right">
                        {currentStage.arabic}
                      </div>
                      <details>
                        <summary className="cursor-pointer font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82] select-none">
                          Phoneme Stream
                        </summary>
                        <div className="pt-1 text-right font-mono text-xs text-[#635E56] dark:text-[#968E82]" dir="rtl">
                          <span>{settledText}</span>
                          {tailText && <span className="opacity-60">{tailText}</span>}
                        </div>
                      </details>
                    </div>
                  )}
                </div>
              )}

              {/* Captured Result Summary */}
              {currentResult && (
                <div
                  className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] p-4 space-y-2"
                  dir="ltr"
                >
                  <div className="flex items-center justify-between gap-4">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-[#635E56] dark:text-[#968E82]">
                      Stage Score
                    </span>
                    <span
                      className={`font-mono text-base font-semibold tabular-nums ${
                        currentResult.skipped ? 'text-[#635E56]' : scoreTone(currentResult.score)
                      }`}
                    >
                      {currentResult.skipped ? 'SKIPPED' : `${currentResult.score}%`}
                    </span>
                  </div>
                  <ul className="space-y-1 text-xs text-[#635E56] dark:text-[#968E82]">
                    {currentResult.weakPoints.map((wp, idx) => (
                      <li key={idx}>• {wp}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Embedded Guided Rule Remediation Drawer */}
        {remediationTarget && (() => {
          const lesson = findLessonForAnchor(remediationTarget.atlasAnchor);
          const targetedExamples = lesson?.examples.slice(0, 3) ?? [
            {
              surah: remediationTarget.surah,
              ayah: remediationTarget.ayah,
              surahName: `Surah ${remediationTarget.surah}`,
              arabic: 'اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ',
              highlightNote: remediationTarget.issue,
            },
          ];
          const primaryTarget = targetedExamples[0];
          const firstPair = lesson?.minimalPairs?.[0] ?? null;

          return (
            <div
              dir="ltr"
              role="dialog"
              aria-modal="true"
              aria-label="Rule Remediation Drawer"
              className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end"
            >
              <div
                className="fixed inset-0 bg-[#121110]/65"
                onClick={() => setRemediationTarget(null)}
                aria-hidden="true"
              />
              <aside className="relative z-10 w-full md:max-w-md max-h-[84dvh] md:max-h-full md:h-full bg-[#F6F3EC] dark:bg-[#121110] border-t md:border-t-0 md:border-l border-[#DCD6C8] dark:border-[#2B2824] rounded-t-[4px] md:rounded-none flex flex-col text-[#181715] dark:text-[#EDE8DE] pb-[env(safe-area-inset-bottom)]">
                <div className="px-5 py-3.5 border-b border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono text-[10px] uppercase tracking-widest text-[#B57C24] block">
                      Rule Remediation Drawer {remediationTarget.score !== null ? `· ${remediationTarget.score}%` : ''}
                    </span>
                    <h3 className="text-base font-semibold truncate">{remediationTarget.title}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRemediationTarget(null)}
                    aria-label="Close Remediation Drawer"
                    className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px] cursor-pointer"
                  >
                    <X className="w-4 h-4 pointer-events-none" strokeWidth={1.5} />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  <div className="p-3.5 border border-[#A8382B]/40 bg-[#A8382B]/5 rounded-[4px] text-xs">
                    <strong className="font-mono text-[10px] uppercase tracking-wider text-[#A8382B] block mb-1">
                      Flagged Deviation
                    </strong>
                    {remediationTarget.issue}
                  </div>

                  {lesson && (
                    <div className="p-4 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] space-y-2">
                      <div className="font-mono text-[10px] uppercase tracking-widest text-[#236B4E]">
                        01 · Understand · Articulatory Mechanics ({lesson.title})
                      </div>
                      <p className="text-xs leading-relaxed">
                        {lesson.whyItHappens ?? lesson.ruleExplanation}
                      </p>
                      <p className="text-[11px] text-[var(--ink-secondary)]">
                        <strong>Mouth Cue:</strong> {lesson.anatomicalCue}
                      </p>
                    </div>
                  )}

                  {firstPair && (
                    <div className="p-4 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] space-y-2">
                      <div className="font-mono text-[10px] uppercase tracking-widest text-[#B57C24]">
                        02 · Hear · Minimal-Pair Contrast
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-center">
                        <div className="p-2.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px]">
                          <div dir="rtl" lang="ar" className="font-quran text-2xl text-[#B57C24]">
                            {firstPair.heavy}
                          </div>
                          <div className="text-[11px] font-medium mt-1">{firstPair.heavyName}</div>
                        </div>
                        <div className="p-2.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px]">
                          <div dir="rtl" lang="ar" className="font-quran text-2xl text-[#236B4E]">
                            {firstPair.light}
                          </div>
                          <div className="text-[11px] font-medium mt-1">{firstPair.lightName}</div>
                        </div>
                      </div>
                      <p className="text-[11px] text-[var(--ink-secondary)]">
                        {firstPair.contrastCue}
                      </p>
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="font-mono text-[10px] uppercase tracking-widest text-[var(--ink-secondary)]">
                      03 · Practice · {targetedExamples.length} Targeted Ayat
                    </div>
                    <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px]">
                      {targetedExamples.map((ex, i) => (
                        <Link
                          key={i}
                          href={`/surah/${ex.surah}?ayah=${ex.ayah}&studio=1`}
                          onClick={() => setRemediationTarget(null)}
                          className="p-3 flex items-center justify-between gap-2 hover:bg-[var(--bg-subtle)]"
                        >
                          <div className="min-w-0">
                            <div className="font-mono text-[10px] text-[#236B4E]">
                              {ex.surahName} {ex.surah}:{ex.ayah}
                            </div>
                            <div className="text-[11px] text-[var(--ink-secondary)] truncate">
                              {ex.highlightNote}
                            </div>
                          </div>
                          <span dir="rtl" lang="ar" className="font-quran text-lg shrink-0">
                            {ex.arabic}
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>

                  <div className="p-3.5 border border-[#236B4E]/40 bg-[#236B4E]/5 rounded-[4px] space-y-1.5">
                    <div className="font-mono text-[10px] uppercase tracking-widest text-[#236B4E]">
                      04 · Demonstrate · Pass Verification
                    </div>
                    <p className="text-[11px] text-[var(--ink-secondary)] leading-relaxed">
                      Launch any targeted verse above in Recitation Mode or run a fresh Quick Diagnostic check to verify 85%+ mastery across this rule.
                    </p>
                  </div>
                </div>

                <div className="p-4 border-t border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816]">
                  <Link
                    href={`/surah/${primaryTarget.surah}?ayah=${primaryTarget.ayah}&studio=1`}
                    onClick={() => setRemediationTarget(null)}
                    className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 bg-[#236B4E] text-[#F6F3EC] font-mono text-xs uppercase tracking-wider font-semibold rounded-[2px]"
                  >
                    <span>Practice 3 Targeted Ayat</span>
                    <ArrowRight className="w-4 h-4 pointer-events-none" strokeWidth={1.5} />
                  </Link>
                </div>
              </aside>
            </div>
          );
        })()}

        <HafsExceptionsPanel />
        <Suspense fallback={null}>
          <TajweedTestQuerySync
            stages={stages}
            onSelectIndex={(idx) => {
              setActiveStageIdx(idx);
            }}
          />
        </Suspense>
      </div>
    </div>
  );
}

function TajweedTestQuerySync({
  stages,
  onSelectIndex,
}: {
  stages: Array<{ id: string; targetRules: string[] }>;
  onSelectIndex: (idx: number) => void;
}) {
  const sp = useSearchParams();
  const ruleParam = sp.get('rule');
  const onSelectRef = useRef(onSelectIndex);
  onSelectRef.current = onSelectIndex;

  useEffect(() => {
    if (!ruleParam) return;
    const q = ruleParam.toLowerCase();
    const idx = stages.findIndex(
      (s) =>
        s.id.toLowerCase() === q ||
        s.targetRules.some((r) => r.toLowerCase().includes(q) || q.includes(r.toLowerCase()))
    );
    if (idx >= 0) {
      onSelectRef.current(idx);
    }
  }, [ruleParam, stages]);

  return null;
}
