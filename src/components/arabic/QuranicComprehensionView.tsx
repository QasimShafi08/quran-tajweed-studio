'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Eye, EyeOff, Languages, Sparkles, Volume2 } from 'lucide-react';
import { QURANIC_ROOTS_LEXICON, type RootPosCategory } from '../../data/quranicRoots';
import {
  lookupWordMorphology,
  type WordMorphologyAnalysis,
} from '../../lib/arabic/morphologyService';
import { fetchSurah } from '../../lib/api/quran';
import { HIFZ_SURAH_CATALOG, resolveSurahMeta } from '../../lib/hifz/hifzReviewEngine';
import { playQariAyahSync } from '../../lib/audio/qariPlaybackController';
import { unlockAudioSync } from '../../lib/audio/iosUnlock';
import { useAudioStore } from '../../store/audioStore';
import {
  useArabicComprehensionStore,
  type ComprehensionMasteryLevel,
} from '../../lib/study/arabicComprehensionStore';

export interface QuranicComprehensionViewProps {
  initialSurah?: number;
  initialAyah?: number;
}

export function QuranicComprehensionView({
  initialSurah = 1,
  initialAyah = 1,
}: QuranicComprehensionViewProps) {
  const activeReciter = useAudioStore((s) => s.activeReciter);
  const { wordMastery, toggles, setWordMastery, toggleSetting, getMasterySummary } =
    useArabicComprehensionStore();

  const [activeTab, setActiveTab] = useState<'roots' | 'verse'>('roots');
  const [posFilter, setPosFilter] = useState<'all' | RootPosCategory>('all');
  const [surah, setSurah] = useState(initialSurah);
  const [ayah, setAyah] = useState(initialAyah);
  const [verseText, setVerseText] = useState('');
  const [wordBreakdowns, setWordBreakdowns] = useState<
    Array<{ word: string; analysis: WordMorphologyAnalysis }>
  >([]);
  const [revealedRecallIndices, setRevealedRecallIndices] = useState<Set<number>>(
    () => new Set()
  );

  useEffect(() => {
    setSurah(initialSurah);
    setAyah(initialAyah);
    if (initialSurah !== 1 || initialAyah !== 1) {
      setActiveTab('verse');
    }
  }, [initialSurah, initialAyah]);

  useEffect(() => {
    let cancelled = false;
    setRevealedRecallIndices(new Set());
    void fetchSurah(surah)
      .then(async (res) => {
        if (cancelled) return;
        const found = res.ayahs.find((a) => a.numberInSurah === ayah) ?? res.ayahs[0];
        const text = found?.text ?? '';
        setVerseText(text);
        const tokens = text.split(/\s+/).filter(Boolean);
        const analyses = await Promise.all(
          tokens.map(async (tok, idx) => ({
            word: tok,
            analysis: await lookupWordMorphology(surah, ayah, idx + 1, tok, {
              skipRemote: true,
            }),
          }))
        );
        if (!cancelled) setWordBreakdowns(analyses);
      })
      .catch(() => {
        if (!cancelled) {
          setVerseText('');
          setWordBreakdowns([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [surah, ayah]);

  const filteredRoots = useMemo(() => {
    const base =
      posFilter === 'all'
        ? QURANIC_ROOTS_LEXICON
        : QURANIC_ROOTS_LEXICON.filter((r) => r.posCategory === posFilter);
    return base.slice(0, 36);
  }, [posFilter]);

  const summary = getMasterySummary();
  const surahMeta = resolveSurahMeta(surah);

  return (
    <div dir="ltr" className="max-w-5xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[#236B4E]">
            <Languages className="w-5 h-5" />
            <h1 className="font-serif text-2xl font-semibold text-[var(--ink-primary)]">
              Quranic Arabic Comprehension
            </h1>
          </div>
          <p className="text-xs text-[var(--ink-secondary)]">
            Master high-frequency Quranic vocabulary, triliteral root families, and word-by-word
            verse meanings.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono">
          <span className="px-2.5 py-1 rounded-full border border-[#236B4E]/40 bg-[#236B4E]/10 text-[#236B4E]">
            Mastered: {summary.mastered}
          </span>
          <span className="px-2.5 py-1 rounded-full border border-[#B57C24]/40 bg-[#B57C24]/10 text-[#B57C24]">
            Familiar: {summary.familiar}
          </span>
          <span className="px-2.5 py-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)]">
            Review: {summary.needsReview}
          </span>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="inline-flex rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] overflow-hidden">
          <button
            type="button"
            onClick={() => setActiveTab('roots')}
            className={`px-4 py-2 font-medium inline-flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'roots'
                ? 'bg-[#236B4E] text-[#FAF8F2]'
                : 'text-[var(--ink-secondary)]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>High-Frequency Words &amp; Roots</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('verse')}
            className={`px-4 py-2 font-medium inline-flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'verse'
                ? 'bg-[#236B4E] text-[#FAF8F2]'
                : 'text-[var(--ink-secondary)]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Word-by-Word Verse Breakdown</span>
          </button>
        </div>

        {/* Scaffolding Toggles */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: 'showWordGloss', label: 'Word Gloss' },
              { key: 'showRootFamilies', label: 'Roots' },
              { key: 'showPartOfSpeech', label: 'Part of Speech' },
              { key: 'hideTranslationForRecall', label: 'Recall Mode' },
            ] as const
          ).map(({ key, label }) => {
            const active = toggles[key];
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                onClick={() => toggleSetting(key)}
                className={`px-2.5 py-1 rounded-full border text-[11px] inline-flex items-center gap-1 cursor-pointer ${
                  active
                    ? 'border-[#236B4E] bg-[#236B4E]/15 text-[#236B4E]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)]'
                }`}
              >
                {key === 'hideTranslationForRecall' &&
                  (active ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />)}
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab 1: High-Frequency Words & Roots */}
      {activeTab === 'roots' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {(['all', 'particle', 'pronoun', 'verb', 'noun'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setPosFilter(cat)}
                className={`px-3 py-1 rounded-full border capitalize cursor-pointer ${
                  posFilter === cat
                    ? 'border-[#B57C24] bg-[#B57C24]/15 text-[#B57C24] font-semibold'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredRoots.map((entry) => {
              const mastery = wordMastery[entry.id];
              return (
                <div
                  key={entry.id}
                  className="p-4 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] space-y-3 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div dir="rtl" className="font-quran text-2xl text-[var(--ink-primary)]">
                        {entry.root}
                      </div>
                      {toggles.showPartOfSpeech && (
                        <span className="text-[10px] font-mono uppercase text-[#B57C24]">
                          {entry.posCategory} &middot; {entry.frequency}&times; in Quran
                        </span>
                      )}
                    </div>

                    {entry.siblings[0] && (
                      <button
                        type="button"
                        onClick={() => {
                          unlockAudioSync();
                          playQariAyahSync({
                            reciterIdOrSlug: activeReciter.id,
                            surah: entry.siblings[0].surah,
                            ayah: entry.siblings[0].ayah,
                          });
                        }}
                        title="Play example ayah"
                        className="p-1.5 rounded-[4px] border border-[var(--border-hairline)] text-[#236B4E] cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {toggles.showWordGloss && !toggles.hideTranslationForRecall && (
                    <p className="text-[var(--ink-primary)] font-medium">{entry.meaning}</p>
                  )}

                  {toggles.showRootFamilies && entry.siblings.length > 0 && (
                    <div className="space-y-1 pt-1 border-t border-[var(--border-hairline)]">
                      {entry.siblings.slice(0, 2).map((sib, i) => (
                        <div key={i} className="flex items-center justify-between gap-2 text-[11px]">
                          <span dir="rtl" className="font-quran text-base text-[var(--ink-primary)]">
                            {sib.arabic}
                          </span>
                          <span className="text-[var(--ink-secondary)] truncate">
                            {toggles.hideTranslationForRecall ? '•••' : sib.meaning}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center gap-1.5 pt-1">
                    {(
                      [
                        { lvl: 'needs_review', label: 'Needs Review' },
                        { lvl: 'familiar', label: 'Familiar' },
                        { lvl: 'mastered', label: 'Mastered' },
                      ] as Array<{ lvl: ComprehensionMasteryLevel; label: string }>
                    ).map(({ lvl, label }) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setWordMastery(entry.id, lvl)}
                        className={`flex-1 py-1 px-1.5 rounded-[4px] border text-[10px] cursor-pointer ${
                          mastery === lvl
                            ? lvl === 'mastered'
                              ? 'border-[#236B4E] bg-[#236B4E] text-[#FAF8F2]'
                              : lvl === 'familiar'
                                ? 'border-[#B57C24] bg-[#B57C24] text-[#FAF8F2]'
                                : 'border-[#A8382B] bg-[#A8382B] text-[#FAF8F2]'
                            : 'border-[var(--border-hairline)] text-[var(--ink-secondary)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 2: Word-by-Word Verse Breakdown */}
      {activeTab === 'verse' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Select Surah for comprehension"
                value={surah}
                onChange={(e) => {
                  setSurah(Number(e.target.value) || 1);
                  setAyah(1);
                }}
                className="px-2.5 py-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)]"
              >
                {HIFZ_SURAH_CATALOG.map((s) => (
                  <option key={s.number} value={s.number}>
                    {s.number}. {s.englishName}
                  </option>
                ))}
              </select>

              <select
                aria-label="Select Ayah for comprehension"
                value={ayah}
                onChange={(e) => setAyah(Number(e.target.value) || 1)}
                className="px-2.5 py-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)]"
              >
                {Array.from({ length: surahMeta.numberOfAyahs }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    Ayah {n}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                unlockAudioSync();
                playQariAyahSync({
                  reciterIdOrSlug: activeReciter.id,
                  surah,
                  ayah,
                });
              }}
              className="px-3 py-1.5 rounded-[4px] bg-[#236B4E] text-[#FAF8F2] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Play Ayah</span>
            </button>
          </div>

          {verseText && (
            <div
              dir="rtl"
              lang="ar"
              className="p-5 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] font-quran text-2xl sm:text-3xl leading-[2.2] text-right text-[var(--ink-primary)]"
            >
              {verseText}
            </div>
          )}

          <div className="flex flex-wrap gap-3" dir="rtl">
            {wordBreakdowns.map((item, idx) => {
              const revealed =
                !toggles.hideTranslationForRecall || revealedRecallIndices.has(idx);
              return (
                <button
                  key={`${item.word}-${idx}`}
                  type="button"
                  onClick={() => {
                    if (!toggles.hideTranslationForRecall) return;
                    setRevealedRecallIndices((prev) => new Set(prev).add(idx));
                  }}
                  className="p-3 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-center space-y-1 min-w-[110px] cursor-pointer"
                >
                  <div className="font-quran text-xl text-[var(--ink-primary)]">{item.word}</div>
                  {toggles.showWordGloss && (
                    <div dir="ltr" className="text-xs font-medium text-[#236B4E]">
                      {revealed ? item.analysis.englishMeaning : 'Tap to reveal'}
                    </div>
                  )}
                  {toggles.showRootFamilies && (
                    <div dir="ltr" className="text-[10px] font-mono text-[#B57C24]">
                      {item.analysis.rootSpaced || item.analysis.compactRoot || '—'}
                    </div>
                  )}
                  {toggles.showPartOfSpeech && (
                    <div dir="ltr" className="text-[10px] text-[var(--ink-muted)]">
                      {item.analysis.grammarLabel || 'word'}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
