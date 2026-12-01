'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function BaselineRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/tajweed-test?mode=quick');
  }, [router]);

  return (
    <div
      dir="ltr"
      className="min-h-[100dvh] bg-[#F6F3EC] dark:bg-[#121110] text-[#181715] dark:text-[#EDE8DE] flex items-center justify-center p-6"
    >
      <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] p-6 max-w-md w-full space-y-3 rounded-[2px]">
        <div className="font-mono text-[10px] uppercase tracking-widest text-[#236B4E]">
          Unified Diagnostic
        </div>
        <h1 className="text-lg font-semibold">Redirecting to Tajweed Test…</h1>
        <p className="text-xs text-[#635E56] dark:text-[#968E82]">
          Baseline and Comprehensive Tajweed Diagnostics are now unified under Tajweed Test (Quick
          6-Stage Mode).
        </p>
        <Link
          href="/tajweed-test?mode=quick"
          className="inline-block px-3.5 py-2 bg-[#236B4E] text-[#F6F3EC] text-xs font-medium rounded-[2px]"
        >
          Open Quick Diagnostic →
        </Link>
      </div>
    </div>
  );
}
