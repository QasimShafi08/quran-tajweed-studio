'use client';

// ============================================================================
// components/learn/QuranicArabicStudio.tsx — 3-Stage Quranic Arabic + FSRS Lab
// ============================================================================

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  RotateCcw,
  Square,
  Upload,
  Volume2,
} from 'lucide-react';
import {
  ARABIC_THREE_STAGES,
  QURANIC_ARABIC_CURRICULUM,
  RNJ_CHART_DRILL_ITEMS,
  VERB_FORM_PATTERNS_IX,
  type QuranicArabicModule,
  type RnjGender,
  type RnjNumber,
  type RnjStatus,
} from '@/data/quranicArabicCurriculum';
import { QURANIC_ROOTS_BY_COMPACT } from '@/data/quranicRoots';
import {
  applyFsrsReviewToDeck,
  buildInitialFsrsDeck,
  exportFsrsDeckJson,
  FSRS_UPDATED_EVENT,
  getDeckSummaryStats,
  getDueFsrsCards,
  importFsrsDeckJson,
  loadFsrsDeck,
  previewFsrsIntervals,
  saveFsrsDeck,
  type FsrsCard,
  type FsrsDeckState,
  type FsrsRating,
  type FsrsTier,
} from '@/lib/arabic/fsrsEngine';
import { calculateGlobalQuranComprehension } from '@/lib/arabic/comprehensionEngine';
import { cn } from '@/lib/utils';

const ARABIC_MASTERY_STORAGE_KEY = 'quranlab_arabic_mastery_v1';

interface QuranicArabicStudioProps {
  initialStage?: 1 | 2 | 3;
  focusRootIds?: string[];
}

export function QuranicArabicStudio({
  initialStage = 1,
  focusRootIds = [],
}: QuranicArabicStudioProps) {
  const [activeStage, setActiveStage] = useState<1 | 2 | 3>(
    focusRootIds.length > 0 ? 3 : initialStage
  );

  // Module curriculum state
  const [arabicCompleted, setArabicCompleted] = useState<
    Record<string, { score: number; completedAt: number }>
  >({});
  const [expandedModId, setExpandedModId] = useState<string>(QURANIC_ARABIC_CURRICULUM[0].id);
  const [modAnswers, setModAnswers] = useState<Record<string, Record<string, number>>>({});
  const [modFeedback, setModFeedback] = useState<Record<string, { ok: boolean; msg: string }>>({});

  // Stage 2: Muslim Status/Number/Gender (R/N/J) Drill state
  const [rnjIdx, setRnjIdx] = useState(0);
  const [rnjStatusPick, setRnjStatusPick] = useState<RnjStatus | null>(null);
  const [rnjNumberPick, setRnjNumberPick] = useState<RnjNumber | null>(null);
  const [rnjGenderPick, setRnjGenderPick] = useState<RnjGender | null>(null);
  const [rnjChecked, setRnjChecked] = useState(false);

  // Stage 2: Verb Form I-X Pattern Decoder state
  const [selectedFormIdx, setSelectedFormIdx] = useState(0);
  const [decoderGuessIdx, setDecoderGuessIdx] = useState<number | null>(null);
  const [decoderTargetIdx, setDecoderTargetIdx] = useState(3); // Form IV (أَنْزَلْنَا)

  // Stage 3: FSRS Deck & Review Queue state
  const [deck, setDeck] = useState<FsrsDeckState>(() => buildInitialFsrsDeck(0));
  const [tierFilter, setTierFilter] = useState<FsrsTier | 'all'>('all');
  const [activeFocusIds, setActiveFocusIds] = useState<string[]>(focusRootIds);
  const [queue, setQueue] = useState<FsrsCard[]>([]);
  const [cardIdx, setCardIdx] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [sessionReviewed, setSessionReviewed] = useState(0);
  const [backupOpen, setBackupOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [backupStatus, setBackupStatus] = useState<string | null>(null);

  // Human Qari Reference Playback (zero instruments)
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingCardId, setPlayingCardId] = useState<string | null>(null);

  // Hydrate module completion & FSRS deck on client
  useEffect(() => {
    const loaded = loadFsrsDeck();
    setDeck(loaded);
    setQueue(
      getDueFsrsCards(loaded, {
        tier: tierFilter,
        focusIds: activeFocusIds.length > 0 ? activeFocusIds : undefined,
        limit: 25,
      })
    );

    try {
      const raw = window.localStorage.getItem(ARABIC_MASTERY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') setArabicCompleted(parsed);
      }
    } catch {
      // Ignore storage errors
    }

    const onUpdated = () => {
      const fresh = loadFsrsDeck();
      setDeck(fresh);
    };
    window.addEventListener(FSRS_UPDATED_EVENT, onUpdated);
    return () => {
      window.removeEventListener(FSRS_UPDATED_EVENT, onUpdated);
      audioRef.current?.pause();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (focusRootIds.length > 0) {
      setActiveFocusIds(focusRootIds);
      setActiveStage(3);
    }
  }, [focusRootIds]);

  useEffect(() => {
    setActiveStage(initialStage);
  }, [initialStage]);

  const rebuildQueue = useCallback(
    (nextDeck: FsrsDeckState, nextTier: FsrsTier | 'all', focusIds: string[]) => {
      const nextQ = getDueFsrsCards(nextDeck, {
        tier: nextTier,
        focusIds: focusIds.length > 0 ? focusIds : undefined,
        limit: 25,
      });
      setQueue(nextQ);
      setCardIdx(0);
      setIsFlipped(false);
    },
    []
  );

  const summary = useMemo(() => getDeckSummaryStats(deck), [deck]);
  const globalComp = useMemo(() => calculateGlobalQuranComprehension(deck), [deck]);
  const currentCard = queue[cardIdx] ?? null;

  const intervals = useMemo(
    () => (currentCard ? previewFsrsIntervals(currentCard) : []),
    [currentCard]
  );

  const handleRateCard = useCallback(
    (rating: FsrsRating) => {
      if (!currentCard) return;
      const now = Date.now();
      const updatedDeck = applyFsrsReviewToDeck(deck, currentCard.id, rating, now);
      saveFsrsDeck(updatedDeck);
      setDeck(updatedDeck);
      setSessionReviewed((c) => c + 1);
      setIsFlipped(false);
      audioRef.current?.pause();
      setPlayingCardId(null);

      // If 'again', re-insert card 2 steps later in the current queue
      if (rating === 'again' && queue.length > 1) {
        const updatedCard = updatedDeck.cards[currentCard.id];
        const nextQueue = [...queue];
        nextQueue.splice(Math.min(nextQueue.length, cardIdx + 3), 0, updatedCard);
        setQueue(nextQueue);
        setCardIdx((i) => i + 1);
      } else if (cardIdx + 1 < queue.length) {
        setCardIdx((i) => i + 1);
      } else {
        rebuildQueue(updatedDeck, tierFilter, activeFocusIds);
      }
    },
    [activeFocusIds, cardIdx, currentCard, deck, queue, rebuildQueue, tierFilter]
  );

  // Keyboard ergonomics on Stage 3: Space to flip, 1-4 to grade Again/Hard/Good/Easy
  useEffect(() => {
    if (activeStage !== 3 || !currentCard) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsFlipped((f) => !f);
      } else if (isFlipped) {
        if (e.key === '1') handleRateCard('again');
        else if (e.key === '2') handleRateCard('hard');
        else if (e.key === '3') handleRateCard('good');
        else if (e.key === '4') handleRateCard('easy');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeStage, currentCard, handleRateCard, isFlipped]);

  const handleToggleCardAudio = (card: FsrsCard) => {
    if (playingCardId === card.id) {
      audioRef.current?.pause();
      setPlayingCardId(null);
      return;
    }
    const url = `https://everyayah.com/data/Husary_128kbps/${String(card.surah).padStart(
      3,
      '0'
    )}${String(card.ayah).padStart(3, '0')}.mp3`;
    if (!audioRef.current) {
      audioRef.current = new Audio();
    }
    audioRef.current.src = url;
    audioRef.current.onended = () => setPlayingCardId(null);
    audioRef.current.onerror = () => setPlayingCardId(null);
    audioRef.current.play().catch(() => setPlayingCardId(null));
    setPlayingCardId(card.id);
  };

  const handleExportDeck = () => {
    const json = exportFsrsDeckJson(deck);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tajweed-studio-fsrs-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupStatus('Exported FSRS deck backup (.json).');
  };

  const handleImportDeck = () => {
    try {
      const imported = importFsrsDeckJson(importText.trim(), Date.now());
      saveFsrsDeck(imported);
      setDeck(imported);
      rebuildQueue(imported, tierFilter, activeFocusIds);
      setImportText('');
      setBackupStatus('Imported and merged FSRS progress cleanly.');
    } catch (err) {
      setBackupStatus(
        err instanceof Error ? err.message : 'Invalid JSON backup payload.'
      );
    }
  };

  const handleVerifyModule = (mod: QuranicArabicModule) => {
    const ans = modAnswers[mod.id] ?? {};
    const unanswered = mod.recallDrill.filter((q) => ans[q.id] === undefined).length;
    if (unanswered > 0) {
      setModFeedback((p) => ({
        ...p,
        [mod.id]: {
          ok: false,
          msg: `Answer all ${mod.recallDrill.length} recall questions first.`,
        },
      }));
      return;
    }
    const correct = mod.recallDrill.filter((q) => ans[q.id] === q.correctIndex).length;
    if (correct < mod.recallDrill.length) {
      setModFeedback((p) => ({
        ...p,
        [mod.id]: {
          ok: false,
          msg: `${correct}/${mod.recallDrill.length} correct. Review the cues and retry.`,
        },
      }));
      return;
    }
    const next = {
      ...arabicCompleted,
      [mod.id]: { score: 100, completedAt: Date.now() },
    };
    setArabicCompleted(next);
    try {
      window.localStorage.setItem(ARABIC_MASTERY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
    setModFeedback((p) => ({
      ...p,
      [mod.id]: { ok: true, msg: 'All items verified — module mastered.' },
    }));
  };

  const stageModules = QURANIC_ARABIC_CURRICULUM.filter((m) =>
    (ARABIC_THREE_STAGES.find((s) => s.stage === activeStage)?.moduleIds ?? []).includes(m.id)
  );

  const activeRnjItem = RNJ_CHART_DRILL_ITEMS[rnjIdx];
  const rnjIsCorrect =
    rnjChecked &&
    rnjStatusPick === activeRnjItem.expected.status &&
    rnjNumberPick === activeRnjItem.expected.number &&
    rnjGenderPick === activeRnjItem.expected.gender;

  const activeFormEntry = VERB_FORM_PATTERNS_IX[selectedFormIdx];
  const decoderTargetForm = VERB_FORM_PATTERNS_IX[decoderTargetIdx];

  return (
    <div className="space-y-5">
      {/* Global Quranic Comprehension & 3-Tier Ledger */}
      <section className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="font-mono text-[10px] uppercase tracking-widest text-[#236B4E]">
              3-Stage Quranic Arabic Engine · FSRS Spaced Repetition
            </span>
            <h2 className="font-display text-lg sm:text-xl font-medium">
              From Functional Glue to Unassisted Surah Reading
            </h2>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-4 shrink-0 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] px-3 py-2 rounded-[2px]">
            <div>
              <div className="font-mono text-[9px] uppercase tracking-wider text-[#635E56] dark:text-[#968E82]">
                Quran Coverage
              </div>
              <div className="font-mono text-sm sm:text-base font-semibold text-[#236B4E] tabular-nums">
                {globalComp.overallComprehensionPct}%
              </div>
            </div>
            <div>
              <div className="font-mono text-[9px] uppercase tracking-wider text-[#635E56] dark:text-[#968E82]">
                Known Roots
              </div>
              <div className="font-mono text-sm sm:text-base font-semibold tabular-nums">
                {summary.knownCount} / {summary.totalCards}
              </div>
            </div>
            <div>
              <div className="font-mono text-[9px] uppercase tracking-wider text-[#635E56] dark:text-[#968E82]">
                Due Reviews
              </div>
              <div className="font-mono text-sm sm:text-base font-semibold text-[#B57C24] tabular-nums">
                {summary.dueCount}
              </div>
            </div>
          </div>
        </div>

        {/* Tier Coverage Hairline Bars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-[#DCD6C8] dark:border-[#2B2824]">
          {[
            {
              label: 'Tier 1 · 50% Glue Particles & Pronouns',
              done: summary.tier1Mastered,
              total: summary.tier1Total,
              tier: 1 as FsrsTier,
            },
            {
              label: 'Tier 2 · Top 300 Triliteral Roots (Forms I–X)',
              done: summary.tier2Mastered,
              total: summary.tier2Total,
              tier: 2 as FsrsTier,
            },
            {
              label: 'Tier 3 · Extended 700+ Lemmas & Patterns',
              done: summary.tier3Mastered,
              total: summary.tier3Total,
              tier: 3 as FsrsTier,
            },
          ].map((t) => {
            const pct = t.total > 0 ? Math.round((t.done / t.total) * 100) : 0;
            return (
              <div
                key={t.tier}
                className="p-2.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px] space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-medium truncate">{t.label}</span>
                  <span className="font-mono tabular-nums text-[#635E56] dark:text-[#968E82]">
                    {t.done}/{t.total}
                  </span>
                </div>
                <div className="h-[3px] bg-[#DCD6C8] dark:bg-[#2B2824]">
                  <div
                    className="h-full bg-[#236B4E] transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* 3-Stage Track Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Quranic Arabic Learning Stages"
          className="grid grid-cols-1 sm:grid-cols-3 border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] overflow-hidden divide-y sm:divide-y-0 sm:divide-x divide-[#DCD6C8] dark:divide-[#2B2824]"
        >
          {ARABIC_THREE_STAGES.map((st) => {
            const active = activeStage === st.stage;
            return (
              <button
                key={st.stage}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveStage(st.stage)}
                className={cn(
                  'p-3 text-left transition-colors cursor-pointer min-h-[56px]',
                  active
                    ? 'bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110]'
                    : 'bg-[#F6F3EC] dark:bg-[#121110] text-[#181715] dark:text-[#EDE8DE] hover:bg-[#EFECE3] dark:hover:bg-[#1A1816]'
                )}
              >
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#B57C24]">
                  {st.coverageGoal}
                </div>
                <div className="text-xs sm:text-sm font-semibold mt-0.5">{st.title}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ─── Stage 1 / Stage 2 Modules & Interactive Labs ─────────────────── */}
      {activeStage !== 3 && (
        <div className="space-y-5">
          {activeStage === 1 && (
            <div className="border border-[#236B4E] bg-[#236B4E]/5 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[2px]">
              <div className="space-y-1">
                <div className="font-mono text-[10px] uppercase tracking-widest text-[#236B4E]">
                  Arabic 101 Stage One · Highest Leverage First
                </div>
                <p className="text-xs text-[#635E56] dark:text-[#968E82]">
                  Mastering the {summary.tier1Total} high-frequency prepositions, attached pronouns, demonstratives, and Inna/Kana sisters immediately unlocks half of every Quranic page.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTierFilter(1);
                  setActiveFocusIds([]);
                  rebuildQueue(deck, 1, []);
                  setActiveStage(3);
                }}
                className="w-full sm:w-auto min-h-[44px] px-4 py-2 bg-[#236B4E] text-[#F6F3EC] font-mono text-xs uppercase tracking-wider rounded-[2px] cursor-pointer shrink-0"
              >
                Launch Tier 1 FSRS Deck →
              </button>
            </div>
          )}

          {/* Stage 2 Interactive Lab A: Muslim Status / Number / Gender (R/N/J) Combination-First Drill */}
          {activeStage === 2 && (
            <section className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCD6C8] dark:border-[#2B2824] pb-3">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-widest text-[#B57C24] block">
                    Interactive Nahw Lab · Muslim Chart Method
                  </span>
                  <h3 className="font-display text-base sm:text-lg font-medium">
                    Status · Number · Gender (R / N / J) — Combination-First Drill
                  </h3>
                </div>
                <span className="font-mono text-xs tabular-nums text-[#635E56] dark:text-[#968E82]">
                  Item {rnjIdx + 1} / {RNJ_CHART_DRILL_ITEMS.length}
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                <div className="lg:col-span-5 p-5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] text-center space-y-2 rounded-[2px]">
                  <div className="font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
                    Inspect Two-Letter Ending Combination First
                  </div>
                  <div
                    dir="rtl"
                    lang="ar"
                    className="font-quran text-[32px] sm:text-[38px] leading-[2.0] py-1 text-[#181715] dark:text-[#EDE8DE]"
                  >
                    {activeRnjItem.arabic}
                  </div>
                  <div className="text-xs font-medium">
                    {activeRnjItem.transliteration} · &ldquo;{activeRnjItem.meaning}&rdquo;
                  </div>
                  <Link
                    href={`/surah/${activeRnjItem.surah}?ayah=${activeRnjItem.ayah}`}
                    className="inline-block font-mono text-[10px] text-[#236B4E] hover:underline"
                  >
                    Surah {activeRnjItem.surah}:{activeRnjItem.ayah} →
                  </Link>
                </div>

                <div className="lg:col-span-7 space-y-3">
                  {/* Status Picker */}
                  <div className="space-y-1.5">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[#635E56] dark:text-[#968E82]">
                      1. Grammatical Status (I&apos;rab)
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {(['Raf', 'Nasb', 'Jarr', 'Nasb / Jarr'] as RnjStatus[]).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => {
                            setRnjStatusPick(st);
                            setRnjChecked(false);
                          }}
                          className={cn(
                            'min-h-[40px] px-2.5 py-1.5 border font-mono text-xs rounded-[2px] cursor-pointer transition-colors',
                            rnjStatusPick === st
                              ? 'border-[#236B4E] bg-[#236B4E] text-[#F6F3EC]'
                              : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110]'
                          )}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Number Picker */}
                  <div className="space-y-1.5">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[#635E56] dark:text-[#968E82]">
                      2. Number
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['Singular', 'Dual', 'Plural'] as RnjNumber[]).map((num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => {
                            setRnjNumberPick(num);
                            setRnjChecked(false);
                          }}
                          className={cn(
                            'min-h-[40px] px-2.5 py-1.5 border font-mono text-xs rounded-[2px] cursor-pointer transition-colors',
                            rnjNumberPick === num
                              ? 'border-[#181715] dark:border-[#EDE8DE] bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110]'
                              : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110]'
                          )}
                        >
                          {num}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Gender Picker */}
                  <div className="space-y-1.5">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[#635E56] dark:text-[#968E82]">
                      3. Gender
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(['Masculine', 'Feminine'] as RnjGender[]).map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => {
                            setRnjGenderPick(g);
                            setRnjChecked(false);
                          }}
                          className={cn(
                            'min-h-[40px] px-2.5 py-1.5 border font-mono text-xs rounded-[2px] cursor-pointer transition-colors',
                            rnjGenderPick === g
                              ? 'border-[#B57C24] bg-[#B57C24] text-[#F6F3EC]'
                              : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110]'
                          )}
                        >
                          {g}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={!rnjStatusPick || !rnjNumberPick || !rnjGenderPick}
                      onClick={() => setRnjChecked(true)}
                      className="min-h-[44px] px-4 py-2 bg-[#236B4E] text-[#F6F3EC] font-mono text-xs uppercase tracking-wider rounded-[2px] disabled:opacity-40 cursor-pointer"
                    >
                      Verify R / N / J
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRnjIdx((i) => (i + 1) % RNJ_CHART_DRILL_ITEMS.length);
                        setRnjStatusPick(null);
                        setRnjNumberPick(null);
                        setRnjGenderPick(null);
                        setRnjChecked(false);
                      }}
                      className="min-h-[44px] px-3 py-2 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] font-mono text-xs rounded-[2px] cursor-pointer"
                    >
                      Next Word →
                    </button>
                  </div>

                  {rnjChecked && (
                    <div
                      className={cn(
                        'p-3 border rounded-[2px] text-xs space-y-1',
                        rnjIsCorrect
                          ? 'border-[#236B4E] bg-[#236B4E]/10 text-[#236B4E]'
                          : 'border-[#A8382B] bg-[#A8382B]/10 text-[#A8382B]'
                      )}
                    >
                      <div className="font-semibold">
                        {rnjIsCorrect
                          ? '✓ Exact R / N / J Identification!'
                          : `Expected: ${activeRnjItem.expected.status} · ${activeRnjItem.expected.number} · ${activeRnjItem.expected.gender} (${activeRnjItem.expected.endingCue})`}
                      </div>
                      <p className="text-[#181715] dark:text-[#EDE8DE]">{activeRnjItem.hint}</p>
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* Stage 2 Interactive Lab B: Verb Form I–X Pattern Decoder */}
          {activeStage === 2 && (
            <section className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] p-5 space-y-4">
              <div className="border-b border-[#DCD6C8] dark:border-[#2B2824] pb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-widest text-[#236B4E] block">
                    Interactive Sarf Lab · Awzan I–X
                  </span>
                  <h3 className="font-display text-base sm:text-lg font-medium">
                    Verb Form I–X Pattern Decoder
                  </h3>
                </div>
              </div>

              {/* 10 Form Selector Buttons */}
              <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
                {VERB_FORM_PATTERNS_IX.map((vf, idx) => (
                  <button
                    key={vf.form}
                    type="button"
                    onClick={() => setSelectedFormIdx(idx)}
                    className={cn(
                      'min-h-[44px] py-1.5 border rounded-[2px] font-mono text-xs font-semibold cursor-pointer transition-colors',
                      selectedFormIdx === idx
                        ? 'border-[#B57C24] bg-[#B57C24] text-[#F6F3EC]'
                        : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110]'
                    )}
                  >
                    Form {vf.form}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-4 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px]">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#635E56] dark:text-[#968E82]">
                    Scale · Imperfect · Masdar
                  </div>
                  <div dir="rtl" lang="ar" className="font-quran text-2xl text-[#B57C24] mt-1">
                    {activeFormEntry.scaleArabic}
                  </div>
                  <div dir="rtl" lang="ar" className="font-quran text-base text-[#635E56] dark:text-[#968E82]">
                    {activeFormEntry.imperfectArabic} · {activeFormEntry.masdarArabic}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#635E56] dark:text-[#968E82]">
                    Morphological Cue &amp; Semantic Shift
                  </div>
                  <p className="text-xs font-medium mt-1">{activeFormEntry.markerCue}</p>
                  <p className="text-xs text-[#236B4E] mt-1">Force: {activeFormEntry.semanticForce}</p>
                </div>
                <div className="flex flex-col justify-between border-t md:border-t-0 md:border-l border-[#DCD6C8] dark:border-[#2B2824] pt-3 md:pt-0 md:pl-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span dir="rtl" lang="ar" className="font-quran text-2xl">
                      {activeFormEntry.quranWord}
                    </span>
                    <Link
                      href={`/surah/${activeFormEntry.surah}?ayah=${activeFormEntry.ayah}`}
                      className="font-mono text-[10px] text-[#236B4E] hover:underline"
                    >
                      {activeFormEntry.surah}:{activeFormEntry.ayah} →
                    </Link>
                  </div>
                  <div className="text-xs text-[#635E56] dark:text-[#968E82]">
                    {activeFormEntry.quranMeaning}
                  </div>
                </div>
              </div>

              {/* Spot-Quiz on Verb Forms */}
              <div className="p-3.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#B57C24]">
                    Quick Decode:
                  </span>
                  <span dir="rtl" lang="ar" className="font-quran text-2xl">
                    {decoderTargetForm.quranWord}
                  </span>
                  <span className="text-xs text-[#635E56] dark:text-[#968E82]">
                    ({decoderTargetForm.quranMeaning})
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {VERB_FORM_PATTERNS_IX.map((vf, idx) => (
                    <button
                      key={vf.form}
                      type="button"
                      onClick={() => setDecoderGuessIdx(idx)}
                      className={cn(
                        'px-2 py-1 border font-mono text-[11px] rounded-[2px] cursor-pointer',
                        decoderGuessIdx === idx
                          ? idx === decoderTargetIdx
                            ? 'border-[#236B4E] bg-[#236B4E] text-white'
                            : 'border-[#A8382B] bg-[#A8382B] text-white'
                          : 'border-[#DCD6C8] dark:border-[#2B2824]'
                      )}
                    >
                      {vf.form}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setDecoderTargetIdx((t) => (t + 3) % VERB_FORM_PATTERNS_IX.length);
                      setDecoderGuessIdx(null);
                    }}
                    className="px-2.5 py-1 border border-[#DCD6C8] dark:border-[#2B2824] font-mono text-[10px] rounded-[2px] cursor-pointer"
                  >
                    Next →
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* Stage Curriculum Lesson Accordions */}
          <section className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] divide-y divide-[#DCD6C8] dark:divide-[#2B2824]">
            {stageModules.map((mod) => {
              const isExpanded = expandedModId === mod.id;
              const isDone = Boolean(arabicCompleted[mod.id]);
              const modAns = modAnswers[mod.id] ?? {};
              const feedback = modFeedback[mod.id];

              return (
                <div key={mod.id} className="divide-y divide-[#DCD6C8] dark:divide-[#2B2824]">
                  <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1 max-w-2xl">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="font-mono text-xs tabular-nums text-[#B57C24]">
                          {String(mod.number).padStart(2, '0')}
                        </span>
                        <h3 className="font-display text-lg font-medium">{mod.title}</h3>
                        <span
                          dir="rtl"
                          lang="ar"
                          className="font-quran text-lg text-[#635E56] dark:text-[#968E82]"
                        >
                          {mod.arabicTitle}
                        </span>
                        {isDone && (
                          <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 border border-[#236B4E] text-[#236B4E] rounded-[2px]">
                            Mastered
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#635E56] dark:text-[#968E82]">
                        {mod.frequencyImpact}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setExpandedModId((cur) => (cur === mod.id ? '' : mod.id))}
                      className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] text-xs font-medium rounded-[2px] cursor-pointer hover:border-[#236B4E] shrink-0"
                    >
                      <span>{isExpanded ? 'Hide Lesson' : 'Study & Drill'}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" strokeWidth={1.5} />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.5} />
                      )}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="p-5 bg-[#F6F3EC] dark:bg-[#121110] space-y-5">
                      <div className="p-4 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] rounded-[2px] space-y-1.5">
                        <span className="font-mono text-[10px] uppercase tracking-widest text-[#B57C24] block">
                          Linguistic Principle
                        </span>
                        <p className="text-xs sm:text-sm leading-relaxed">{mod.coreIntuition}</p>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {mod.patterns.map((p, idx) => (
                          <div
                            key={idx}
                            className="p-3.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3]/60 dark:bg-[#1A1816] rounded-[2px] space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span dir="rtl" lang="ar" className="font-quran text-xl text-[#B57C24]">
                                {p.arabic}
                              </span>
                              <span className="font-mono text-[10px] text-[#635E56] dark:text-[#968E82]">
                                {p.transliteration}
                              </span>
                            </div>
                            <p className="text-xs text-[#635E56] dark:text-[#968E82]">
                              {p.functionLabel}
                            </p>
                            <div className="pt-2 border-t border-[#DCD6C8] dark:border-[#2B2824] flex items-center justify-between gap-2">
                              <div>
                                <div className="text-xs font-medium">{p.translation}</div>
                                <Link
                                  href={`/surah/${p.surah}?ayah=${p.ayah}`}
                                  className="font-mono text-[10px] text-[#236B4E] hover:underline tabular-nums"
                                >
                                  Surah {p.surah}:{p.ayah} →
                                </Link>
                              </div>
                              <span dir="rtl" lang="ar" className="font-quran text-lg">
                                {p.quranExample}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Recall Drill */}
                      <div className="p-4 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] rounded-[2px] space-y-4">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[10px] uppercase tracking-widest text-[#236B4E]">
                            Recall Drill ({mod.recallDrill.length} Items)
                          </span>
                          {isDone && (
                            <span className="font-mono text-[10px] text-[#236B4E] inline-flex items-center gap-1">
                              <Check className="w-3 h-3" strokeWidth={1.5} /> Saved
                            </span>
                          )}
                        </div>
                        <div className="space-y-4">
                          {mod.recallDrill.map((q, qIdx) => {
                            const picked = modAns[q.id];
                            return (
                              <div
                                key={q.id}
                                className="space-y-2 pb-3 border-b last:border-b-0 border-[#DCD6C8] dark:border-[#2B2824]"
                              >
                                <div className="flex flex-wrap items-baseline justify-between gap-2">
                                  <p className="text-xs font-medium">
                                    <span className="font-mono text-[#B57C24] mr-1.5">
                                      {qIdx + 1}.
                                    </span>
                                    {q.prompt}
                                  </p>
                                  {q.arabicCue && (
                                    <span dir="rtl" lang="ar" className="font-quran text-xl text-[#B57C24]">
                                      {q.arabicCue}
                                    </span>
                                  )}
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                  {q.options.map((opt, optIdx) => (
                                    <button
                                      key={optIdx}
                                      type="button"
                                      onClick={() =>
                                        setModAnswers((prev) => ({
                                          ...prev,
                                          [mod.id]: { ...(prev[mod.id] ?? {}), [q.id]: optIdx },
                                        }))
                                      }
                                      className={cn(
                                        'text-left min-h-[40px] px-3 py-1.5 text-xs border rounded-[2px] cursor-pointer transition-colors',
                                        picked === optIdx
                                          ? 'border-[#181715] dark:border-[#EDE8DE] bg-[#F6F3EC] dark:bg-[#121110] font-medium'
                                          : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC]/50 dark:bg-[#121110]/50 text-[#635E56] dark:text-[#968E82]'
                                      )}
                                    >
                                      {opt}
                                    </button>
                                  ))}
                                </div>
                                {picked !== undefined && (
                                  <p
                                    className={cn(
                                      'text-[11px]',
                                      picked === q.correctIndex ? 'text-[#236B4E]' : 'text-[#A8382B]'
                                    )}
                                  >
                                    {picked === q.correctIndex ? '✓ ' : '✗ '}
                                    {q.explanation}
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => handleVerifyModule(mod)}
                            className="min-h-[44px] px-4 py-2 bg-[#236B4E] text-[#F6F3EC] text-xs font-mono uppercase tracking-wider rounded-[2px] cursor-pointer"
                          >
                            Verify Drill &amp; Mark Complete
                          </button>
                          {feedback && (
                            <span
                              className={cn(
                                'text-xs font-medium',
                                feedback.ok ? 'text-[#236B4E]' : 'text-[#A8382B]'
                              )}
                            >
                              {feedback.msg}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        </div>
      )}

      {/* ─── Stage 3: High-Volume FSRS Vocabulary Trainer ─────────────────── */}
      {activeStage === 3 && (
        <section className="space-y-4">
          {/* Controls & Tier Filter */}
          <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `All (${summary.totalCards})` },
                  { id: 1, label: `Tier 1 · Glue (${summary.tier1Total})` },
                  { id: 2, label: `Tier 2 · 300 Roots` },
                  { id: 3, label: `Tier 3 · Extended (${summary.tier3Total})` },
                ] as const
              ).map((t) => (
                <button
                  key={String(t.id)}
                  type="button"
                  onClick={() => {
                    setTierFilter(t.id);
                    setActiveFocusIds([]);
                    rebuildQueue(deck, t.id, []);
                  }}
                  className={cn(
                    'min-h-[40px] px-3 py-1.5 border font-mono text-[11px] rounded-[2px] cursor-pointer transition-colors',
                    tierFilter === t.id && activeFocusIds.length === 0
                      ? 'border-[#181715] dark:border-[#EDE8DE] bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110]'
                      : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] text-[#635E56] dark:text-[#968E82]'
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] tabular-nums text-[#635E56] dark:text-[#968E82]">
                Reviewed: {sessionReviewed} · Queue: {Math.min(cardIdx + 1, queue.length)}/{queue.length}
              </span>
              <button
                type="button"
                onClick={() => setBackupOpen((o) => !o)}
                className="min-h-[38px] px-2.5 py-1 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] font-mono text-[10px] uppercase tracking-wider rounded-[2px] cursor-pointer"
              >
                Backup / Sync JSON
              </button>
            </div>
          </div>

          {/* Focused 5-Root Surah Banner (if launched from /surah/[id]) */}
          {activeFocusIds.length > 0 && (
            <div className="border border-[#B57C24] bg-[#B57C24]/10 p-3 flex flex-wrap items-center justify-between gap-2 rounded-[2px]">
              <div className="text-xs">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#B57C24] mr-2">
                  Surah Focus Queue:
                </span>
                <span className="font-medium">
                  Drilling {activeFocusIds.map((id) => QURANIC_ROOTS_BY_COMPACT.get(id)?.root ?? id).join(' · ')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveFocusIds([]);
                  rebuildQueue(deck, tierFilter, []);
                }}
                className="px-2.5 py-1 border border-[#B57C24] text-[#B57C24] font-mono text-[10px] uppercase rounded-[2px] cursor-pointer"
              >
                Clear Focus Filter
              </button>
            </div>
          )}

          {/* Export / Import JSON Panel */}
          {backupOpen && (
            <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] p-4 space-y-3 rounded-[2px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#236B4E]">
                  FSRS Deck Backup &amp; Restore
                </span>
                <button
                  type="button"
                  onClick={handleExportDeck}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#236B4E] text-[#F6F3EC] font-mono text-[11px] rounded-[2px] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>Export Deck JSON</span>
                </button>
              </div>
              <textarea
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                rows={3}
                placeholder="Paste exported FSRS deck JSON backup here to restore or sync..."
                className="w-full p-2.5 text-[16px] md:text-xs font-mono bg-[#F6F3EC] dark:bg-[#121110] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px]"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={!importText.trim()}
                  onClick={handleImportDeck}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#181715] dark:border-[#EDE8DE] font-mono text-[11px] rounded-[2px] cursor-pointer disabled:opacity-40"
                >
                  <Upload className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>Import &amp; Merge JSON</span>
                </button>
                {backupStatus && (
                  <span className="font-mono text-[11px] text-[#236B4E]">{backupStatus}</span>
                )}
              </div>
            </div>
          )}

          {/* Active FSRS Flashcard */}
          {currentCard ? (
            <div className="max-w-2xl mx-auto border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] rounded-[2px] overflow-hidden">
              {/* Card Metadata Header */}
              <div className="px-4 py-2.5 bg-[#F6F3EC] dark:bg-[#121110] border-b border-[#DCD6C8] dark:border-[#2B2824] flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 border border-[#DCD6C8] dark:border-[#2B2824] uppercase tracking-wider">
                    {currentCard.tierLabel}
                  </span>
                  <span className="text-[#B57C24] tabular-nums">
                    {currentCard.frequency}× in Quran
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[#635E56] dark:text-[#968E82] tabular-nums">
                  <span>S: {currentCard.stability.toFixed(1)}d</span>
                  <span>·</span>
                  <span>D: {currentCard.difficulty.toFixed(1)}</span>
                  <span>·</span>
                  <span
                    className={cn(
                      'uppercase',
                      currentCard.state === 'mastered'
                        ? 'text-[#236B4E]'
                        : currentCard.state === 'learning'
                        ? 'text-[#B57C24]'
                        : ''
                    )}
                  >
                    {currentCard.state}
                  </span>
                </div>
              </div>

              {/* Card Body */}
              <div className="p-6 sm:p-8 text-center space-y-4">
                <div
                  dir="rtl"
                  lang="ar"
                  className="font-quran text-[34px] sm:text-[44px] leading-[1.9] text-[#181715] dark:text-[#EDE8DE]"
                >
                  {currentCard.arabic}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-xs">
                  <span
                    dir="rtl"
                    lang="ar"
                    className="px-2.5 py-1 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] text-[#B57C24] rounded-[2px]"
                  >
                    جذر: {currentCard.rootSpaced}
                  </span>
                  <span className="px-2.5 py-1 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] uppercase text-[10px] rounded-[2px]">
                    {currentCard.posCategory}
                  </span>
                </div>

                {!isFlipped ? (
                  <div className="pt-4">
                    <button
                      type="button"
                      onClick={() => setIsFlipped(true)}
                      className="w-full sm:w-auto min-h-[48px] px-6 py-3 bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110] font-mono text-xs uppercase tracking-wider rounded-[2px] cursor-pointer"
                    >
                      Reveal Meaning &amp; Ayah Context (Space)
                    </button>
                  </div>
                ) : (
                  <div className="pt-4 border-t border-[#DCD6C8] dark:border-[#2B2824] space-y-4 text-left">
                    <div className="text-center space-y-1">
                      <div className="text-lg font-semibold text-[#236B4E]">
                        {currentCard.meaning}
                      </div>
                      {currentCard.verbForms.length > 0 && (
                        <div className="font-mono text-[11px] text-[#635E56] dark:text-[#968E82]">
                          Forms / Patterns: {currentCard.verbForms.join(' · ')}
                        </div>
                      )}
                    </div>

                    {/* Sibling Ayah Context + Human Qari Audio */}
                    <div className="p-3.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="text-xs font-medium">{currentCard.exampleTranslation}</div>
                        <Link
                          href={`/surah/${currentCard.surah}?ayah=${currentCard.ayah}`}
                          className="font-mono text-[10px] text-[#236B4E] hover:underline"
                        >
                          Surah {currentCard.surah}:{currentCard.ayah} →
                        </Link>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span dir="rtl" lang="ar" className="font-quran text-xl">
                          {currentCard.exampleArabic}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleToggleCardAudio(currentCard)}
                          aria-label="Listen to Qari recitation of this Ayah"
                          className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] hover:border-[#B57C24] cursor-pointer"
                        >
                          {playingCardId === currentCard.id ? (
                            <Square className="w-3.5 h-3.5 text-[#A8382B] fill-current" />
                          ) : (
                            <Volume2 className="w-4 h-4 text-[#B57C24]" strokeWidth={1.5} />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* 4 FSRS Rating Buttons (Thumb-Friendly + Keys 1–4) */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                      {intervals.map((iv, idx) => {
                        const colors: Record<FsrsRating, string> = {
                          again: 'border-[#A8382B] text-[#A8382B] hover:bg-[#A8382B] hover:text-white',
                          hard: 'border-[#B57C24] text-[#B57C24] hover:bg-[#B57C24] hover:text-white',
                          good: 'border-[#236B4E] bg-[#236B4E] text-[#F6F3EC] hover:opacity-90',
                          easy: 'border-[#236B4E] text-[#236B4E] hover:bg-[#236B4E] hover:text-white',
                        };
                        return (
                          <button
                            key={iv.rating}
                            type="button"
                            onClick={() => handleRateCard(iv.rating)}
                            className={cn(
                              'min-h-[48px] px-3 py-2 border rounded-[2px] flex flex-col items-center justify-center transition-colors cursor-pointer',
                              colors[iv.rating]
                            )}
                          >
                            <span className="font-mono text-xs uppercase font-semibold">
                              {idx + 1}. {iv.rating}
                            </span>
                            <span className="font-mono text-[10px] opacity-85 tabular-nums">
                              {iv.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] p-8 text-center space-y-3 rounded-[2px]">
              <p className="text-sm font-medium">All cards in this filter reviewed!</p>
              <button
                type="button"
                onClick={() => rebuildQueue(deck, tierFilter, activeFocusIds)}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 bg-[#236B4E] text-[#F6F3EC] font-mono text-xs uppercase rounded-[2px] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>Load Next Batch</span>
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
