'use client';

import React from 'react';
import Link from 'next/link';
import { Square, Volume2 } from 'lucide-react';
import type { FsrsCard, FsrsRating } from '../../lib/arabic/fsrsEngine';
import { cn } from '../../lib/utils';

export interface ArabicRootCardProps {
  card: FsrsCard;
  isFlipped: boolean;
  intervals: Array<{ rating: FsrsRating; label: string }>;
  isPlayingAudio: boolean;
  onFlip: () => void;
  onRate: (rating: FsrsRating) => void;
  onToggleAudio: (card: FsrsCard) => void;
}

const RATING_BUTTON_STYLES: Record<FsrsRating, string> = {
  again: 'border-[#A8382B] text-[#A8382B] hover:bg-[#A8382B] hover:text-white',
  hard: 'border-[#B57C24] text-[#B57C24] hover:bg-[#B57C24] hover:text-white',
  good: 'border-[#236B4E] bg-[#236B4E] text-[#F6F3EC] hover:opacity-90',
  easy: 'border-[#236B4E] text-[#236B4E] hover:bg-[#236B4E] hover:text-white',
};

export function ArabicRootCard({
  card,
  isFlipped,
  intervals,
  isPlayingAudio,
  onFlip,
  onRate,
  onToggleAudio,
}: ArabicRootCardProps) {
  return (
    <div className="max-w-2xl mx-auto border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] rounded-[2px] overflow-hidden">
      {/* Card Metadata Header */}
      <div className="px-4 py-2.5 bg-[#F6F3EC] dark:bg-[#121110] border-b border-[#DCD6C8] dark:border-[#2B2824] flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 border border-[#DCD6C8] dark:border-[#2B2824] uppercase tracking-wider">
            {card.tierLabel}
          </span>
          <span className="text-[#B57C24] tabular-nums">
            {card.frequency}× in Quran
          </span>
        </div>
        <div className="flex items-center gap-2 text-[#635E56] dark:text-[#968E82] tabular-nums">
          <span>S: {card.stability.toFixed(1)}d</span>
          <span>·</span>
          <span>D: {card.difficulty.toFixed(1)}</span>
          <span>·</span>
          <span
            className={cn(
              'uppercase',
              card.state === 'mastered'
                ? 'text-[#236B4E]'
                : card.state === 'learning'
                ? 'text-[#B57C24]'
                : ''
            )}
          >
            {card.state}
          </span>
        </div>
      </div>

      {/* Card Body */}
      <div className="p-6 sm:p-8 text-center space-y-4">
        <div
          dir="rtl"
          lang="ar"
          className="font-quran text-[34px] sm:text-[44px] leading-[1.9] text-[#181715] dark:text-[#EDE8DE]"
        >
          {card.arabic}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-xs">
          <span
            dir="rtl"
            lang="ar"
            className="px-2.5 py-1 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] text-[#B57C24] rounded-[2px]"
          >
            جذر: {card.rootSpaced}
          </span>
          <span className="px-2.5 py-1 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] uppercase text-[10px] rounded-[2px]">
            {card.posCategory}
          </span>
        </div>

        {!isFlipped ? (
          <div className="pt-4">
            <button
              type="button"
              onClick={onFlip}
              className="w-full sm:w-auto min-h-[48px] px-6 py-3 bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110] font-mono text-xs uppercase tracking-wider rounded-[2px] cursor-pointer"
            >
              Reveal Meaning &amp; Ayah Context (Space)
            </button>
          </div>
        ) : (
          <div className="pt-4 border-t border-[#DCD6C8] dark:border-[#2B2824] space-y-4 text-left">
            <div className="text-center space-y-1">
              <div className="text-lg font-semibold text-[#236B4E]">{card.meaning}</div>
              {card.verbForms.length > 0 && (
                <div className="font-mono text-[11px] text-[#635E56] dark:text-[#968E82]">
                  Forms / Patterns: {card.verbForms.join(' · ')}
                </div>
              )}
            </div>

            {/* Sibling Ayah Context + Human Qari Audio */}
            <div className="p-3.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-xs font-medium">{card.exampleTranslation}</div>
                <Link
                  href={`/surah/${card.surah}?ayah=${card.ayah}`}
                  className="font-mono text-[10px] text-[#236B4E] hover:underline"
                >
                  Surah {card.surah}:{card.ayah} →
                </Link>
              </div>
              <div className="flex items-center gap-2.5">
                <span dir="rtl" lang="ar" className="font-quran text-xl">
                  {card.exampleArabic}
                </span>
                <button
                  type="button"
                  onClick={() => onToggleAudio(card)}
                  aria-label="Listen to Qari recitation of this Ayah"
                  className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] hover:border-[#B57C24] cursor-pointer"
                >
                  {isPlayingAudio ? (
                    <Square className="w-3.5 h-3.5 text-[#A8382B] fill-current" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-[#B57C24]" strokeWidth={1.5} />
                  )}
                </button>
              </div>
            </div>

            {/* 4 FSRS Rating Buttons (Thumb-Friendly + Keys 1–4) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
              {intervals.map((iv, idx) => (
                <button
                  key={iv.rating}
                  type="button"
                  onClick={() => onRate(iv.rating)}
                  className={cn(
                    'min-h-[48px] px-3 py-2 border rounded-[2px] flex flex-col items-center justify-center transition-colors cursor-pointer',
                    RATING_BUTTON_STYLES[iv.rating]
                  )}
                >
                  <span className="font-mono text-xs uppercase font-semibold">
                    {idx + 1}. {iv.rating}
                  </span>
                  <span className="font-mono text-[10px] opacity-85 tabular-nums">
                    {iv.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
