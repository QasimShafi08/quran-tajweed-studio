'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { Home, RotateCcw } from 'lucide-react';

export default function GlobalErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Global error boundary caught:', error);
  }, [error]);

  return (
    <html lang="en" dir="ltr">
      <body className="min-h-[100dvh] bg-[#F4F0E6] text-[#181715] flex items-center justify-center px-4 py-12 font-sans antialiased">
        <div className="w-full max-w-lg border border-[#DCD6C8] bg-[#FAF8F2] rounded-[6px] p-6 sm:p-8 space-y-5">
          <div className="space-y-1.5">
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#A8382B]">
              Itqan Global Recovery
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold">
              Application Interrupted
            </h1>
            <p className="text-sm text-[#555049] leading-relaxed">
              An unexpected error occurred at the root layout. Your local progress and study data
              remain preserved.
            </p>
          </div>

          {error?.message && (
            <div className="border border-[#DCD6C8] bg-[#F4F0E6] rounded-[4px] p-3 font-mono text-[11px] text-[#555049] break-words">
              {error.message}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => reset()}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#236B4E] text-[#FAF8F2] font-mono text-xs uppercase tracking-wider font-semibold rounded-[4px] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Reload App</span>
            </button>

            <Link
              href="/"
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] border border-[#DCD6C8] bg-[#FFFFFF] text-[#181715] font-mono text-xs uppercase tracking-wider rounded-[4px]"
            >
              <Home className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Return Home</span>
            </Link>
          </div>
        </div>
      </body>
    </html>
  );
}
