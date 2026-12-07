'use client';

import React from 'react';
import Link from 'next/link';
import { Square, Volume2 } from 'lucide-react';
import type { HighYieldVocabEntry } from '../../data/highYieldVocab';
import type { FsrsRating } from '../../lib/arabic/fsrsEngine';
import { cn } from '../../lib/utils';

export interface HighYieldVocabCardProps {
  item: HighYieldVocabEntry;
  isFlipped: boolean;
  intervalPreviews: Array<{ rating: FsrsRating; label: string }>;
  isPlayingAudio: boolean;
  onFlip: () => void;
  onRate: (rating: FsrsRating) => void;
  onToggleAudio: (surah: number, ayah: number, key: string) => void;
}

const RATING_BUTTON_STYLES: Record<FsrsRating, string> = {
  again: 'border-[#A8382B] text-[#A8382B] hover:bg-[#A8382B] hover:text-white',
  hard: 'border-[#B57C24] text-[#B57C24] hover:bg-[#B57C24] hover:text-white',
  good: 'border-[#236B4E] bg-[#236B4E] text-[#F6F3EC] hover:opacity-90',
  easy: 'border-[#236B4E] text-[#236B4E] hover:bg-[#236B4E] hover:text-white',
};

export function HighYieldVocabCard({
  item,
  isFlipped,
  intervalPreviews,
  isPlayingAudio,
  onFlip,
  onRate,
  onToggleAudio,
}: HighYieldVocabCardProps) {
  return (
    <div className="text-center space-y-4">
      <div
        dir="rtl"
        lang="ar"
        className="font-quran text-[36px] sm:text-[46px] leading-[1.9] text-[#181715] dark:text-[#EDE8DE]"
      >
        {item.arabic}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-xs">
        <span
          dir="rtl"
          lang="ar"
          className="px-2.5 py-1 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] text-[#B57C24] rounded-[2px]"
        >
          Root: {item.root}
        </span>
        <span className="px-2.5 py-1 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px]">
          {item.transliteration}
        </span>
        <button
          type="button"
          onClick={() =>
            onToggleAudio(item.sampleAyah.surah, item.sampleAyah.ayah, `fc-${item.id}`)
          }
          aria-label="Listen to Qari recitation of this word in context"
          className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px] hover:border-[#B57C24] cursor-pointer"
        >
          {isPlayingAudio ? (
            <Square className="w-3 h-3 text-[#A8382B] fill-current" />
          ) : (
            <Volume2 className="w-3.5 h-3.5 text-[#B57C24]" strokeWidth={1.5} />
          )}
          <span>Listen</span>
        </button>
      </div>

      {!isFlipped ? (
        <div className="pt-2">
          <button
            type="button"
            onClick={onFlip}
            className="w-full sm:w-auto min-h-[48px] px-6 py-3 bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110] font-mono text-xs uppercase tracking-wider rounded-[2px] cursor-pointer"
          >
            Show Meaning &amp; Ayah Context (Space)
          </button>
        </div>
      ) : (
        <div className="pt-4 border-t border-[#DCD6C8] dark:border-[#2B2824] space-y-4">
          <div className="space-y-1">
            <div className="text-xl font-semibold text-[#236B4E]">{item.primaryMeaning}</div>
            {item.acceptedSynonyms.length > 1 && (
              <div className="text-xs text-[#635E56] dark:text-[#968E82]">
                Also: {item.acceptedSynonyms.slice(0, 4).join(' · ')}
              </div>
            )}
          </div>

          <div className="p-3.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px] text-left space-y-2">
            <p
              dir="rtl"
              lang="ar"
              className="font-quran text-[24px] leading-[2.1] text-right text-[#181715] dark:text-[#EDE8DE]"
            >
              {item.sampleAyah.arabicSnippet}
            </p>
            <p className="text-xs text-[#635E56] dark:text-[#968E82]">
              {item.sampleAyah.englishTranslation}
            </p>
            <Link
              href={`/surah/${item.sampleAyah.surah}?ayah=${item.sampleAyah.ayah}`}
              className="inline-block font-mono text-[10px] text-[#236B4E] hover:underline"
            >
              Open Surah {item.sampleAyah.surah}:{item.sampleAyah.ayah} →
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {intervalPreviews.map((iv, idx) => (
              <button
                key={iv.rating}
                type="button"
                onClick={() => onRate(iv.rating)}
                className={cn(
                  'min-h-[48px] px-3 py-2 border rounded-[2px] flex flex-col items-center justify-center cursor-pointer transition-colors',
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
  );
}
