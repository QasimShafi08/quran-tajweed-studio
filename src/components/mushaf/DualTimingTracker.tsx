'use client';

// ============================================================================
// components/mushaf/DualTimingTracker.tsx — Dual-Track Qari vs. User
// Pacing Bar & Visual Pace Ghost (Raw Cotton Paper & Sumi Ink aesthetic)
// ============================================================================

import React from 'react';
import {
  computeLivePacingDelta,
  findWordIndexAtTime,
  type EstimatedWordTiming,
} from '@/lib/audio/ayahTimingEstimator';
import { cn } from '@/lib/utils';

interface DualTimingTrackerProps {
  timings: EstimatedWordTiming[];
  isPlayingQari: boolean;
  qariCurrentSec: number;
  isListeningUser: boolean;
  userActiveWordIdx: number;
  userElapsedSec: number;
  isFinalTake?: boolean;
  gradedCount?: number;
  paceGhostEnabled: boolean;
  onTogglePaceGhost: () => void;
}

export function DualTimingTracker({
  timings,
  isPlayingQari,
  qariCurrentSec,
  isListeningUser,
  userActiveWordIdx,
  userElapsedSec,
  isFinalTake = false,
  gradedCount = 0,
  paceGhostEnabled,
  onTogglePaceGhost,
}: DualTimingTrackerProps) {
  if (timings.length === 0) return null;

  const totalQariSec = timings[timings.length - 1]?.endSec ?? 0;

  // Qari cursor: tracks live Qari playback OR glides as Pace Ghost during Recite Live
  const qariCursorIdx = isPlayingQari
    ? findWordIndexAtTime(timings, qariCurrentSec)
    : isListeningUser && paceGhostEnabled
    ? findWordIndexAtTime(timings, userElapsedSec)
    : null;

  const userCursorIdx = isListeningUser
    ? Math.max(0, Math.min(timings.length - 1, userActiveWordIdx))
    : null;

  const pacingDelta = isListeningUser
    ? computeLivePacingDelta(timings, userActiveWordIdx, userElapsedSec)
    : null;

  const activeTimeDisplay = isListeningUser
    ? `${userElapsedSec.toFixed(1)}s / ${totalQariSec.toFixed(1)}s Qari`
    : isPlayingQari
    ? `${qariCurrentSec.toFixed(1)}s / ${totalQariSec.toFixed(1)}s Qari`
    : `${timings.length} Words · ${totalQariSec.toFixed(1)}s Qari Est.`;

  return (
    <div
      dir="ltr"
      className="max-w-xl mx-auto w-full border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3]/70 dark:bg-[#1A1816]/70 rounded-[4px] px-3.5 py-2.5 space-y-2"
    >
      {/* Top Status & Pace Ghost Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider tabular-nums">
        <div className="flex items-center gap-2">
          <span className="text-[#635E56] dark:text-[#968E82]">{activeTimeDisplay}</span>
          {pacingDelta && (
            <span
              className={cn(
                'px-1.5 py-0.5 border rounded-[2px] font-semibold',
                pacingDelta.tone === 'on_pace'
                  ? 'border-[#236B4E]/50 bg-[#236B4E]/10 text-[#236B4E]'
                  : pacingDelta.tone === 'rushing'
                  ? 'border-[#A8382B]/50 bg-[#A8382B]/10 text-[#A8382B]'
                  : 'border-[#B57C24]/50 bg-[#B57C24]/10 text-[#B57C24]'
              )}
            >
              {pacingDelta.label}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onTogglePaceGhost}
          className={cn(
            'px-2 py-0.5 border rounded-[3px] transition-colors',
            paceGhostEnabled
              ? 'border-[#B57C24]/60 bg-[#B57C24]/10 text-[#B57C24]'
              : 'border-[#DCD6C8] dark:border-[#2B2824] text-[#635E56] dark:text-[#968E82]'
          )}
          title="Show silent Qari Pace Ghost cursor while reciting"
        >
          Pace Ghost: {paceGhostEnabled ? 'On' : 'Off'}
        </button>
      </div>

      {/* Track 1: Qari Reference / Pace Ghost (Antique Brass) */}
      <div className="space-y-1">
        <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-widest text-[#B57C24]">
          <span>{isListeningUser && paceGhostEnabled ? 'Qari Pace Ghost' : 'Qari Reference'}</span>
          {qariCursorIdx !== null && (
            <span>
              Word {qariCursorIdx + 1}/{timings.length}
            </span>
          )}
        </div>
        <div
          dir="rtl"
          className="grid gap-1"
          style={{ gridTemplateColumns: `repeat(${timings.length}, minmax(0, 1fr))` }}
        >
          {timings.map((t, idx) => {
            const isQariActive = qariCursorIdx === idx;
            const isQariPassed = qariCursorIdx !== null && idx < qariCursorIdx;
            return (
              <div
                key={idx}
                title={`${t.word} (~${t.durationSec.toFixed(1)}s)`}
                className={cn(
                  'h-1.5 rounded-[1px] transition-colors',
                  isQariActive
                    ? 'bg-[#B57C24]'
                    : isQariPassed
                    ? 'bg-[#B57C24]/45'
                    : 'bg-[#DCD6C8] dark:bg-[#2B2824]'
                )}
              />
            );
          })}
        </div>
      </div>

      {/* Track 2: Your Voice Cursor (Emerald) */}
      <div className="space-y-1">
        <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-widest text-[#236B4E]">
          <span>Your Voice</span>
          <span>
            {userCursorIdx !== null
              ? `Word ${userCursorIdx + 1}/${timings.length}`
              : isFinalTake
              ? `${gradedCount}/${timings.length} Graded`
              : 'Ready'}
          </span>
        </div>
        <div
          dir="rtl"
          className="grid gap-1"
          style={{ gridTemplateColumns: `repeat(${timings.length}, minmax(0, 1fr))` }}
        >
          {timings.map((_, idx) => {
            const isUserActive = userCursorIdx === idx;
            const isUserDone =
              userCursorIdx !== null
                ? idx < userCursorIdx
                : isFinalTake && idx < gradedCount;
            return (
              <div
                key={idx}
                className={cn(
                  'h-1.5 rounded-[1px] transition-colors',
                  isUserActive
                    ? 'bg-[#236B4E] ring-1 ring-[#236B4E]/50'
                    : isUserDone
                    ? 'bg-[#236B4E]/75'
                    : 'bg-[#DCD6C8] dark:bg-[#2B2824]'
                )}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
