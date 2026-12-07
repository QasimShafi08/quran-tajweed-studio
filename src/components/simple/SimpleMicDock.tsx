'use client';

import React from 'react';
import { Mic, Square, RotateCcw, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export function SimpleMicDock({
  isReciting,
  isCheckingClip,
  micLevel,
  canAdvanceAyah,
  onToggleRecite,
  onTryAgain,
  onNextAyah,
}: {
  isReciting: boolean;
  isCheckingClip: boolean;
  micLevel: number;
  canAdvanceAyah: boolean;
  onToggleRecite: () => void;
  onTryAgain: () => void;
  onNextAyah: () => void;
}) {
  const ringScale = isReciting ? 1 + Math.min(0.28, micLevel * 0.35) : 1;
  const ringOpacity = isReciting ? Math.min(0.65, 0.15 + micLevel * 0.65) : 0;

  return (
    <div
      dir="ltr"
      className="flex flex-col items-center gap-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
    >
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onTryAgain}
          disabled={isCheckingClip}
          className="px-3.5 py-2.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Try Again</span>
        </button>

        <div className="relative inline-flex items-center justify-center">
          <span
            aria-hidden="true"
            style={{
              transform: `scale(${ringScale.toFixed(3)})`,
              opacity: ringOpacity.toFixed(3),
            }}
            className="pointer-events-none absolute inset-0 rounded-full bg-[#236B4E]/35 transition-transform duration-75"
          />
          <button
            type="button"
            onClick={onToggleRecite}
            disabled={isCheckingClip}
            className={cn(
              'relative px-8 py-4 rounded-full font-medium text-base inline-flex items-center gap-3 shadow-sm transition-all cursor-pointer disabled:opacity-60',
              isReciting
                ? 'bg-[#A8382B] text-[#FAF8F2]'
                : 'bg-[#236B4E] text-[#FAF8F2] hover:opacity-95'
            )}
          >
            {isReciting ? <Square className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            <span>
              {isCheckingClip
                ? 'Checking your recitation...'
                : isReciting
                  ? 'Stop Reciting'
                  : 'Start Reciting'}
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={onNextAyah}
          disabled={!canAdvanceAyah || isCheckingClip}
          className="px-3.5 py-2.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
        >
          <span>Next Ayah</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
