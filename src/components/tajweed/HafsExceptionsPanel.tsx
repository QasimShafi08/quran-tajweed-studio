'use client';

// ============================================================================
// components/tajweed/HafsExceptionsPanel.tsx — Collapsible Shatibiyyah
// Basmalah & Hafs 'an 'Asim Exceptions Reference Panel
// ============================================================================

import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  BASMALAH_RULES_AND_EXCEPTIONS,
  HAFS_TAJWEED_EXCEPTIONS,
} from '@/data/tajweedExceptions';

export function HafsExceptionsPanel({ defaultOpen = false }: { defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px]" dir="ltr">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-subtle)]/40 transition-colors"
      >
        <div>
          <div className="font-mono text-[10px] uppercase tracking-widest text-[var(--accent-brass)]">
            Hafs ’an ’Asim (Shatibiyyah) Guardrails
          </div>
          <h3 className="font-serif text-base font-semibold">
            Basmalah Rules &amp; Classical Exceptions Reference ({BASMALAH_RULES_AND_EXCEPTIONS.length + HAFS_TAJWEED_EXCEPTIONS.length} Rules)
          </h3>
        </div>
        {open ? <ChevronUp className="w-4 h-4 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
      </button>

      {open && (
        <div className="p-5 border-t border-[var(--border-hairline)] space-y-6">
          {/* Basmalah Rules */}
          <div className="space-y-3">
            <div className="font-mono text-[10px] uppercase tracking-widest text-[#236B4E]">
              Part 1 · Classical Basmalah &amp; Inter-Surah Rules
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {BASMALAH_RULES_AND_EXCEPTIONS.map((b) => (
                <div
                  key={b.id}
                  className="p-4 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-xs font-semibold">{b.title}</h4>
                    <span dir="rtl" className="font-arabic text-sm text-[#236B4E] shrink-0">
                      {b.arabicTitle}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">{b.summary}</p>
                  {b.validPatterns && (
                    <ul className="space-y-1 text-[11px] text-[#236B4E] list-disc pl-4">
                      {b.validPatterns.map((pat, i) => (
                        <li key={i}>{pat}</li>
                      ))}
                    </ul>
                  )}
                  {b.forbiddenPattern && (
                    <p className="text-[11px] text-[#A8382B]">{b.forbiddenPattern}</p>
                  )}
                  {b.microAuditChecks && (
                    <ul className="space-y-1 text-[11px] text-[var(--ink-secondary)] list-disc pl-4">
                      {b.microAuditChecks.map((chk, i) => (
                        <li key={i}>{chk}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Word-Level Exceptions */}
          <div className="space-y-3">
            <div className="font-mono text-[10px] uppercase tracking-widest text-[#B57C24]">
              Part 2 · Shatibiyyah Phonetic &amp; Orthographic Exceptions
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {HAFS_TAJWEED_EXCEPTIONS.map((exc) => (
                <div
                  key={exc.id}
                  className="p-4 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-xs font-semibold">{exc.title}</h4>
                    <span className="font-mono text-[10px] text-[var(--ink-muted)] shrink-0">
                      {exc.reference}
                    </span>
                  </div>
                  <div dir="rtl" className="font-quran text-lg text-[#B57C24]">
                    {exc.displayArabic}
                  </div>
                  <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                    {exc.riwayahRule}
                  </p>
                  <p className="font-mono text-[10px] text-[#236B4E]">
                    {exc.falsePositiveGuard}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
