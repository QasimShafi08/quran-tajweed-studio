'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  FSRS_UPDATED_EVENT,
  loadFsrsDeck,
} from '@/lib/arabic/fsrsEngine';
import { useArabicComprehensionStore } from '@/lib/study/arabicComprehensionStore';
import {
  buildUnifiedArabicMasterySnapshot,
  LEARN_ARABIC_MODES,
  type LearnArabicModeId,
  type UnifiedArabicMasterySnapshot,
} from '@/lib/study/learnArabicModes';
import { cn } from '@/lib/utils';

export interface LearnArabicModeBarProps {
  activeMode: LearnArabicModeId;
  onSelectMode?: (mode: LearnArabicModeId) => void;
}

const DEFAULT_SNAPSHOT: UnifiedArabicMasterySnapshot = {
  totalTracked: 0,
  masteredCount: 0,
  learningCount: 0,
  dueCount: 0,
};

export function LearnArabicModeBar({
  activeMode,
  onSelectMode,
}: LearnArabicModeBarProps) {
  const wordMastery = useArabicComprehensionStore((s) => s.wordMastery);
  const [snapshot, setSnapshot] = useState<UnifiedArabicMasterySnapshot>(DEFAULT_SNAPSHOT);

  useEffect(() => {
    const refresh = () => {
      try {
        const deck = loadFsrsDeck();
        setSnapshot(buildUnifiedArabicMasterySnapshot(deck, useArabicComprehensionStore.getState().wordMastery));
      } catch {
        // ignore storage errors
      }
    };
    refresh();
    window.addEventListener(FSRS_UPDATED_EVENT, refresh);
    return () => window.removeEventListener(FSRS_UPDATED_EVENT, refresh);
  }, [wordMastery]);

  return (
    <div className="border border-[var(--border-subtle)] bg-[var(--bg-elevated)] rounded-[4px] p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[10px] uppercase tracking-widest text-[var(--ink-muted)]">
          Quranic Arabic Pathways
        </span>
        <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] tabular-nums text-[var(--ink-secondary)]">
          <span>{snapshot.masteredCount} mastered</span>
          <span>{snapshot.learningCount} learning</span>
          <span className="text-[var(--accent-brass)] font-semibold">
            {snapshot.dueCount} FSRS due
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {LEARN_ARABIC_MODES.map((mode) => {
          const isActive = activeMode === mode.id;
          const badge =
            mode.id === 'fsrs_review' && snapshot.dueCount > 0
              ? ` (${snapshot.dueCount})`
              : '';
          const className = cn(
            'px-3 py-2 rounded-[4px] border text-left transition-colors',
            isActive
              ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald)]/10 text-[var(--ink-primary)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--ink-secondary)] hover:border-[var(--ink-secondary)]'
          );

          if (onSelectMode) {
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => onSelectMode(mode.id)}
                className={className}
              >
                <div className="text-xs font-semibold truncate">
                  {mode.shortLabel}
                  {badge}
                </div>
                <div className="text-[11px] text-[var(--ink-muted)] line-clamp-1 mt-0.5">
                  {mode.description}
                </div>
              </button>
            );
          }

          return (
            <Link key={mode.id} href={mode.href} className={className}>
              <div className="text-xs font-semibold truncate">
                {mode.shortLabel}
                {badge}
              </div>
              <div className="text-[11px] text-[var(--ink-muted)] line-clamp-1 mt-0.5">
                {mode.description}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
