'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { MaqamTeacherStudio } from '@/components/voice/MaqamTeacherStudio';

export default function MaqamPage() {
  return (
    <div dir="ltr" className="min-h-screen bg-[var(--bg-canvas)] text-[var(--ink-primary)] pb-20">
      <div className="max-w-5xl mx-auto px-4 sm:px-8 pt-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-widest text-[var(--accent-brass)]">
              A Cappella Qari Melody &amp; Pitch Studio
            </div>
            <h1 className="font-serif text-2xl font-semibold">8 Classical Maqamat Teacher</h1>
          </div>
          <Link
            href="/training-ground?tab=maqam-teacher"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] font-mono text-[11px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Open in Training Ground</span>
          </Link>
        </div>

        <MaqamTeacherStudio />
      </div>
    </div>
  );
}
