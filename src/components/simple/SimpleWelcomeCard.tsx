'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, X } from 'lucide-react';
import { APP_ARABIC_NAME, APP_NAME } from '@/config/brand';

const WELCOME_DISMISSED_KEY = 'qts_simple_onboarding_dismissed';

export function SimpleWelcomeCard() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(WELCOME_DISMISSED_KEY) !== '1') {
        setVisible(true);
      }
    } catch {
      setVisible(true);
    }
  }, []);

  if (!visible) return null;

  const handleDismiss = () => {
    setVisible(false);
    try {
      localStorage.setItem(WELCOME_DISMISSED_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  return (
    <div
      dir="ltr"
      className="p-4 border border-[#236B4E]/25 bg-[#236B4E]/5 rounded-[8px] flex items-start justify-between gap-4"
    >
      <div className="space-y-1.5">
        <p className="text-xs sm:text-sm font-medium text-[var(--ink-primary)]">
          Welcome to {APP_NAME} ({APP_ARABIC_NAME}) — your calm space for daily Quran recitation.
        </p>
        <p className="text-xs text-[var(--ink-secondary)]">
          Pick a Surah above, tap <strong>Start Reciting</strong>, and get gentle, real-time
          pronunciation guidance as you read.
        </p>
        <Link
          href="/about"
          className="inline-flex items-center gap-1 text-xs font-medium text-[#236B4E] hover:underline pt-0.5"
        >
          <span>What is Itqan? Read our mission</span>
          <ArrowRight className="w-3 h-3" />
        </Link>
      </div>

      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dismiss welcome message"
        className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer shrink-0"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
