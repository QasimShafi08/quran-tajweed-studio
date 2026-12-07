'use client';

// ============================================================================
// components/mushaf/MushafViewer.tsx — Typography-First Sacred Reader
// ============================================================================

import React, { useEffect, useRef, useState, useMemo } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useQuranStore, type QuranFontSize, type DisplayMode } from '@/store/quranStore';
import { useAudioStore } from '@/store/audioStore';
import { useEngineSettingsStore } from '@/lib/stores/engineSettingsStore';
import { fetchSurahWithTranslation, fetchChapterWords } from '@/lib/api/quran';
import { TajweedWord } from './TajweedWord';
import { MakhrajDrawer } from './MakhrajDrawer';
import { SurahHeader } from './SurahHeader';
import { MadaniMushafPageReader } from './MushafPage';
import { useMushafSwipeNavigation } from '@/hooks/useMushafSwipeNavigation';
import {
  splitUthmaniAyahWords,
  shouldAutoReverifyTake,
  formatMistakeLabel,
} from '@/lib/audio/unifiedRecitationEvaluator';
import {
  reverifyFullTakeAudio,
  warmUpMicPreRoll,
  stopWarmMicPreRoll,
} from '@/lib/audio/tilawaEngine';
import { useDevConsoleStore } from '@/lib/stores/devConsoleStore';
import { encodePCMToWavBlob } from '@/lib/audio/pitchEngine';
import { getSharedAudioElement } from '@/lib/audio/iosUnlock';
import { playQariAyahSync } from '@/lib/audio/qariPlaybackController';
import type { QuranWord, Ayah } from '@/types/quran';
import {
  buildInitialFsrsDeck,
  FSRS_UPDATED_EVENT,
  loadFsrsDeck,
  type FsrsDeckState,
} from '@/lib/arabic/fsrsEngine';
import { classifyWordComprehensionStatus } from '@/lib/arabic/comprehensionEngine';

interface MushafViewerProps {
  surahNumber: number;
  externalActiveAyah?: number;
  onSelectAyahExternal?: (ayahNum: number) => void;
}

const FONT_SIZE_MAPPING: Record<QuranFontSize, { container: string; leading: string }> = {
  sm: { container: 'text-[22px] sm:text-3xl', leading: 'leading-[2.2]' },
  md: { container: 'text-[26px] sm:text-[32px] md:text-[36px]', leading: 'leading-[2.2] sm:leading-[2.5]' },
  lg: { container: 'text-[30px] sm:text-4xl md:text-5xl', leading: 'leading-[2.4] sm:leading-[2.8]' },
  xl: { container: 'text-[34px] sm:text-5xl md:text-6xl', leading: 'leading-[2.6] sm:leading-[3.2]' },
};

function toEasternArabicNumerals(n: number): string {
  const digits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return n
    .toString()
    .split('')
    .map((d) => digits[parseInt(d, 10)])
    .join('');
}

export const MushafViewer: React.FC<MushafViewerProps> = ({
  surahNumber,
  externalActiveAyah,
  onSelectAyahExternal,
}) => {
  const {
    currentSurah,
    fontSize,
    displayMode,
    showTranslation,
    showTajweed,
    showComprehension,
    selectedTranslation,
    selectedAyahNumber,
    setCurrentAyahs,
    setCurrentTranslations,
    setCurrentSurah,
    setSelectedAyah,
    setFontSize,
    setDisplayMode,
    toggleTajweed,
    toggleComprehension,
    toggleTranslation,
    updateReadingProgress,
    wordByWordMap,
    setWordByWordForAyah,
  } = useQuranStore();

  const {
    currentAyah: audioCurrentAyah,
    currentSurah: audioCurrentSurah,
    liveRecitedWord,
    livePreambleState,
    sessionMistakes,
    dismissSessionMistake,
    setSessionMistakes,
    setLiveRecitedWord,
    lastTakePcm16k,
    lastTakeBounds,
    reverifyResult,
    setReverifyResult,
    isPlaying,
    play,
    setCurrentTrack,
  } = useAudioStore();

  const [isReverifyingTake, setIsReverifyingTake] = useState(false);
  const [mushafTakeUrl, setMushafTakeUrl] = useState<string | null>(null);
  const autoReverifiedBufferRef = useRef<Float32Array | null>(null);
  const isRecording = useDevConsoleStore((s) => s.integrity.isRecording);

  useEffect(() => {
    if (!lastTakePcm16k || lastTakePcm16k.length === 0) {
      setMushafTakeUrl(null);
      return;
    }
    const wav = encodePCMToWavBlob(lastTakePcm16k, 16000);
    const url = URL.createObjectURL(wav);
    setMushafTakeUrl(url);
    return () => {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // ignore
      }
    };
  }, [lastTakePcm16k]);

  const handlePlayMushafTakeSlice = (startSec = 0) => {
    if (!mushafTakeUrl) return;
    const el = getSharedAudioElement();
    if (!el) return;
    el.pause();
    el.src = mushafTakeUrl;
    el.currentTime = Math.max(0, startSec);
    void el.play().catch(() => {});
  };

  const handleReverifyMushafTake = async (isAuto = false) => {
    if (!lastTakePcm16k || !lastTakeBounds || isReverifyingTake) return;
    setIsReverifyingTake(true);
    const liveCountBefore = sessionMistakes.length;
    try {
      const res = await reverifyFullTakeAudio({
        pcm16k: lastTakePcm16k,
        surah: lastTakeBounds.surah,
        fromAyah: lastTakeBounds.ayah,
        toAyah: lastTakeBounds.ayah,
        expectedWords: lastTakeBounds.expectedWords,
        liveMistakesCount: liveCountBefore,
      });
      setReverifyResult(res);
      useDevConsoleStore
        .getState()
        .logEvent(
          'TILAWA',
          'tilawaV2',
          `${isAuto ? 'autoReverifyOnStop' : 'manualReverify'} (Mushaf ${lastTakeBounds.surah}:${lastTakeBounds.ayah}): ${liveCountBefore} -> ${res.replayMistakesCount} mistakes in ${res.durationMs}ms`
        );
      setSessionMistakes(
        res.replayMistakes.map((m) => ({
          id: m.id,
          surah: m.location?.surah ?? lastTakeBounds.surah,
          ayah: m.location?.ayah ?? lastTakeBounds.ayah,
          wordIndex0: m.wordIndex0,
          expectedWord: m.expectedWord,
          observedWord: m.observed,
          errorClass: m.errorClass,
          state: m.state,
        }))
      );
      if (liveRecitedWord) {
        setLiveRecitedWord({
          ...liveRecitedWord,
          flaggedErrorIndices: res.replayMistakes.map((m) => m.wordIndex0),
          suspectedErrorIndices: [],
          resolvedWordIndices: Array.from(
            new Set([
              ...(liveRecitedWord.resolvedWordIndices ?? []),
              ...(res.overturnedAll ? liveRecitedWord.flaggedErrorIndices ?? [] : []),
            ])
          ),
        });
      }
    } finally {
      setIsReverifyingTake(false);
    }
  };

  useEffect(() => {
    if (!lastTakePcm16k || !lastTakeBounds || reverifyResult) return;
    if (autoReverifiedBufferRef.current === lastTakePcm16k) return;
    if (
      shouldAutoReverifyTake(
        lastTakePcm16k.length,
        useEngineSettingsStore.getState().autoReverifyOnStop
      )
    ) {
      autoReverifiedBufferRef.current = lastTakePcm16k;
      void handleReverifyMushafTake(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastTakePcm16k, lastTakeBounds, reverifyResult]);

  const {
    instantMistakeMode,
    haltOnMistake,
    applyInstantMistakePreset,
    setEngineSetting,
  } = useEngineSettingsStore();

  const [activeAyahFocusIndex, setActiveAyahFocusIndex] = useState<number>(1);
  const [fsrsDeck, setFsrsDeck] = useState<FsrsDeckState>(() => buildInitialFsrsDeck(0));
  const ayahRefs = useRef<Map<number, HTMLElement>>(new Map());

  useEffect(() => {
    setFsrsDeck(loadFsrsDeck());
    const onUpdated = () => setFsrsDeck(loadFsrsDeck());
    window.addEventListener(FSRS_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(FSRS_UPDATED_EVENT, onUpdated);
  }, []);

  useEffect(() => {
    void warmUpMicPreRoll();
    return () => stopWarmMicPreRoll();
  }, []);

  // Fetch Surah verses and translations
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['surah-reading', surahNumber, selectedTranslation],
    queryFn: () => fetchSurahWithTranslation(surahNumber, selectedTranslation),
    staleTime: 1000 * 60 * 15,
  });

  // Fetch Chapter-level word-by-word lexicon
  const { data: wordsMap } = useQuery({
    queryKey: ['chapter-words', surahNumber],
    queryFn: () => fetchChapterWords(surahNumber),
    staleTime: 1000 * 60 * 60,
  });

  // Sync data to global store
  useEffect(() => {
    if (data) {
      setCurrentSurah(data.surah);
      setCurrentAyahs(data.ayahs);
      setCurrentTranslations(data.translations);
      updateReadingProgress(surahNumber, 1, data.ayahs.length);
    }
  }, [data, surahNumber, setCurrentSurah, setCurrentAyahs, setCurrentTranslations, updateReadingProgress]);

  // Sync word-by-word maps when available
  useEffect(() => {
    if (wordsMap && wordsMap.size > 0) {
      wordsMap.forEach((words, ayahNum) => {
        setWordByWordForAyah(ayahNum, words);
      });
    }
  }, [wordsMap, setWordByWordForAyah]);

  // Synchronize active reciting Ayah scroll (from AudioPlayer, live multi-ayah rollover, or liveRecitedWord)
  useEffect(() => {
    const activeTarget =
      (liveRecitedWord?.surah === surahNumber ? liveRecitedWord.ayah : null) ??
      externalActiveAyah ??
      (audioCurrentSurah === surahNumber ? audioCurrentAyah : null);
    if (activeTarget) {
      setActiveAyahFocusIndex(activeTarget);
      setSelectedAyah(activeTarget);
      const targetElement = ayahRefs.current.get(activeTarget);
      if (targetElement) {
        targetElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [
    audioCurrentSurah,
    audioCurrentAyah,
    externalActiveAyah,
    liveRecitedWord?.surah,
    liveRecitedWord?.ayah,
    surahNumber,
    setSelectedAyah,
  ]);

  const translationsLookup = useMemo(() => {
    if (!data?.translations) return new Map<number, string>();
    return new Map(data.translations.map((t) => [t.numberInSurah, t.text]));
  }, [data?.translations]);

  const loadedAyahs = data?.ayahs ?? [];
  const currentFocusAyahPreview =
    loadedAyahs.find((a) => a.numberInSurah === activeAyahFocusIndex) || loadedAyahs[0];
  const currentMadaniPage = currentFocusAyahPreview?.page ?? 1;

  const pageAyahs = useMemo(
    () => loadedAyahs.filter((a) => a.page === currentMadaniPage),
    [loadedAyahs, currentMadaniPage]
  );
  const surahPages = useMemo(
    () => Array.from(new Set(loadedAyahs.map((a) => a.page))).sort((a, b) => a - b),
    [loadedAyahs]
  );

  // Fallback word splitter when offline or word lexicon is loading
  const getAyahWords = (ayah: Ayah): QuranWord[] => {
    const cached = wordByWordMap[ayah.numberInSurah];
    if (cached && cached.length > 0) {
      return cached;
    }
    // Synthesize standard words (ensuring opening Basmalah & standalone Waqf marks never shift word indices)
    return splitUthmaniAyahWords(surahNumber, ayah.numberInSurah, ayah.textUthmani).map(
      (glyph, index) => ({
        position: index + 1,
        arabic: glyph,
        transliteration: '',
        translation: '',
        tajweedRules: [],
        charTypeName: 'word',
      })
    );
  };

  const handleSelectAyah = (ayahNum: number) => {
    setSelectedAyah(ayahNum);
    setActiveAyahFocusIndex(ayahNum);
    onSelectAyahExternal?.(ayahNum);
    setCurrentTrack(surahNumber, ayahNum);
    play();
  };

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 space-y-8 animate-pulse" dir="ltr">
        <div className="h-32 bg-slate-mineral/40 border border-slate-800/40" />
        <div className="space-y-6">
          <div className="h-8 bg-slate-mineral/20 w-3/4 ml-auto" />
          <div className="h-8 bg-slate-mineral/20 w-full" />
          <div className="h-8 bg-slate-mineral/20 w-5/6 ml-auto" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="max-w-xl mx-auto my-20 p-8 border border-slate-800/80 bg-obsidian-900 text-center">
        <div className="text-gold-antique font-ceremonial text-sm uppercase tracking-widest mb-2">
          Scripture Retrieval Error
        </div>
        <p className="text-sand-300 text-sm font-sans mb-4">
          {error instanceof Error ? error.message : 'Unable to synchronize scripture from sanctuary cache.'}
        </p>
      </div>
    );
  }

  const { surah, ayahs } = data;
  const currentFocusAyah = ayahs.find((a) => a.numberInSurah === activeAyahFocusIndex) || ayahs[0];

  return (
    <div className="relative min-h-[100dvh] bg-[#F6F3EC] dark:bg-[#121110] text-[#181715] dark:text-[#EDE8DE]">
      <div className="relative max-w-4xl mx-auto px-4 sm:px-6 pt-6 pb-40 sm:pb-36">
        {/* Editorial Top Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 py-3 mb-6 border-b border-[#DCD6C8] dark:border-[#2B2824] text-xs font-sans">
          {/* Mode Switch: Continuous vs 604-Page Madani vs Ayah Focus */}
          <div className="inline-flex border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] overflow-hidden">
            {([
              { id: 'continuous', label: 'Continuous' },
              { id: 'page', label: `Page ${currentMadaniPage}` },
              { id: 'ayah', label: 'Ayah Focus' },
            ] as const).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setDisplayMode(m.id)}
                className={`px-3 py-1.5 text-[11px] font-mono uppercase tracking-wider transition-colors cursor-pointer ${
                  displayMode === m.id
                    ? 'bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110]'
                    : 'bg-[#EFECE3] dark:bg-[#1A1816] text-[#635E56] dark:text-[#968E82] hover:text-[#181715] dark:hover:text-[#EDE8DE]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Reader Preferences (Font Size, Tajweed, Translation) */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Font Size Selector */}
            <div className="inline-flex border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] overflow-hidden">
              {(['sm', 'md', 'lg', 'xl'] as QuranFontSize[]).map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setFontSize(size)}
                  className={`px-2 py-1 font-mono uppercase text-[10px] transition-colors cursor-pointer ${
                    fontSize === size
                      ? 'bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110]'
                      : 'bg-[#EFECE3] dark:bg-[#1A1816] text-[#635E56] dark:text-[#968E82]'
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>

            {/* Tajweed Toggle */}
            <button
              type="button"
              onClick={toggleTajweed}
              className={`px-2.5 py-1 border rounded-[2px] font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer ${
                showTajweed
                  ? 'border-[#236B4E] bg-[#236B4E]/10 text-[#236B4E]'
                  : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] text-[#635E56] dark:text-[#968E82]'
              }`}
            >
              Tajweed: {showTajweed ? 'On' : 'Off'}
            </button>

            {/* Comprehension Mastery Highlight Toggle */}
            <button
              type="button"
              onClick={toggleComprehension}
              className={`px-2.5 py-1 border rounded-[2px] font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer ${
                showComprehension
                  ? 'border-[#236B4E] bg-[#236B4E] text-[#F6F3EC]'
                  : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] text-[#635E56] dark:text-[#968E82]'
              }`}
            >
              Comprehension: {showComprehension ? 'On' : 'Off'}
            </button>

            {/* Translation Toggle */}
            <button
              type="button"
              onClick={toggleTranslation}
              className={`px-2.5 py-1 border rounded-[2px] font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer ${
                showTranslation
                  ? 'border-[#B57C24] bg-[#B57C24]/10 text-[#B57C24]'
                  : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] text-[#635E56] dark:text-[#968E82]'
              }`}
            >
              Translation: {showTranslation ? 'On' : 'Off'}
            </button>

            {/* Instant Mistake Mode Toggle */}
            <button
              type="button"
              onClick={() => applyInstantMistakePreset(!instantMistakeMode)}
              className={`px-2.5 py-1 border rounded-[2px] font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer ${
                instantMistakeMode
                  ? 'border-[#A8382B] bg-[#A8382B]/10 text-[#A8382B]'
                  : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] text-[#635E56] dark:text-[#968E82]'
              }`}
              title="Ultra-low-latency (<200ms) word & Tashkeel error detection; mutes secondary Madd/Ghunnah duration coaching"
            >
              Instant Mistake: {instantMistakeMode ? 'On' : 'Off'}
            </button>

            {/* Halt Until Mistake Fixed Toggle */}
            <button
              type="button"
              onClick={() => setEngineSetting('haltOnMistake', !haltOnMistake)}
              className={`px-2.5 py-1 border rounded-[2px] font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer ${
                haltOnMistake
                  ? 'border-[#D97706] bg-[#D97706]/10 text-[#B45309] dark:text-[#FBBF24]'
                  : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] text-[#635E56] dark:text-[#968E82]'
              }`}
              title="Hold active cursor on flagged word until repeated cleanly"
            >
              Halt Until Fixed: {haltOnMistake ? 'On' : 'Off'}
            </button>

            <Link
              href={`/learn?tab=hifz&surah=${surahNumber}&ayah=${activeAyahFocusIndex}`}
              className="px-2.5 py-1 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] text-[#236B4E] rounded-[2px] font-mono text-[10px] uppercase tracking-wider hover:border-[#236B4E]"
            >
              Test Hifz
            </Link>
          </div>
        </div>

        {/* Live Isti'adhah / Bismillah Preamble Badge */}
        {livePreambleState !== 'none' && (
          <div
            dir="ltr"
            className="mb-4 px-3 py-1.5 border border-[#236B4E]/40 bg-[#236B4E]/10 text-[#236B4E] rounded-[3px] font-mono text-[11px] flex items-center gap-2"
          >
            <span className="inline-block w-2 h-2 rounded-full bg-[#236B4E] animate-pulse" />
            <span>
              {livePreambleState === 'bismillah'
                ? 'Bismillah detected · Ready for Ayah...'
                : "Isti'adhah detected · Ready for Ayah..."}
            </span>
          </div>
        )}

        {/* Live Instant Mistake History & Full-Clip Re-Verification */}
        {(sessionMistakes.length > 0 || lastTakePcm16k || reverifyResult) && (
          <div
            dir="ltr"
            className="mb-6 p-3 border border-[#A8382B]/40 bg-[#A8382B]/5 rounded-[3px] space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider">
              <span className="text-[#A8382B] font-semibold">
                Mistake History ({sessionMistakes.length})
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {haltOnMistake &&
                  liveRecitedWord?.haltedWordIndex !== null &&
                  liveRecitedWord?.haltedWordIndex !== undefined && (
                    <span className="px-1.5 py-0.5 bg-[#D97706]/15 text-[#B45309] rounded-[2px]">
                      Halted on Word {liveRecitedWord.haltedWordIndex + 1}
                    </span>
                  )}
                {mushafTakeUrl && (
                  <button
                    type="button"
                    onClick={() => handlePlayMushafTakeSlice(0)}
                    className="px-2 py-1 border border-[#236B4E]/50 bg-[#236B4E]/10 text-[#236B4E] rounded-[2px] text-[10px] cursor-pointer"
                  >
                    Play My Take
                  </button>
                )}
                {lastTakePcm16k && lastTakeBounds && (
                  <button
                    type="button"
                    disabled={isReverifyingTake}
                    onClick={() => handleReverifyMushafTake(false)}
                    className="px-2.5 py-1 border border-[#B57C24] bg-[#B57C24]/15 text-[#B57C24] rounded-[2px] text-[10px] font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {isReverifyingTake
                      ? 'Auto-verifying full take...'
                      : 'Re-Check Full Clip · I Said It Right'}
                  </button>
                )}
              </div>
            </div>

            {isReverifyingTake && (
              <div className="p-2 border border-[#B57C24]/50 bg-[#B57C24]/10 text-[#B57C24] rounded-[2px] font-mono text-[11px]">
                Auto-verifying full take...
              </div>
            )}

            {reverifyResult && !isReverifyingTake && (
              <div
                className={`p-2 border rounded-[2px] font-mono text-[11px] flex flex-wrap items-center justify-between gap-2 ${
                  reverifyResult.overturnedAll
                    ? 'border-[#236B4E] bg-[#236B4E]/10 text-[#236B4E]'
                    : 'border-[#A8382B]/50 bg-[#A8382B]/10 text-[#A8382B]'
                }`}
              >
                <span>
                  {reverifyResult.overturnedAll
                    ? `Verified on Full Clip (${reverifyResult.liveMistakesCount} -> 0 mistakes · ${Math.round(reverifyResult.avgPhonemeConfidence * 100)}% phoneme confidence · ${reverifyResult.durationMs}ms)`
                    : `${reverifyResult.replayMistakesCount} discrepancy confirmed (${reverifyResult.liveMistakesCount} live -> ${reverifyResult.replayMistakesCount} confirmed · ${Math.round(reverifyResult.avgPhonemeConfidence * 100)}% conf · ${reverifyResult.durationMs}ms)`}
                </span>
              </div>
            )}

            {sessionMistakes.length > 0 && (
              <div className="flex flex-col gap-2">
                {sessionMistakes.map((m) => {
                  const span = reverifyResult?.trackingState.wordTimeSpansMs[m.wordIndex0];
                  const sliceStartSec = span ? Math.max(0, span.startMs / 1000 - 0.3) : 0;
                  const diff = m.letterDiff;
                  return (
                    <div
                      key={m.id}
                      className="p-2.5 border border-[#A8382B]/40 bg-[#F6F3EC] dark:bg-[#1A1816] rounded-[3px] font-mono text-[11px] space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-1.5 py-0.5 bg-[#A8382B] text-[#FAF8F2] rounded-[2px] text-[9px] font-bold uppercase tracking-wider">
                            {diff?.badge ?? 'LETTER SWAP'}
                          </span>
                          <span className="text-[#A8382B] font-semibold">
                            {m.surah}:{m.ayah} W{m.wordIndex0 + 1}
                          </span>
                          <span className="text-[var(--ink-primary)]" dir="rtl" lang="ar">
                            {formatMistakeLabel({
                              errorClass: m.errorClass,
                              expectedWord: m.expectedWord,
                              observedWord: m.observedWord,
                              letterDiff: m.letterDiff,
                            })}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {mushafTakeUrl && (
                            <button
                              type="button"
                              onClick={() => handlePlayMushafTakeSlice(sliceStartSec)}
                              className="px-1.5 py-0.5 border border-[#236B4E]/40 rounded-[2px] text-[10px] text-[#236B4E] cursor-pointer"
                            >
                              Your Pronunciation ▸
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              const reciter = useAudioStore.getState().activeReciter;
                              void playQariAyahSync({
                                reciterIdOrSlug: reciter.id,
                                surah: m.surah,
                                ayah: m.ayah,
                              });
                            }}
                            className="px-1.5 py-0.5 border border-[#B57C24]/50 rounded-[2px] text-[10px] text-[#B57C24] cursor-pointer"
                          >
                            Qari Reference ▸
                          </button>
                          {lastTakePcm16k && (
                            <button
                              type="button"
                              disabled={isReverifyingTake}
                              onClick={() => handleReverifyMushafTake(false)}
                              className="px-1.5 py-0.5 border border-[#B57C24]/50 rounded-[2px] text-[10px] text-[#B57C24] cursor-pointer disabled:opacity-50"
                            >
                              Re-Check Full Clip
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => dismissSessionMistake(m.id)}
                            className="px-1.5 py-0.5 border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] text-[10px] text-[#635E56] hover:text-[#181715] dark:hover:text-[#EDE8DE] cursor-pointer"
                          >
                            Dismiss False Positive
                          </button>
                        </div>
                      </div>
                      {diff?.makhrajTip && (
                        <div className="text-[10px] text-[#635E56] dark:text-[#968E82]">
                          Makhraj Tip: {diff.makhrajTip}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Traditional Surah Unwan (Illuminated Header) */}
        <SurahHeader surah={surah} showBismillah={surah.number !== 1 && surah.number !== 9} />

        {/* ─── Mode 1: Continuous or 604-Page Madani Mushaf Flow ───────────── */}
        {(displayMode === 'continuous' || displayMode === 'page') && (
          <MushafSwipeSection
            isReciting={isRecording || liveRecitedWord !== null}
            onNextPage={() => {
              if (displayMode !== 'page') return;
              const nextPg = surahPages[surahPages.indexOf(currentMadaniPage) + 1];
              const firstOnPg = nextPg ? ayahs.find((a) => a.page === nextPg) : undefined;
              if (firstOnPg) handleSelectAyah(firstOnPg.numberInSurah);
            }}
            onPrevPage={() => {
              if (displayMode !== 'page') return;
              const prevPg = surahPages[surahPages.indexOf(currentMadaniPage) - 1];
              const firstOnPg = prevPg ? ayahs.find((a) => a.page === prevPg) : undefined;
              if (firstOnPg) handleSelectAyah(firstOnPg.numberInSurah);
            }}
          >
            {displayMode === 'page' && (
              <>
                <div
                  dir="ltr"
                  className="flex items-center justify-between py-2.5 px-3.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] rounded-[2px] font-mono text-[11px]"
                >
                  <button
                    type="button"
                    disabled={surahPages.indexOf(currentMadaniPage) <= 0}
                    onClick={() => {
                      const prevPg = surahPages[surahPages.indexOf(currentMadaniPage) - 1];
                      const firstOnPg = ayahs.find((a) => a.page === prevPg);
                      if (firstOnPg) handleSelectAyah(firstOnPg.numberInSurah);
                    }}
                    className="px-2.5 py-1 border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] disabled:opacity-35 cursor-pointer"
                  >
                    &larr; Prev Page
                  </button>
                  <span className="uppercase tracking-wider text-[#B57C24]">
                    Madani Page {currentMadaniPage} / 604 · Juz {currentFocusAyah?.juz ?? 1}
                  </span>
                  <button
                    type="button"
                    disabled={surahPages.indexOf(currentMadaniPage) >= surahPages.length - 1}
                    onClick={() => {
                      const nextPg = surahPages[surahPages.indexOf(currentMadaniPage) + 1];
                      const firstOnPg = ayahs.find((a) => a.page === nextPg);
                      if (firstOnPg) handleSelectAyah(firstOnPg.numberInSurah);
                    }}
                    className="px-2.5 py-1 border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] disabled:opacity-35 cursor-pointer"
                  >
                    Next Page &rarr;
                  </button>
                </div>

                <MadaniMushafPageReader
                  pageNumber={currentMadaniPage}
                  showTajweed={showTajweed}
                />
              </>
            )}

            <div
              dir="rtl"
              lang="ar"
              className={`text-right font-quran text-[#181715] dark:text-[#EDE8DE] select-text ${FONT_SIZE_MAPPING[fontSize].container} ${FONT_SIZE_MAPPING[fontSize].leading}`}
            >
              {(displayMode === 'page' ? pageAyahs : ayahs).map((ayah) => {
                const words = getAyahWords(ayah);
                const isRecitingThis =
                  (externalActiveAyah !== undefined && externalActiveAyah === ayah.numberInSurah) ||
                  (audioCurrentSurah === surahNumber && audioCurrentAyah === ayah.numberInSurah);
                const isSelected = selectedAyahNumber === ayah.numberInSurah;

                return (
                  <span
                    key={ayah.number}
                    ref={(el) => {
                      if (el) ayahRefs.current.set(ayah.numberInSurah, el);
                      else ayahRefs.current.delete(ayah.numberInSurah);
                    }}
                    onClick={() => handleSelectAyah(ayah.numberInSurah)}
                    className={`inline transition-colors duration-200 cursor-pointer ${
                      isRecitingThis
                        ? 'bg-[#236B4E]/10'
                        : isSelected
                        ? 'bg-[#EFECE3] dark:bg-[#1A1816]'
                        : 'hover:bg-[#EFECE3]/60 dark:hover:bg-[#1A1816]/60'
                    }`}
                  >
                    {/* Words rendering with Letter-Level Tajweed, Comprehension & Rule Inspector */}
                    {words.map((word, wordIndex) => (
                      <TajweedWord
                        key={`${ayah.numberInSurah}-${wordIndex}`}
                        word={word}
                        wordIndex={wordIndex}
                        prevWord={words[wordIndex - 1]}
                        nextWord={words[wordIndex + 1]}
                        isLastWordInAyah={wordIndex === words.length - 1}
                        ayahNumber={ayah.numberInSurah}
                        surahNumber={surahNumber}
                        isAyahActive={isRecitingThis}
                        showComprehension={showComprehension}
                        comprehensionStatus={
                          showComprehension
                            ? classifyWordComprehensionStatus(word.arabic, fsrsDeck).status
                            : 'unseen'
                        }
                      />
                    ))}

                    {/* Classical End of Ayah Calligraphic Marker */}
                    <span
                      className="inline-flex items-center justify-center align-middle mx-2 relative select-none"
                      title={`آية ${ayah.numberInSurah}`}
                    >
                      <svg
                        className={`w-8 h-8 transition-colors ${
                          isRecitingThis ? 'text-[#236B4E]' : 'text-[#B57C24]/75'
                        }`}
                        viewBox="0 0 36 36"
                        fill="none"
                      >
                        <circle cx="18" cy="18" r="14" stroke="currentColor" strokeWidth="0.9" />
                        <circle
                          cx="18"
                          cy="18"
                          r="16.5"
                          stroke="currentColor"
                          strokeWidth="0.4"
                          strokeDasharray="1.5 1.5"
                        />
                      </svg>
                      <span className="absolute inset-0 flex items-center justify-center font-quran text-xs text-[#B57C24] font-normal">
                        {toEasternArabicNumerals(ayah.numberInSurah)}
                      </span>
                    </span>
                  </span>
                );
              })}
            </div>

            {/* Translations Stack Underneath */}
            {showTranslation && (
              <div className="pt-8 border-t border-[#DCD6C8] dark:border-[#2B2824] space-y-4" dir="ltr">
                <div className="text-[10px] font-mono uppercase tracking-widest text-[#B57C24]">
                  Translation Commentary ({selectedTranslation})
                </div>
                {(displayMode === 'page' ? pageAyahs : ayahs).map((ayah) => {
                  const translationText = translationsLookup.get(ayah.numberInSurah);
                  const isRecitingThis =
                    (externalActiveAyah !== undefined && externalActiveAyah === ayah.numberInSurah) ||
                    (audioCurrentSurah === surahNumber && audioCurrentAyah === ayah.numberInSurah);

                  return (
                    <div
                      key={ayah.number}
                      className={`py-2.5 px-4 border-l-2 transition-colors ${
                        isRecitingThis
                          ? 'border-[#236B4E] bg-[#EFECE3] dark:bg-[#1A1816]'
                          : 'border-[#DCD6C8] dark:border-[#2B2824] text-[#635E56] dark:text-[#968E82]'
                      }`}
                    >
                      <span className="font-mono text-xs text-[#B57C24] mr-2">
                        {ayah.numberInSurah}.
                      </span>
                      <span className="font-sans text-sm leading-relaxed">
                        {translationText}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </MushafSwipeSection>
        )}

        {/* ─── Mode 2: Ayah Focus Mode ────────────────────────────────────── */}
        {displayMode === 'ayah' && currentFocusAyah && (
          <section className="mt-8 space-y-8" dir="ltr">
            {/* Stepper Navigation */}
            <div className="flex items-center justify-between text-xs font-mono tracking-wider uppercase text-[#635E56] dark:text-[#968E82] border-b border-[#DCD6C8] dark:border-[#2B2824] pb-3">
              <button
                type="button"
                disabled={activeAyahFocusIndex <= 1}
                onClick={() => handleSelectAyah(activeAyahFocusIndex - 1)}
                className="px-3 py-1 border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] disabled:opacity-30 hover:border-[#B57C24] transition-colors cursor-pointer"
              >
                &larr; Previous Ayah
              </button>

              <span className="text-[#181715] dark:text-[#EDE8DE]">
                Ayah {activeAyahFocusIndex} of {surah.numberOfAyahs} · Page {currentFocusAyah.page}
              </span>

              <button
                type="button"
                disabled={activeAyahFocusIndex >= surah.numberOfAyahs}
                onClick={() => handleSelectAyah(activeAyahFocusIndex + 1)}
                className="px-3 py-1 border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] disabled:opacity-30 hover:border-[#B57C24] transition-colors cursor-pointer"
              >
                Next Ayah &rarr;
              </button>
            </div>

            {/* Sacred Ayah Focus Canvas */}
            <article className="py-10 px-6 sm:px-10 bg-[#EFECE3]/60 dark:bg-[#1A1816]/60 border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] relative">
              <div
                dir="rtl"
                lang="ar"
                className={`font-quran text-right select-text ${FONT_SIZE_MAPPING[fontSize].container} ${FONT_SIZE_MAPPING[fontSize].leading}`}
              >
                {getAyahWords(currentFocusAyah).map((word, wIdx, arr) => (
                  <TajweedWord
                    key={wIdx}
                    word={word}
                    wordIndex={wIdx}
                    prevWord={arr[wIdx - 1]}
                    nextWord={arr[wIdx + 1]}
                    isLastWordInAyah={wIdx === arr.length - 1}
                    ayahNumber={currentFocusAyah.numberInSurah}
                    surahNumber={surahNumber}
                    isAyahActive={true}
                    showComprehension={showComprehension}
                    comprehensionStatus={
                      showComprehension
                        ? classifyWordComprehensionStatus(word.arabic, fsrsDeck).status
                        : 'unseen'
                    }
                  />
                ))}

                {/* Khatam Ayah Marker */}
                <span className="inline-flex items-center justify-center align-middle mx-3 relative select-none">
                  <svg className="w-9 h-9 text-[#B57C24]" viewBox="0 0 36 36" fill="none">
                    <circle cx="18" cy="18" r="14" stroke="currentColor" strokeWidth="1" />
                    <circle
                      cx="18"
                      cy="18"
                      r="16.5"
                      stroke="currentColor"
                      strokeWidth="0.5"
                      strokeDasharray="1.5 1.5"
                    />
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center font-quran text-sm text-[#B57C24]">
                    {toEasternArabicNumerals(currentFocusAyah.numberInSurah)}
                  </span>
                </span>
              </div>

              {/* Translation */}
              {showTranslation && (
                <div className="mt-8 pt-6 border-t border-[#DCD6C8] dark:border-[#2B2824]">
                  <p className="font-sans text-base leading-relaxed max-w-3xl">
                    {translationsLookup.get(currentFocusAyah.numberInSurah)}
                  </p>
                </div>
              )}
            </article>
          </section>
        )}
      </div>

      {/* Deep Articulation & Makhraj Drawer */}
      <MakhrajDrawer />
    </div>
  );
};

function MushafSwipeSection({
  isReciting,
  onNextPage,
  onPrevPage,
  children,
}: {
  isReciting: boolean;
  onNextPage: () => void;
  onPrevPage: () => void;
  children: React.ReactNode;
}) {
  const swipeHandlers = useMushafSwipeNavigation({
    isReciting,
    onNextPage,
    onPrevPage,
  });

  return (
    <section className="mt-8 space-y-10" {...swipeHandlers}>
      {children}
    </section>
  );
}
