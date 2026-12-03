'use client';

// ============================================================================
// components/mushaf/TajweedWord.tsx — Letter-Level Tajweed Word & Anatomy X-Ray
// ============================================================================

import React, { useState, useMemo } from 'react';
import type { QuranWord } from '@/types/quran';
import {
  detectWordTajweedRules,
  segmentWordByTajweedRules,
  type DetectedTajweedRule,
} from '@/lib/tajweedRules';
import { useQuranStore } from '@/store/quranStore';
import { useAudioStore, getMushafWordHighlightState } from '@/store/audioStore';

export interface TajweedWordProps {
  word: QuranWord;
  ayahNumber: number;
  surahNumber: number;
  wordIndex?: number;
  prevWord?: QuranWord;
  nextWord?: QuranWord;
  isLastWordInAyah?: boolean;
  isAyahActive?: boolean;
  showComprehension?: boolean;
  comprehensionStatus?: 'mastered' | 'learning' | 'unseen';
}

export const TajweedWord: React.FC<TajweedWordProps> = ({
  word,
  ayahNumber,
  surahNumber,
  wordIndex = Math.max(0, (word.position || 1) - 1),
  prevWord,
  nextWord,
  isLastWordInAyah = false,
  isAyahActive = false,
  showComprehension = false,
  comprehensionStatus = 'unseen',
}) => {
  const [selectedRule, setSelectedRule] = useState<DetectedTajweedRule | null>(null);

  const { showTajweed, openWordInspector } = useQuranStore();
  const liveRecitedWord = useAudioStore((s) => s.liveRecitedWord);
  const highlightState = getMushafWordHighlightState(
    liveRecitedWord,
    surahNumber,
    ayahNumber,
    wordIndex
  );
  const flaggedCharIdx =
    liveRecitedWord &&
    liveRecitedWord.surah === surahNumber &&
    liveRecitedWord.ayah === ayahNumber
      ? liveRecitedWord.flaggedCharIndicesByWord?.[wordIndex]
      : undefined;

  const detectedRules = useMemo(
    () =>
      detectWordTajweedRules(
        word.arabic,
        wordIndex,
        nextWord?.arabic,
        prevWord?.arabic,
        isLastWordInAyah,
        { surahNumber, ayahNumber }
      ),
    [word.arabic, wordIndex, nextWord?.arabic, prevWord?.arabic, isLastWordInAyah, surahNumber, ayahNumber]
  );

  const segments = useMemo(
    () => segmentWordByTajweedRules(word.arabic, detectedRules),
    [word.arabic, detectedRules]
  );

  const handleWordClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    openWordInspector({
      arabicWord: word.arabic,
      surahNumber,
      ayahNumber,
      wordIndex,
      transliteration: word.transliteration,
      translation: word.translation,
      initialRuleKind: selectedRule?.kind ?? detectedRules[0]?.kind ?? null,
      wordObj: word,
    });
  };

  return (
    <span className="relative inline">
      <button
        type="button"
        onClick={handleWordClick}
        className={`font-quran inline-block min-h-[44px] px-1 py-1.5 rounded-[2px] transition-colors duration-150 cursor-pointer select-text hover:bg-[#EFECE3] dark:hover:bg-[#1A1816] ${
          isAyahActive ? 'font-medium' : ''
        } ${
          highlightState === 'error'
            ? 'border-b-2 border-[#A8382B] bg-[#A8382B]/20 text-[#A8382B]'
            : highlightState === 'suspected'
            ? 'border-b-2 border-[#D97706] bg-[#D97706]/15 text-[#B45309] dark:text-[#FBBF24]'
            : highlightState === 'active'
            ? 'border-b-2 border-[#236B4E] bg-[#B57C24]/20 text-[#181715] dark:text-[#FAF8F2]'
            : highlightState === 'resolved'
            ? 'text-[#236B4E] border-b border-dotted border-[#236B4E]/60'
            : highlightState === 'recited'
            ? 'text-[#236B4E]/85 dark:text-[#6EE7B7]/85'
            : ''
        } ${
          showComprehension
            ? comprehensionStatus === 'mastered'
              ? 'border-b-2 border-[#236B4E] bg-[#236B4E]/10'
              : comprehensionStatus === 'learning'
              ? 'border-b border-[#B57C24] bg-[#B57C24]/5'
              : 'border-b border-dotted border-[#A8382B]/70'
            : ''
        }`}
        aria-haspopup="dialog"
      >
        {highlightState === 'resolved' && (
          <span
            title="Corrected"
            aria-label="Corrected"
            className="inline-block w-1.5 h-1.5 rounded-full bg-[#236B4E] mr-1 align-middle"
          />
        )}
        {flaggedCharIdx !== undefined && flaggedCharIdx >= 0 ? (
          Array.from(word.arabic).map((ch, cIdx) => (
            <span
              key={cIdx}
              className={
                cIdx === flaggedCharIdx
                  ? 'bg-[#A8382B]/25 text-[#A8382B] underline decoration-[#D97706] decoration-2 rounded-[2px] px-0.5'
                  : undefined
              }
            >
              {ch}
            </span>
          ))
        ) : showTajweed && segments.length > 0 ? (
          segments.map((seg, sIdx) => (
            <span
              key={sIdx}
              style={{
                display: 'inline',
                color: seg.colorHex ?? undefined,
              }}
              onClick={seg.rule ? () => setSelectedRule(seg.rule) : undefined}
            >
              {seg.text}
            </span>
          ))
        ) : (
          word.arabic
        )}
      </button>
    </span>
  );
};
