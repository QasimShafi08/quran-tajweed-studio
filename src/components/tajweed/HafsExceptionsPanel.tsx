'use client';

// ============================================================================
// components/tajweed/HafsExceptionsPanel.tsx — Interactive Hafs Exceptions
// & Basmalah Stage sourced from HAFS_TAJWEED_EXCEPTIONS + Multi-CDN Qari Audio
// ============================================================================

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronUp, Play, Square, ArrowRight } from 'lucide-react';
import {
  HAFS_TAJWEED_EXCEPTIONS,
  type TajweedExceptionCategory,
  type TajweedExceptionEntry,
} from '@/data/tajweedExceptions';
import { getAyahAudioCandidateUrls } from '@/lib/audio/qariAudioResolver';
import { playAudioUrlSync, stopSharedAudio } from '@/lib/audio/iosUnlock';
import { cn } from '@/lib/utils';

type FilterGroup = 'all' | 'basmalah' | 'sakt' | 'izhar_mutlaq' | 'riwayah' | 'alifat';

const FILTER_GROUPS: Array<{ id: FilterGroup; label: string }> = [
  { id: 'all', label: `All (${HAFS_TAJWEED_EXCEPTIONS.length})` },
  { id: 'basmalah', label: 'Basmalah (1:1 · 9:1 · 27:30)' },
  { id: 'sakt', label: 'Saktat (18:1 · 36:52 · 75:27 · 83:14)' },
  { id: 'izhar_mutlaq', label: 'Izhar Mutlaq & Muqattaat' },
  { id: 'riwayah', label: 'Imalah · Tashil · Ishmam · Naql' },
  { id: 'alifat', label: 'Al-Alifat as-Sab & Orthography' },
];

function matchesFilter(cat: TajweedExceptionCategory, group: FilterGroup): boolean {
  if (group === 'all') return true;
  if (group === 'basmalah') return cat === 'basmalah_exception';
  if (group === 'sakt') return cat === 'sakt_mandatory' || cat === 'sakt_optional';
  if (group === 'izhar_mutlaq') return cat === 'izhar_mutlaq' || cat === 'huruf_muqattaat_izhar';
  if (group === 'riwayah') {
    return (
      cat === 'imalah_kubra' ||
      cat === 'tashil' ||
      cat === 'ishmam' ||
      cat === 'naql' ||
      cat === 'idgham_mutajanisayn_mutaqaribayn'
    );
  }
  return (
    cat === 'al_alifat_as_sab' ||
    cat === 'sad_seen_orthography' ||
    cat === 'ra_exception' ||
    cat === 'madd_silah_exception' ||
    cat === 'word_nuance_hafs' ||
    cat === 'hamzat_wasl_double_hamzah'
  );
}

export function HafsExceptionsPanel({ defaultOpen = false }: { defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const [group, setGroup] = useState<FilterGroup>('all');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);

  const items = useMemo(
    () => HAFS_TAJWEED_EXCEPTIONS.filter((e) => matchesFilter(e.category, group)),
    [group]
  );

  const handleTogglePlay = (entry: TajweedExceptionEntry) => {
    setAudioError(null);
    if (playingId === entry.id) {
      stopSharedAudio();
      setPlayingId(null);
      return;
    }
    const loc = entry.locations[0] ?? { surah: 1, ayah: 1 };
    const urls = getAyahAudioCandidateUrls('Husary_128kbps', loc.surah, loc.ayah);
    setPlayingId(entry.id);
    playAudioUrlSync(urls[0], {
      fallbackUrls: urls.slice(1),
      onPlaying: () => setPlayingId(entry.id),
      onEnded: () => setPlayingId(null),
      onBlocked: () => {
        setPlayingId(null);
        setAudioError('Playback blocked by browser autoplay policy—tap Listen again.');
      },
      onError: () => {
        setPlayingId(null);
        setAudioError('Qari audio stream unavailable right now.');
      },
    });
  };

  return (
    <section
      className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px]"
      dir="ltr"
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-subtle)]/40 transition-colors"
      >
        <div>
          <div className="font-mono text-[10px] uppercase tracking-widest text-[var(--accent-brass)]">
            Hafs ’an ’Asim (Shatibiyyah) Stage
          </div>
          <h3 className="font-serif text-base font-semibold">
            Hafs Exceptions &amp; Basmalah Drill Stage ({HAFS_TAJWEED_EXCEPTIONS.length} Canonical Cases)
          </h3>
        </div>
        {open ? <ChevronUp className="w-4 h-4 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
      </button>

      {open && (
        <div className="p-5 border-t border-[var(--border-hairline)] space-y-4">
          {/* Category Filter Chips */}
          <div className="flex flex-wrap gap-1.5">
            {FILTER_GROUPS.map((fg) => (
              <button
                key={fg.id}
                type="button"
                onClick={() => setGroup(fg.id)}
                className={cn(
                  'px-2.5 py-1.5 border rounded-[3px] font-mono text-[11px] transition-colors',
                  group === fg.id
                    ? 'border-[#236B4E] bg-[#236B4E] text-[#FAF8F2]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                )}
              >
                {fg.label}
              </button>
            ))}
          </div>

          {audioError && <p className="text-xs text-[#A8382B]">{audioError}</p>}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {items.map((exc) => {
              const primaryLoc = exc.locations[0];
              const isPlaying = playingId === exc.id;
              return (
                <div
                  key={exc.id}
                  className="p-4 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-xs font-semibold">{exc.title}</h4>
                      {primaryLoc && (
                        <span className="font-mono text-[10px] text-[var(--ink-muted)] shrink-0 tabular-nums">
                          {primaryLoc.surah}:{primaryLoc.ayah}
                        </span>
                      )}
                    </div>

                    <div dir="rtl" className="font-quran text-xl text-[#B57C24] leading-relaxed">
                      {exc.arabicTarget}
                    </div>

                    <div className="space-y-1 text-xs text-[var(--ink-secondary)] leading-relaxed">
                      <p>
                        <strong className="text-[var(--ink-primary)]">Wasl:</strong> {exc.waslBehavior}
                      </p>
                      <p>
                        <strong className="text-[var(--ink-primary)]">Waqf:</strong> {exc.waqfBehavior}
                      </p>
                    </div>

                    <p className="text-xs text-[#236B4E] leading-relaxed">
                      {exc.scholarlyExplanation}
                    </p>
                  </div>

                  {primaryLoc && (
                    <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleTogglePlay(exc)}
                        className={cn(
                          'inline-flex items-center gap-1.5 px-2.5 py-1 border rounded-[3px] font-mono text-[10px] uppercase tracking-wider',
                          isPlaying
                            ? 'border-[#A8382B] bg-[#A8382B]/10 text-[#A8382B]'
                            : 'border-[#236B4E] text-[#236B4E] hover:bg-[#236B4E]/10'
                        )}
                      >
                        {isPlaying ? (
                          <>
                            <Square className="w-3 h-3 fill-current" />
                            <span>Stop Qari</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3 h-3 fill-current" />
                            <span>Hear Qari ({primaryLoc.surah}:{primaryLoc.ayah})</span>
                          </>
                        )}
                      </button>

                      <Link
                        href={`/surah/${primaryLoc.surah}?ayah=${primaryLoc.ayah}&mode=recite`}
                        className="inline-flex items-center gap-1 font-mono text-[10px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                      >
                        <span>Practice</span>
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
