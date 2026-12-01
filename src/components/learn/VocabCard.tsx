'use client';
import React from 'react';
import { RotateCcw, Clock } from 'lucide-react';
import type { FlashCard, SRSRating } from '@/types/learning';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

// ----- Props ------------------------------------------------------------------
interface VocabCardProps {
  card: FlashCard;
  onRate: (rating: SRSRating) => void;
  showAnswer: boolean;
  onReveal: () => void;
}

// ----- Part-of-speech → badge variant mapping --------------------------------
const posVariant: Record<string, 'gold' | 'emerald' | 'blue' | 'purple' | 'orange' | 'red' | 'default'> = {
  noun:        'blue',
  verb:        'emerald',
  adjective:   'gold',
  preposition: 'purple',
  conjunction: 'orange',
  pronoun:     'red',
  particle:    'default',
  adverb:      'gold',
};

// ----- Rating button config ---------------------------------------------------
interface RatingConfig {
  rating: SRSRating;
  label: string;
  hint: (card: FlashCard) => string;
  colorClass: string;
  hoverClass: string;
}

const RATINGS: RatingConfig[] = [
  {
    rating: 'again',
    label: 'Again',
    hint: () => '<10 min',
    colorClass: 'bg-red-500 text-white',
    hoverClass:  'hover:bg-red-600',
  },
  {
    rating: 'hard',
    label: 'Hard',
    hint: () => '~1 day',
    colorClass: 'bg-orange-500 text-white',
    hoverClass:  'hover:bg-orange-600',
  },
  {
    rating: 'good',
    label: 'Good',
    hint: (c) => `${c.interval}d`,
    colorClass: 'bg-emerald-500 text-white',
    hoverClass:  'hover:bg-emerald-600',
  },
  {
    rating: 'easy',
    label: 'Easy',
    hint: (c) => `${c.interval * 2}d`,
    colorClass: 'bg-blue-500 text-white',
    hoverClass:  'hover:bg-blue-600',
  },
];

// ----- Border gradient based on card state -----------------------------------
function cardBorderClass(card: FlashCard): string {
  if (card.repetitions === 0) {
    // New card — gold gradient
    return 'border-transparent [background:linear-gradient(white,white)_padding-box,linear-gradient(135deg,#f59e0b,#d97706)_border-box] dark:[background:linear-gradient(#1f2937,#1f2937)_padding-box,linear-gradient(135deg,#f59e0b,#d97706)_border-box]';
  }
  // Known card — emerald gradient
  return 'border-transparent [background:linear-gradient(white,white)_padding-box,linear-gradient(135deg,#10b981,#059669)_border-box] dark:[background:linear-gradient(#1f2937,#1f2937)_padding-box,linear-gradient(135deg,#10b981,#059669)_border-box]';
}

// ----- Main Component --------------------------------------------------------
export default function VocabCard({ card, onRate, showAnswer, onReveal }: VocabCardProps) {
  const { word } = card;
  const posVar = posVariant[word.partOfSpeech] ?? 'default';
  const example = word.surahExamples?.[0] ?? null;

  return (
    <div
      className="relative w-full max-w-sm mx-auto"
      style={{ perspective: '1200px' }}
    >
      {/* ── Card flip wrapper ───────────────────────────────────────────── */}
      <div
        className="relative w-full transition-transform duration-500 ease-in-out"
        style={{
          transformStyle: 'preserve-3d',
          transform: showAnswer ? 'rotateY(180deg)' : 'rotateY(0deg)',
          minHeight: '340px',
        }}
      >
        {/* ════════ FRONT FACE ════════════════════════════════════════════ */}
        <div
          className={cn(
            'absolute inset-0 rounded-3xl border-2 p-7 flex flex-col items-center justify-between',
            'shadow-lg cursor-pointer select-none',
            cardBorderClass(card),
          )}
          style={{ backfaceVisibility: 'hidden' }}
          onClick={onReveal}
          role="button"
          aria-label="Tap to reveal answer"
        >
          {/* Top badges row */}
          <div className="flex items-center justify-between w-full">
            <Badge variant={posVar} size="sm">{word.partOfSpeech}</Badge>
            {card.repetitions === 0 && (
              <Badge variant="gold" size="sm">New</Badge>
            )}
          </div>

          {/* Arabic word */}
          <div className="flex flex-col items-center gap-3 flex-1 justify-center">
            <p
              className="font-quran font-bold text-5xl text-center text-gray-900 dark:text-white leading-relaxed"
              dir="rtl"
              lang="ar"
            >
              {word.arabic}
            </p>

            {/* Occurrence count */}
            <p className="text-xs text-gray-400 dark:text-gray-500">
              Occurs{' '}
              <span className="font-semibold text-amber-500">
                {word.occurrencesInQuran.toLocaleString()}×
              </span>{' '}
              in Quran
            </p>
          </div>

          {/* Tap to reveal prompt */}
          <div className="flex items-center gap-1.5 text-gray-300 dark:text-gray-600 text-sm">
            <RotateCcw className="w-3.5 h-3.5" />
            <span>tap to reveal</span>
          </div>
        </div>

        {/* ════════ BACK FACE ═════════════════════════════════════════════ */}
        <div
          className={cn(
            'absolute inset-0 rounded-3xl border-2 p-6 flex flex-col gap-3',
            'shadow-xl',
            cardBorderClass(card),
          )}
          style={{
            backfaceVisibility: 'hidden',
            transform: 'rotateY(180deg)',
          }}
        >
          {/* Arabic (smaller at top) */}
          <div className="text-center">
            <p
              className="font-quran font-bold text-3xl text-gray-900 dark:text-white leading-relaxed"
              dir="rtl"
              lang="ar"
            >
              {word.arabic}
            </p>
            <p className="text-sm italic text-gray-400 dark:text-gray-500 mt-0.5">
              {word.transliteration}
            </p>
          </div>

          {/* English meaning */}
          <p className="text-xl font-bold text-gray-900 dark:text-white text-center leading-snug">
            {word.meaning}
          </p>

          {/* Root word box */}
          {word.root && (
            <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl px-4 py-2.5 flex items-baseline gap-2">
              <span className="font-quran text-lg text-amber-700 dark:text-amber-400" dir="rtl">{word.root}</span>
              <span className="text-xs text-gray-500 dark:text-gray-400 leading-tight">
                {word.rootMeaning ? `"${word.rootMeaning}"` : 'root'}
              </span>
            </div>
          )}

          {/* Quranic example */}
          {example && (
            <div className="bg-gray-50 dark:bg-gray-800/60 rounded-xl px-4 py-3 space-y-1">
              <p
                className="font-quran text-base text-gray-800 dark:text-gray-200 text-right leading-relaxed"
                dir="rtl"
                lang="ar"
              >
                {example.context}
              </p>
              <p className="text-[11px] text-gray-400 dark:text-gray-500">
                Surah {example.surah}:{example.ayah}
              </p>
            </div>
          )}

          {/* SRS Rating buttons */}
          <div className="mt-auto grid grid-cols-4 gap-1.5">
            {RATINGS.map(({ rating, label, hint, colorClass, hoverClass }) => (
              <button
                key={rating}
                onClick={() => onRate(rating)}
                className={cn(
                  'flex flex-col items-center rounded-xl py-2.5 px-1 transition-all active:scale-95 focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-current',
                  colorClass,
                  hoverClass,
                )}
              >
                <span className="text-[11px] font-bold leading-tight">{label}</span>
                <span className="flex items-center gap-0.5 text-[9px] opacity-75 mt-0.5">
                  <Clock className="w-2.5 h-2.5" />
                  {hint(card)}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
