'use client';

import React from 'react';
import { Pause, Play, SkipForward, Square } from 'lucide-react';
import { resolveSurahMeta } from '../../lib/hifz/hifzReviewEngine';
import type {
  AyahRef,
  PlaybackRateOption,
  RangePlayerStatus,
  RepeatCountOption,
} from '../../lib/audio/rangePlayer';

export function RangePlayerBar({
  isPlaying,
  isPaused,
  current,
  currentRepeat,
  repeatCount,
  playbackRate,
  progressIndex,
  totalAyahs,
  playerStatus = 'playing',
  shadowRemainingMs = 0,
  onPause,
  onResume,
  onStop,
  onSkipShadowPause,
}: {
  isPlaying: boolean;
  isPaused: boolean;
  current: AyahRef;
  currentRepeat: number;
  repeatCount: RepeatCountOption;
  playbackRate: PlaybackRateOption;
  progressIndex: number;
  totalAyahs: number;
  playerStatus?: RangePlayerStatus;
  shadowRemainingMs?: number;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onSkipShadowPause?: () => void;
}) {
  if (!isPlaying && !isPaused) return null;

  const meta = resolveSurahMeta(current.surah);
  const shadowSec = Math.max(1, Math.ceil(shadowRemainingMs / 1000));

  return (
    <div
      dir="ltr"
      className="px-3.5 py-2.5 rounded-[6px] border border-[var(--accent-brass)]/50 bg-[var(--accent-brass)]/10 flex flex-wrap items-center justify-between gap-3 text-xs"
    >
      <div className="flex flex-wrap items-center gap-2 font-mono text-[var(--ink-primary)]">
        <span>
          {meta.englishName} · {current.surah}:{current.ayah} · time {currentRepeat} of{' '}
          {repeatCount} · {playbackRate}&times; · {progressIndex} of {totalAyahs}
        </span>
        {playerStatus === 'shadow_pause' && (
          <span className="px-2 py-0.5 rounded-full bg-[#B57C24]/20 border border-[#B57C24]/50 text-[#B57C24] font-semibold">
            Your turn &middot; {shadowSec}s
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        {playerStatus === 'shadow_pause' && onSkipShadowPause && (
          <button
            type="button"
            onClick={onSkipShadowPause}
            className="px-2.5 py-1.5 rounded-[4px] border border-[#B57C24]/50 text-[#B57C24] inline-flex items-center gap-1 cursor-pointer"
          >
            <SkipForward className="w-3.5 h-3.5" />
            <span>Skip</span>
          </button>
        )}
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
