'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Volume2, ArrowRight, Sparkles, CheckCircle2, Eye, EyeOff, Flag, Palette, FastForward, PanelRight, Shuffle, GitFork, Moon, Radio } from 'lucide-react';
import { useUiMode } from '@/context/UiModeContext';
import { translateTechnicalTipToPlainEnglish } from '@/lib/ui/uiMode';
import { getSimpleWordBlurClass, isSimpleWordBlurred } from '@/lib/ui/simpleHideWords';
import { type SimpleReadinessSnapshot } from '@/lib/ui/simpleDiagnostics';
import { resolveIpadKeyboardAction } from '@/lib/ipad/ipadAndPencil';
import {
  advanceToNextAyahRange,
  computeFrameRms,
  evaluateAdaptiveSilenceGate,
  getArabicFontSizeClass,
  getSimpleWordTajweedColorClass,
  loadArabicFontScale,
  saveArabicFontScale,
  shouldAutoAdvanceAyah,
  stepArabicFontScale,
  type ArabicFontScale,
} from '@/lib/ui/mushafUxPolish';
import { SimpleReadyCheck } from '@/components/simple/SimpleReadyCheck';
import { SimpleBugReportModal } from '@/components/simple/SimpleBugReportModal';
import { SimpleWelcomeCard } from '@/components/simple/SimpleWelcomeCard';
import { SimpleMicDock } from '@/components/simple/SimpleMicDock';
import { ApplePencilCanvas } from '@/components/ipad/ApplePencilCanvas';
import { IosSafariInstallBanner } from '@/components/ipad/IosSafariInstallBanner';
import { TarawihModeView } from '@/components/recitation/TarawihModeView';
import { LiveKhutbahView } from '@/components/khutbah/LiveKhutbahView';
import { fetchSurah } from '@/lib/api/quran';
import {
  HIFZ_SURAH_CATALOG,
  pickRandomHifzSpotTest,
  resolveSurahMeta,
} from '@/lib/hifz/hifzReviewEngine';
import {
  getCuratedMutashabihatDrills,
  gradeMutashabihatForkAttempt,
  type MutashabihatForkGrade,
} from '@/lib/quran/mutashabihatDrills';
import { playQariAyahSync, stopQariPlayback } from '@/lib/audio/qariPlaybackController';
import {
  getFocusedVocalStream,
  createVocalFocusChain,
  type VocalFocusChain,
} from '@/lib/audio/micStreamManager';
import { downsampleMonoPCM } from '@/lib/audio/pitchEngine';
import {
  getTilawaInstance,
  reverifyFullTakeAudio,
  TilawaPcmBatcher,
  type TilawaSessionHandle,
} from '@/lib/audio/tilawaEngine';
import {
  applyTilawaEvent,
  createInitialTilawaTrackingState,
  splitUthmaniAyahWords,
  type TilawaEventLike,
  type TilawaSessionTrackingState,
  type TilawaTrackedMistake,
} from '@/lib/audio/unifiedRecitationEvaluator';
import { unlockAudioSync, unlockWebAudio, formatMicErrorMessage } from '@/lib/audio/iosUnlock';
import {
  AdaptiveVAD,
  calculatePaceMetrics,
  getReciterNetSeconds,
  type PaceMetrics,
} from '@/lib/audio/pace';
import { getEveryAyahAyahUrl } from '@/lib/audio/qariAudioResolver';
import {
  MaqamPitchTracker,
  type MaqamAnalysisResult,
} from '@/lib/audio/maqamPitch';
import { MistakeAlertController } from '@/lib/audio/mistakeAlert';
import { MistakeAlertOverlay } from '@/components/recitation/MistakeAlertOverlay';
import {
  RecitationSelfRecorder,
  findActiveTimelineWordKey,
  type RecordedWordSpan,
} from '@/lib/audio/recitationRecorder';
import {
  AudioWorkerClient,
  registerDefaultAudioWorkerFactory,
} from '@/lib/audio/audioWorkerClient';
import { createDefaultAudioWorker } from '@/lib/audio/createAudioWorker';
import { useDevConsoleStore } from '@/lib/stores/devConsoleStore';
import { toArabicIndicDigits } from '@/lib/mushaf/tajweedClusters';
import { useAudioStore } from '@/store/audioStore';
import { cn } from '@/lib/utils';

interface AyahItem {
  numberInSurah: number;
  text: string;
}

export function SimpleReciteView({
  initialSurah = 1,
  initialAyah = 1,
}: {
  initialSurah?: number;
  initialAyah?: number;
}) {
  const { uiMode, setUiMode } = useUiMode();
  const activeReciter = useAudioStore((s) => s.activeReciter);
  const currentSurah = useAudioStore((s) => s.currentSurah);
  const currentAyah = useAudioStore((s) => s.currentAyah);
  const setCurrentTrack = useAudioStore((s) => s.setCurrentTrack);

  const [surah, setSurah] = useState<number>(initialSurah || currentSurah || 1);
  const [fromAyah, setFromAyah] = useState<number>(initialAyah || currentAyah || 1);
  const [toAyah, setToAyah] = useState<number>(Math.min(7, (initialAyah || 1) + 2));
  const [ayahs, setAyahs] = useState<AyahItem[]>([]);
  const [loadingSurah, setLoadingSurah] = useState(false);

  const [isPlayingQari, setIsPlayingQari] = useState(false);
  const [isReciting, setIsReciting] = useState(false);
  const [isCheckingClip, setIsCheckingClip] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [trackingState, setTrackingState] = useState<TilawaSessionTrackingState>(
    createInitialTilawaTrackingState
  );
  const [activeMistake, setActiveMistake] = useState<TilawaTrackedMistake | null>(null);
  const [takeCompleteSuccess, setTakeCompleteSuccess] = useState(false);
  const [hideWords, setHideWords] = useState(false);
  const [peekedWordIndex, setPeekedWordIndex] = useState<number | null>(null);
  const [fontScale, setFontScale] = useState<ArabicFontScale>(1);
  const [tajweedColors, setTajweedColors] = useState(false);
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [micLevel, setMicLevel] = useState(0);
  const [tappedWordIdx, setTappedWordIdx] = useState<number | null>(null);
  const [ipadSidePanelOpen, setIpadSidePanelOpen] = useState(false);
  const [tarawihModeOpen, setTarawihModeOpen] = useState(false);
  const [khutbahModeOpen, setKhutbahModeOpen] = useState(false);
  const [spotTestActive, setSpotTestActive] = useState(false);
  const [twinDrillOpen, setTwinDrillOpen] = useState(false);
  const [twinDrillIdx, setTwinDrillIdx] = useState(1);
  const [twinDrillRevealed, setTwinDrillRevealed] = useState(false);
  const [twinDrillGrade, setTwinDrillGrade] = useState<MutashabihatForkGrade | null>(null);
  const spotCueTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const curatedDrills = useMemo(() => getCuratedMutashabihatDrills(), []);
  const activeTwinDrill = curatedDrills[twinDrillIdx] ?? curatedDrills[0];
  const [paceMetrics, setPaceMetrics] = useState<PaceMetrics | null>(null);
  const [maqamResult, setMaqamResult] = useState<MaqamAnalysisResult | null>(null);
  const [selfPlaybackUrl, setSelfPlaybackUrl] = useState<string | null>(null);
  const [selfPlaybackTimeline, setSelfPlaybackTimeline] = useState<RecordedWordSpan[]>([]);
  const [replayTimeMs, setReplayTimeMs] = useState<number | null>(null);
  const selfPlaybackEnabled = useDevConsoleStore((s) => s.abDebugToggles.selfPlayback);
  const [bugModalOpen, setBugModalOpen] = useState(false);
  const [readinessSnapshot, setReadinessSnapshot] = useState<SimpleReadinessSnapshot>({
    mic: 'ready',
    micDetail: 'Checking microphone...',
    tajweed: 'loading',
    tajweedDetail: 'Loading Tajweed AI...',
    wordTracker: 'loading',
    wordTrackerDetail: 'Loading word tracker...',
    cloudBoost: 'checking',
    cloudBoostDetail: 'Checking Cloud AI Boost...',
  });

  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const chainRef = useRef<VocalFocusChain | null>(null);
  const procRef = useRef<ScriptProcessorNode | null>(null);
  const tilawaSessionRef = useRef<TilawaSessionHandle | null>(null);
  const batcherRef = useRef<TilawaPcmBatcher>(new TilawaPcmBatcher(2048));
  const pcmChunksRef = useRef<Float32Array[]>([]);
  const trackingRef = useRef<TilawaSessionTrackingState>(createInitialTilawaTrackingState());
  const peekTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const levelRafRef = useRef<number | null>(null);
  const noiseFloorRef = useRef<number>(0.003);
  const speechStartedRef = useRef<boolean>(false);
  const autoAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const vadRef = useRef<AdaptiveVAD | null>(null);
  const recStartMsRef = useRef<number>(0);
  const ayahWindowsRef = useRef<Array<[number, number]>>([]);
  const maqamTrackerRef = useRef<MaqamPitchTracker | null>(null);
  const maqamAutoDisabledRef = useRef<boolean>(false);
  const maqamWatchdogRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mistakeAlertRef = useRef<MistakeAlertController | null>(null);
  const selfRecorderRef = useRef<RecitationSelfRecorder | null>(null);
  const audioWorkerRef = useRef<AudioWorkerClient | null>(null);
  const selfAudioRef = useRef<HTMLAudioElement | null>(null);
  const replayRafRef = useRef<number | null>(null);
  const prevMistakeCountRef = useRef<number>(0);

  const stopReplaySyncLoop = useCallback(() => {
    if (replayRafRef.current !== null) {
      cancelAnimationFrame(replayRafRef.current);
      replayRafRef.current = null;
    }
  }, []);

  useEffect(() => {
    registerDefaultAudioWorkerFactory(createDefaultAudioWorker);
    return () => {
      if (spotCueTimerRef.current) {
        clearTimeout(spotCueTimerRef.current);
        spotCueTimerRef.current = null;
      }
      stopReplaySyncLoop();
      mistakeAlertRef.current?.dispose();
      selfRecorderRef.current?.dispose();
    };
  }, [stopReplaySyncLoop]);

  useEffect(() => {
    return () => {
      if (selfPlaybackUrl) {
        try {
          URL.revokeObjectURL(selfPlaybackUrl);
        } catch {
          // ignore
        }
      }
    };
  }, [selfPlaybackUrl]);

  const surahMeta = useMemo(() => resolveSurahMeta(surah), [surah]);

  useEffect(() => {
    let active = true;
    setLoadingSurah(true);
    fetchSurah(surah)
      .then((res) => {
        if (!active) return;
        setAyahs(res.ayahs.map((a) => ({ numberInSurah: a.numberInSurah, text: a.text })));
      })
      .catch(() => {
        if (active) setAyahs([]);
      })
      .finally(() => {
        if (active) setLoadingSurah(false);
      });
    return () => {
      active = false;
    };
  }, [surah]);

  const visibleAyahs = useMemo(() => {
    const start = Math.max(1, Math.min(surahMeta.numberOfAyahs, fromAyah));
    const end = Math.max(start, Math.min(surahMeta.numberOfAyahs, toAyah));
    return ayahs.filter((a) => a.numberInSurah >= start && a.numberInSurah <= end);
  }, [ayahs, fromAyah, toAyah, surahMeta.numberOfAyahs]);

  const flattenedWords = useMemo(() => {
    const out: Array<{ ayah: number; wordIndexInAyah: number; globalIdx: number; text: string }> =
      [];
    let globalIdx = 0;
    for (const a of visibleAyahs) {
      const words = splitUthmaniAyahWords(surah, a.numberInSurah, a.text);
      words.forEach((w, idx) => {
        out.push({ ayah: a.numberInSurah, wordIndexInAyah: idx, globalIdx, text: w });
        globalIdx += 1;
      });
    }
    return out;
  }, [visibleAyahs, surah]);

  useEffect(() => {
    setFontScale(loadArabicFontScale());
  }, []);

  const stopAudioCleanup = useCallback(() => {
    audioWorkerRef.current?.dispose();
    audioWorkerRef.current = null;
    if (maqamWatchdogRef.current) {
      clearTimeout(maqamWatchdogRef.current);
      maqamWatchdogRef.current = null;
    }
    maqamTrackerRef.current?.stop(false);
    maqamTrackerRef.current = null;
    vadRef.current?.stop();
    vadRef.current = null;
    if (levelRafRef.current !== null) {
      cancelAnimationFrame(levelRafRef.current);
      levelRafRef.current = null;
    }
    analyserRef.current?.disconnect();
    analyserRef.current = null;
    setMicLevel(0);
    procRef.current?.disconnect();
    procRef.current = null;
    chainRef.current?.disconnect();
    chainRef.current = null;
    if (ctxRef.current && ctxRef.current.state !== 'closed') {
      ctxRef.current.close().catch(() => {});
    }
    ctxRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const clearPeekTimer = useCallback(() => {
    if (peekTimerRef.current) {
      clearTimeout(peekTimerRef.current);
      peekTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearPeekTimer();
      if (autoAdvanceTimerRef.current) {
        clearTimeout(autoAdvanceTimerRef.current);
      }
      stopAudioCleanup();
      stopQariPlayback();
    };
  }, [clearPeekTimer, stopAudioCleanup]);

  const handleToggleHideWords = () => {
    clearPeekTimer();
    setPeekedWordIndex(null);
    setHideWords((prev) => !prev);
  };

  const handlePeekStart = (wordIdx: number) => {
    clearPeekTimer();
    setPeekedWordIndex(wordIdx);
  };

  const handlePeekEnd = (wordIdx: number) => {
    clearPeekTimer();
    peekTimerRef.current = setTimeout(() => {
      setPeekedWordIndex((prev) => (prev === wordIdx ? null : prev));
      peekTimerRef.current = null;
    }, 1400);
  };

  const handleFontStep = (delta: -1 | 1) => {
    setFontScale((prev) => {
      const next = stepArabicFontScale(prev, delta);
      saveArabicFontScale(next);
      return next;
    });
  };

  const resetTrackingForNewPassage = useCallback(() => {
    const fresh = createInitialTilawaTrackingState();
    trackingRef.current = fresh;
    setTrackingState(fresh);
    setActiveMistake(null);
    setTakeCompleteSuccess(false);
    speechStartedRef.current = false;
    noiseFloorRef.current = 0.003;
  }, []);

  const handleNextAyah = useCallback(() => {
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
    const nextRange = advanceToNextAyahRange(fromAyah, toAyah, surahMeta.numberOfAyahs);
    setFromAyah(nextRange.fromAyah);
    setToAyah(nextRange.toAyah);
    setCurrentTrack(surah, nextRange.fromAyah);
    resetTrackingForNewPassage();
  }, [fromAyah, toAyah, surahMeta.numberOfAyahs, setCurrentTrack, surah, resetTrackingForNewPassage]);

  const handleStartSpotTest = useCallback(() => {
    stopQariPlayback();
    setIsPlayingQari(false);
    const pick = pickRandomHifzSpotTest({
      surahs: [surah],
      excludeCurrent: { surah, ayah: fromAyah },
    });
    setSurah(pick.surah);
    setFromAyah(pick.fromAyah);
    setToAyah(pick.toAyah);
    setHideWords(true);
    setSpotTestActive(true);
    setCurrentTrack(pick.surah, pick.fromAyah);
    resetTrackingForNewPassage();
  }, [surah, fromAyah, setCurrentTrack, resetTrackingForNewPassage]);

  const handlePlay2sCue = useCallback(() => {
    if (spotCueTimerRef.current) {
      clearTimeout(spotCueTimerRef.current);
      spotCueTimerRef.current = null;
    }
    unlockAudioSync();
    stopQariPlayback();
    setIsPlayingQari(true);
    playQariAyahSync({
      reciterIdOrSlug: activeReciter.id,
      surah,
      ayah: fromAyah,
      onEnded: () => setIsPlayingQari(false),
      onError: () => setIsPlayingQari(false),
      onBlocked: () => setIsPlayingQari(false),
    });
    spotCueTimerRef.current = setTimeout(() => {
      stopQariPlayback();
      setIsPlayingQari(false);
      spotCueTimerRef.current = null;
    }, 2000);
  }, [activeReciter.id, surah, fromAyah]);

  const handleTryAgain = useCallback(() => {
    stopQariPlayback();
    setIsPlayingQari(false);
    setTappedWordIdx(null);
    resetTrackingForNewPassage();
  }, [resetTrackingForNewPassage]);

  useEffect(() => {
    const lastWordGlobalIdx =
      flattenedWords.length > 0 ? flattenedWords[flattenedWords.length - 1].globalIdx : null;
    if (
      !shouldAutoAdvanceAyah({
        autoAdvance,
        isReciting,
        activeWordIndex0: trackingState.activeWordIndex0,
        lastWordGlobalIdx,
        alreadyScheduled: autoAdvanceTimerRef.current !== null,
      })
    ) {
      return;
    }
    if (toAyah >= surahMeta.numberOfAyahs) return;

    autoAdvanceTimerRef.current = setTimeout(() => {
      autoAdvanceTimerRef.current = null;
      handleNextAyah();
    }, 1200);
  }, [
    autoAdvance,
    isReciting,
    trackingState.activeWordIndex0,
    flattenedWords,
    toAyah,
    surahMeta.numberOfAyahs,
    handleNextAyah,
  ]);

  const handlePrevAyah = useCallback(() => {
    const prevFrom = Math.max(1, fromAyah - 1);
    const span = Math.max(0, toAyah - fromAyah);
    const prevTo = Math.min(surahMeta.numberOfAyahs, prevFrom + span);
    setFromAyah(prevFrom);
    setToAyah(prevTo);
    setCurrentTrack(surah, prevFrom);
    resetTrackingForNewPassage();
  }, [fromAyah, toAyah, surahMeta.numberOfAyahs, setCurrentTrack, surah, resetTrackingForNewPassage]);

  const handleToggleQari = useCallback(() => {
    unlockAudioSync();
    if (isPlayingQari) {
      stopQariPlayback();
      setIsPlayingQari(false);
      setTappedWordIdx(null);
      return;
    }
    setCurrentTrack(surah, fromAyah);
    setIsPlayingQari(true);
    playQariAyahSync({
      reciterIdOrSlug: activeReciter.id,
      surah,
      ayah: fromAyah,
      showOfflineToast: true,
      onEnded: () => setIsPlayingQari(false),
      onError: () => setIsPlayingQari(false),
      onBlocked: () => setIsPlayingQari(false),
    });
  }, [fromAyah, isPlayingQari, surah, activeReciter.id, setCurrentTrack]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const action = resolveIpadKeyboardAction({
        key: e.key,
        code: e.code,
        metaKey: e.metaKey,
        ctrlKey: e.ctrlKey,
        altKey: e.altKey,
        targetTagName: target?.tagName,
        isContentEditable: target?.isContentEditable,
      });
      if (!action) return;
      e.preventDefault();
      if (action === 'toggle_mic') {
        void handleToggleRecite();
      } else if (action === 'next_ayah') {
        handleNextAyah();
      } else if (action === 'prev_ayah') {
        handlePrevAyah();
      } else if (action === 'replay_qari') {
        handleToggleQari();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleToggleRecite = async () => {
    setMicError(null);
    if (isReciting) {
      setIsReciting(false);
      useDevConsoleStore.getState().updateIntegrity({ isRecording: false });
      setHideWords(false);
      clearPeekTimer();
      setPeekedWordIndex(null);

      if (selfRecorderRef.current) {
        void selfRecorderRef.current.stop().then((res) => {
          if (
            res &&
            res.blob.size > 0 &&
            useDevConsoleStore.getState().abDebugToggles.selfPlayback
          ) {
            setSelfPlaybackUrl(res.url || URL.createObjectURL(res.blob));
            setSelfPlaybackTimeline(res.wordTimeline);
            setReplayTimeMs(null);
          }
        });
      }

      const vad = vadRef.current;
      const elapsedMs = Math.max(0, Date.now() - recStartMsRef.current);
      if (ayahWindowsRef.current.length === 0 && elapsedMs > 0) {
        ayahWindowsRef.current.push([0, elapsedMs]);
      }
      const pauseFreeEnabled = useDevConsoleStore.getState().abDebugToggles.pauseFreePaceEnabled;
      const userSpeakingSec =
        vad && pauseFreeEnabled
          ? vad.getNetSeconds(ayahWindowsRef.current)
          : Number((elapsedMs / 1000).toFixed(2));
      if (vad) {
        useDevConsoleStore.getState().pulseVadTelemetry(vad.getTelemetry());
      }

      if (maqamWatchdogRef.current) {
        clearTimeout(maqamWatchdogRef.current);
        maqamWatchdogRef.current = null;
      }
      if (maqamTrackerRef.current) {
        const res = maqamTrackerRef.current.stop(true);
        maqamTrackerRef.current = null;
        if (res) {
          setMaqamResult(res);
          if (res.status === 'ok') {
            useDevConsoleStore.getState().pulseMaqamPitchTelemetry({
              allScores: res.allScores,
            });
          }
        }
      }

      stopAudioCleanup();

      if (pauseFreeEnabled && userSpeakingSec > 0.2) {
        const refUrl = getEveryAyahAyahUrl(activeReciter.id, surah, fromAyah);
        void getReciterNetSeconds(refUrl)
          .then((reciterSec) => {
            if (reciterSec > 0.2) {
              setPaceMetrics(calculatePaceMetrics(userSpeakingSec, reciterSec));
            }
          })
          .catch(() => {});
      }

      const session = tilawaSessionRef.current;
      tilawaSessionRef.current = null;
      if (session) {
        try {
          batcherRef.current.flush((tail) => {
            if (tail.length > 0) {
              void session.pushAudio(tail, 16000).catch(() => {});
            }
          });
          await session.end();
        } catch {
          // ignore
        } finally {
          session.dispose();
        }
      }

      const chunks = pcmChunksRef.current;
      const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
      if (totalLen > 4800) {
        setIsCheckingClip(true);
        const merged = new Float32Array(totalLen);
        let offset = 0;
        for (const c of chunks) {
          merged.set(c, offset);
          offset += c.length;
        }
        try {
          const res = await reverifyFullTakeAudio({
            pcm16k: merged,
            surah,
            fromAyah,
            toAyah: Math.max(fromAyah, toAyah),
            expectedWords: flattenedWords.map((w) => w.text),
            liveMistakesCount: trackingRef.current.confirmedMistakes.length,
          });
          trackingRef.current = res.trackingState;
          setTrackingState(res.trackingState);
          setActiveMistake(res.replayMistakes[0] ?? null);
          setTakeCompleteSuccess(res.replayMistakes.length === 0);
        } catch {
          // keep live tracking state
        } finally {
          setIsCheckingClip(false);
        }
      }
      return;
    }

    // Resume AudioContext synchronously inside user tap gesture for iOS Safari
    unlockAudioSync();
    stopQariPlayback();
    setIsPlayingQari(false);
    setTappedWordIdx(null);
    resetTrackingForNewPassage();
    setSelfPlaybackUrl(null);
    setSelfPlaybackTimeline([]);
    setReplayTimeMs(null);
    stopReplaySyncLoop();
    prevMistakeCountRef.current = 0;
    if (!mistakeAlertRef.current) {
      mistakeAlertRef.current = new MistakeAlertController();
    }
    mistakeAlertRef.current.resetCooldown();
    pcmChunksRef.current = [];
    batcherRef.current.reset();

    try {
      await unlockWebAudio();
      const [stream, tilawa] = await Promise.all([
        getFocusedVocalStream(),
        getTilawaInstance(),
      ]);

      if (useDevConsoleStore.getState().abDebugToggles.selfPlayback) {
        if (!selfRecorderRef.current) {
          selfRecorderRef.current = new RecitationSelfRecorder();
        }
        selfRecorderRef.current.start(stream);
      }

      const session = tilawa.startMemorization(
        { surah, fromAyah, toAyah: Math.max(fromAyah, toAyah) },
        { confirm: { after: 'next-word' }, minConfidence: 0.42 }
      );
      tilawaSessionRef.current = session;
      const expectedStrings = flattenedWords.map((w) => w.text);

      session.subscribe((ev) => {
        const next = applyTilawaEvent(
          trackingRef.current,
          ev as unknown as TilawaEventLike,
          expectedStrings,
          { surah, fromAyah }
        );
        trackingRef.current = next;
        setTrackingState(next);
        setActiveMistake(next.confirmedMistakes[0] ?? null);
        if (next.activeWordIndex0 !== null) {
          const activeWord = flattenedWords[next.activeWordIndex0];
          if (activeWord) {
            const isMistake = next.confirmedMistakes.some(
              (m) => m.wordIndex0 === next.activeWordIndex0
            );
            const idxInAyah = flattenedWords
              .filter((fw) => fw.ayah === activeWord.ayah)
              .findIndex((fw) => fw.globalIdx === activeWord.globalIdx);
            if (idxInAyah >= 0) {
              selfRecorderRef.current?.recordWordSpan(
                `${surah}:${activeWord.ayah}:${idxInAyah}`,
                isMistake ? 'bad' : 'ok'
              );
            }
          }
        }
        if (next.confirmedMistakes.length > prevMistakeCountRef.current) {
          prevMistakeCountRef.current = next.confirmedMistakes.length;
          const { mistakeAlerts, mistakeAlertSound } =
            useDevConsoleStore.getState().abDebugToggles;
          mistakeAlertRef.current?.trigger({
            enabled: mistakeAlerts,
            soundEnabled: mistakeAlertSound,
          });
        }
      });

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
      const chain = createVocalFocusChain(ctx, stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      const proc = ctx.createScriptProcessor(2048, 1, 1);

      audioWorkerRef.current?.dispose();
      const offloadAudioWorker =
        useDevConsoleStore.getState().abDebugToggles.offloadAudioWorker;
      const workerClient = new AudioWorkerClient({
        offloadAudioWorker,
        onTelemetry: (tele) => {
          useDevConsoleStore.getState().pulseAudioWorkerTelemetry(tele);
        },
      });
      audioWorkerRef.current = workerClient;

      const timeData = new Float32Array(analyser.fftSize);
      const updateLevel = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getFloatTimeDomainData(timeData);
        const rms = computeFrameRms(timeData);
        const gate = evaluateAdaptiveSilenceGate(rms, noiseFloorRef.current);
        noiseFloorRef.current = gate.nextNoiseFloor;
        setMicLevel(gate.normalizedLevel);
        levelRafRef.current = requestAnimationFrame(updateLevel);
      };

      proc.onaudioprocess = (ev) => {
        const input = ev.inputBuffer.getChannelData(0);
        const rms = computeFrameRms(input);
        const gate = evaluateAdaptiveSilenceGate(rms, noiseFloorRef.current);
        noiseFloorRef.current = gate.nextNoiseFloor;
        if (gate.isSpeech) {
          speechStartedRef.current = true;
        }
        // Adaptive silence gate: avoid triggering false Tajweed warnings before speech starts
        if (!speechStartedRef.current && !gate.isSpeech) {
          return;
        }
        const pcm16k = downsampleMonoPCM(input, ctx.sampleRate, 16000);
        pcmChunksRef.current.push(pcm16k);
        if (audioWorkerRef.current) {
          const elapsedMs = Math.max(0, Date.now() - recStartMsRef.current);
          const vadCopy = new Float32Array(pcm16k);
          void audioWorkerRef.current
            .processVadFrame(vadCopy, 16000, elapsedMs)
            .then((vadRes) => {
              useDevConsoleStore.getState().pulseVadTelemetry({
                currentRms: vadRes.rms,
                noiseFloor: vadRes.noiseFloor,
                netVoicedSec: vadRes.netVoicedSec,
                elapsedWallSec: Number((elapsedMs / 1000).toFixed(2)),
              });
            })
            .catch(() => {});
        }
        batcherRef.current.push(pcm16k, (readyBatch) => {
          if (tilawaSessionRef.current) {
            void tilawaSessionRef.current.pushAudio(readyBatch, 16000).catch(() => {});
          }
        });
      };

      chain.outputNode.connect(analyser);
      analyser.connect(proc);
      proc.connect(ctx.destination);
      const vad = new AdaptiveVAD();
      vad.start(stream, ctx);
      vadRef.current = vad;
      recStartMsRef.current = Date.now();
      ayahWindowsRef.current = [];
      setPaceMetrics(null);
      setMaqamResult(null);

      const maqamEnabled =
        useDevConsoleStore.getState().abDebugToggles.maqamPitchTrackerEnabled &&
        !maqamAutoDisabledRef.current;
      if (maqamEnabled) {
        const tracker = new MaqamPitchTracker();
        tracker.start(stream, ctx, (tele) => {
          useDevConsoleStore.getState().pulseMaqamPitchTelemetry({
            hz: tele.hz,
            noteLabel: tele.noteLabel,
            clarity: tele.clarity,
            rms: tele.rms,
            noiseFloor: tele.noiseFloor,
            voicedFrames: tele.voicedFrames,
            autoDisabled: maqamAutoDisabledRef.current,
          });
        });
        maqamTrackerRef.current = tracker;
        maqamWatchdogRef.current = setTimeout(() => {
          if (
            maqamTrackerRef.current &&
            maqamTrackerRef.current.getVoicedFrameCount() > 25 &&
            trackingRef.current.unlockedWordIndices.length === 0
          ) {
            maqamTrackerRef.current.stop(false);
            maqamTrackerRef.current = null;
            maqamAutoDisabledRef.current = true;
            useDevConsoleStore.getState().pulseMaqamPitchTelemetry({ autoDisabled: true });
            useDevConsoleStore
              .getState()
              .logEvent(
                'AUDIO',
                'micPcm',
                'MaqamPitchTracker auto-disabled by 8s iOS audio conflict watchdog'
              );
          }
        }, 8000);
      }

      analyserRef.current = analyser;
      streamRef.current = stream;
      ctxRef.current = ctx;
      chainRef.current = chain;
      procRef.current = proc;
      levelRafRef.current = requestAnimationFrame(updateLevel);
      setIsReciting(true);
      useDevConsoleStore.getState().updateIntegrity({ isRecording: true });
    } catch (err) {
      stopAudioCleanup();
      setMicError(formatMicErrorMessage(err));
    }
  };

  const coachingTip = useMemo(() => {
    if (!activeMistake) return null;
    return translateTechnicalTipToPlainEnglish({
      errorClass: activeMistake.errorClass,
      expectedWord: activeMistake.expectedWord,
      observedWord: activeMistake.observed,
      makhrajTip: activeMistake.letterDiff?.makhrajTip,
    });
  }, [activeMistake]);

  const unlockedSet = useMemo(
    () => new Set(trackingState.unlockedWordIndices),
    [trackingState.unlockedWordIndices]
  );
  const errorSet = useMemo(
    () => new Set(trackingState.confirmedMistakes.map((m) => m.wordIndex0)),
    [trackingState.confirmedMistakes]
  );
  const activeReplayWordKey = useMemo(
    () => findActiveTimelineWordKey(selfPlaybackTimeline, replayTimeMs),
    [selfPlaybackTimeline, replayTimeMs]
  );

  if (tarawihModeOpen) {
    return <TarawihModeView onExit={() => setTarawihModeOpen(false)} />;
  }

  if (khutbahModeOpen) {
    return <LiveKhutbahView onExit={() => setKhutbahModeOpen(false)} />;
  }

  return (
    <div className="min-h-[calc(100dvh-3rem)] flex flex-col justify-between max-w-5xl mx-auto px-4 sm:px-8 py-6 space-y-6">
      <MistakeAlertOverlay />
      <IosSafariInstallBanner />
      {/* Minimal Top Bar */}
      <div
        dir="ltr"
        className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4"
      >
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select Surah"
            value={surah}
            onChange={(e) => {
              const nextSurah = Number(e.target.value) || 1;
              const meta = resolveSurahMeta(nextSurah);
              setSurah(nextSurah);
              setFromAyah(1);
              setToAyah(Math.min(meta.numberOfAyahs, 3));
              setCurrentTrack(nextSurah, 1);
            }}
            className="px-3 py-2 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] text-sm font-medium text-[var(--ink-primary)]"
          >
            {HIFZ_SURAH_CATALOG.map((s) => (
              <option key={s.number} value={s.number}>
                {s.number}. {s.englishName}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5 text-xs font-mono text-[var(--ink-secondary)]">
            <span>Ayah</span>
            <input
              type="number"
              min={1}
              max={surahMeta.numberOfAyahs}
              value={fromAyah}
              onChange={(e) => {
                const v = Math.max(1, Math.min(surahMeta.numberOfAyahs, Number(e.target.value) || 1));
                setFromAyah(v);
                if (toAyah < v) setToAyah(v);
              }}
              className="w-14 px-2 py-1.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] text-center"
              aria-label="From Ayah"
            />
            <span>–</span>
            <input
              type="number"
              min={fromAyah}
              max={surahMeta.numberOfAyahs}
              value={toAyah}
              onChange={(e) =>
                setToAyah(
                  Math.max(fromAyah, Math.min(surahMeta.numberOfAyahs, Number(e.target.value) || fromAyah))
                )
              }
              className="w-14 px-2 py-1.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] text-center"
              aria-label="To Ayah"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SimpleReadyCheck onSnapshotChange={setReadinessSnapshot} />

          <div
            role="group"
            aria-label="Arabic font size"
            className="inline-flex items-center border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-full overflow-hidden text-xs"
          >
            <button
              type="button"
              onClick={() => handleFontStep(-1)}
              disabled={fontScale === 0}
              aria-label="Decrease Arabic font size"
              className="px-2.5 py-1.5 hover:bg-[var(--bg-subtle)] disabled:opacity-40 cursor-pointer"
            >
              A-
            </button>
            <button
              type="button"
              onClick={() => handleFontStep(1)}
              disabled={fontScale === 3}
              aria-label="Increase Arabic font size"
              className="px-2.5 py-1.5 border-l border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)] disabled:opacity-40 cursor-pointer"
            >
              A+
            </button>
          </div>

          <button
            type="button"
            aria-pressed={tajweedColors}
            onClick={() => setTajweedColors((prev) => !prev)}
            className={cn(
              'px-3 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 border transition-colors cursor-pointer',
              tajweedColors
                ? 'border-[#236B4E] bg-[#236B4E]/15 text-[#236B4E]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            )}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Tajweed Colors</span>
          </button>

          <button
            type="button"
            aria-pressed={autoAdvance}
            onClick={() => setAutoAdvance((prev) => !prev)}
            className={cn(
              'px-3 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 border transition-colors cursor-pointer',
              autoAdvance
                ? 'border-[#236B4E] bg-[#236B4E]/15 text-[#236B4E]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            )}
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>Auto-Advance</span>
          </button>

          <button
            type="button"
            aria-pressed={hideWords}
            onClick={handleToggleHideWords}
            className={cn(
              'px-3.5 py-2 rounded-full text-xs font-medium inline-flex items-center gap-1.5 border transition-colors cursor-pointer',
              hideWords
                ? 'border-[#236B4E] bg-[#236B4E]/15 text-[#236B4E]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            )}
          >
            {hideWords ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>{hideWords ? 'Show Words' : 'Hide Words'}</span>
          </button>

          <button
            type="button"
            aria-pressed={spotTestActive}
            onClick={() => {
              if (spotTestActive) {
                setSpotTestActive(false);
                setHideWords(false);
              } else {
                handleStartSpotTest();
              }
            }}
            className={cn(
              'px-3 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 border transition-colors cursor-pointer',
              spotTestActive
                ? 'border-[#B57C24] bg-[#B57C24]/15 text-[#B57C24]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            )}
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>Spot Test</span>
          </button>

          <button
            type="button"
            aria-pressed={twinDrillOpen}
            onClick={() => {
              setTwinDrillOpen((prev) => !prev);
              setTwinDrillGrade(null);
            }}
            className={cn(
              'px-3 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 border transition-colors cursor-pointer',
              twinDrillOpen
                ? 'border-[#236B4E] bg-[#236B4E]/15 text-[#236B4E]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            )}
          >
            <GitFork className="w-3.5 h-3.5" />
            <span>Twin-Verse Drill</span>
          </button>

          <button
            type="button"
            onClick={() => setTarawihModeOpen(true)}
            className="px-3 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[#236B4E] cursor-pointer"
          >
            <Moon className="w-3.5 h-3.5" />
            <span>Tarawih</span>
          </button>

          <button
            type="button"
            onClick={() => setKhutbahModeOpen(true)}
            className="px-3 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[#236B4E] cursor-pointer"
          >
            <Radio className="w-3.5 h-3.5" />
            <span>Live Khutbah</span>
          </button>

          <button
            type="button"
            aria-pressed={ipadSidePanelOpen}
            onClick={() => setIpadSidePanelOpen((prev) => !prev)}
            className={cn(
              'hidden md:inline-flex min-h-[44px] px-3 py-1.5 rounded-full text-xs font-medium items-center gap-1.5 border transition-colors cursor-pointer',
              ipadSidePanelOpen
                ? 'border-[#236B4E] bg-[#236B4E]/15 text-[#236B4E]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            )}
          >
            <PanelRight className="w-3.5 h-3.5" />
            <span>Pencil Notes</span>
          </button>

          <button
            type="button"
            onClick={handleToggleQari}
            className={cn(
              'min-h-[44px] px-4 py-2 rounded-[4px] text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer',
              isPlayingQari
                ? 'bg-[#A8382B] text-[#FAF8F2]'
                : 'border border-[#236B4E] text-[#236B4E] bg-[var(--bg-elevated)] hover:bg-[#236B4E]/10'
            )}
          >
            <Volume2 className="w-4 h-4" />
            <span>{isPlayingQari ? 'Stop Qari' : 'Listen to Qari'}</span>
          </button>
        </div>
      </div>

      {/* Center-Stage Uthmani Mushaf */}
      <div className="flex-1 flex flex-col justify-center space-y-6 py-4">
        <SimpleWelcomeCard />

        {/* Spot-Test Compact Bar */}
        {spotTestActive && (
          <div
            dir="ltr"
            className="px-4 py-2.5 rounded-[6px] border border-[#B57C24]/40 bg-[#B57C24]/10 flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <span className="font-medium text-[var(--ink-primary)]">
              Spot Test: {surahMeta.englishName} · Ayah {fromAyah} (First-Word Anchor)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePlay2sCue}
                className="px-2.5 py-1 rounded-[4px] border border-[#236B4E]/40 bg-[#236B4E]/10 text-[#236B4E] font-medium cursor-pointer"
              >
                2s Qari Cue
              </button>
              <button
                type="button"
                onClick={handleStartSpotTest}
                className="px-2.5 py-1 rounded-[4px] bg-[#B57C24] text-[#FAF8F2] font-medium cursor-pointer"
              >
                Next Random Ayah
              </button>
            </div>
          </div>
        )}

        {/* Twin-Verse (Mutashabihat) Fork Drill Panel */}
        {twinDrillOpen && activeTwinDrill && (
          <div
            dir="ltr"
            className="p-4 rounded-[8px] border border-[#236B4E]/35 bg-[var(--bg-elevated)] space-y-3 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[#236B4E] uppercase tracking-wider text-[10px]">
                  Twin-Verse Fork Drill
                </span>
                <select
                  aria-label="Select Twin-Verse Drill"
                  value={twinDrillIdx}
                  onChange={(e) => {
                    setTwinDrillIdx(Number(e.target.value));
                    setTwinDrillRevealed(false);
                    setTwinDrillGrade(null);
                  }}
                  className="px-2 py-1 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)]"
                >
                  {curatedDrills.map((d, i) => (
                    <option key={d.id} value={i}>
                      {d.target.surah}:{d.target.ayah} vs {d.twin.surah}:{d.twin.ayah} · {d.topic}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => setTwinDrillRevealed((p) => !p)}
                className="px-2.5 py-1 rounded-[4px] border border-[var(--border-hairline)] text-[var(--ink-secondary)] cursor-pointer"
              >
                {twinDrillRevealed ? 'Blur Fork Words' : 'Reveal Fork Words'}
              </button>
            </div>

            <div
              dir="rtl"
              lang="ar"
              className="p-3 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex flex-wrap gap-1.5 font-quran text-xl leading-[2.2]"
            >
              {activeTwinDrill.targetDisplayWords.map((tok, i) => (
                <span
                  key={`${tok.text}-${i}`}
                  className={cn(
                    'px-1.5 py-0.5 rounded-[4px] transition-all',
                    tok.isFork
                      ? twinDrillRevealed
                        ? 'bg-[#B57C24]/15 text-[#B57C24] border border-[#B57C24]/40'
                        : 'bg-[#B57C24]/10 text-transparent select-none blur-[4px] border border-dashed border-[#B57C24]/40'
                      : 'bg-[#236B4E]/10 text-[#236B4E]'
                  )}
                >
                  {tok.text}
                </span>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ink-secondary)]">
              <span>{activeTwinDrill.note}</span>
              <button
                type="button"
                onClick={() => {
                  const transcript = flattenedWords
                    .filter((w) => unlockedSet.has(w.globalIdx))
                    .map((w) => w.text)
                    .join(' ');
                  setTwinDrillGrade(
                    gradeMutashabihatForkAttempt(activeTwinDrill, transcript)
                  );
                }}
                className="px-2.5 py-1 rounded-[4px] bg-[#236B4E] text-[#FAF8F2] font-medium cursor-pointer"
              >
                Check Fork Branch
              </button>
            </div>

            {twinDrillGrade && (
              <div
                className={cn(
                  'px-3 py-2 rounded-[4px] border text-xs font-medium',
                  twinDrillGrade.passed
                    ? 'border-[#236B4E]/40 bg-[#236B4E]/10 text-[#236B4E]'
                    : 'border-[#A8382B]/40 bg-[#A8382B]/10 text-[#A8382B]'
                )}
              >
                {twinDrillGrade.feedback}
              </div>
            )}
          </div>
        )}

        {loadingSurah ? (
          <div className="text-center text-sm text-[var(--ink-muted)] py-16">
            Loading Surah {surahMeta.englishName}...
          </div>
        ) : (
          <div
            className={cn(
              'gap-6 items-start',
              ipadSidePanelOpen ? 'grid grid-cols-1 md:grid-cols-[1fr_320px]' : 'block'
            )}
          >
            <div className="p-6 sm:p-10 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[8px] space-y-6">
              {visibleAyahs.map((a) => {
                const ayahWords = flattenedWords.filter((w) => w.ayah === a.numberInSurah);
                return (
                  <div key={a.numberInSurah} dir="rtl" lang="ar" className="text-right leading-[2.5]">
                    {ayahWords.map((w, idxInAyah) => {
                      const hasError = errorSet.has(w.globalIdx);
                      const isUnlocked = unlockedSet.has(w.globalIdx);
                      const isActive = trackingState.activeWordIndex0 === w.globalIdx;
                      const isReplaying = activeReplayWordKey === `${surah}:${w.ayah}:${idxInAyah}`;
                      const isTapped = tappedWordIdx === w.globalIdx;
                      const isBlurred = isSimpleWordBlurred({
                        wordIndex: w.globalIdx,
                        hideWords,
                        unlockedWordIndices: unlockedSet,
                        activeWordIndex0: trackingState.activeWordIndex0,
                        peekedWordIndex,
                      });
                      const tajweedAccent =
                        !isBlurred && !hasError && !isUnlocked && !isActive
                          ? getSimpleWordTajweedColorClass(w.text, tajweedColors)
                          : '';
                      const wordEl = (
                        <span
                          title={isBlurred ? 'Tap or hold to peek' : 'Tap to hear Ayah with Qari'}
                          onClick={() => {
                            if (isBlurred) return;
                            unlockAudioSync();
                            stopQariPlayback();
                            setTappedWordIdx(w.globalIdx);
                            setIsPlayingQari(true);
                            playQariAyahSync({
                              reciterIdOrSlug: activeReciter.id,
                              surah,
                              ayah: a.numberInSurah,
                              onEnded: () => {
                                setIsPlayingQari(false);
                                setTappedWordIdx(null);
                              },
                              onError: () => {
                                setIsPlayingQari(false);
                                setTappedWordIdx(null);
                              },
                              onBlocked: () => {
                                setIsPlayingQari(false);
                                setTappedWordIdx(null);
                              },
                            });
                          }}
                          onPointerDown={() => {
                            if (isBlurred) {
                              handlePeekStart(w.globalIdx);
                            }
                          }}
                          onPointerUp={() => {
                            if (peekedWordIndex === w.globalIdx) {
                              handlePeekEnd(w.globalIdx);
                            }
                          }}
                          onPointerCancel={() => {
                            if (peekedWordIndex === w.globalIdx) {
                              handlePeekEnd(w.globalIdx);
                            }
                          }}
                          onPointerLeave={() => {
                            if (peekedWordIndex === w.globalIdx) {
                              handlePeekEnd(w.globalIdx);
                            }
                          }}
                          className={cn(
                            'inline-flex items-center min-h-[44px] font-quran px-1.5 mx-0.5 rounded-[4px] transition-colors cursor-pointer',
                            getArabicFontSizeClass(fontScale),
                            getSimpleWordBlurClass(isBlurred),
                            hasError
                              ? 'border-b-2 border-[#D97706] bg-[#D97706]/10 text-[var(--ink-primary)]'
                              : isActive || isTapped
                                ? 'bg-[#236B4E]/20 text-[#236B4E]'
                                : isUnlocked
                                  ? 'text-[#236B4E]'
                                  : tajweedAccent || 'text-[var(--ink-primary)]',
                            isReplaying && 'ring-2 ring-[#B57C24] bg-[#B57C24]/15'
                          )}
                        >
                          {w.text}
                        </span>
                      );
                      if (idxInAyah === ayahWords.length - 1) {
                        return (
                          <span key={w.globalIdx} className="inline-block whitespace-nowrap">
                            {wordEl}
                            <span className="inline-block font-arabic text-xl text-[var(--accent-brass)] mx-1.5">
                              ﴿{toArabicIndicDigits(a.numberInSurah)}﴾
                            </span>
                          </span>
                        );
                      }
                      return <React.Fragment key={w.globalIdx}>{wordEl}</React.Fragment>;
                    })}
                  </div>
                );
              })}
            </div>

            {ipadSidePanelOpen && (
              <aside className="hidden md:block space-y-3">
                <ApplePencilCanvas
                  surah={surah}
                  ayah={fromAyah}
                  height={280}
                  title={`Hifz & Tajweed Margin (${surah}:${fromAyah})`}
                />
              </aside>
            )}
          </div>
        )}

        {/* Plain-English Coaching Card */}
        {coachingTip && (
          <div
            dir="ltr"
            className="p-4 border border-[#D97706]/50 bg-[#D97706]/10 rounded-[6px] flex flex-wrap items-center justify-between gap-4"
          >
            <div className="space-y-1 max-w-xl">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#B45309] dark:text-[#FBBF24]">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>{coachingTip.headline}</span>
              </div>
              <p className="text-xs text-[var(--ink-secondary)]">{coachingTip.detail}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const targetAyah = activeMistake?.location?.ayah ?? fromAyah;
                  stopQariPlayback();
                  setIsPlayingQari(true);
                  playQariAyahSync({
                    reciterIdOrSlug: activeReciter.id,
                    surah,
                    ayah: targetAyah,
                    onEnded: () => setIsPlayingQari(false),
                  });
                }}
                className="px-3 py-1.5 border border-[#236B4E] bg-[#236B4E] text-[#FAF8F2] rounded-[4px] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Hear Correct Pronunciation</span>
              </button>
              <button
                type="button"
                onClick={() => setUiMode('studio')}
                className="px-3 py-1.5 text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] inline-flex items-center gap-1 cursor-pointer"
              >
                <span>See detailed breakdown in Studio mode</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {paceMetrics && (
          <div
            dir="ltr"
            className="p-3.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[6px] flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <span className="font-medium text-[var(--ink-primary)]">
              Pause-Free Pace: <strong>{paceMetrics.score}%</strong> ({paceMetrics.status})
            </span>
            <span className="text-[var(--ink-secondary)]">
              Your speaking: {paceMetrics.userSpeakingSec}s · Qari reference:{' '}
              {paceMetrics.reciterSpeakingSec}s
            </span>
          </div>
        )}

        {maqamResult && maqamResult.status === 'ok' && (
          <div
            dir="ltr"
            className="p-3.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[6px] space-y-1 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-[var(--ink-primary)]">
                Maqam Detected: <strong>{maqamResult.best.maqam}</strong> (Tonic{' '}
                {maqamResult.best.tonicLabel})
              </span>
              <span className="font-mono text-[#236B4E]">
                {maqamResult.best.accuracyPct}% fit · {maqamResult.best.avgDeviationCents}&cent; avg
                dev
              </span>
            </div>
            <p className="text-[11px] text-[var(--ink-muted)]">
              Based on {maqamResult.voicedSeconds}s of voice and {maqamResult.heldNotes} held notes;
              random pitches score ~40&ndash;50%.
            </p>
          </div>
        )}

        {selfPlaybackEnabled && selfPlaybackUrl && !isReciting && (
          <div
            dir="ltr"
            className="p-3.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[6px] space-y-2 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-[var(--ink-primary)]">
                Self-Playback Recording
              </span>
              {replayTimeMs !== null && (
                <span className="px-2 py-0.5 rounded-[4px] bg-[#B57C24]/15 border border-[#B57C24]/40 text-[#B57C24] font-mono text-[10px]">
                  Replay Sync
                </span>
              )}
            </div>
            <audio
              ref={selfAudioRef}
              controls
              src={selfPlaybackUrl}
              onPlay={() => {
                stopReplaySyncLoop();
                const tick = () => {
                  const el = selfAudioRef.current;
                  if (!el || el.paused || el.ended) return;
                  setReplayTimeMs(Math.round(el.currentTime * 1000));
                  replayRafRef.current = requestAnimationFrame(tick);
                };
                replayRafRef.current = requestAnimationFrame(tick);
              }}
              onTimeUpdate={(e) => {
                if (!e.currentTarget.paused) {
                  setReplayTimeMs(Math.round(e.currentTarget.currentTime * 1000));
                }
              }}
              onPause={() => {
                stopReplaySyncLoop();
                setReplayTimeMs(null);
              }}
              onEnded={() => {
                stopReplaySyncLoop();
                setReplayTimeMs(null);
              }}
              className="w-full h-9"
            />
          </div>
        )}

        {takeCompleteSuccess && !coachingTip && (
          <div
            dir="ltr"
            className="p-4 border border-[#236B4E]/40 bg-[#236B4E]/10 rounded-[6px] flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2 text-sm font-medium text-[#236B4E]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Mashallah — clean recitation with zero slips detected!</span>
            </div>
            <button
              type="button"
              onClick={() => setUiMode('studio')}
              className="text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] inline-flex items-center gap-1 cursor-pointer"
            >
              <span>See detailed breakdown in Studio mode</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {micError && (
          <p dir="ltr" className="text-xs text-[#A8382B] text-center">
            {micError}
          </p>
        )}
      </div>

      {/* Single Bottom Action Dock */}
      <div dir="ltr" className="flex flex-col items-center gap-2 pt-2">
        <SimpleMicDock
          isReciting={isReciting}
          isCheckingClip={isCheckingClip}
          micLevel={micLevel}
          canAdvanceAyah={fromAyah < surahMeta.numberOfAyahs}
          onToggleRecite={handleToggleRecite}
          onTryAgain={handleTryAgain}
          onNextAyah={handleNextAyah}
        />

        <div className="flex items-center gap-4 text-xs text-[var(--ink-muted)]">
          <Link
            href="/arabic"
            className="hover:text-[var(--ink-primary)] py-1 transition-colors"
          >
            Arabic
          </Link>
          <span>·</span>
          <Link
            href="/learn"
            className="hover:text-[var(--ink-primary)] py-1 transition-colors"
          >
            Learn Qaida
          </Link>
          <span>·</span>
          <Link
            href="/about"
            className="hover:text-[var(--ink-primary)] py-1 transition-colors"
          >
            About
          </Link>
          <span>·</span>
          <Link
            href="/legal"
            className="hover:text-[var(--ink-primary)] py-1 transition-colors"
          >
            Privacy &amp; Terms
          </Link>
          <span>·</span>
          <button
            type="button"
            onClick={() => setBugModalOpen(true)}
            className="hover:text-[var(--ink-primary)] inline-flex items-center gap-1.5 py-1 transition-colors cursor-pointer"
          >
            <Flag className="w-3 h-3" />
            <span>Report a problem</span>
          </button>
        </div>
      </div>

      <SimpleBugReportModal
        open={bugModalOpen}
        onClose={() => setBugModalOpen(false)}
        surah={surah}
        ayah={fromAyah}
        uiMode={uiMode}
        readiness={readinessSnapshot}
      />
    </div>
  );
}
