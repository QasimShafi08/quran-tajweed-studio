'use client';

import React from 'react';
import {
  CheckCircle2,
  Mic,
  RotateCcw,
  Target,
  Volume2,
  X,
} from 'lucide-react';
import type {
  MistakeHistoryEntry,
  SessionRecallMetrics,
} from '../../lib/stores/mistakeHistoryStore';

export interface SessionReviewSummaryModalProps {
  open: boolean;
  pageNumber: number;
  ayahsCoveredCount: number;
  metrics: SessionRecallMetrics;
  entries: readonly MistakeHistoryEntry[];
  hasSelfAudio: boolean;
  onHearMine: (entry: MistakeHistoryEntry) => void;
  onHearQari: (entry: MistakeHistoryEntry) => void;
  onJumpToWord: (entry: MistakeHistoryEntry) => void;
  onDismissMistake: (id: string) => void;
  onDrillMissedAyahs: (missedAyahKeys: string[]) => void;
  onClose: () => void;
}

export function SessionReviewSummaryModal({
  open,
  pageNumber,
  ayahsCoveredCount,
  metrics,
  entries,
  hasSelfAudio,
  onHearMine,
  onHearQari,
  onJumpToWord,
  onDismissMistake,
  onDrillMissedAyahs,
  onClose,
}: SessionReviewSummaryModalProps) {
  if (!open) return null;

  const activeEntries = entries.filter((e) => !e.dismissed);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Session review summary"
      dir="ltr"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-widest text-[#236B4E]">
              Recitation Review Summary · Page {pageNumber}
            </div>
            <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
              Session Recall &amp; Mistake Log
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close session summary"
            className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3 p-4 border-b border-[var(--border-hairline)]">
          <div className="p-2.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            <div className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
              Memory Recall
            </div>
            <div className="font-mono text-lg font-semibold text-[#236B4E] tabular-nums">
              {metrics.memoryRecallPct}%
            </div>
          </div>
          <div className="p-2.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            <div className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
              Ayahs Covered
            </div>
            <div className="font-mono text-lg font-semibold text-[var(--ink-primary)] tabular-nums">
              {ayahsCoveredCount}
            </div>
          </div>
          <div className="p-2.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            <div className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
              Mistakes Logged
            </div>
            <div className="font-mono text-lg font-semibold text-[#A8382B] tabular-nums">
              {metrics.activeMistakeCount}
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {activeEntries.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-[#236B4E] mx-auto" />
              <p className="text-sm font-medium text-[var(--ink-primary)]">
                No active mistakes logged in this session.
              </p>
            </div>
          ) : (
            activeEntries.map((entry) => (
              <div
                key={entry.id}
                className="p-3 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 font-mono">
                    <span className="px-1.5 py-0.5 rounded-[2px] bg-[#A8382B]/15 text-[#A8382B] text-[10px] uppercase font-semibold">
                      {entry.mistakeType}
                    </span>
                    <span className="text-[var(--ink-secondary)]">
                      {entry.surah}:{entry.ayah} · W{entry.wordIndex + 1}
                    </span>
                  </div>
                  <div className="flex items-center gap-2" dir="rtl" lang="ar">
                    <span className="font-quran text-base text-[#236B4E]">
                      {entry.expectedText}
                    </span>
                    <span className="text-[var(--ink-muted)] text-xs">←</span>
                    <span className="font-quran text-base text-[#A8382B]">
                      {entry.heardText}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!hasSelfAudio}
                    onClick={() => onHearMine(entry)}
                    className="px-2 py-1 rounded-[4px] border border-[var(--border-hairline)] text-[11px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                  >
                    <Mic className="w-3 h-3 text-[#B57C24]" />
                    <span>Hear Mine</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onHearQari(entry)}
                    className="px-2 py-1 rounded-[4px] border border-[var(--border-hairline)] text-[11px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Volume2 className="w-3 h-3 text-[#236B4E]" />
                    <span>Hear Qari</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onJumpToWord(entry);
                      onClose();
                    }}
                    className="px-2 py-1 rounded-[4px] border border-[var(--border-hairline)] text-[11px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Target className="w-3 h-3 text-[#236B4E]" />
                    <span>Jump to Word</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDismissMistake(entry.id)}
                    className="px-2 py-1 rounded-[4px] border border-[var(--border-hairline)] text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer ml-auto"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]">
          <button
            type="button"
            disabled={metrics.missedAyahKeys.length === 0}
            onClick={() => {
              onDrillMissedAyahs(metrics.missedAyahKeys);
              onClose();
            }}
            className="px-3.5 py-2 rounded-[4px] bg-[#236B4E] text-[#FAF8F2] font-mono text-xs uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Drill Missed Ayahs ({metrics.missedAyahKeys.length})</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-[4px] border border-[var(--border-hairline)] font-mono text-xs uppercase cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
