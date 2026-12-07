'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { Home, RotateCcw } from 'lucide-react';

export default function AppErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('App error boundary caught:', error);
  }, [error]);

  return (
    <div
      dir="ltr"
      className="min-h-[calc(100dvh-48px)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] flex items-center justify-center px-4 py-12"
    >
      <div className="w-full max-w-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[6px] p-6 sm:p-8 space-y-5">
        <div className="space-y-1.5">
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#A8382B]">
            Itqan Recovery Notice
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-[-0.02em]">
            Something Interrupted This View
          </h1>
          <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
            An unexpected client error occurred. Your recitation history, Khatmah plan, and
            study notes remain safely stored locally on your device.
          </p>
        </div>

        {error?.message && (
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] p-3 font-mono text-[11px] text-[var(--ink-secondary)] break-words">
            {error.message}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#236B4E] text-[#FAF8F2] font-mono text-xs uppercase tracking-wider font-semibold rounded-[4px] hover:opacity-90 transition-opacity cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Try Again</span>
          </button>

          <Link
            href="/"
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] font-mono text-xs uppercase tracking-wider rounded-[4px] hover:border-[var(--accent-brass)] transition-colors"
          >
            <Home className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Return Home</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
