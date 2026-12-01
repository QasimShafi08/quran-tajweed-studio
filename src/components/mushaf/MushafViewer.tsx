'use client';

// ============================================================================
// components/mushaf/MushafViewer.tsx — Typography-First Sacred Reader
// ============================================================================

import React, { useEffect, useRef, useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useQuranStore, type QuranFontSize, type DisplayMode } from '@/store/quranStore';
import { useAudioStore } from '@/store/audioStore';
import { fetchSurahWithTranslation, fetchChapterWords } from '@/lib/api/quran';
import { TajweedWord } from './TajweedWord';
import { MakhrajDrawer } from './MakhrajDrawer';
import { SurahHeader } from './SurahHeader';
import type { QuranWord, Ayah } from '@/types/quran';

interface MushafViewerProps {
  surahNumber: number;
}

const FONT_SIZE_MAPPING: Record<QuranFontSize, { container: string; leading: string }> = {
  sm: { container: 'text-2xl sm:text-3xl', leading: 'leading-[2.4]' },
  md: { container: 'text-3xl sm:text-4xl', leading: 'leading-[2.6]' },
  lg: { container: 'text-4xl sm:text-5xl', leading: 'leading-[2.9]' },
  xl: { container: 'text-5xl sm:text-6xl', leading: 'leading-[3.3]' },
};

function toEasternArabicNumerals(n: number): string {
  const digits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return n
    .toString()
    .split('')
    .map((d) => digits[parseInt(d, 10)])
    .join('');
}

export const MushafViewer: React.FC<MushafViewerProps> = ({ surahNumber }) => {
  const {
    currentSurah,
    fontSize,
    displayMode,
    showTranslation,
    showTajweed,
    selectedTranslation,
    selectedAyahNumber,
    setCurrentAyahs,
    setCurrentTranslations,
    setCurrentSurah,
    setSelectedAyah,
    setFontSize,
    setDisplayMode,
    toggleTajweed,
    toggleTranslation,
    updateReadingProgress,
    wordByWordMap,
    setWordByWordForAyah,
  } = useQuranStore();

  const {
    currentAyah: audioCurrentAyah,
    currentSurah: audioCurrentSurah,
    isPlaying,
    play,
    setCurrentTrack,
  } = useAudioStore();

  const [activeAyahFocusIndex, setActiveAyahFocusIndex] = useState<number>(1);
  const ayahRefs = useRef<Map<number, HTMLElement>>(new Map());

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

  // Synchronize active reciting Ayah scroll
  useEffect(() => {
    if (audioCurrentSurah === surahNumber && audioCurrentAyah) {
      setActiveAyahFocusIndex(audioCurrentAyah);
      setSelectedAyah(audioCurrentAyah);
      const targetElement = ayahRefs.current.get(audioCurrentAyah);
      if (targetElement) {
        targetElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [audioCurrentSurah, audioCurrentAyah, surahNumber, setSelectedAyah]);

  const translationsLookup = useMemo(() => {
    if (!data?.translations) return new Map<number, string>();
    return new Map(data.translations.map((t) => [t.numberInSurah, t.text]));
  }, [data?.translations]);

  // Fallback word splitter when offline or word lexicon is loading
  const getAyahWords = (ayah: Ayah): QuranWord[] => {
    const cached = wordByWordMap[ayah.numberInSurah];
    if (cached && cached.length > 0) {
      return cached;
    }
    // Synthesize standard words
    return ayah.textUthmani.split(' ').map((glyph, index) => ({
      position: index + 1,
      arabic: glyph,
      transliteration: '',
      translation: '',
      tajweedRules: [],
      charTypeName: 'word',
    }));
  };

  const handleSelectAyah = (ayahNum: number) => {
    setSelectedAyah(ayahNum);
    setActiveAyahFocusIndex(ayahNum);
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
    <div className="relative min-h-screen bg-obsidian text-sand-100 selection:bg-gold-antique/20 selection:text-gold-antique">
      {/* Subtle 8-fold geometric lattice overlay */}
      <div
        className="fixed inset-0 pointer-events-none opacity-[0.035] bg-[radial-gradient(#C5A880_1px,transparent_1px)] [background-size:24px_24px]"
        aria-hidden="true"
      />

      <div className="relative max-w-4xl mx-auto px-4 sm:px-8 pt-6 pb-40">
        {/* Editorial Top Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 py-3 mb-8 border-b border-slate-800/40 text-xs font-sans">
          {/* Mode Switch: Continuous vs Ayah Focus */}
          <div className="flex items-center border border-slate-800 bg-obsidian-800">
            <button
              type="button"
              onClick={() => setDisplayMode('continuous')}
              className={`px-3 py-1.5 uppercase tracking-wider font-ceremonial transition-colors ${
                displayMode === 'continuous'
                  ? 'bg-slate-mineral text-gold-antique'
                  : 'text-sand-400 hover:text-sand-100'
              }`}
            >
              Continuous Mushaf
            </button>
            <button
              type="button"
              onClick={() => setDisplayMode('ayah')}
              className={`px-3 py-1.5 uppercase tracking-wider font-ceremonial transition-colors ${
                displayMode === 'ayah'
                  ? 'bg-slate-mineral text-gold-antique'
                  : 'text-sand-400 hover:text-sand-100'
              }`}
            >
              Ayah Focus
            </button>
          </div>

          {/* Reader Preferences (Font Size, Tajweed, Translation) */}
          <div className="flex items-center gap-2">
            {/* Font Size Selector */}
            <div className="flex border border-slate-800 bg-obsidian-800">
              {(['sm', 'md', 'lg', 'xl'] as QuranFontSize[]).map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setFontSize(size)}
                  className={`px-2.5 py-1 uppercase text-[11px] transition-colors ${
                    fontSize === size
                      ? 'bg-slate-mineral text-gold-antique font-semibold'
                      : 'text-sand-400 hover:text-sand-200'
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
              className={`px-3 py-1 border text-[11px] uppercase tracking-wider transition-colors ${
                showTajweed
                  ? 'border-gold-antique/60 bg-gold-antique/10 text-gold-antique'
                  : 'border-slate-800 bg-obsidian-800 text-sand-400 hover:text-sand-200'
              }`}
            >
              Tajweed: {showTajweed ? 'On' : 'Off'}
            </button>

            {/* Translation Toggle */}
            <button
              type="button"
              onClick={toggleTranslation}
              className={`px-3 py-1 border text-[11px] uppercase tracking-wider transition-colors ${
                showTranslation
                  ? 'border-emerald-deep/80 bg-emerald-deep/20 text-emerald-tint'
                  : 'border-slate-800 bg-obsidian-800 text-sand-400 hover:text-sand-200'
              }`}
            >
              Translation: {showTranslation ? 'On' : 'Off'}
            </button>
          </div>
        </div>

        {/* Traditional Surah Unwan (Illuminated Header) */}
        <SurahHeader surah={surah} showBismillah={surah.number !== 1} />

        {/* ─── Mode 1: Continuous Reading Page Flow ───────────────────────── */}
        {displayMode === 'continuous' && (
          <section className="mt-8 space-y-12">
            <div
              dir="rtl"
              lang="ar"
              className={`text-right font-uthmani text-sand-50 select-text ${FONT_SIZE_MAPPING[fontSize].container} ${FONT_SIZE_MAPPING[fontSize].leading}`}
            >
              {ayahs.map((ayah) => {
                const words = getAyahWords(ayah);
                const isRecitingThis =
                  audioCurrentSurah === surahNumber && audioCurrentAyah === ayah.numberInSurah;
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
                        ? 'bg-slate-mineral/80 text-sand-50'
                        : isSelected
                        ? 'bg-slate-mineral/40'
                        : 'hover:bg-slate-mineral/20'
                    }`}
                  >
                    {/* Words rendering with Tajweed & Phonetics inspection */}
                    {words.map((word, wordIndex) => (
                      <TajweedWord
                        key={`${ayah.numberInSurah}-${wordIndex}`}
                        word={word}
                        ayahNumber={ayah.numberInSurah}
                        surahNumber={surahNumber}
                        isAyahActive={isRecitingThis}
                      />
                    ))}

                    {/* Classical End of Ayah Calligraphic Marker (Rub el Hizb Khatam) */}
                    <span
                      className="inline-flex items-center justify-center align-middle mx-2.5 relative select-none"
                      title={`آية ${ayah.numberInSurah}`}
                    >
                      <svg
                        className={`w-9 h-9 transition-colors ${
                          isRecitingThis ? 'text-gold-antique' : 'text-gold-muted/60'
                        }`}
                        viewBox="0 0 36 36"
                        fill="none"
                      >
                        <circle cx="18" cy="18" r="14" stroke="currentColor" strokeWidth="0.8" />
                        <circle
                          cx="18"
                          cy="18"
                          r="16.5"
                          stroke="currentColor"
                          strokeWidth="0.4"
                          strokeDasharray="1.5 1.5"
                        />
                      </svg>
                      <span className="absolute inset-0 flex items-center justify-center font-uthmani text-xs text-gold-antique font-normal">
                        {toEasternArabicNumerals(ayah.numberInSurah)}
                      </span>
                    </span>
                  </span>
                );
              })}
            </div>

            {/* Translations Stack Underneath Continuous Text */}
            {showTranslation && (
              <div className="pt-12 border-t border-slate-800/40 space-y-6" dir="ltr">
                <div className="text-[11px] font-ceremonial uppercase tracking-widest text-gold-muted">
                  Translation Commentary ({selectedTranslation})
                </div>
                {ayahs.map((ayah) => {
                  const translationText = translationsLookup.get(ayah.numberInSurah);
                  const isRecitingThis =
                    audioCurrentSurah === surahNumber && audioCurrentAyah === ayah.numberInSurah;

                  return (
                    <div
                      key={ayah.number}
                      className={`py-3 px-4 border-l-2 transition-colors ${
                        isRecitingThis
                          ? 'border-gold-antique bg-slate-mineral/40 text-sand-100'
                          : 'border-slate-800/60 text-sand-300'
                      }`}
                    >
                      <span className="font-ceremonial text-xs text-gold-muted uppercase mr-2">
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
          </section>
        )}

        {/* ─── Mode 2: Ayah Focus Mode ────────────────────────────────────── */}
        {displayMode === 'ayah' && currentFocusAyah && (
          <section className="mt-8 space-y-8" dir="ltr">
            {/* Stepper Navigation */}
            <div className="flex items-center justify-between text-xs font-ceremonial tracking-widest uppercase text-gold-muted border-b border-slate-800/40 pb-3">
              <button
                type="button"
                disabled={activeAyahFocusIndex <= 1}
                onClick={() => handleSelectAyah(activeAyahFocusIndex - 1)}
                className="px-3 py-1 border border-slate-800 disabled:opacity-30 hover:border-gold-antique transition-colors"
              >
                &larr; Previous Ayah
              </button>

              <span className="text-sand-100">
                Ayah {activeAyahFocusIndex} of {surah.numberOfAyahs}
              </span>

              <button
                type="button"
                disabled={activeAyahFocusIndex >= surah.numberOfAyahs}
                onClick={() => handleSelectAyah(activeAyahFocusIndex + 1)}
                className="px-3 py-1 border border-slate-800 disabled:opacity-30 hover:border-gold-antique transition-colors"
              >
                Next Ayah &rarr;
              </button>
            </div>

            {/* Sacred Ayah Focus Canvas */}
            <article className="py-12 px-6 sm:px-12 bg-slate-mineral/20 border border-slate-800/40 relative">
              <div
                dir="rtl"
                lang="ar"
                className={`font-uthmani text-sand-50 text-right select-text ${FONT_SIZE_MAPPING[fontSize].container} ${FONT_SIZE_MAPPING[fontSize].leading}`}
              >
                {getAyahWords(currentFocusAyah).map((word, wIdx) => (
                  <TajweedWord
                    key={wIdx}
                    word={word}
                    ayahNumber={currentFocusAyah.numberInSurah}
                    surahNumber={surahNumber}
                    isAyahActive={true}
                  />
                ))}

                {/* Khatam Ayah Marker */}
                <span className="inline-flex items-center justify-center align-middle mx-3 relative select-none">
                  <svg className="w-10 h-10 text-gold-antique" viewBox="0 0 36 36" fill="none">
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
                  <span className="absolute inset-0 flex items-center justify-center font-uthmani text-sm text-gold-antique">
                    {toEasternArabicNumerals(currentFocusAyah.numberInSurah)}
                  </span>
                </span>
              </div>

              {/* Translation */}
              {showTranslation && (
                <div className="mt-8 pt-6 border-t border-slate-800/40">
                  <p className="font-sans text-base text-sand-200 leading-relaxed max-w-3xl">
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
