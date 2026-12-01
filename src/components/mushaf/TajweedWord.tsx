'use client';

// ============================================================================
// components/mushaf/TajweedWord.tsx — Word Highlighting & Lexicon Popover
// ============================================================================

import React, { useState, useRef, useEffect } from 'react';
import type { QuranWord } from '@/types/quran';
import { TAJWEED_RULES, type TajweedRuleId } from '@/types/tajweed';
import { useQuranStore } from '@/store/quranStore';

export interface TajweedWordProps {
  word: QuranWord;
  ayahNumber: number;
  surahNumber: number;
  isAyahActive?: boolean;
}

export const TajweedWord: React.FC<TajweedWordProps> = ({
  word,
  ayahNumber,
  surahNumber,
  isAyahActive = false,
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const containerRef = useRef<HTMLSpanElement>(null);

  const { showTajweed, openMakhrajInspection } = useQuranStore();

  // Primary active rule
  const primaryRuleId: TajweedRuleId | undefined = word.tajweedRules[0];
  const ruleData = primaryRuleId ? TAJWEED_RULES[primaryRuleId] : undefined;

  // Handle outside click to close popover
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setPopoverOpen(false);
      }
    }
    if (popoverOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [popoverOpen]);

  const handleWordClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setPopoverOpen((prev) => !prev);
  };

  const handleInspectMakhraj = (e: React.MouseEvent) => {
    e.stopPropagation();
    setPopoverOpen(false);
    openMakhrajInspection(word);
  };

  // Derive subtle typography color based on authentic mineral palette
  const getGlyphStyle = (): React.CSSProperties => {
    if (!showTajweed || !ruleData) {
      return {};
    }
    return {
      color: ruleData.inkColor,
      textShadow: isHovered ? `0 0 12px ${ruleData.bgHighlight}` : 'none',
      borderBottom: `1.5px solid ${ruleData.inkColor}40`,
    };
  };

  return (
    <span
      ref={containerRef}
      className="relative inline-block"
    >
      <button
        type="button"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onClick={handleWordClick}
        style={getGlyphStyle()}
        className={`font-uthmani px-1 py-0.5 rounded-sm transition-colors duration-150 cursor-pointer select-text ${
          isHovered ? 'bg-slate-mineral/80' : ''
        } ${isAyahActive ? 'font-medium' : ''}`}
        aria-haspopup="dialog"
        aria-expanded={popoverOpen}
      >
        {word.arabic}
      </button>

      {/* Minimalist Tactile Popover on Word Inspection */}
      {popoverOpen && (
        <div
          dir="ltr"
          role="dialog"
          aria-label="Word Lexicon Analysis"
          className="absolute z-40 left-1/2 -translate-x-1/2 bottom-full mb-3 w-64 bg-obsidian-900 border border-slate-800/80 shadow-2xl p-4 text-left transition-all duration-150"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Subtle Accent Edge */}
          <div
            className="absolute top-0 left-0 right-0 h-[2px]"
            style={{ backgroundColor: ruleData ? ruleData.inkColor : '#C5A880' }}
          />

          {/* Header: Root & Arabic Enunciation */}
          <div className="flex items-baseline justify-between mb-2">
            <span
              dir="rtl"
              lang="ar"
              className="font-uthmani text-2xl text-sand-50"
            >
              {word.arabic}
            </span>
            {word.root && (
              <span className="text-[11px] font-sans font-medium px-2 py-0.5 bg-slate-mineral border border-slate-800 text-gold-antique uppercase tracking-wider">
                Root: {word.root}
              </span>
            )}
          </div>

          {/* Transliteration & Gloss */}
          <div className="mb-3 space-y-0.5">
            <p className="font-sans text-xs italic text-sand-400">
              {word.transliteration || '—'}
            </p>
            <p className="font-sans text-sm text-sand-100 font-medium">
              {word.translation || '—'}
            </p>
          </div>

          {/* Tajweed Rule Notification */}
          {ruleData && (
            <div className="pt-2 mb-3 border-t border-slate-800/60">
              <div className="flex items-center gap-1.5 text-xs text-sand-200">
                <span
                  className="w-2 h-2 rounded-full inline-block flex-shrink-0"
                  style={{ backgroundColor: ruleData.inkColor }}
                />
                <span className="font-medium text-gold-antique">
                  {ruleData.nameEnglish}
                </span>
                <span
                  dir="rtl"
                  lang="ar"
                  className="font-uthmani text-xs text-sand-400 mr-auto"
                >
                  {ruleData.nameArabic}
                </span>
              </div>
              {ruleData.maddCounts && (
                <span className="block text-[10px] text-sand-400 font-sans mt-0.5 ml-3.5">
                  Duration: {ruleData.maddCounts.join(' or ')} counts
                </span>
              )}
            </div>
          )}

          {/* Morphology Indicator */}
          {word.lemma && (
            <div className="text-[10px] text-sand-400 font-sans mb-3">
              <span className="text-sand-400/60 uppercase">Lemma:</span> {word.lemma}
            </div>
          )}

          {/* Deep Inspection Drawer Trigger */}
          <button
            type="button"
            onClick={handleInspectMakhraj}
            className="w-full py-1.5 text-[11px] font-sans font-medium tracking-wide text-center uppercase bg-slate-mineral text-sand-200 border border-slate-800 hover:border-gold-antique/60 hover:text-gold-antique transition-all focus:outline-none focus:ring-1 focus:ring-gold-antique"
          >
            Makhraj & Phonetics &rarr;
          </button>
        </div>
      )}
    </span>
  );
};
