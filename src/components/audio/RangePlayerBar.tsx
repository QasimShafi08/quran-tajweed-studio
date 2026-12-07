'use client';

import React from 'react';
import { Pause, Play, Square } from 'lucide-react';
import { resolveSurahMeta } from '@/lib/hifz/hifzReviewEngine';
import type { AyahRef, PlaybackRateOption, RepeatCountOption } from '@/lib/audio/rangePlayer';

export function RangePlayerBar({
  isPlaying,
  isPaused,
  current,
  currentRepeat,
  repeatCount,
  playbackRate,
  progressIndex,
  totalAyahs,
  onPause,
  onResume,
  onStop,
}: {
  isPlaying: boolean;
  isPaused: boolean;
  current: AyahRef;
  currentRepeat: number;
  repeatCount: RepeatCountOption;
  playbackRate: PlaybackRateOption;
  progressIndex: number;
  totalAyahs: number;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
}) {
  if (!isPlaying && !isPaused) return null;

  const meta = resolveSurahMeta(current.surah);

  return (
    <div
      dir="ltr"
      className="px-3.5 py-2.5 rounded-[6px] border border-[var(--accent-brass)]/50 bg-[var(--accent-brass)]/10 flex flex-wrap items-center justify-between gap-3 text-xs"
    >
      <div className="font-mono text-[var(--ink-primary)]">
        {meta.englishName} · {current.surah}:{current.ayah} · time {currentRepeat} of {repeatCount} ·{' '}
        {playbackRate}&times; · {progressIndex} of {totalAyahs}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={isPaused ? onResume : onPause}
          className="px-3 py-1.5 rounded-[4px] bg-[#236B4E] text-[#FAF8F2] inline-flex items-center gap-1.5 cursor-pointer"
        >
          {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          <span>{isPaused ? 'Resume' : 'Pause'}</span>
        </button>
        <button
          type="button"
          onClick={onStop}
          className="px-3 py-1.5 rounded-[4px] border border-[#A8382B]/50 text-[#A8382B] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Square className="w-3.5 h-3.5" />
          <span>Stop</span>
        </button>
      </div>
    </div>
  );
}
