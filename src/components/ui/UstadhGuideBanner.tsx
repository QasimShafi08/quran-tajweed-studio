'use client';

// ============================================================================
// components/ui/UstadhGuideBanner.tsx — Compact "? Guide" + Slide-Over Help Sheet
// ============================================================================

import React, { useEffect, useState } from 'react';
import { HelpCircle, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface UstadhGuideStep {
  title: string;
  detail: string;
}

export interface UstadhGuideBannerProps {
  storageKey: string;
  pillarLabel: string;
  steps: [UstadhGuideStep, UstadhGuideStep, UstadhGuideStep];
  accent?: 'emerald' | 'ochre';
}

export function UstadhGuideBanner({
  pillarLabel,
  steps,
  accent = 'emerald',
}: UstadhGuideBannerProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <div className="flex justify-end" dir="ltr">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={`Open ${pillarLabel} Guide`}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] font-mono text-[11px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--accent-brass)] rounded-[4px] transition-colors"
        >
          <HelpCircle
            className={cn(
              'w-3.5 h-3.5 pointer-events-none',
              accent === 'ochre' ? 'text-[#B57C24]' : 'text-[#236B4E]'
            )}
            strokeWidth={1.6}
          />
          <span>? Guide</span>
        </button>
      </div>

      {open && (
        <div
          dir="ltr"
          role="dialog"
          aria-modal="true"
          aria-label={`${pillarLabel} Guide`}
          className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end"
        >
          <div
            className="fixed inset-0 bg-[#161513]/60"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-full md:max-w-sm max-h-[82dvh] md:max-h-full md:h-full bg-[var(--bg-canvas)] border-t md:border-t-0 md:border-l border-[var(--border-hairline)] rounded-t-[6px] md:rounded-none flex flex-col text-[var(--ink-primary)] pb-[env(safe-area-inset-bottom)]">
            <div className="px-5 py-4 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] flex items-center justify-between gap-2">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-widest text-[var(--accent-brass)]">
                  Walkthrough Guide
                </div>
                <h2 className="font-serif text-lg font-semibold">{pillarLabel}</h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close Guide"
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {steps.map((step, idx) => (
                <div
                  key={idx}
                  className="p-4 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] space-y-1.5"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        'font-mono text-[10px] font-semibold tabular-nums px-1.5 py-0.5 border rounded-[3px]',
                        accent === 'ochre'
                          ? 'border-[#B57C24]/60 text-[#B57C24]'
                          : 'border-[#236B4E]/60 text-[#236B4E]'
                      )}
                    >
                      0{idx + 1}
                    </span>
                    <h3 className="text-sm font-semibold">{step.title}</h3>
                  </div>
                  <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">{step.detail}</p>
                </div>
              ))}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
