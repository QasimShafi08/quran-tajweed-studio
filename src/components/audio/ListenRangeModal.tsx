'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Play, X } from 'lucide-react';
import { HIFZ_SURAH_CATALOG, resolveSurahMeta } from '@/lib/hifz/hifzReviewEngine';
import {
  clampRangeToValid,
  countAyahsInRange,
  SURAH_AYAH_COUNTS,
  type AyahRef,
  type PlaybackRateOption,
  type RepeatCountOption,
  type ShadowPauseMultiplier,
} from '@/lib/audio/rangePlayer';
import type { MushafPageData } from '@/lib/quran/mushafLoader';
import { cn } from '@/lib/utils';

const ITEM_HEIGHT_PX = 44;

function WheelColumn({
  items,
  selectedIndex,
  onSelectIndex,
  ariaLabel,
}: {
  items: Array<{ key: string | number; label: string }>;
  selectedIndex: number;
  onSelectIndex: (idx: number) => void;
  ariaLabel: string;
}) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const programmaticRef = useRef(false);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    programmaticRef.current = true;
    el.scrollTo({ top: selectedIndex * ITEM_HEIGHT_PX, behavior: 'smooth' });
    const t = setTimeout(() => {
      programmaticRef.current = false;
    }, 150);
    return () => clearTimeout(t);
  }, [selectedIndex, items.length]);

  const handleScroll = () => {
    if (programmaticRef.current) return;
    if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
    settleTimerRef.current = setTimeout(() => {
      const el = scrollRef.current;
      if (!el) return;
      const idx = Math.max(
        0,
        Math.min(items.length - 1, Math.round(el.scrollTop / ITEM_HEIGHT_PX))
      );
      if (idx !== selectedIndex) {
        onSelectIndex(idx);
      }
    }, 90);
  };

  return (
    <div className="relative h-[176px] overflow-hidden rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
      {/* Center Selection Highlight Band */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-1 top-[66px] h-[44px] rounded-[4px] border border-[#236B4E]/35 bg-[#236B4E]/10"
      />
      {/* Top & Bottom Edge Fade Mask */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-[var(--bg-canvas)] to-transparent z-10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[var(--bg-canvas)] to-transparent z-10"
      />

      <div
        ref={scrollRef}
        aria-label={ariaLabel}
        onScroll={handleScroll}
        className="h-full overflow-y-auto snap-y snap-mandatory scrollbar-thin"
      >
        <div className="h-[66px]" />
        {items.map((item, idx) => (
          <button
            key={item.key}
            type="button"
            onClick={() => onSelectIndex(idx)}
            className={cn(
              'w-full h-[44px] px-3 snap-center flex items-center justify-center text-xs transition-colors cursor-pointer truncate',
              idx === selectedIndex
                ? 'font-semibold text-[#236B4E]'
                : 'text-[var(--ink-secondary)]'
            )}
          >
            {item.label}
          </button>
        ))}
        <div className="h-[66px]" />
      </div>
    </div>
  );
}

export function ListenRangeModal({
  open,
  from,
  to,
  repeatCount,
  playbackRate,
  shadowPauseMultiplier = 0,
  activePageData,
  onChangeRange,
  onChangeRepeatCount,
  onChangePlaybackRate,
  onChangeShadowPauseMultiplier,
  onClose,
  onPlay,
}: {
  open: boolean;
  from: AyahRef;
  to: AyahRef;
  repeatCount: RepeatCountOption;
  playbackRate: PlaybackRateOption;
  shadowPauseMultiplier?: ShadowPauseMultiplier;
  activePageData?: MushafPageData | null;
  onChangeRange: (from: AyahRef, to: AyahRef) => void;
  onChangeRepeatCount: (val: RepeatCountOption) => void;
  onChangePlaybackRate: (val: PlaybackRateOption) => void;
  onChangeShadowPauseMultiplier?: (val: ShadowPauseMultiplier) => void;
  onClose: () => void;
  onPlay: (from: AyahRef, to: AyahRef) => void;
}) {
  const [expandedRow, setExpandedRow] = useState<'from' | 'to' | null>('from');

  const surahItems = useMemo(
    () => HIFZ_SURAH_CATALOG.map((s) => ({ key: s.number, label: `${s.number}. ${s.englishName}` })),
    []
  );

  const fromAyahItems = useMemo(() => {
    const count = SURAH_AYAH_COUNTS[from.surah - 1] ?? 7;
    return Array.from({ length: count }, (_, i) => ({
      key: i + 1,
      label: `Ayah ${i + 1}`,
    }));
  }, [from.surah]);

  const toAyahItems = useMemo(() => {
    const count = SURAH_AYAH_COUNTS[to.surah - 1] ?? 7;
    return Array.from({ length: count }, (_, i) => ({
      key: i + 1,
      label: `Ayah ${i + 1}`,
    }));
  }, [to.surah]);

  if (!open) return null;

  const fromMeta = resolveSurahMeta(from.surah);
  const toMeta = resolveSurahMeta(to.surah);
  const totalAyahs = countAyahsInRange(from, to);

  const updateFrom = (nextFrom: AyahRef) => {
    const clamped = clampRangeToValid(nextFrom, to);
    onChangeRange(clamped.from, clamped.to);
  };

  const updateTo = (nextTo: AyahRef) => {
    const clamped = clampRangeToValid(from, nextTo);
    onChangeRange(clamped.from, clamped.to);
  };

  const handleWholeSurah = () => {
    const maxAyah = SURAH_AYAH_COUNTS[from.surah - 1] ?? 7;
    onChangeRange({ surah: from.surah, ayah: 1 }, { surah: from.surah, ayah: maxAyah });
  };

  const handleThisPage = () => {
    if (!activePageData || activePageData.ayahs.length === 0) return;
    const first = activePageData.ayahs[0];
    const last = activePageData.ayahs[activePageData.ayahs.length - 1];
    onChangeRange(
      { surah: first.surahNumber, ayah: first.ayahNumber },
      { surah: last.surahNumber, ayah: last.ayahNumber }
    );
  };

  return (
    <div
      dir="ltr"
      role="dialog"
      aria-modal="true"
      aria-label="Listen Range Settings"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"
    >
      <div className="w-full max-w-lg rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-5 shadow-xl space-y-4 max-h-[90dvh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--ink-primary)]">Listen to Qari</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Listen Modal"
            className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* From Row */}
        <div className="border border-[var(--border-hairline)] rounded-[6px] overflow-hidden">
          <button
            type="button"
            onClick={() => setExpandedRow(expandedRow === 'from' ? null : 'from')}
            className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs bg-[var(--bg-canvas)] cursor-pointer"
          >
            <span className="font-medium text-[var(--ink-secondary)]">From</span>
            <span className="font-semibold text-[var(--ink-primary)] inline-flex items-center gap-2">
              <span>
                {fromMeta.englishName} · {from.surah}:{from.ayah}
              </span>
              {expandedRow === 'from' ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </span>
          </button>
          {expandedRow === 'from' && (
            <div className="p-3 grid grid-cols-2 gap-2.5">
              <WheelColumn
                ariaLabel="From Surah"
                items={surahItems}
                selectedIndex={from.surah - 1}
                onSelectIndex={(idx) => updateFrom({ surah: idx + 1, ayah: 1 })}
              />
              <WheelColumn
                ariaLabel="From Ayah"
                items={fromAyahItems}
                selectedIndex={from.ayah - 1}
                onSelectIndex={(idx) => updateFrom({ surah: from.surah, ayah: idx + 1 })}
              />
            </div>
          )}
        </div>

        {/* To Row */}
        <div className="border border-[var(--border-hairline)] rounded-[6px] overflow-hidden">
          <button
            type="button"
            onClick={() => setExpandedRow(expandedRow === 'to' ? null : 'to')}
            className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs bg-[var(--bg-canvas)] cursor-pointer"
          >
            <span className="font-medium text-[var(--ink-secondary)]">To</span>
            <span className="font-semibold text-[var(--ink-primary)] inline-flex items-center gap-2">
              <span>
                {toMeta.englishName} · {to.surah}:{to.ayah}
              </span>
              {expandedRow === 'to' ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </span>
          </button>
          {expandedRow === 'to' && (
            <div className="p-3 grid grid-cols-2 gap-2.5">
              <WheelColumn
                ariaLabel="To Surah"
                items={surahItems}
                selectedIndex={to.surah - 1}
                onSelectIndex={(idx) => {
                  const s = idx + 1;
                  const maxAyah = SURAH_AYAH_COUNTS[s - 1] ?? 7;
                  updateTo({ surah: s, ayah: maxAyah });
                }}
              />
              <WheelColumn
                ariaLabel="To Ayah"
                items={toAyahItems}
                selectedIndex={to.ayah - 1}
                onSelectIndex={(idx) => updateTo({ surah: to.surah, ayah: idx + 1 })}
              />
            </div>
          )}
        </div>

        {/* Quick Range Presets */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleWholeSurah}
            className="px-3 py-1.5 rounded-full border border-[var(--border-hairline)] text-xs hover:border-[#236B4E] cursor-pointer"
          >
            Whole surah
          </button>
          {activePageData && activePageData.ayahs.length > 0 && (
            <button
              type="button"
              onClick={handleThisPage}
              className="px-3 py-1.5 rounded-full border border-[var(--border-hairline)] text-xs hover:border-[#236B4E] cursor-pointer"
            >
              This page
            </button>
          )}
        </div>

        {/* Repeat & Playback Speed Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="space-y-1.5">
            <span className="text-[var(--ink-secondary)] font-medium block">
              Repeat each ayah
            </span>
            <div className="inline-flex rounded-[4px] border border-[var(--border-hairline)] overflow-hidden">
              {([1, 2, 3] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => onChangeRepeatCount(r)}
                  className={cn(
                    'px-3 py-1.5 cursor-pointer',
                    repeatCount === r
                      ? 'bg-[#236B4E] text-[#FAF8F2] font-semibold'
                      : 'bg-[var(--bg-canvas)] text-[var(--ink-secondary)]'
                  )}
                >
                  {r}&times;
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-[var(--ink-secondary)] font-medium block">Playback speed</span>
            <div className="inline-flex rounded-[4px] border border-[var(--border-hairline)] overflow-hidden">
              {([0.5, 0.75, 1, 1.25, 1.5] as const).map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => onChangePlaybackRate(rate)}
                  className={cn(
                    'px-2 py-1.5 cursor-pointer',
                    playbackRate === rate
                      ? 'bg-[#236B4E] text-[#FAF8F2] font-semibold'
                      : 'bg-[var(--bg-canvas)] text-[var(--ink-secondary)]'
                  )}
                >
                  {rate}&times;
                </button>
              ))}
            </div>
          </div>

          {onChangeShadowPauseMultiplier && (
            <div className="space-y-1.5">
              <span className="text-[var(--ink-secondary)] font-medium block">
                Echo
              </span>
              <div className="inline-flex rounded-[4px] border border-[var(--border-hairline)] overflow-hidden">
                {(
                  [
                    { val: 0, label: 'Off' },
                    { val: 1, label: '1x' },
                    { val: 1.5, label: '1.5x' },
                  ] as const
                ).map(({ val, label }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => onChangeShadowPauseMultiplier(val)}
                    className={cn(
                      'px-2.5 py-1.5 cursor-pointer',
                      shadowPauseMultiplier === val
                        ? 'bg-[#236B4E] text-[#FAF8F2] font-semibold'
                        : 'bg-[var(--bg-canvas)] text-[var(--ink-secondary)]'
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Live Summary */}
        <p className="text-xs text-[var(--ink-secondary)] bg-[var(--bg-canvas)] p-3 rounded-[6px] border border-[var(--border-hairline)]">
          Starts at <strong>{fromMeta.englishName} · {from.surah}:{from.ayah}</strong> and ends at{' '}
          <strong>{toMeta.englishName} · {to.surah}:{to.ayah}</strong>. {totalAyahs} ayah
          {totalAyahs === 1 ? '' : 's'}, each played {repeatCount} time
          {repeatCount === 1 ? '' : 's'} at {playbackRate}&times; speed.
        </p>

        {/* Actions */}
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-[4px] text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onPlay(from, to)}
            className="px-5 py-2 rounded-[4px] bg-[#236B4E] text-[#FAF8F2] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Play</span>
          </button>
        </div>
      </div>
    </div>
  );
}
