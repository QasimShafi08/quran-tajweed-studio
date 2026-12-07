'use client';

import React, { useEffect, useState } from 'react';
import { ArrowRightLeft } from 'lucide-react';
import { resolveSurahMeta } from '../../lib/hifz/hifzReviewEngine';
import type { QuranMatch } from '../../lib/quran/quranIndex';

export function SurahSwitchModal({
  match,
  onConfirm,
  onStay,
}: {
  match: QuranMatch | null;
  onConfirm: (match: QuranMatch) => void;
  onStay: (match: QuranMatch) => void;
}) {
  const [secondsLeft, setSecondsLeft] = useState(4);

  useEffect(() => {
    if (!match) return;
    setSecondsLeft(4);
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          onConfirm(match);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [match, onConfirm]);

  if (!match) return null;

  const meta = resolveSurahMeta(match.ref.surah);

  return (
    <div
      dir="ltr"
      role="dialog"
      aria-modal="true"
      aria-label={`Switch to ${meta.englishName}?`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"
    >
      <div className="w-full max-w-sm rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-5 shadow-xl space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
          <ArrowRightLeft className="w-4 h-4 text-[#236B4E]" />
          <span>Switch to {meta.englishName}?</span>
        </div>

        <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
          It sounds like you started reciting <strong>{meta.englishName}</strong>{' '}
          {match.ref.surah}:{match.ref.ayah} (page {match.ref.page}).
        </p>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => onStay(match)}
            className="px-3.5 py-2 rounded-[4px] border border-[var(--border-hairline)] text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            Stay here
          </button>
          <button
            type="button"
            onClick={() => onConfirm(match)}
            className="px-4 py-2 rounded-[4px] bg-[#236B4E] text-[#FAF8F2] text-xs font-medium cursor-pointer"
          >
            Switch ({secondsLeft})
          </button>
        </div>
      </div>
    </div>
  );
}
