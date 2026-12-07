'use client';

import React, { useState } from 'react';
import { ArrowRight, Check, CheckCircle2, Copy } from 'lucide-react';
import type { MaqamAnalysisResult } from '@/lib/audio/maqamPitch';
import type { PaceMetrics } from '@/lib/audio/pace';
import {
  buildSimpleSessionSummary,
  exportSimpleSessionSnapshot,
} from '@/lib/audio/simpleSessionSummary';
import { useBetaModeStore } from '@/lib/beta/betaModeStore';

export interface SimpleSessionSummaryCardsProps {
  surah: number;
  fromAyah: number;
  toAyah: number;
  mistakesCount: number;
  paceMetrics: PaceMetrics | null;
  maqamResult: MaqamAnalysisResult | null;
  takeCompleteSuccess: boolean;
  hasCoachingTip: boolean;
  onSwitchToStudio: () => void;
}

export function SimpleSessionSummaryCards({
  surah,
  fromAyah,
  toAyah,
  mistakesCount,
  paceMetrics,
  maqamResult,
  takeCompleteSuccess,
  hasCoachingTip,
  onSwitchToStudio,
}: SimpleSessionSummaryCardsProps) {
  const betaUnlocked = useBetaModeStore((s) => s.unlocked);
  const [copiedSnapshot, setCopiedSnapshot] = useState(false);

  const handleCopySessionSnapshot = () => {
    const summary = buildSimpleSessionSummary({
      surah,
      fromAyah,
      toAyah,
      mistakesCount,
      paceMetrics,
      maqamResult,
    });
    const report = exportSimpleSessionSnapshot(summary, {
      format: 'md',
      action: 'copy',
    });
    navigator.clipboard?.writeText(report.markdownReport).then(() => {
      setCopiedSnapshot(true);
      setTimeout(() => setCopiedSnapshot(false), 2000);
    });
  };

  return (
    <>
      {paceMetrics && (
        <div
          dir="ltr"
          className="p-3.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[6px] flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <span className="font-medium text-[var(--ink-primary)]">
            Pause-Free Pace: <strong>{paceMetrics.score}%</strong> ({paceMetrics.status})
          </span>
          <span className="text-[var(--ink-secondary)]">
            Your speaking: {paceMetrics.userSpeakingSec}s · Qari reference:{' '}
            {paceMetrics.reciterSpeakingSec}s
          </span>
        </div>
      )}

      {maqamResult && maqamResult.status === 'ok' && (
        <div
          dir="ltr"
          className="p-3.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[6px] space-y-1 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium text-[var(--ink-primary)]">
              Maqam Detected: <strong>{maqamResult.best.maqam}</strong> (Tonic{' '}
              {maqamResult.best.tonicLabel})
            </span>
            <span className="font-mono text-[#236B4E]">
              {maqamResult.best.accuracyPct}% fit · {maqamResult.best.avgDeviationCents}&cent; avg
              dev
            </span>
          </div>
          <p className="text-[11px] text-[var(--ink-muted)]">
            Based on {maqamResult.voicedSeconds}s of voice and {maqamResult.heldNotes} held notes;
            random pitches score ~40&ndash;50%.
          </p>
        </div>
      )}

      {takeCompleteSuccess && !hasCoachingTip && (
        <div
          dir="ltr"
          className="p-4 border border-[#236B4E]/40 bg-[#236B4E]/10 rounded-[6px] flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 text-sm font-medium text-[#236B4E]">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Mashallah — clean recitation with zero slips detected!</span>
          </div>
          <div className="flex items-center gap-3">
            {betaUnlocked && (
              <button
                type="button"
                onClick={handleCopySessionSnapshot}
                className="text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedSnapshot ? (
                  <Check className="w-3.5 h-3.5 text-[#236B4E]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedSnapshot ? 'Snapshot Copied' : 'Copy Beta Snapshot'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onSwitchToStudio}
              className="text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] inline-flex items-center gap-1 cursor-pointer"
            >
              <span>See detailed breakdown in Studio mode</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
