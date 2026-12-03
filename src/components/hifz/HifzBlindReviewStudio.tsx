'use client';

// ============================================================================
// components/hifz/HifzBlindReviewStudio.tsx — 3-Level Blind Hifz Recall,
// Live Voice-Triggered Word Reveal, 3s Silence Auto-Hint & SRS Queue
// ============================================================================

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Eye, Mic, Square, Play, RotateCcw, AlertCircle, ArrowRight } from 'lucide-react';
import {
  HIFZ_SURAH_CATALOG,
  filterSurahsByJuz,
  resolveSurahMeta,
  sliceAyahRangeForHifz,
  formatWordForBlindMode,
  loadHifzSrsQueue,
  getDueHifzReviews,
  saveHifzReviewResult,
  computeHifzTilawaRecallScore,
  resolveFlattenedPassageWordIndex,
  mapTilawaRefsToFlattenedIndices,
  HIFZ_UPDATED_EVENT,
  type BlindnessLevel,
  type HifzSrsEntry,
  type HifzSurahMeta,
  type HifzTakeScore,
} from '@/lib/hifz/hifzReviewEngine';
import { fetchSurah, fetchSurahList } from '@/lib/api/quran';
import { useQuranStore } from '@/store/quranStore';
import { useDevConsoleStore } from '@/lib/stores/devConsoleStore';
import { playQariAyahSync, stopQariPlayback } from '@/lib/audio/qariPlaybackController';
import { formatMicErrorMessage, getSharedAudioElement } from '@/lib/audio/iosUnlock';
import { encodePCMToWavBlob } from '@/lib/audio/pitchEngine';
import {
  getFocusedVocalStream,
  createVocalFocusChain,
  AdaptiveRmsNormalizer,
  TakePcm16kRetainer,
  type VocalFocusChain,
} from '@/lib/audio/micStreamManager';
import { getTajweedModel } from '@/lib/quranlab/client';
import { extract20msFrameTelemetry, analyzeAyahTajweed, type TelemetryEmaState } from '@/lib/tajweedRules';
import {
  isTilawaEnabled,
  startTilawaMemorization,
  startTilawaFreeRecitation,
  closeTilawaSession,
  forwardTilawaPositionToStore,
  primeTilawaSessionWithPreRoll,
  recordWarmPreRoll16k,
  reverifyFullTakeAudio,
  warmUpMicPreRoll,
  stopWarmMicPreRoll,
  triggerMistakeCue,
  TilawaPcmBatcher,
  LostStateRecoveryTracker,
} from '@/lib/audio/tilawaEngine';
import {
  alignSpokenWordsToTarget,
  detectMutashabihatJump,
  type QuranWordAlignmentResult,
  type MutashabihatJumpAlert,
} from '@/lib/audio/quranWordAligner';
import {
  evaluateRecitationTake,
  createInitialTilawaTrackingState,
  applyTilawaEvent,
  dismissTilawaMistake,
  shouldAutoReverifyTake,
  formatMistakeLabel,
  type TilawaSessionTrackingState,
  type TilawaTrackedMistake,
  type TilawaEventLike,
  type TajweedWeaknessAction,
  type ReverifyFullTakeResult,
} from '@/lib/audio/unifiedRecitationEvaluator';
import {
  useEngineSettingsStore,
  getEngineSettingsSnapshot,
} from '@/lib/stores/engineSettingsStore';
import { MUTASHABIHAT_ENTRIES } from '@/data/mutashabihat';
import { OnnxAsrOptInCard } from '@/components/audio/OnnxAsrOptInCard';
import type { Ayah } from '@/types/quran';
import { cn } from '@/lib/utils';

export interface HifzBlindReviewStudioProps {
  initialSurah?: number;
  initialAyah?: number;
}

const STARTER_AYAHS: Record<string, { surah: number; ayah: number; label: string; arabic: string }> = {
  '1:2': { surah: 1, ayah: 2, label: 'Al-Fatihah 1:2', arabic: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ' },
  '1:5': { surah: 1, ayah: 5, label: 'Al-Fatihah 1:5', arabic: 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ' },
  '112:1': { surah: 112, ayah: 1, label: 'Al-Ikhlas 112:1', arabic: 'قُلْ هُوَ اللَّهُ أَحَدٌ' },
  '113:1': { surah: 113, ayah: 1, label: 'Al-Falaq 113:1', arabic: 'قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ' },
  '114:1': { surah: 114, ayah: 1, label: 'An-Nas 114:1', arabic: 'قُلْ أَعُوذُ بِرَبِّ النَّاسِ' },
};

function downsampleMonoPCM(input: Float32Array, sourceRate: number, targetRate = 16000): Float32Array {
  if (sourceRate === targetRate) return input;
  const ratio = sourceRate / targetRate;
  const newLength = Math.max(1, Math.floor(input.length / ratio));
  const out = new Float32Array(newLength);
  for (let i = 0; i < newLength; i++) {
    out[i] = input[Math.floor(i * ratio)] ?? 0;
  }
  return out;
}

export function HifzBlindReviewStudio({ initialSurah, initialAyah }: HifzBlindReviewStudioProps) {
  const lastRead = useQuranStore((s) => s.lastRead);

  const [selectedJuz, setSelectedJuz] = useState<number | 'all'>('all');
  const [selectedSurah, setSelectedSurah] = useState(() =>
    initialSurah ? resolveSurahMeta(initialSurah).number : 1
  );
  const [ayahStart, setAyahStart] = useState(() =>
    initialAyah ? Math.max(1, initialAyah) : initialSurah ? 1 : 2
  );
  const [ayahEnd, setAyahEnd] = useState(() =>
    initialAyah ? Math.max(1, initialAyah) : initialSurah ? 1 : 2
  );
  const [surahNames, setSurahNames] = useState<Record<number, { englishName: string; arabicName: string }>>({});
  const [ayahs, setAyahs] = useState<Ayah[]>([]);
  const [isLoadingSurah, setIsLoadingSurah] = useState(false);
  const [level, setLevel] = useState<BlindnessLevel>('first_word');
  const [autoHintOnSilence, setAutoHintOnSilence] = useState(true);

  const [revealedSet, setRevealedSet] = useState<Set<number>>(new Set());
  const [peekedSet, setPeekedSet] = useState<Set<number>>(new Set());
  const [isListening, setIsListening] = useState(false);
  const [isPlayingQari, setIsPlayingQari] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastScore, setLastScore] = useState<HifzTakeScore | null>(null);
  const [srsQueue, setSrsQueue] = useState<HifzSrsEntry[]>([]);
  const [alignmentResult, setAlignmentResult] = useState<QuranWordAlignmentResult | null>(null);
  const [mutashabihatAlert, setMutashabihatAlert] = useState<MutashabihatJumpAlert | null>(null);
  const [onnxTranscript, setOnnxTranscript] = useState<string>('');
  const [flaggedWeakness, setFlaggedWeakness] = useState<TajweedWeaknessAction | null>(null);
  const [qariSpeed, setQariSpeed] = useState<0.75 | 1 | 1.25>(1);
  const [qariLoopCount, setQariLoopCount] = useState<1 | 3 | 999>(1);
  const [strictTajweedOverlay, setStrictTajweedOverlay] = useState(false);
  const {
    instantMistakeMode,
    haltOnMistake,
    applyInstantMistakePreset,
    setEngineSetting,
  } = useEngineSettingsStore();
  const [liveSuspectedIndices, setLiveSuspectedIndices] = useState<number[]>([]);
  const [liveConfirmedMistakes, setLiveConfirmedMistakes] = useState<TilawaTrackedMistake[]>([]);
  const [liveResolvedIndices, setLiveResolvedIndices] = useState<number[]>([]);
  const [haltedWordIndex0, setHaltedWordIndex0] = useState<number | null>(null);
  const [isReverifyingTake, setIsReverifyingTake] = useState(false);
  const [reverifyResult, setReverifyResult] = useState<ReverifyFullTakeResult | null>(null);
  const [takeAudioUrl, setTakeAudioUrl] = useState<string | null>(null);
  const [takeDurationSec, setTakeDurationSec] = useState<number>(0);
  const [isPlayingTake, setIsPlayingTake] = useState(false);
  const [verifiedAgainstQari, setVerifiedAgainstQari] = useState(false);
  const [liveMicDb, setLiveMicDb] = useState<number | null>(null);
  const [tilawaFramesSent, setTilawaFramesSent] = useState(0);
  const [tilawaDiag, setTilawaDiag] = useState<{
    mode: string;
    backend: string;
    ayah?: number;
    word?: number;
  } | null>(null);
  const [livePreambleState, setLivePreambleState] = useState<'none' | 'istiadhah' | 'bismillah'>('none');
  const tilawaBatcherRef = useRef<TilawaPcmBatcher>(new TilawaPcmBatcher(2048));
  const tilawaLostTrackerRef = useRef<LostStateRecoveryTracker>(
    new LostStateRecoveryTracker(2500, 5000)
  );

  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const chainRef = useRef<VocalFocusChain | null>(null);
  const procRef = useRef<ScriptProcessorNode | null>(null);
  const sessionRef = useRef<any>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finalWordCommitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const takePcmRetainerRef = useRef<TakePcm16kRetainer>(new TakePcm16kRetainer());
  const pcmChunksRef = useRef<Float32Array[]>([]);
  const tilawaSessionRef = useRef<Awaited<ReturnType<typeof startTilawaMemorization>> | null>(null);
  const tilawaTrackRef = useRef<TilawaSessionTrackingState>(createInitialTilawaTrackingState());
  const tilawaRevealedSetRef = useRef<Set<number>>(new Set());
  const peekedSetRef = useRef<Set<number>>(new Set());
  const takeAudioUrlRef = useRef<string | null>(null);

  const revokeTakeAudioUrl = useCallback(() => {
    if (takeAudioUrlRef.current) {
      try {
        URL.revokeObjectURL(takeAudioUrlRef.current);
      } catch {
        // ignore
      }
      takeAudioUrlRef.current = null;
    }
    setTakeAudioUrl(null);
    setTakeDurationSec(0);
    setIsPlayingTake(false);
  }, []);

  const resetMaskState = useCallback(() => {
    setRevealedSet(new Set());
    setPeekedSet(new Set());
    peekedSetRef.current = new Set();
    tilawaRevealedSetRef.current = new Set();
    setLastScore(null);
    setErrorMsg(null);
    setAlignmentResult(null);
    setMutashabihatAlert(null);
    setOnnxTranscript('');
    setFlaggedWeakness(null);
    setVerifiedAgainstQari(false);
    setLiveSuspectedIndices([]);
    setLiveConfirmedMistakes([]);
    setLiveResolvedIndices([]);
    setHaltedWordIndex0(null);
    setReverifyResult(null);
    setLivePreambleState('none');
    takePcmRetainerRef.current.clear();
    tilawaTrackRef.current = createInitialTilawaTrackingState();
    revokeTakeAudioUrl();
  }, [revokeTakeAudioUrl]);

  useEffect(() => {
    if (initialSurah !== undefined) {
      const meta = resolveSurahMeta(initialSurah);
      const targetAyah = initialAyah !== undefined ? Math.max(1, Math.min(meta.numberOfAyahs, initialAyah)) : 1;
      setSelectedJuz('all');
      setSelectedSurah(meta.number);
      setAyahStart(targetAyah);
      setAyahEnd(targetAyah);
      resetMaskState();
    }
  }, [initialSurah, initialAyah, resetMaskState]);

  useEffect(() => {
    setSrsQueue(loadHifzSrsQueue());
    const onUpdate = () => setSrsQueue(loadHifzSrsQueue());
    window.addEventListener(HIFZ_UPDATED_EVENT, onUpdate);

    fetchSurahList()
      .then((list) => {
        const map: Record<number, { englishName: string; arabicName: string }> = {};
        for (const s of list) {
          map[s.number] = { englishName: s.englishName, arabicName: s.name };
        }
        setSurahNames(map);
      })
      .catch(() => {});

    return () => {
      window.removeEventListener(HIFZ_UPDATED_EVENT, onUpdate);
      stopQariPlayback();
      revokeTakeAudioUrl();
      if (tilawaSessionRef.current) {
        void closeTilawaSession(tilawaSessionRef.current);
        tilawaSessionRef.current = null;
      }
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    };
  }, [revokeTakeAudioUrl]);

  useEffect(() => {
    let active = true;
    setIsLoadingSurah(true);
    fetchSurah(selectedSurah)
      .then((res) => {
        if (!active) return;
        setAyahs(res.ayahs);
      })
      .catch(() => {
        if (!active) return;
        setAyahs([]);
      })
      .finally(() => {
        if (active) setIsLoadingSurah(false);
      });
    return () => {
      active = false;
    };
  }, [selectedSurah]);

  const activeSurahMeta: HifzSurahMeta = useMemo(
    () => resolveSurahMeta(selectedSurah),
    [selectedSurah]
  );

  const filteredSurahs = useMemo(() => filterSurahsByJuz(selectedJuz), [selectedJuz]);

  const slicedRange = useMemo(
    () => sliceAyahRangeForHifz(ayahs, ayahStart, ayahEnd),
    [ayahs, ayahStart, ayahEnd]
  );

  const words = useMemo(() => {
    if (slicedRange.words.length > 0) return slicedRange.words;
    const starter = STARTER_AYAHS[`${selectedSurah}:${ayahStart}`];
    const fallbackText = starter?.arabic ?? 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ';
    return fallbackText.trim().split(/\s+/).filter(Boolean);
  }, [ayahStart, selectedSurah, slicedRange.words]);

  const dueCount = useMemo(() => getDueHifzReviews().length, [srsQueue]);

  const handlePeekNextWord = useCallback(() => {
    for (let i = 0; i < words.length; i++) {
      if (!revealedSet.has(i) && !peekedSet.has(i)) {
        if (level === 'first_word' && i === 0) continue;
        setPeekedSet((prev) => {
          const next = new Set(prev).add(i);
          peekedSetRef.current = next;
          return next;
        });
        break;
      }
    }
  }, [level, peekedSet, revealedSet, words.length]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'SELECT') {
        e.preventDefault();
        handlePeekNextWord();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePeekNextWord]);

  const stopBlindTake = useCallback(async () => {
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    if (finalWordCommitTimerRef.current) {
      clearTimeout(finalWordCommitTimerRef.current);
      finalWordCommitTimerRef.current = null;
    }
    useDevConsoleStore.getState().updateIntegrity({ isRecording: false });
    try {
      sessionRef.current?.finish?.();
    } catch {
      // ignore
    }
    if (tilawaSessionRef.current) {
      const active = tilawaSessionRef.current;
      tilawaSessionRef.current = null;
      await closeTilawaSession(active);
    }
    chainRef.current?.disconnect();
    chainRef.current = null;
    procRef.current?.disconnect();
    procRef.current = null;
    if (ctxRef.current && ctxRef.current.state !== 'closed') {
      ctxRef.current.close().catch(() => {});
      ctxRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setIsListening(false);
  }, []);

function mergePcmChunks(chunks: Float32Array[]): Float32Array {
  let total = 0;
  for (const c of chunks) total += c.length;
  const out = new Float32Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

  useEffect(() => {
    void warmUpMicPreRoll();
    return () => stopWarmMicPreRoll();
  }, []);

  const runHifzFullClipReverify = useCallback(
    async (
      tajweedPctOverride?: number,
      beforeRecallPct?: number,
      isAuto = false
    ) => {
      if (isReverifyingTake || takePcmRetainerRef.current.getTotalSamples() <= 4800) return;
      setIsReverifyingTake(true);
      try {
        const res = await reverifyFullTakeAudio({
          pcm16k: takePcmRetainerRef.current.merge(),
          surah: selectedSurah,
          fromAyah: slicedRange.start,
          toAyah: slicedRange.end,
          expectedWords: words,
          maxAyahCount: activeSurahMeta.numberOfAyahs,
          liveMistakesCount: tilawaTrackRef.current.confirmedMistakes.length,
          strictTajweed: strictTajweedOverlay,
        });
        setReverifyResult(res);
        tilawaTrackRef.current = res.trackingState;
        setLiveConfirmedMistakes(res.replayMistakes);
        setLiveSuspectedIndices([]);
        setHaltedWordIndex0(null);
        const flattenedReplayIndices = mapTilawaRefsToFlattenedIndices(
          slicedRange.ayahs,
          res.trackingState.unlockedWordRefs
        );
        const mergedUnlocked = new Set([
          ...res.trackingState.unlockedWordIndices,
          ...flattenedReplayIndices,
          ...tilawaRevealedSetRef.current,
        ]);
        tilawaRevealedSetRef.current = new Set(mergedUnlocked);
        setRevealedSet(mergedUnlocked);
        const updatedScore = computeHifzTilawaRecallScore({
          totalWords: words.length,
          tilawaUnlockedIndices: mergedUnlocked,
          confirmedMistakes: res.replayMistakes,
          peekedIndices: peekedSetRef.current,
          tajweedIntegrityPct: tajweedPctOverride ?? lastScore?.tajweedIntegrityPct ?? 92,
        });
        setLastScore(updatedScore);
        setSrsQueue(
          saveHifzReviewResult({
            surah: selectedSurah,
            ayahStart: slicedRange.start,
            ayahEnd: slicedRange.end,
            level,
            memoryRecallPct: updatedScore.memoryRecallPct,
            tajweedIntegrityPct: updatedScore.tajweedIntegrityPct,
          })
        );
        const prevRecall = beforeRecallPct ?? lastScore?.memoryRecallPct ?? updatedScore.memoryRecallPct;
        useDevConsoleStore
          .getState()
          .logEvent(
            'TILAWA',
            'tilawaV2',
            `${isAuto ? 'autoReverifyOnStop' : 'manualReverify'} (Hifz ${selectedSurah}:${slicedRange.start}-${slicedRange.end}): recall ${prevRecall}% -> ${updatedScore.memoryRecallPct}%, mistakes ${res.liveMistakesCount} -> ${res.replayMistakesCount} in ${res.durationMs}ms`
          );
      } finally {
        setIsReverifyingTake(false);
      }
    },
    [
      activeSurahMeta.numberOfAyahs,
      isReverifyingTake,
      lastScore?.memoryRecallPct,
      lastScore?.tajweedIntegrityPct,
      level,
      selectedSurah,
      slicedRange.ayahs,
      slicedRange.end,
      slicedRange.start,
      strictTajweedOverlay,
      words,
    ]
  );

  const startBlindTake = useCallback(async () => {
    stopWarmMicPreRoll();
    setErrorMsg(null);
    setLastScore(null);
    setRevealedSet(new Set());
    setPeekedSet(new Set());
    peekedSetRef.current = new Set();
    tilawaRevealedSetRef.current = new Set();
    setAlignmentResult(null);
    setMutashabihatAlert(null);
    setOnnxTranscript('');
    pcmChunksRef.current = [];
    takePcmRetainerRef.current.clear();
    setReverifyResult(null);
    tilawaTrackRef.current = createInitialTilawaTrackingState();
    setLiveSuspectedIndices([]);
    setLiveConfirmedMistakes([]);
    setLiveResolvedIndices([]);
    setHaltedWordIndex0(null);
    stopQariPlayback();
    setIsPlayingQari(false);

    const useTilawa = isTilawaEnabled();

    try {
      const [model, stream] = await Promise.all([getTajweedModel(), getFocusedVocalStream()]);
      streamRef.current = stream;

      if (useTilawa) {
        try {
          if (tilawaSessionRef.current) {
            await closeTilawaSession(tilawaSessionRef.current);
            tilawaSessionRef.current = null;
          }
          tilawaBatcherRef.current.reset();
          tilawaLostTrackerRef.current.reset();
          setTilawaFramesSent(0);
          const surahAyahCount = resolveSurahMeta(selectedSurah).numberOfAyahs;
          const expandedEndAyah = Math.min(surahAyahCount, slicedRange.end + 5);
          const tSession = await startTilawaMemorization(
            {
              surah: selectedSurah,
              fromAyah: slicedRange.start,
              toAyah: expandedEndAyah,
            },
            surahAyahCount
          );
          tilawaSessionRef.current = tSession;
          void primeTilawaSessionWithPreRoll(tSession).catch(() => {});
          tSession.onAudio((pcm16kIn) => {
            let sumSq = 0;
            for (let i = 0; i < pcm16kIn.length; i++) sumSq += pcm16kIn[i] * pcm16kIn[i];
            const rmsIn = Math.sqrt(sumSq / Math.max(1, pcm16kIn.length));
            if (rmsIn > 0.002) {
              useDevConsoleStore.getState().pulseTilawaV2({
                confidence: Math.min(1, rmsIn * 10),
              });
            }
          });
          const backendName = tSession.capabilities?.backend ?? 'wasm';
          setTilawaDiag({ mode: 'acquiring', backend: backendName });
          tSession.subscribe((ev) => {
            if (ev.type === 'position') {
              tilawaLostTrackerRef.current.observeState(ev.state);
            }
            const engineFlags = getEngineSettingsSnapshot();
            const nextState = applyTilawaEvent(
              tilawaTrackRef.current,
              ev as unknown as TilawaEventLike,
              words,
              {
                haltOnMistake: engineFlags.haltOnMistake,
                surah: selectedSurah,
                fromAyah: slicedRange.start,
              }
            );
            tilawaTrackRef.current = nextState;
            setLivePreambleState(nextState.ayahLocked ? 'none' : nextState.preambleState);
            const errIndices = nextState.confirmedMistakes.map((m) => m.wordIndex0);
            const suspectedIndices = nextState.suspectedMistakes.map((m) => m.wordIndex0);
            setLiveSuspectedIndices(suspectedIndices);
            setLiveConfirmedMistakes(nextState.confirmedMistakes);
            setLiveResolvedIndices(nextState.resolvedMistakeIndices);
            setHaltedWordIndex0(nextState.haltedAtWordIndex0);
            if (ev.type === 'checker') {
              const chkEv = ev as { state?: string };
              if (
                engineFlags.instantMistakeMode &&
                (chkEv.state === 'suspected' || chkEv.state === 'confirmed')
              ) {
                triggerMistakeCue();
              }
            }
            forwardTilawaPositionToStore(ev, errIndices, {
              suspectedErrorIndices: suspectedIndices,
              resolvedWordIndices: nextState.resolvedMistakeIndices,
              haltedWordIndex: nextState.haltedAtWordIndex0,
              steppedWordIndex0: nextState.activeWordIndex0,
            });
            if (ev.type === 'position') {
              if (finalWordCommitTimerRef.current) {
                clearTimeout(finalWordCommitTimerRef.current);
                finalWordCommitTimerRef.current = null;
              }
              const obsWord = ev.observed?.[0]?.word;
              const expWord = (ev as { expected?: { surah?: number; ayah?: number; word?: number } }).expected;
              const topConfidence = ev.observed?.[0]?.confidence ?? 0;
              const obsFlattened1 = obsWord
                ? resolveFlattenedPassageWordIndex(slicedRange.ayahs, obsWord.ayah, obsWord.word) + 1
                : 0;
              const expFlattened1 =
                expWord?.ayah !== undefined && expWord?.word !== undefined
                  ? resolveFlattenedPassageWordIndex(slicedRange.ayahs, expWord.ayah, expWord.word) + 1
                  : expWord?.word ?? 0;
              const maxWord1 = Math.max(obsFlattened1, expFlattened1);
              const isQualifiedReveal =
                ev.state === 'locked' ||
                ev.state === 'ambiguous' ||
                (ev.state === 'acquiring' && (topConfidence >= 0.38 || maxWord1 > 1));
              if (isQualifiedReveal && maxWord1 > 0) {
                const limit = Math.min(words.length, maxWord1);
                for (let i = 0; i < limit; i++) {
                  tilawaRevealedSetRef.current.add(i);
                }
                setRevealedSet((prev) => {
                  const nextRev = new Set(prev);
                  for (let i = 0; i < limit; i++) {
                    nextRev.add(i);
                  }
                  return nextRev;
                });
                // Auto-commit the final word of the passage after 450ms trailing silence
                // when @tilawa/core leaves it in ambiguous/acquiring due to no next word.
                if (
                  limit >= words.length &&
                  (ev.state === 'ambiguous' || ev.state === 'acquiring')
                ) {
                  const finalAyah = obsWord?.ayah ?? slicedRange.end;
                  finalWordCommitTimerRef.current = setTimeout(() => {
                    finalWordCommitTimerRef.current = null;
                    tilawaRevealedSetRef.current.add(words.length - 1);
                    setRevealedSet((prev) => new Set(prev).add(words.length - 1));
                    setTilawaDiag({
                      mode: 'locked',
                      backend: backendName,
                      ayah: finalAyah,
                      word: words.length,
                    });
                  }, 450);
                }
              }
              if (obsWord) {
                setTilawaDiag({
                  mode: ev.state,
                  backend: backendName,
                  ayah: obsWord.ayah,
                  word: obsWord.word,
                });
              }
            }
            const flattenedRefs = mapTilawaRefsToFlattenedIndices(
              slicedRange.ayahs,
              nextState.unlockedWordRefs
            );
            if (nextState.unlockedWordIndices.length > 0 || flattenedRefs.length > 0) {
              nextState.unlockedWordIndices.forEach((idx) => tilawaRevealedSetRef.current.add(idx));
              flattenedRefs.forEach((idx) => tilawaRevealedSetRef.current.add(idx));
              setRevealedSet((prev) => {
                const merged = new Set(prev);
                nextState.unlockedWordIndices.forEach((idx) => merged.add(idx));
                flattenedRefs.forEach((idx) => merged.add(idx));
                return merged;
              });
            }
            if (ev.type === 'checker') {
              const tokens = words.map((w, idx) => {
                const mistake = nextState.confirmedMistakes.find((m) => m.wordIndex0 === idx);
                if (mistake) {
                  return {
                    expectedIndex: idx,
                    expectedWord: w,
                    spokenWord: mistake.observed ?? null,
                    status: (mistake.errorClass === 'omitted_word' ? 'skipped' : 'substituted') as
                      | 'skipped'
                      | 'substituted',
                    similarity: mistake.confidence,
                  };
                }
                return {
                  expectedIndex: idx,
                  expectedWord: w,
                  spokenWord: nextState.unlockedWordIndices.includes(idx) ? w : null,
                  status: 'correct' as const,
                  similarity: 1,
                };
              });
              setAlignmentResult({
                tokens,
                matchedIndices: nextState.unlockedWordIndices,
                substitutions: nextState.confirmedMistakes
                  .filter((m) => m.errorClass !== 'omitted_word')
                  .map((m) => ({
                    expectedIndex: m.wordIndex0,
                    expectedWord: m.expectedWord,
                    spokenWord: m.observed ?? m.errorClass,
                  })),
                skippedIndices: nextState.confirmedMistakes
                  .filter((m) => m.errorClass === 'omitted_word')
                  .map((m) => m.wordIndex0),
                repeatedSpokenWords: [],
                extraSpokenWords: [],
                accuracyPct: Math.round(
                  (nextState.unlockedWordIndices.length / Math.max(1, words.length)) * 100
                ),
              });
            }
          });
        } catch {
          // Fallback cleanly to TajweedFormer syllable/VAD aligner
        }
      }

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }
      ctxRef.current = ctx;
      const chain = createVocalFocusChain(ctx, stream);
      chainRef.current = chain;

      const session = model.session({
        sampleRate: 16000,
        endOnSilenceMs: 2200,
        heads: ['log_probs', 'inter1_log_probs', 'timing_log_probs', 'attr_ghunna', 'attr_tafkheem'],
      });
      sessionRef.current = session;

      let localRevealed = new Set<number>();

      const rmsNormalizer = new AdaptiveRmsNormalizer({ targetRms: 0.22, maxGain: 3.0 });
      const proc = ctx.createScriptProcessor(2048, 1, 1);
      proc.onaudioprocess = (ev) => {
        const raw = ev.inputBuffer.getChannelData(0);
        const pcm16k = rmsNormalizer.process(downsampleMonoPCM(raw, ctx.sampleRate, 16000));
        if (takePcmRetainerRef.current.getTotalSamples() < 2880000) {
          pcmChunksRef.current.push(new Float32Array(pcm16k));
        }
        takePcmRetainerRef.current.push(pcm16k);
        const sig = chain.readSignalLevel();
        const db = sig.rms > 1e-6 ? Math.round(20 * Math.log10(sig.rms)) : -60;
        setLiveMicDb(db);

        // Batch into 2,048-sample (128ms) continuous chunks without dropping low-RMS frames
        useDevConsoleStore.getState().pulseMicPcm({
          hardwareSampleRate: ctx.sampleRate,
          liveDb: db,
          liveRms: sig.rms,
        });
        recordWarmPreRoll16k(pcm16k);
        if (tilawaSessionRef.current && tilawaSessionRef.current.state === 'active') {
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
                const msg = err instanceof Error ? err.message : String(err);
                setErrorMsg(`Tilawa pushAudio error: ${msg}`);
                useDevConsoleStore.getState().logEvent('ERRORS', 'tilawaV2', 'Hifz pushAudio failed', msg);
              });
            }
          });
          if (tilawaLostTrackerRef.current.shouldRecover(sig.rms)) {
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
                  if (tev.type === 'position' && tev.observed?.[0]?.word) {
                    const w = tev.observed[0].word;
                    setTilawaDiag({
                      mode: tev.state,
                      backend: 'wasm',
                      ayah: w.ayah,
                      word: w.word,
                    });
                  }
                });
              })
              .catch(() => {});
          }
        }
        try {
          session.push(pcm16k);
        } catch {
          // ignore
        }
      };
      chain.outputNode.connect(proc);
      proc.connect(ctx.destination);
      procRef.current = proc;
      setIsListening(true);

      const curAnalysis = analyzeAyahTajweed(words, { surahNumber: selectedSurah, ayahNumber: ayahStart });
      let ema: TelemetryEmaState = { ghunnah: null, tafkheem: null };
      const tajweedScores: number[] = [];
      let lastWordCount = 0;

      const scheduleAutoHint = () => {
        if (!autoHintOnSilence) return;
        if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = setTimeout(() => {
          handlePeekNextWord();
        }, 3000);
      };
      scheduleAutoHint();

      for await (const chunk of session.chunks) {
        const decodedWords = chunk.decoded.words ?? [];
        if (decodedWords.length > lastWordCount) {
          lastWordCount = decodedWords.length;
          if (!tilawaSessionRef.current) {
            const nextRev = new Set<number>();
            for (let i = 0; i < Math.min(words.length, decodedWords.length); i++) {
              nextRev.add(i);
            }
            localRevealed = nextRev;
            setRevealedSet(nextRev);
          }
          scheduleAutoHint();
        }
        const activeIdx = Math.max(0, Math.min(words.length - 1, decodedWords.length - 1));
        const snap = extract20msFrameTelemetry(chunk, curAnalysis.words[activeIdx]?.rules ?? [], ema);
        ema = snap.ema;
        if (snap.ghunnahPct !== null) tajweedScores.push(snap.ghunnahPct);
        if (snap.tafkheemPct !== null) tajweedScores.push(snap.tafkheemPct);
        if (chunk.decoded.isFinal) break;
      }

      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      if (finalWordCommitTimerRef.current) {
        clearTimeout(finalWordCommitTimerRef.current);
        finalWordCommitTimerRef.current = null;
        if (words.length > 0) {
          tilawaRevealedSetRef.current.add(words.length - 1);
          setRevealedSet((prev) => new Set(prev).add(words.length - 1));
        }
      }
      if (tilawaSessionRef.current) {
        await closeTilawaSession(tilawaSessionRef.current);
        tilawaSessionRef.current = null;
      }

      if (pcmChunksRef.current.length > 0) {
        const fullMerged = mergePcmChunks(pcmChunksRef.current);
        revokeTakeAudioUrl();
        const wavBlob = encodePCMToWavBlob(fullMerged, 16000);
        const url = URL.createObjectURL(wavBlob);
        takeAudioUrlRef.current = url;
        setTakeAudioUrl(url);
        setTakeDurationSec(fullMerged.length / 16000);
      }

      const avgTajweed =
        tajweedScores.length > 0
          ? Math.round(tajweedScores.reduce((a, b) => a + b, 0) / tajweedScores.length)
          : 92;

      const unifiedEval = evaluateRecitationTake({
        expectedWords: words,
        surahNumber: selectedSurah,
        ayahNumber: slicedRange.start,
        scoringMode: strictTajweedOverlay ? 'tajweed_full' : 'hifz_recall',
        spokenText: onnxTranscript || undefined,
        avgGhunnahPct: avgTajweed,
        mutashabihatEntries: MUTASHABIHAT_ENTRIES,
      });
      setFlaggedWeakness(unifiedEval.flaggedWeakness);

      // Drain trailing Tilawa events before computing final Hifz score
      if (tilawaSessionRef.current) {
        const active = tilawaSessionRef.current;
        tilawaSessionRef.current = null;
        await closeTilawaSession(active);
      }

      const finalScore = computeHifzTilawaRecallScore({
        totalWords: words.length,
        tilawaUnlockedIndices: new Set([
          ...tilawaTrackRef.current.unlockedWordIndices,
          ...tilawaRevealedSetRef.current,
        ]),
        localRevealedIndices: localRevealed,
        confirmedMistakes: tilawaTrackRef.current.confirmedMistakes,
        peekedIndices: peekedSetRef.current,
        tajweedIntegrityPct: avgTajweed,
      });
      setLastScore(finalScore);
      setSrsQueue(
        saveHifzReviewResult({
          surah: selectedSurah,
          ayahStart: slicedRange.start,
          ayahEnd: slicedRange.end,
          level,
          memoryRecallPct: finalScore.memoryRecallPct,
          tajweedIntegrityPct: finalScore.tajweedIntegrityPct,
        })
      );
      if (
        shouldAutoReverifyTake(
          takePcmRetainerRef.current.getTotalSamples(),
          getEngineSettingsSnapshot().autoReverifyOnStop
        )
      ) {
        await runHifzFullClipReverify(avgTajweed, finalScore.memoryRecallPct, true);
      }
      stopBlindTake();
    } catch (err) {
      setErrorMsg(formatMicErrorMessage(err));
      stopBlindTake();
    }
  }, [
    autoHintOnSilence,
    ayahStart,
    handlePeekNextWord,
    level,
    peekedSet.size,
    runHifzFullClipReverify,
    selectedSurah,
    slicedRange.end,
    slicedRange.start,
    stopBlindTake,
    words,
  ]);

  const handleHearQari = () => {
    setErrorMsg(null);
    if (isPlayingQari) {
      stopQariPlayback();
      setIsPlayingQari(false);
      return;
    }
    setIsPlayingTake(false);

    // Play range sequentially with qariSpeed and qariLoopCount (1x or 3x)
    const playAyahStep = (ayahNum: number, loopIdx: number) => {
      setIsPlayingQari(true);
      playQariAyahSync({
        reciterIdOrSlug: 'Husary_128kbps',
        surah: selectedSurah,
        ayah: ayahNum,
        playbackRate: qariSpeed,
        showOfflineToast: true,
        onPlaying: () => setIsPlayingQari(true),
        onEnded: () => {
          if (ayahNum < slicedRange.end) {
            playAyahStep(ayahNum + 1, loopIdx);
          } else if (loopIdx + 1 < qariLoopCount) {
            playAyahStep(slicedRange.start, loopIdx + 1);
          } else {
            setIsPlayingQari(false);
          }
        },
        onBlocked: () => {
          setIsPlayingQari(false);
          setErrorMsg('Playback blocked by browser autoplay policy—tap Hear Ayah again.');
        },
        onError: (msg) => {
          setIsPlayingQari(false);
          setErrorMsg(msg);
        },
      });
    };

    playAyahStep(slicedRange.start, 0);
  };

  const handlePlayMyTake = (startSec = 0, endSec?: number) => {
    if (!takeAudioUrl) return;
    setErrorMsg(null);
    stopQariPlayback();
    setIsPlayingQari(false);
    const el = getSharedAudioElement();
    if (!el) return;

    if (isPlayingTake && endSec === undefined) {
      el.pause();
      setIsPlayingTake(false);
      return;
    }

    el.src = takeAudioUrl;
    el.playbackRate = 1.0;
    el.onloadedmetadata = () => {
      try {
        el.currentTime = Math.max(0, startSec);
      } catch {
        // ignore
      }
    };
    el.ontimeupdate = () => {
      if (endSec !== undefined && el.currentTime >= endSec) {
        el.pause();
        el.ontimeupdate = null;
        setIsPlayingTake(false);
      }
    };
    el.onended = () => {
      el.ontimeupdate = null;
      setIsPlayingTake(false);
    };
    setIsPlayingTake(true);
    el.play().catch(() => {
      setIsPlayingTake(false);
    });
  };

  const handlePlayWordMistakeSlice = (wordIdx: number) => {
    if (!takeAudioUrl || takeDurationSec <= 0) return;
    const center = ((wordIdx + 0.5) / Math.max(1, words.length)) * takeDurationSec;
    const startSec = Math.max(0, center - 1.0);
    const endSec = Math.min(takeDurationSec, center + 1.0);
    handlePlayMyTake(startSec, endSec);
  };

  const handleVerifyAgainstQari = () => {
    setVerifiedAgainstQari(true);
    setRevealedSet(new Set(words.map((_, i) => i)));
    if (!isPlayingQari) {
      handleHearQari();
    }
  };

  const applyPassageSelection = (juz: number | 'all', surah: number, start: number, end: number) => {
    const meta = resolveSurahMeta(surah);
    const clampedStart = Math.max(1, Math.min(meta.numberOfAyahs, start));
    const clampedEnd = Math.max(clampedStart, Math.min(meta.numberOfAyahs, end));
    setSelectedJuz(juz);
    setSelectedSurah(meta.number);
    setAyahStart(clampedStart);
    setAyahEnd(clampedEnd);
    resetMaskState();
  };

  const handleJuzChange = (nextJuzRaw: string) => {
    const nextJuz = nextJuzRaw === 'all' ? 'all' : Number(nextJuzRaw);
    setSelectedJuz(nextJuz);
    const list = filterSurahsByJuz(nextJuz);
    if (list.length > 0 && !list.some((s) => s.number === selectedSurah)) {
      const first = list[0];
      setSelectedSurah(first.number);
      setAyahStart(1);
      setAyahEnd(Math.min(5, first.numberOfAyahs));
      resetMaskState();
    }
  };

  const handleSurahChange = (nextSurah: number) => {
    const meta = resolveSurahMeta(nextSurah);
    setSelectedSurah(meta.number);
    setAyahStart(1);
    setAyahEnd(Math.min(5, meta.numberOfAyahs));
    resetMaskState();
  };

  return (
    <div className="space-y-6" dir="ltr">
      {/* Controls & Full 114-Surah / Juz 1-30 / Custom Ayah Range Selector */}
      <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-widest text-[var(--accent-brass)]">
              Hifz Blind Review · 114 Surahs · Juz 1–30
            </div>
            <h2 className="font-serif text-xl font-semibold">
              {selectedSurah}. {surahNames[selectedSurah]?.englishName ?? activeSurahMeta.englishName} ·{' '}
              <span className="font-mono text-base tabular-nums text-[var(--ink-secondary)]">
                {ayahStart === ayahEnd ? `Ayah ${ayahStart}` : `Ayahs ${ayahStart}–${ayahEnd}`}
              </span>
            </h2>
          </div>

          <div className="font-mono text-[10px] tabular-nums text-[var(--ink-secondary)]">
            {isLoadingSurah
              ? 'Loading Uthmani text…'
              : `${words.length} words · ${activeSurahMeta.numberOfAyahs} total ayahs`}
          </div>
        </div>

        {/* Quick Presets */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              const due = getDueHifzReviews()[0] ?? srsQueue[0];
              if (due) {
                applyPassageSelection('all', due.surah, due.ayahStart, due.ayahEnd);
              } else {
                applyPassageSelection(30, 112, 1, 4);
              }
            }}
            className="px-2.5 py-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[#236B4E] rounded-[3px] font-mono text-[10px] transition-colors"
          >
            Due for Spaced Repetition ({dueCount})
          </button>

          <button
            type="button"
            onClick={() => {
              if (lastRead) {
                const meta = resolveSurahMeta(lastRead.surah);
                applyPassageSelection('all', meta.number, lastRead.ayah, lastRead.ayah);
              } else {
                applyPassageSelection(1, 1, 1, 7);
              }
            }}
            className="px-2.5 py-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[#236B4E] rounded-[3px] font-mono text-[10px] transition-colors"
          >
            Recently Recited in Mushaf
          </button>

          <button
            type="button"
            onClick={() => applyPassageSelection('all', 67, 1, 30)}
            className={cn(
              'px-2.5 py-1 border rounded-[3px] font-mono text-[10px] transition-colors',
              selectedSurah === 67 && ayahStart === 1 && ayahEnd === 30
                ? 'border-[#236B4E] bg-[#236B4E] text-[#FAF8F2]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]'
            )}
          >
            Surah Al-Mulk (67)
          </button>

          <button
            type="button"
            onClick={() => applyPassageSelection('all', 18, 1, 10)}
            className={cn(
              'px-2.5 py-1 border rounded-[3px] font-mono text-[10px] transition-colors',
              selectedSurah === 18 && ayahStart === 1 && ayahEnd === 10
                ? 'border-[#236B4E] bg-[#236B4E] text-[#FAF8F2]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]'
            )}
          >
            Surah Al-Kahf (18:1–10)
          </button>

          <button
            type="button"
            onClick={() => applyPassageSelection(30, 78, 1, 5)}
            className={cn(
              'px-2.5 py-1 border rounded-[3px] font-mono text-[10px] transition-colors',
              selectedJuz === 30
                ? 'border-[#236B4E] bg-[#236B4E] text-[#FAF8F2]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]'
            )}
          >
            Juz &apos;Amma (78–114)
          </button>

          {(
            [
              { label: '1 Ayah', count: 1 },
              { label: '3 Ayahs', count: 3 },
              { label: "Full Page / Rub'", count: 10 },
              { label: 'Full Surah', count: activeSurahMeta.numberOfAyahs },
            ] as const
          ).map((preset) => {
            const targetEnd = Math.min(
              activeSurahMeta.numberOfAyahs,
              ayahStart + preset.count - 1
            );
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() =>
                  applyPassageSelection(selectedJuz, selectedSurah, ayahStart, targetEnd)
                }
                className="px-2.5 py-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[#236B4E] rounded-[3px] font-mono text-[10px] text-[var(--ink-secondary)] cursor-pointer"
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Full 114-Surah, Juz 1-30 & From->To Ayah Range Picker */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <label className="sm:col-span-3 flex flex-col gap-1">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-secondary)]">
              Juz Filter
            </span>
            <select
              value={selectedJuz}
              onChange={(e) => handleJuzChange(e.target.value)}
              className="min-h-[40px] px-2.5 py-1.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] font-mono text-base sm:text-xs tabular-nums"
            >
              <option value="all">All 30 Juz (114 Surahs)</option>
              {Array.from({ length: 30 }, (_, i) => i + 1).map((j) => (
                <option key={j} value={j}>
                  Juz {j}
                </option>
              ))}
            </select>
          </label>

          <label className="sm:col-span-5 flex flex-col gap-1">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-secondary)]">
              Surah ({filteredSurahs.length} shown)
            </span>
            <select
              value={selectedSurah}
              onChange={(e) => handleSurahChange(Number(e.target.value))}
              className="min-h-[40px] px-2.5 py-1.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] font-mono text-base sm:text-xs tabular-nums"
            >
              {(filteredSurahs.length > 0 ? filteredSurahs : HIFZ_SURAH_CATALOG).map((s) => (
                <option key={s.number} value={s.number}>
                  {s.number}. {surahNames[s.number]?.englishName ?? s.englishName} ({s.numberOfAyahs} ayahs)
                </option>
              ))}
            </select>
          </label>

          <label className="sm:col-span-2 flex flex-col gap-1">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-secondary)]">
              From Ayah
            </span>
            <input
              type="number"
              min={1}
              max={activeSurahMeta.numberOfAyahs}
              value={ayahStart}
              onChange={(e) => {
                const val = Math.max(1, Math.min(activeSurahMeta.numberOfAyahs, Number(e.target.value) || 1));
                setAyahStart(val);
                if (ayahEnd < val) setAyahEnd(val);
                resetMaskState();
              }}
              className="min-h-[40px] px-2.5 py-1.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] font-mono text-base sm:text-xs tabular-nums"
            />
          </label>

          <label className="sm:col-span-2 flex flex-col gap-1">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-secondary)]">
              To Ayah
            </span>
            <input
              type="number"
              min={ayahStart}
              max={activeSurahMeta.numberOfAyahs}
              value={ayahEnd}
              onChange={(e) => {
                const val = Math.max(
                  ayahStart,
                  Math.min(activeSurahMeta.numberOfAyahs, Number(e.target.value) || ayahStart)
                );
                setAyahEnd(val);
                resetMaskState();
              }}
              className="min-h-[40px] px-2.5 py-1.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] font-mono text-base sm:text-xs tabular-nums"
            />
          </label>
        </div>

        {/* 4 Progressive Blindness Levels + Strict Tajweed Toggle */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(
            [
              { id: 'pure_blind', label: '1. Full Mask', desc: 'Reveals live via Tilawa' },
              { id: 'first_letter', label: '2. First-Letter Anchor', desc: 'Initial letter per word' },
              { id: 'every_other_word', label: '3. Every-Other-Word', desc: 'Cloze recall drill' },
              { id: 'first_word', label: '4. First-Word Anchor', desc: 'Shows Word 1 + Flash-Peek' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setLevel(m.id);
                resetMaskState();
              }}
              className={cn(
                'p-3 text-left border rounded-[4px] transition-colors',
                level === m.id
                  ? 'border-[#236B4E] bg-[#236B4E]/10'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
              )}
            >
              <div className="text-xs font-semibold">{m.label}</div>
              <div className="font-mono text-[10px] text-[var(--ink-secondary)]">{m.desc}</div>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] font-mono text-[10px]">
          <span className="text-[var(--ink-secondary)]">
            Hifz Mode: <strong>{instantMistakeMode ? 'Instant Mistake (<200ms)' : 'Pure Recall'}</strong> (skips &amp; letter swaps only · press{' '}
            <code>Space</code> for 1.5s Flash-Peek)
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={instantMistakeMode}
                onChange={(e) => applyInstantMistakePreset(e.target.checked)}
                className="accent-[#A8382B]"
              />
              <span className={instantMistakeMode ? 'text-[#A8382B] font-semibold' : ''}>
                Instant Mistake Mode: {instantMistakeMode ? 'ON' : 'OFF'}
              </span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={haltOnMistake}
                onChange={(e) => setEngineSetting('haltOnMistake', e.target.checked)}
                className="accent-[#D97706]"
              />
              <span className={haltOnMistake ? 'text-[#B45309] font-semibold' : ''}>
                Halt Until Fixed: {haltOnMistake ? 'ON' : 'OFF'}
              </span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={strictTajweedOverlay}
                onChange={(e) => setStrictTajweedOverlay(e.target.checked)}
                className="accent-[#236B4E]"
              />
              <span>Strict Tajweed Overlay: {strictTajweedOverlay ? 'ON' : 'OFF by default'}</span>
            </label>
          </div>
        </div>

        {/* Opt-In Browser-Local Quran ONNX ASR */}
        <OnnxAsrOptInCard compact />

        {/* Live Hifz Engine & Mic Diagnostic Strip */}
        {(isListening || tilawaDiag) && (
          <div className="px-3 py-2 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
            <div className="flex items-center gap-2">
              <span className="inline-block w-2 h-2 rounded-full bg-[#236B4E] animate-pulse" />
              <span className="text-[var(--ink-secondary)]">
                Tilawa V2: <strong className="text-[var(--ink-primary)]">{tilawaDiag?.backend ?? 'wasm'}</strong>
              </span>
              {liveMicDb !== null && (
                <span className="text-[var(--ink-muted)] tabular-nums">
                  · Mic {liveMicDb} dBFS
                </span>
              )}
              <span className="text-[var(--ink-muted)] tabular-nums">
                · Frames Sent: {tilawaFramesSent}
              </span>
              {livePreambleState !== 'none' && (
                <span className="px-2 py-0.5 border border-[#236B4E]/40 bg-[#236B4E]/10 text-[#236B4E] rounded-[2px]">
                  {livePreambleState === 'bismillah'
                    ? 'Bismillah detected · Ready for Ayah...'
                    : "Isti'adhah detected · Ready for Ayah..."}
                </span>
              )}
            </div>
            <span className="px-2 py-0.5 border border-[#236B4E]/40 bg-[#236B4E]/10 text-[#236B4E] rounded-[2px] uppercase tracking-wider">
              {tilawaDiag?.ayah && tilawaDiag?.word
                ? `${tilawaDiag.mode}: Ayah ${tilawaDiag.ayah} Word ${tilawaDiag.word}`
                : tilawaDiag?.mode ?? 'Listening'}
            </span>
          </div>
        )}

        {/* Mutashabihat Jump Alert */}
        {mutashabihatAlert && (
          <div className="p-3.5 border border-[#A8382B] bg-[#A8382B]/10 rounded-[4px] space-y-1">
            <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider text-[#A8382B] font-semibold">
              <span>
                Mutashabihat Verse Jump Detected ({mutashabihatAlert.confidencePct}% match)
              </span>
              <span>
                Recited {mutashabihatAlert.jumpedTo.surahName} {mutashabihatAlert.jumpedTo.surah}:
                {mutashabihatAlert.jumpedTo.ayah} instead of {mutashabihatAlert.expected.surah}:
                {mutashabihatAlert.expected.ayah}
              </span>
            </div>
            <p className="text-xs text-[var(--ink-primary)]">{mutashabihatAlert.note}</p>
          </div>
        )}

        {/* Blind Ayah Stage */}
        <div className="p-6 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] space-y-4">
          <div dir="rtl" lang="ar" className="flex flex-wrap justify-center gap-x-4 gap-y-3">
            {words.map((w, idx) => {
              const effectiveLevel =
                level === 'pure_blind' && isListening && !verifiedAgainstQari ? 'pure_blind' : level;
              const disp = formatWordForBlindMode(w, idx, effectiveLevel, revealedSet, peekedSet);
              const token = alignmentResult?.tokens[idx];
              const liveConfirmed = liveConfirmedMistakes.find((m) => m.wordIndex0 === idx);
              const isLiveSuspected = liveSuspectedIndices.includes(idx) && !liveConfirmed;
              const isLiveResolved = liveResolvedIndices.includes(idx) && !liveConfirmed && !isLiveSuspected;
              const isHaltedHere = haltedWordIndex0 === idx;
              const isErrorAfterTake = !isListening && token && (token.status === 'substituted' || token.status === 'skipped');
              const canPlaySlice = Boolean(isErrorAfterTake && takeAudioUrl);
              return (
                <div key={idx} className="inline-flex flex-col items-center gap-1">
                  <button
                    type="button"
                    disabled={!canPlaySlice}
                    onClick={() => canPlaySlice && handlePlayWordMistakeSlice(idx)}
                    title={canPlaySlice ? 'Click to replay 2s slice of this word from your take' : undefined}
                    className={cn(
                      'font-quran text-2xl sm:text-3xl leading-[2.2] px-2 py-0.5 rounded-[3px] border-b-2 transition-colors relative',
                      isHaltedHere ? 'ring-2 ring-[#D97706]/50' : '',
                      liveConfirmed || isErrorAfterTake
                        ? 'border-[#A8382B] text-[#A8382B] bg-[#A8382B]/15 hover:bg-[#A8382B]/20 cursor-pointer'
                        : isLiveSuspected
                        ? 'border-[#D97706] text-[#B45309] bg-[#D97706]/15'
                        : disp.isPeeked
                        ? 'border-[#B57C24] text-[#B57C24] bg-[#B57C24]/10'
                        : disp.isRevealed
                        ? 'border-[#236B4E] text-[#236B4E]'
                        : 'border-dashed border-[var(--border-hairline)] text-[var(--ink-muted)]'
                    )}
                  >
                    {isLiveResolved && (
                      <span
                        title="Corrected"
                        aria-label="Corrected"
                        className="inline-block w-1.5 h-1.5 rounded-full bg-[#236B4E] mr-1 align-middle"
                      />
                    )}
                    {liveConfirmed &&
                    liveConfirmed.letterDiff?.charIndexInWord !== undefined &&
                    liveConfirmed.letterDiff.charIndexInWord >= 0
                      ? Array.from(w).map((ch, cIdx) => (
                          <span
                            key={cIdx}
                            className={
                              cIdx === liveConfirmed.letterDiff?.charIndexInWord
                                ? 'bg-[#A8382B]/25 text-[#A8382B] underline decoration-[#D97706] decoration-2 rounded-[2px] px-0.5'
                                : undefined
                            }
                          >
                            {ch}
                          </span>
                        ))
                      : liveConfirmed || isErrorAfterTake || verifiedAgainstQari
                      ? w
                      : disp.displayText}
                  </button>
                  {liveConfirmed && (
                    <span dir="ltr" className="font-mono text-[9px] px-1.5 py-0.5 bg-[#A8382B]/10 text-[#A8382B] rounded-[2px]">
                      {formatMistakeLabel(liveConfirmed)}
                    </span>
                  )}
                  {!liveConfirmed && isErrorAfterTake && (
                    <span dir="ltr" className="font-mono text-[9px] text-[#A8382B]">
                      {token.status === 'substituted' ? `Heard: ${token.spokenWord}` : 'Skipped'}
                      {canPlaySlice ? ' · 2s ▸' : ''}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Before vs After Full-Clip Verdict */}
          {(isReverifyingTake || reverifyResult) && (
            <div
              dir="ltr"
              className={cn(
                'p-2.5 border rounded-[3px] font-mono text-[11px] flex flex-wrap items-center justify-between gap-2',
                isReverifyingTake
                  ? 'border-[#B57C24]/50 bg-[#B57C24]/10 text-[#B57C24]'
                  : reverifyResult?.overturnedAll
                  ? 'border-[#236B4E] bg-[#236B4E]/10 text-[#236B4E]'
                  : 'border-[#A8382B]/50 bg-[#A8382B]/10 text-[#A8382B]'
              )}
            >
              <span>
                {isReverifyingTake
                  ? 'Auto-verifying full take...'
                  : reverifyResult?.overturnedAll
                  ? `Verified on Full Clip (${reverifyResult.liveMistakesCount} -> 0 mistakes · ${Math.round(reverifyResult.avgPhonemeConfidence * 100)}% phoneme confidence · ${reverifyResult.durationMs}ms)`
                  : reverifyResult
                  ? `${reverifyResult.replayMistakesCount} discrepancy confirmed (${reverifyResult.liveMistakesCount} live -> ${reverifyResult.replayMistakesCount} confirmed · ${Math.round(reverifyResult.avgPhonemeConfidence * 100)}% conf · ${reverifyResult.durationMs}ms)`
                  : null}
              </span>
            </div>
          )}

          {/* Mistake History, Re-Check Full Clip & 1-Click Dismiss False Positive */}
          {liveConfirmedMistakes.length > 0 && (
            <div dir="ltr" className="pt-3 border-t border-[var(--border-hairline)] space-y-2">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#A8382B] font-semibold">
                Mistake History ({liveConfirmedMistakes.length})
              </div>
              <div className="flex flex-wrap gap-2">
                {liveConfirmedMistakes.map((m) => (
                  <div
                    key={m.id}
                    className="inline-flex flex-wrap items-center gap-2 px-2.5 py-1 border border-[#A8382B]/40 bg-[#A8382B]/5 rounded-[3px] font-mono text-[11px]"
                  >
                    <span className="text-[#A8382B] font-semibold">W{m.wordIndex0 + 1}</span>
                    <span dir="rtl" lang="ar">
                      {formatMistakeLabel(m)}
                    </span>
                    {(strictTajweedOverlay || instantMistakeMode) && m.letterDiff?.makhrajTip && (
                      <span className="text-[10px] text-[var(--ink-secondary)]">
                        · {m.letterDiff.makhrajTip}
                      </span>
                    )}
                    {takeAudioUrl && (
                      <button
                        type="button"
                        onClick={() => handlePlayWordMistakeSlice(m.wordIndex0)}
                        className="px-1.5 py-0.5 border border-[#236B4E]/40 rounded-[2px] text-[10px] text-[#236B4E]"
                      >
                        Play Slice ▸
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const next = dismissTilawaMistake(tilawaTrackRef.current, m.id);
                        tilawaTrackRef.current = next;
                        setLiveConfirmedMistakes(next.confirmedMistakes);
                        setLiveSuspectedIndices(next.suspectedMistakes.map((x) => x.wordIndex0));
                        setHaltedWordIndex0(next.haltedAtWordIndex0);
                      }}
                      className="px-1.5 py-0.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[2px] text-[10px] hover:border-[#236B4E]"
                    >
                      Dismiss False Positive
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {onnxTranscript && (
            <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                ONNX ASR Heard
              </span>
              <span dir="rtl" lang="ar" className="font-quran text-base text-[var(--ink-primary)]">
                {onnxTranscript}
              </span>
            </div>
          )}

          {flaggedWeakness && (
            <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-[var(--ink-secondary)]">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#B57C24] mr-2">
                  {flaggedWeakness.label}
                </span>
                <span>{flaggedWeakness.reason}</span>
              </div>
              <Link
                href={flaggedWeakness.drillHref}
                className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#236B4E] text-[#236B4E] rounded-[3px] font-mono text-[10px] uppercase tracking-wider hover:bg-[#236B4E]/10"
              >
                <span>Drill This Rule in Tajweed Lab</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          )}
        </div>

        {/* Transport & Peek Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => (isListening ? stopBlindTake() : startBlindTake())}
              className={cn(
                'min-h-[44px] px-4 py-2 border rounded-[4px] inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider font-medium',
                isListening
                  ? 'border-[#A8382B] bg-[#A8382B] text-[#FAF8F2]'
                  : 'border-[#236B4E] bg-[#236B4E] text-[#FAF8F2]'
              )}
            >
              {isListening ? <Square className="w-3.5 h-3.5 fill-current" /> : <Mic className="w-4 h-4" />}
              <span>{isListening ? 'Stop & Score' : 'Recite Blind'}</span>
            </button>

            <button
              type="button"
              onClick={handlePeekNextWord}
              className="min-h-[44px] px-3 py-2 border border-[#B57C24] text-[#B57C24] bg-[var(--bg-canvas)] rounded-[4px] inline-flex items-center gap-1.5 font-mono text-xs"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Peek Next Word</span>
            </button>

            <button
              type="button"
              onClick={handleHearQari}
              className="min-h-[44px] px-3 py-2 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] inline-flex items-center gap-1.5 font-mono text-xs"
            >
              <Play className="w-3.5 h-3.5 text-[#B57C24]" />
              <span>
                {isPlayingQari
                  ? 'Stop Qari'
                  : slicedRange.end > slicedRange.start
                  ? 'Play Range'
                  : 'Hear Ayah'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                const speeds: Array<1 | 1.25 | 0.75> = [1, 1.25, 0.75];
                setQariSpeed(speeds[(speeds.indexOf(qariSpeed) + 1) % speeds.length]);
              }}
              className="min-h-[44px] px-2.5 py-2 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] font-mono text-[11px] tabular-nums text-[var(--ink-secondary)]"
              title="Qari playback speed (1x → 1.25x → 0.75x)"
            >
              {qariSpeed}x
            </button>

            <button
              type="button"
              onClick={() => setQariLoopCount((c) => (c === 1 ? 3 : c === 3 ? 999 : 1))}
              className={cn(
                'min-h-[44px] px-2.5 py-2 border rounded-[4px] font-mono text-[11px] tabular-nums',
                qariLoopCount !== 1
                  ? 'border-[#B57C24] bg-[#B57C24]/10 text-[#B57C24]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]'
              )}
              title="Loop Qari 1x, 3x, or ∞"
            >
              {qariLoopCount === 999 ? 'Loop: ∞' : `Loop: ${qariLoopCount}x`}
            </button>

            {takeAudioUrl && !isListening && (
              <>
                <button
                  type="button"
                  onClick={() => handlePlayMyTake(0)}
                  className="min-h-[44px] px-3 py-2 border border-[#236B4E] bg-[#236B4E]/10 text-[#236B4E] rounded-[4px] inline-flex items-center gap-1.5 font-mono text-xs"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{isPlayingTake ? 'Stop My Take' : 'Play My Take'}</span>
                </button>

                <button
                  type="button"
                  disabled={isReverifyingTake}
                  onClick={() => void runHifzFullClipReverify(undefined, undefined, false)}
                  className="min-h-[44px] px-3 py-2 border border-[#B57C24] bg-[#B57C24]/15 text-[#B57C24] rounded-[4px] inline-flex items-center gap-1.5 font-mono text-xs font-semibold disabled:opacity-50"
                >
                  <span>
                    {isReverifyingTake
                      ? 'Auto-verifying full take...'
                      : 'Re-Check Full Clip · I Said It Right'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleVerifyAgainstQari}
                  className="min-h-[44px] px-3 py-2 border border-[#B57C24] bg-[#B57C24]/10 text-[#B57C24] rounded-[4px] inline-flex items-center gap-1.5 font-mono text-xs"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Verify Against Qari</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={resetMaskState}
              className="min-h-[44px] px-3 py-2 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] inline-flex items-center gap-1 font-mono text-xs text-[var(--ink-secondary)]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setAutoHintOnSilence((v) => !v)}
            className={cn(
              'px-2.5 py-1.5 border rounded-[3px] font-mono text-[10px] uppercase tracking-wider',
              autoHintOnSilence
                ? 'border-[#B57C24]/60 bg-[#B57C24]/10 text-[#B57C24]'
                : 'border-[var(--border-hairline)] text-[var(--ink-secondary)]'
            )}
          >
            3s Silence Hint: {autoHintOnSilence ? 'On' : 'Off'}
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 border border-[#A8382B] bg-[#A8382B]/5 text-xs text-[#A8382B] flex items-center gap-2 rounded-[4px]">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Scorecard */}
        {lastScore && (
          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--border-hairline)]">
            <div className="p-3.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px]">
              <div className="font-mono text-[10px] uppercase text-[var(--ink-secondary)]">
                Memory Recall %
              </div>
              <div className="font-mono text-2xl font-semibold tabular-nums text-[#236B4E]">
                {lastScore.memoryRecallPct}%
              </div>
            </div>
            <div className="p-3.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px]">
              <div className="font-mono text-[10px] uppercase text-[var(--ink-secondary)]">
                Tajweed Integrity %
              </div>
              <div className="font-mono text-2xl font-semibold tabular-nums text-[#B57C24]">
                {lastScore.tajweedIntegrityPct}%
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Hifz Spaced-Repetition Queue */}
      <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase tracking-widest text-[var(--ink-secondary)]">
            Hifz Spaced-Repetition Queue ({srsQueue.length})
          </span>
          <Link
            href={`/surah/${selectedSurah}?ayah=${ayahStart}&mode=recite`}
            className="inline-flex items-center gap-1 font-mono text-[11px] text-[#236B4E] hover:underline"
          >
            <span>Open in Mushaf Masked Mode</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
        {srsQueue.length === 0 ? (
          <p className="text-xs text-[var(--ink-secondary)]">
            Complete a blind recall take above to schedule spaced-repetition Hifz reviews.
          </p>
        ) : (
          <div className="divide-y divide-[var(--border-hairline)]">
            {srsQueue.slice(0, 6).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => applyPassageSelection('all', item.surah, item.ayahStart, item.ayahEnd)}
                className="w-full py-2 flex items-center justify-between gap-2 text-xs text-left hover:bg-[var(--bg-canvas)] px-1 rounded-[2px] transition-colors"
              >
                <span className="font-mono font-semibold">
                  Surah {item.surah}:{item.ayahStart}
                  {item.ayahEnd > item.ayahStart ? `–${item.ayahEnd}` : ''} ({item.level.replace('_', ' ')})
                </span>
                <span className="font-mono tabular-nums text-[var(--ink-secondary)]">
                  Recall {item.memoryRecallPct}% · Tajweed {item.tajweedIntegrityPct}% · Next {item.intervalDays}d
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
