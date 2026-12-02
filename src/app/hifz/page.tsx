'use client';

import React from 'react';
import { HifzBlindReviewStudio } from '@/components/hifz/HifzBlindReviewStudio';

export default function HifzPage() {
  return (
    <div dir="ltr" className="min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--ink-primary)] pb-24">
      <div className="max-w-5xl mx-auto px-4 sm:px-8 py-6 space-y-6">
        <header className="border-b border-[var(--border-hairline)] pb-4 space-y-1">
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--accent-brass)] font-semibold">
            Memorization Studio &middot; Pure Recall Mode
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold">
            Hifz Blind Review
          </h1>
          <p className="text-xs text-[var(--ink-secondary)]">
            Focused memorization recall tracking word sequence, skips, and letter swaps without
            minor Tajweed acoustic interruptions.
          </p>
        </header>

        <HifzBlindReviewStudio />
      </div>
    </div>
  );
}
