'use client';

import React, { useEffect, useState } from 'react';
import { Bookmark, Compass, X } from 'lucide-react';
import {
  clampMadaniPage,
  getHizbForMadaniPage,
  getJuzForMadaniPage,
  TOTAL_MADANI_PAGES,
} from '../../lib/study/khatmahPlanner';
import { useMushafStudyStore } from '../../lib/stores/mushafStudyStore';

export interface PageNavigatorDrawerProps {
  open: boolean;
  currentPage: number;
  currentSurahName?: string;
  onSelectPage: (page: number) => void;
  onClose: () => void;
}

export function PageNavigatorDrawer({
  open,
  currentPage,
  currentSurahName,
  onSelectPage,
  onClose,
}: PageNavigatorDrawerProps) {
  const [scrubPage, setScrubPage] = useState(() => clampMadaniPage(currentPage));
  const bookmarks = useMushafStudyStore((s) => s.bookmarks);
  const notes = useMushafStudyStore((s) => s.notes);

  useEffect(() => {
    setScrubPage(clampMadaniPage(currentPage));
  }, [currentPage, open]);

  if (!open) return null;

  const juz = getJuzForMadaniPage(scrubPage);
  const hizb = getHizbForMadaniPage(scrubPage);
  const bookmarkKeys = Object.keys(bookmarks).filter((k) => bookmarks[k]);
  const noteKeys = Object.keys(notes).filter((k) => (notes[k] ?? '').trim().length > 0);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-label="604-Page Mushaf Navigator"
        dir="ltr"
        className="w-full max-w-sm h-full bg-[var(--bg-elevated)] border-l border-[var(--border-hairline)] p-5 flex flex-col justify-between gap-4 overflow-y-auto text-xs"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
            <div className="flex items-center gap-2 font-semibold text-sm text-[var(--ink-primary)]">
              <Compass className="w-4 h-4 text-[#236B4E]" />
              <span>Mushaf Navigator</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close navigator"
              className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Saved Bookmarks & Notes */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-[var(--ink-muted)] font-semibold">
              <Bookmark className="w-3.5 h-3.5 text-[#B57C24]" />
              <span>Bookmarks ({bookmarkKeys.length}) &amp; Notes ({noteKeys.length})</span>
            </div>
            {bookmarkKeys.length === 0 && noteKeys.length === 0 ? (
              <p className="text-[var(--ink-muted)] text-[11px]">
                Tap any ayah number while reading to bookmark or add a study note.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-56 overflow-y-auto">
                {Array.from(new Set([...bookmarkKeys, ...noteKeys])).map((key) => (
                  <div
                    key={key}
                    className="p-2.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-1"
                  >
                    <div className="flex items-center justify-between font-mono text-[11px]">
                      <span className="font-semibold text-[#236B4E]">Ayah {key}</span>
                      {bookmarks[key] && (
                        <span className="text-[#B57C24] text-[10px]">Bookmarked</span>
                      )}
                    </div>
                    {notes[key] && (
                      <p className="text-[11px] text-[var(--ink-secondary)] line-clamp-2">
                        {notes[key]}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Bottom 1..604 Range Scrubber */}
        <div className="p-3.5 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-3">
          <div className="flex items-center justify-between font-mono text-[11px]">
            <span className="text-[#236B4E] font-semibold">
              Juz {juz} &middot; Hizb {hizb}
            </span>
            <span className="text-[var(--ink-secondary)]">
              {currentSurahName ? `${currentSurahName} · ` : ''}Page {scrubPage} / {TOTAL_MADANI_PAGES}
            </span>
          </div>

          <input
            type="range"
            aria-label="Scrub Mushaf page 1 to 604"
            min={1}
            max={TOTAL_MADANI_PAGES}
            value={scrubPage}
            onChange={(e) => setScrubPage(clampMadaniPage(Number(e.target.value)))}
            className="w-full accent-[#236B4E] cursor-pointer"
          />

          <button
            type="button"
            onClick={() => {
              onSelectPage(scrubPage);
              onClose();
            }}
            className="w-full py-2 rounded-[4px] bg-[#236B4E] text-[#FAF8F2] font-medium cursor-pointer"
          >
            Jump to Page {scrubPage}
          </button>
        </div>
      </div>
    </div>
  );
}
