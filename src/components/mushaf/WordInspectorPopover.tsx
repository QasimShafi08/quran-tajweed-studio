'use client';

// ============================================================================
// components/mushaf/WordInspectorPopover.tsx — Tajweed & Morphological X-Ray
// ============================================================================

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { DetectedTajweedRule } from '@/lib/tajweedRules';
import { TAJWEED_FAMILY_COLORS } from '@/lib/tajweedRules';
import {
  analyzeWordMorphologyOffline,
  lookupWordMorphology,
  type WordMorphologyAnalysis,
} from '@/lib/arabic/morphologyService';

export interface WordInspectorPopoverProps {
  arabicWord: string;
  surahNumber: number;
  ayahNumber: number;
  wordIndex: number;
  rules: DetectedTajweedRule[];
  initialSelectedRule?: DetectedTajweedRule | null;
  transliteration?: string;
  translation?: string;
  canReplaySlice?: boolean;
  onReplaySlice?: () => void;
  onInspectMakhraj?: () => void;
  positionClassName?: string;
}

export const WordInspectorPopover: React.FC<WordInspectorPopoverProps> = ({
  arabicWord,
  surahNumber,
  ayahNumber,
  wordIndex,
  rules,
  initialSelectedRule,
  transliteration,
  translation,
  canReplaySlice = false,
  onReplaySlice,
  onInspectMakhraj,
  positionClassName = 'bottom-full mb-2',
}) => {
  const [tab, setTab] = useState<'tajweed' | 'root'>(
    rules.length > 0 ? 'tajweed' : 'root'
  );
  const [selectedRule, setSelectedRule] = useState<DetectedTajweedRule | null>(
    initialSelectedRule ?? rules[0] ?? null
  );
  const [showSiblings, setShowSiblings] = useState(false);
  const [morphology, setMorphology] = useState<WordMorphologyAnalysis>(() =>
    analyzeWordMorphologyOffline(arabicWord)
  );

  useEffect(() => {
    setSelectedRule(initialSelectedRule ?? rules[0] ?? null);
  }, [initialSelectedRule, rules]);

  useEffect(() => {
    let active = true;
    setMorphology(analyzeWordMorphologyOffline(arabicWord));
    lookupWordMorphology(surahNumber, ayahNumber, wordIndex, arabicWord)
      .then((res) => {
        if (active) setMorphology(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [surahNumber, ayahNumber, wordIndex, arabicWord]);

  const activeRule = selectedRule ?? rules[0] ?? null;
  const accentColor = activeRule
    ? activeRule.colorHex ?? TAJWEED_FAMILY_COLORS[activeRule.family]
    : '#B57C24';

  const displayMeaning = translation || morphology.englishMeaning;

  return (
    <div
      dir="ltr"
      role="dialog"
      aria-label="Word Inspector & Anatomy X-Ray"
      onClick={(e) => e.stopPropagation()}
      className={`z-40 bg-[#F6F3EC] dark:bg-[#1A1816] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] p-3.5 text-left text-[#181715] dark:text-[#EDE8DE] max-sm:fixed max-sm:inset-x-3 max-sm:bottom-[calc(4.5rem+env(safe-area-inset-bottom))] max-sm:max-h-[65dvh] max-sm:overflow-y-auto sm:absolute sm:left-1/2 sm:-translate-x-1/2 sm:w-80 ${positionClassName}`}
    >
      <div
        className="absolute top-0 left-0 right-0 h-[2px]"
        style={{ backgroundColor: tab === 'tajweed' ? accentColor : '#236B4E' }}
      />

      {/* Arabic Word & Root Pill Header */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#DCD6C8] dark:border-[#2B2824]">
        <span dir="rtl" lang="ar" className="font-quran text-2xl leading-none">
          {arabicWord}
        </span>
        {morphology.rootSpaced && (
          <span
            dir="rtl"
            lang="ar"
            className="font-mono text-[11px] px-1.5 py-0.5 bg-[#EFECE3] dark:bg-[#121110] border border-[#DCD6C8] dark:border-[#2B2824] text-[#B57C24] rounded-[2px]"
          >
            جذر: {morphology.rootSpaced}
          </span>
        )}
      </div>

      {/* Compact Two-Tab Switcher */}
      <div className="mt-2.5 grid grid-cols-2 border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] overflow-hidden">
        <button
          type="button"
          onClick={() => setTab('tajweed')}
          className={`py-1 font-mono text-[10px] uppercase tracking-wider cursor-pointer transition-colors ${
            tab === 'tajweed'
              ? 'bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110]'
              : 'bg-[#EFECE3] dark:bg-[#121110] text-[#635E56] dark:text-[#968E82]'
          }`}
        >
          Tajweed &amp; Audio
        </button>
        <button
          type="button"
          onClick={() => setTab('root')}
          className={`py-1 font-mono text-[10px] uppercase tracking-wider border-l border-[#DCD6C8] dark:border-[#2B2824] cursor-pointer transition-colors ${
            tab === 'root'
              ? 'bg-[#236B4E] text-[#F6F3EC]'
              : 'bg-[#EFECE3] dark:bg-[#121110] text-[#635E56] dark:text-[#968E82]'
          }`}
        >
          Root &amp; Grammar
        </button>
      </div>

      {/* Tab 1: Tajweed & Audio */}
      {tab === 'tajweed' && (
        <div className="pt-3 space-y-2.5 text-xs">
          {(transliteration || displayMeaning) && (
            <div className="space-y-0.5">
              {transliteration && (
                <p className="italic text-[#635E56] dark:text-[#968E82] text-[11px]">
                  {transliteration}
                </p>
              )}
              <p className="font-medium text-xs">{displayMeaning}</p>
            </div>
          )}

          {activeRule ? (
            <div className="pt-2 border-t border-[#DCD6C8] dark:border-[#2B2824] space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <span
                    className="w-2 h-2 inline-block shrink-0"
                    style={{ backgroundColor: accentColor }}
                  />
                  {activeRule.nameEn}
                </span>
                <span dir="rtl" lang="ar" className="font-quran text-base text-[#B57C24]">
                  {activeRule.nameAr}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-[#635E56] dark:text-[#968E82] tabular-nums">
                {activeRule.triggerLetter && (
                  <span>
                    Trigger:{' '}
                    <span dir="rtl" lang="ar" className="font-quran text-sm text-[#181715] dark:text-[#EDE8DE]">
                      {activeRule.triggerLetter}
                    </span>
                  </span>
                )}
                <span>·</span>
                <span>
                  Duration:{' '}
                  <strong className="text-[#181715] dark:text-[#EDE8DE]">
                    {activeRule.beatsTarget ??
                      (activeRule.targetBeats ? `${activeRule.targetBeats} beats` : 'Clear release')}
                  </strong>
                </span>
              </div>

              <p className="text-[11px] text-[#635E56] dark:text-[#968E82] leading-relaxed">
                {activeRule.cue}
              </p>

              {rules.length > 1 && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {rules.map((r) => (
                    <button
                      key={r.kind}
                      type="button"
                      onClick={() => setSelectedRule(r)}
                      className={`px-1.5 py-0.5 font-mono text-[9px] uppercase border rounded-[2px] cursor-pointer ${
                        activeRule.kind === r.kind
                          ? 'border-[#181715] dark:border-[#EDE8DE] font-semibold'
                          : 'border-[#DCD6C8] dark:border-[#2B2824] text-[#635E56] dark:text-[#968E82]'
                      }`}
                    >
                      {r.nameEn}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <p className="text-[11px] text-[#635E56] dark:text-[#968E82]">
              No specialized Tajweed elongation or nasalization rule detected on this word; articulate letters clearly.
            </p>
          )}

          <div className="flex items-center gap-2 pt-2 border-t border-[#DCD6C8] dark:border-[#2B2824]">
            {canReplaySlice && onReplaySlice && (
              <button
                type="button"
                onClick={onReplaySlice}
                className="px-2.5 py-1 text-[10px] font-mono uppercase border border-[#B57C24] text-[#B57C24] rounded-[2px] cursor-pointer hover:bg-[#B57C24]/10"
              >
                Replay Slice
              </button>
            )}
            {onInspectMakhraj && (
              <button
                type="button"
                onClick={onInspectMakhraj}
                className="flex-1 py-1 text-[10px] font-mono uppercase text-center bg-[#EFECE3] dark:bg-[#121110] border border-[#DCD6C8] dark:border-[#2B2824] hover:border-[#B57C24] rounded-[2px] cursor-pointer"
              >
                Makhraj →
              </button>
            )}
            {activeRule && (
              <Link
                href={`/tajweed-atlas#${activeRule.kind}`}
                className="px-2.5 py-1 text-[10px] font-mono uppercase border border-[#DCD6C8] dark:border-[#2B2824] text-[#236B4E] hover:border-[#236B4E] rounded-[2px] ml-auto"
              >
                Atlas →
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Root & Grammar Anatomy X-Ray */}
      {tab === 'root' && (
        <div className="pt-3 space-y-2.5 text-xs">
          {/* Meaning & Grammar Tag */}
          <div className="p-2.5 bg-[#EFECE3] dark:bg-[#121110] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] space-y-1">
            <div className="font-semibold text-sm">{displayMeaning}</div>
            <div className="font-mono text-[10px] text-[#635E56] dark:text-[#968E82]">
              {morphology.grammarLabel}
            </div>
          </div>

          {/* Segmented Clitics Breakdown */}
          {morphology.segments.length > 0 && (
            <div className="space-y-1">
              <span className="font-mono text-[9px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
                Clitic &amp; Stem Breakdown
              </span>
              <div className="flex flex-wrap gap-1.5" dir="rtl">
                {morphology.segments.map((seg, idx) => (
                  <div
                    key={idx}
                    className={`px-2 py-1 border rounded-[2px] text-center ${
                      seg.role === 'stem'
                        ? 'border-[#236B4E] bg-[#236B4E]/10'
                        : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#121110]'
                    }`}
                  >
                    <div lang="ar" className="font-quran text-base leading-tight">
                      {seg.arabic}
                    </div>
                    <div dir="ltr" className="font-mono text-[9px] text-[#635E56] dark:text-[#968E82]">
                      {seg.gloss || seg.role}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Root Frequency Badge */}
          {morphology.rootSpaced && (
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#121110] rounded-[2px]">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] uppercase text-[#B57C24]">Root جذر</span>
                <span dir="rtl" lang="ar" className="font-quran text-base font-medium">
                  {morphology.rootSpaced}
                </span>
              </div>
              {morphology.rootFrequency !== null && (
                <span className="font-mono text-[10px] tabular-nums text-[#236B4E]">
                  {morphology.rootFrequency}× in Qur&apos;an
                </span>
              )}
            </div>
          )}

          {/* See Sibling Words Toggle & List */}
          {morphology.siblings.length > 0 && (
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => setShowSiblings((v) => !v)}
                className="w-full px-2.5 py-1.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#121110] hover:border-[#B57C24] rounded-[2px] flex items-center justify-between font-mono text-[10px] uppercase tracking-wider cursor-pointer"
              >
                <span>See Sibling Words ({morphology.siblings.length})</span>
                {showSiblings ? (
                  <ChevronUp className="w-3.5 h-3.5 pointer-events-none" strokeWidth={1.5} />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 pointer-events-none" strokeWidth={1.5} />
                )}
              </button>

              {showSiblings && (
                <div className="divide-y divide-[#DCD6C8] dark:divide-[#2B2824] border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px] max-h-40 overflow-y-auto">
                  {morphology.siblings.map((sib, i) => (
                    <Link
                      key={i}
                      href={`/surah/${sib.surah}?ayah=${sib.ayah}`}
                      className="px-2.5 py-1.5 flex items-center justify-between gap-2 hover:bg-[#EFECE3] dark:hover:bg-[#1A1816]"
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] font-medium truncate">{sib.meaning}</div>
                        <div className="font-mono text-[9px] text-[#635E56] dark:text-[#968E82] tabular-nums">
                          {sib.pattern} · {sib.surah}:{sib.ayah}
                        </div>
                      </div>
                      <span dir="rtl" lang="ar" className="font-quran text-base shrink-0 text-[#B57C24]">
                        {sib.arabic}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="font-mono text-[9px] text-[#635E56] dark:text-[#968E82] flex items-center justify-between pt-1">
            <span>
              {morphology.source === 'al-nuqta-live' || morphology.source === 'al-nuqta-cached'
                ? 'Source: Al-Nuqta Offline Cache'
                : 'Source: Local 300-Root Lexicon'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
