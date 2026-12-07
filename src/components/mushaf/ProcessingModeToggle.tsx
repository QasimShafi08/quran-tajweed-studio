'use client';

import React, { useState } from 'react';
import { Cloud, HelpCircle, ShieldCheck } from 'lucide-react';
import { getProcessingStatusBadge } from '../../lib/api/serverComputeClient';
import type { ComputeLocationMode } from '../../lib/stores/engineSettingsStore';
import { cn } from '../../lib/utils';

export interface ProcessingModeToggleProps {
  computeLocationMode: ComputeLocationMode;
  serverFallbackActive: boolean;
  onChangeMode: (mode: ComputeLocationMode) => void;
  defaultHelpOpen?: boolean;
}

export function ProcessingModeToggle({
  computeLocationMode,
  serverFallbackActive,
  onChangeMode,
  defaultHelpOpen = false,
}: ProcessingModeToggleProps) {
  const [helpOpen, setHelpOpen] = useState(defaultHelpOpen);
  const badge = getProcessingStatusBadge(computeLocationMode, serverFallbackActive);
  const isOnDevice = computeLocationMode === 'browser_only';

  return (
    <div
      dir="ltr"
      className="w-full pt-2 mt-1 border-t border-[var(--border-hairline)] space-y-2 text-xs font-mono"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)] font-semibold">
            Processing
          </span>

          <div
            role="group"
            aria-label="Processing mode"
            className="inline-flex rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden"
          >
            <button
              type="button"
              onClick={() => onChangeMode('browser_only')}
              aria-pressed={isOnDevice}
              title="100% private in your browser. Audio never leaves your device and works offline."
              className={cn(
                'px-2.5 py-1 inline-flex items-center gap-1.5 cursor-pointer transition-colors',
                isOnDevice
                  ? 'bg-[#236B4E] text-[#FAF8F2]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              )}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>On-Device</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeMode('server_connected')}
              aria-pressed={!isOnDevice}
              title="Connects to the server for deeper AI Tajweed and pronunciation analysis."
              className={cn(
                'px-2.5 py-1 inline-flex items-center gap-1.5 cursor-pointer transition-colors',
                !isOnDevice
                  ? 'bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              )}
            >
              <Cloud className="w-3.5 h-3.5" />
              <span>Server Boost</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setHelpOpen((prev) => !prev)}
            aria-expanded={helpOpen}
            aria-label="Explain processing modes"
            className="p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[10px]',
              badge.tone === 'amber'
                ? 'border-[#D97706]/50 bg-[#D97706]/10 text-[#B45309] dark:text-[#FBBF24]'
                : 'border-[#236B4E]/40 bg-[#236B4E]/10 text-[#236B4E]'
            )}
          >
            <span
              className={cn(
                'w-1.5 h-1.5 rounded-full',
                badge.tone === 'amber' ? 'bg-[#D97706]' : 'bg-[#236B4E]'
              )}
            />
            <span>{badge.label}</span>
          </span>
        </div>
      </div>

      <p className="font-sans text-[11px] text-[var(--ink-secondary)]">
        {isOnDevice
          ? '100% private in your browser. Audio never leaves your device and works offline.'
          : 'Connects to the server for deeper AI Tajweed and pronunciation analysis.'}
      </p>

      {helpOpen && (
        <p className="font-sans text-[11px] p-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]">
          Use On-Device for complete audio privacy, travel, or instant offline practice. Use Server
          Boost on Wi-Fi for deeper acoustic Tajweed and vowel grading.
        </p>
      )}
    </div>
  );
}
