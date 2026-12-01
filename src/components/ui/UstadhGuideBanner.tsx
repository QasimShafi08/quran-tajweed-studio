'use client';

// ============================================================================
// components/ui/UstadhGuideBanner.tsx — Collapsible 3-Step Ustadh's Guide
// ============================================================================

import React, { useEffect, useState } from 'react';
import { BookOpenCheck, ChevronDown, X } from 'lucide-react';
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
  storageKey,
  pillarLabel,
  steps,
  accent = 'emerald',
}: UstadhGuideBannerProps) {
  const fullKey = `quranlab_ustadh_guide_v1_${storageKey}`;
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(fullKey) === 'dismissed') {
        setDismissed(true);
      }
    } catch {
      // ignore storage errors
    }
  }, [fullKey]);

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(fullKey, 'dismissed');
    } catch {
      // ignore storage errors
    }
  };

  const handleReopen = () => {
    setDismissed(false);
    try {
      window.localStorage.removeItem(fullKey);
    } catch {
      // ignore storage errors
    }
  };

  if (dismissed) {
    return (
      <div className="flex justify-end" dir="ltr">
        <button
          type="button"
          onClick={handleReopen}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] font-mono text-[10px] uppercase tracking-wider text-[#635E56] dark:text-[#968E82] hover:text-[#181715] dark:hover:text-[#EDE8DE] rounded-[2px] cursor-pointer"
        >
          <BookOpenCheck className="w-3 h-3 text-[#236B4E] pointer-events-none" strokeWidth={1.5} />
          <span>Show Ustadh&apos;s Guide</span>
          <ChevronDown className="w-3 h-3 pointer-events-none" strokeWidth={1.5} />
        </button>
      </div>
    );
  }

  return (
    <section
      dir="ltr"
      aria-label={`Ustadh's Guide for ${pillarLabel}`}
      className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] rounded-[2px] overflow-hidden"
    >
      <div className="px-4 py-2.5 border-b border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <BookOpenCheck
            className={cn(
              'w-3.5 h-3.5 shrink-0 pointer-events-none',
              accent === 'ochre' ? 'text-[#B57C24]' : 'text-[#236B4E]'
            )}
            strokeWidth={1.5}
          />
          <span className="font-mono text-[10px] uppercase tracking-widest text-[#181715] dark:text-[#EDE8DE] truncate">
            Ustadh&apos;s Guide · {pillarLabel} (3-Step Walkthrough)
          </span>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss Ustadh's Guide"
          className="inline-flex items-center gap-1 px-2 py-0.5 border border-[#DCD6C8] dark:border-[#2B2824] font-mono text-[10px] uppercase text-[#635E56] dark:text-[#968E82] hover:text-[#181715] dark:hover:text-[#EDE8DE] rounded-[2px] cursor-pointer shrink-0"
        >
          <span>Hide</span>
          <X className="w-3 h-3 pointer-events-none" strokeWidth={1.5} />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#DCD6C8] dark:divide-[#2B2824]">
        {steps.map((step, idx) => (
          <div key={idx} className="px-4 py-3 space-y-1">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  'font-mono text-[10px] font-semibold tabular-nums px-1.5 py-0.5 border rounded-[2px]',
                  accent === 'ochre'
                    ? 'border-[#B57C24] text-[#B57C24]'
                    : 'border-[#236B4E] text-[#236B4E]'
                )}
              >
                STEP 0{idx + 1}
              </span>
              <span className="text-xs font-semibold text-[#181715] dark:text-[#EDE8DE]">
                {step.title}
              </span>
            </div>
            <p className="text-[11px] text-[#635E56] dark:text-[#968E82] leading-relaxed">
              {step.detail}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
