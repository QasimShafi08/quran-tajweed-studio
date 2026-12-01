'use client';

// ============================================================================
// components/learn/HighYieldVocabStudio.tsx — High-Yield 320 Vocab Vault
// ============================================================================
// 4-Mode Active-Recall Study & Testing Studio synced 1:1 with FSRS scheduler
// and real-time 114-Surah Comprehension progress bars.
// ============================================================================

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Check,
  RotateCcw,
  Search,
  Square,
  Star,
  Volume2,
  X,
} from 'lucide-react';
import {
  HIGH_YIELD_VOCAB_320,
  HIGH_YIELD_VOCAB_BY_ID,
  type HighYieldTier,
  type HighYieldVocabEntry,
} from '@/data/highYieldVocab';
import {
  applyFsrsReviewToDeck,
  buildInitialFsrsDeck,
  FSRS_UPDATED_EVENT,
  loadFsrsDeck,
  previewFsrsIntervals,
  saveFsrsDeck,
  type FsrsDeckState,
  type FsrsMasteryState,
  type FsrsRating,
} from '@/lib/arabic/fsrsEngine';
import { calculateSurahComprehension } from '@/lib/arabic/comprehensionEngine';
import {
  buildHighYieldStudyQueue,
  buildQuizChoices,
  getHighYieldVocabStats,
  gradeClozeTypedInput,
  gradeTypedMeaning,
  STARRED_VOCAB_STORAGE_KEY,
  type TypedMeaningGrade,
  type VocabFilterMode,
  WEAK_VOCAB_STORAGE_KEY,
} from '@/lib/arabic/highYieldQuizEngine';
import { fetchSurahList } from '@/lib/api/quran';
import type { Surah } from '@/types/quran';
import { cn } from '@/lib/utils';

type StudioStudyMode = 'flashcards' | 'mcq' | 'cloze' | 'typed';
type LedgerStatusFilter = 'all' | FsrsMasteryState | 'starred';

export function HighYieldVocabStudio() {
  const [fsrsDeck, setFsrsDeck] = useState<FsrsDeckState>(() => buildInitialFsrsDeck(0));
  const [studyMode, setStudyMode] = useState<StudioStudyMode>('flashcards');
  const [filterMode, setFilterMode] = useState<VocabFilterMode>('due');
  const [selectedSurahId, setSelectedSurahId] = useState<number>(1);
  const [starredIds, setStarredIds] = useState<string[]>([]);
  const [weakIds, setWeakIds] = useState<string[]>([]);

  // Active Queue State
  const [queue, setQueue] = useState<HighYieldVocabEntry[]>(() => HIGH_YIELD_VOCAB_320.slice(0, 25));
  const [cardIdx, setCardIdx] = useState(0);
  const [seedOffset, setSeedOffset] = useState(0);
  const [sessionReviewed, setSessionReviewed] = useState(0);
  const [sessionCorrect, setSessionCorrect] = useState(0);

  // Mode 1: Flashcards
  const [isFlipped, setIsFlipped] = useState(false);

  // Mode 2: Multiple Choice
  const [mcqSelectedId, setMcqSelectedId] = useState<string | null>(null);
  const [mcqMissedThisCard, setMcqMissedThisCard] = useState(false);

  // Mode 3: Cloze Fill-in-the-Blank
  const [clozeTapId, setClozeTapId] = useState<string | null>(null);
  const [clozeTypedArabic, setClozeTypedArabic] = useState('');
  const [clozeResult, setClozeResult] = useState<{ ok: boolean; note: string } | null>(null);

  // Mode 4: Typed Meaning Fill-In
  const [typedMeaningInput, setTypedMeaningInput] = useState('');
  const [typedGrade, setTypedGrade] = useState<TypedMeaningGrade | null>(null);

  // Browseable Frequency Table State
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [ledgerTierFilter, setLedgerTierFilter] = useState<'all' | HighYieldTier>('all');
  const [ledgerStatusFilter, setLedgerStatusFilter] = useState<LedgerStatusFilter>('all');
  const [ledgerLimit, setLedgerLimit] = useState(40);

  // Human Qari Ayah Audio (zero instruments)
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingAudioKey, setPlayingAudioKey] = useState<string | null>(null);

  const { data: surahList } = useQuery<Surah[]>({
    queryKey: ['surahList'],
    queryFn: fetchSurahList,
    staleTime: Infinity,
  });

  // Load persisted FSRS deck + starred/weak IDs
  useEffect(() => {
    const loadedDeck = loadFsrsDeck();
    setFsrsDeck(loadedDeck);

    let loadedStarred: string[] = [];
    let loadedWeak: string[] = [];
    try {
      const rawStarred = window.localStorage.getItem(STARRED_VOCAB_STORAGE_KEY);
      if (rawStarred) {
        const parsed = JSON.parse(rawStarred);
        if (Array.isArray(parsed)) loadedStarred = parsed.filter((x) => typeof x === 'string');
      }
      const rawWeak = window.localStorage.getItem(WEAK_VOCAB_STORAGE_KEY);
      if (rawWeak) {
        const parsedW = JSON.parse(rawWeak);
        if (Array.isArray(parsedW)) loadedWeak = parsedW.filter((x) => typeof x === 'string');
      }
    } catch {
      // ignore storage issues
    }
    setStarredIds(loadedStarred);
    setWeakIds(loadedWeak);
    setQueue(
      buildHighYieldStudyQueue({
        filterMode: 'due',
        surahId: 1,
        fsrsDeck: loadedDeck,
        weakIds: loadedWeak,
        starredIds: loadedStarred,
      })
    );

    const onUpdated = () => setFsrsDeck(loadFsrsDeck());
    window.addEventListener(FSRS_UPDATED_EVENT, onUpdated);
    return () => {
      window.removeEventListener(FSRS_UPDATED_EVENT, onUpdated);
      audioRef.current?.pause();
    };
  }, []);

  const persistList = (key: string, next: string[]) => {
    try {
      window.localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  };

  const toggleStar = (id: string) => {
    setStarredIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev];
      persistList(STARRED_VOCAB_STORAGE_KEY, next);
      return next;
    });
  };

  const recordWeakWord = useCallback((id: string) => {
    setWeakIds((prev) => {
      const next = [id, ...prev.filter((x) => x !== id)].slice(0, 40);
      persistList(WEAK_VOCAB_STORAGE_KEY, next);
      return next;
    });
  }, []);

  const clearCardInteractionState = useCallback(() => {
    setIsFlipped(false);
    setMcqSelectedId(null);
    setMcqMissedThisCard(false);
    setClozeTapId(null);
    setClozeTypedArabic('');
    setClozeResult(null);
    setTypedMeaningInput('');
    setTypedGrade(null);
    audioRef.current?.pause();
    setPlayingAudioKey(null);
  }, []);

  const refreshQueue = useCallback(
    (
      nextFilter: VocabFilterMode,
      nextSurahId: number,
      nextDeck: FsrsDeckState = fsrsDeck,
      overrideWeakIds?: string[]
    ) => {
      const q = buildHighYieldStudyQueue({
        filterMode: nextFilter,
        surahId: nextSurahId,
        fsrsDeck: nextDeck,
        weakIds: overrideWeakIds ?? weakIds,
        starredIds,
      });
      setQueue(q);
      setCardIdx(0);
      setSeedOffset((s) => s + 1);
      clearCardInteractionState();
    },
    [clearCardInteractionState, fsrsDeck, starredIds, weakIds]
  );

  const currentItem: HighYieldVocabEntry | null = queue[cardIdx] ?? null;
  const currentFsrsCard = currentItem ? fsrsDeck.cards[currentItem.id] ?? null : null;

  const stats = useMemo(() => getHighYieldVocabStats(fsrsDeck), [fsrsDeck]);
  const selectedSurahComp = useMemo(
    () => calculateSurahComprehension(selectedSurahId, fsrsDeck, 5),
    [fsrsDeck, selectedSurahId]
  );

  const intervalPreviews = useMemo(
    () => (currentFsrsCard ? previewFsrsIntervals(currentFsrsCard) : []),
    [currentFsrsCard]
  );

  const currentChoices = useMemo(
    () =>
      currentItem ? buildQuizChoices(currentItem, HIGH_YIELD_VOCAB_320, seedOffset + cardIdx) : [],
    [cardIdx, currentItem, seedOffset]
  );

  const commitFsrsOutcome = useCallback(
    (item: HighYieldVocabEntry, rating: FsrsRating, advanceImmediately: boolean) => {
      const now = Date.now();
      const updated = applyFsrsReviewToDeck(fsrsDeck, item.id, rating, now);
      saveFsrsDeck(updated);
      setFsrsDeck(updated);
      setSessionReviewed((r) => r + 1);
      if (rating !== 'again') {
        setSessionCorrect((c) => c + 1);
      } else {
        recordWeakWord(item.id);
      }

      if (advanceImmediately) {
        clearCardInteractionState();
        if (cardIdx + 1 < queue.length) {
          setCardIdx((i) => i + 1);
        } else {
          refreshQueue(filterMode, selectedSurahId, updated);
        }
      }
    },
    [
      cardIdx,
      clearCardInteractionState,
      filterMode,
      fsrsDeck,
      queue.length,
      recordWeakWord,
      refreshQueue,
      selectedSurahId,
    ]
  );

  const advanceToNextCard = useCallback(() => {
    clearCardInteractionState();
    if (cardIdx + 1 < queue.length) {
      setCardIdx((i) => i + 1);
    } else {
      refreshQueue(filterMode, selectedSurahId, fsrsDeck);
    }
  }, [cardIdx, clearCardInteractionState, filterMode, fsrsDeck, queue.length, refreshQueue, selectedSurahId]);

  // Keyboard shortcuts for Flashcards mode ('Space' to flip, '1'-'4' to grade)
  useEffect(() => {
    if (studyMode !== 'flashcards' || !currentItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsFlipped((f) => !f);
      } else if (isFlipped) {
        if (e.key === '1') commitFsrsOutcome(currentItem, 'again', true);
        else if (e.key === '2') commitFsrsOutcome(currentItem, 'hard', true);
        else if (e.key === '3') commitFsrsOutcome(currentItem, 'good', true);
        else if (e.key === '4') commitFsrsOutcome(currentItem, 'easy', true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commitFsrsOutcome, currentItem, isFlipped, studyMode]);

  const handleToggleAyahAudio = (surah: number, ayah: number, key: string) => {
    if (playingAudioKey === key) {
      audioRef.current?.pause();
      setPlayingAudioKey(null);
      return;
    }
    const url = `https://everyayah.com/data/Husary_128kbps/${String(surah).padStart(
      3,
      '0'
    )}${String(ayah).padStart(3, '0')}.mp3`;
    if (!audioRef.current) audioRef.current = new Audio();
    audioRef.current.src = url;
    audioRef.current.onended = () => setPlayingAudioKey(null);
    audioRef.current.onerror = () => setPlayingAudioKey(null);
    audioRef.current.play().catch(() => setPlayingAudioKey(null));
    setPlayingAudioKey(key);
  };

  // Mode 2 handler
  const handleSelectMcqOption = (choiceId: string) => {
    if (!currentItem || mcqSelectedId) return;
    setMcqSelectedId(choiceId);
    if (choiceId === currentItem.id && !mcqMissedThisCard) {
      commitFsrsOutcome(currentItem, 'good', false);
    } else if (choiceId !== currentItem.id) {
      setMcqMissedThisCard(true);
      commitFsrsOutcome(currentItem, 'again', false);
    }
  };

  // Mode 3 handlers
  const handleSelectClozeChoice = (choiceId: string) => {
    if (!currentItem || clozeResult) return;
    setClozeTapId(choiceId);
    const ok = choiceId === currentItem.id;
    setClozeResult({
      ok,
      note: ok
        ? `Exact word selected (${currentItem.arabic} · ${currentItem.primaryMeaning}).`
        : `Not quite — the missing word was ${currentItem.arabic} (${currentItem.primaryMeaning}, root ${currentItem.root}).`,
    });
    commitFsrsOutcome(currentItem, ok ? 'good' : 'again', false);
  };

  const handleSubmitClozeTyped = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentItem || !clozeTypedArabic.trim() || clozeResult) return;
    const ok = gradeClozeTypedInput(clozeTypedArabic, currentItem);
    setClozeResult({
      ok,
      note: ok
        ? `Matched ${currentItem.arabic} (${currentItem.primaryMeaning})!`
        : `Expected ${currentItem.arabic} (bare: ${currentItem.bareArabic} · root: ${currentItem.root}).`,
    });
    commitFsrsOutcome(currentItem, ok ? 'good' : 'again', false);
  };

  // Mode 4 handler
  const handleSubmitTypedMeaning = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentItem || !typedMeaningInput.trim() || typedGrade) return;
    const grade = gradeTypedMeaning(typedMeaningInput, currentItem);
    setTypedGrade(grade);
    commitFsrsOutcome(currentItem, grade.isCorrect ? 'good' : 'again', false);
  };

  const handleStartSingleWordDrill = (entry: HighYieldVocabEntry) => {
    setQueue([entry, ...queue.filter((x) => x.id !== entry.id)]);
    setCardIdx(0);
    clearCardInteractionState();
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleStartWeak10Test = () => {
    setFilterMode('weak');
    refreshQueue('weak', selectedSurahId);
    setStudyMode('mcq');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const filteredLedger = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    return HIGH_YIELD_VOCAB_320.filter((item) => {
      if (ledgerTierFilter !== 'all' && item.tier !== ledgerTierFilter) return false;
      const state: FsrsMasteryState = fsrsDeck.cards[item.id]?.state ?? 'unseen';
      if (ledgerStatusFilter === 'starred' && !starredIds.includes(item.id)) return false;
      if (
        ledgerStatusFilter !== 'all' &&
        ledgerStatusFilter !== 'starred' &&
        state !== ledgerStatusFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.arabic.includes(q) ||
        item.bareArabic.includes(q) ||
        item.root.includes(q) ||
        item.transliteration.toLowerCase().includes(q) ||
        item.primaryMeaning.toLowerCase().includes(q) ||
        item.acceptedSynonyms.some((s) => s.includes(q))
      );
    });
  }, [fsrsDeck.cards, ledgerSearch, ledgerStatusFilter, ledgerTierFilter, starredIds]);

  const surahDropdownOptions = useMemo(() => {
    if (surahList && surahList.length === 114) return surahList;
    return Array.from({ length: 114 }, (_, i) => ({
      number: i + 1,
      englishName: `Surah ${String(i + 1).padStart(3, '0')}`,
      name: '',
    }));
  }, [surahList]);

  const accuracyPct =
    sessionReviewed > 0 ? Math.round((sessionCorrect / sessionReviewed) * 100) : 100;

  return (
    <div className="space-y-6">
      {/* ─── Header KPI Ledger ─────────────────────────────────────────────── */}
      <section className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="font-mono text-[10px] uppercase tracking-widest text-[#236B4E]">
              High-Yield Vocab Vault · Top 320 Frequency-Ranked Words &amp; Roots
            </span>
            <h2 className="font-display text-lg sm:text-xl font-medium">
              Active-Recall Practice &amp; Testing Studio
            </h2>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-4 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] px-3 py-2 rounded-[2px] shrink-0">
            <div>
              <div className="font-mono text-[9px] uppercase tracking-wider text-[#635E56] dark:text-[#968E82]">
                Words Mastered
              </div>
              <div className="font-mono text-sm sm:text-base font-semibold text-[#236B4E] tabular-nums">
                {stats.masteredCount} / {stats.totalWords}
              </div>
            </div>
            <div>
              <div className="font-mono text-[9px] uppercase tracking-wider text-[#635E56] dark:text-[#968E82]">
                Est. Coverage
              </div>
              <div className="font-mono text-sm sm:text-base font-semibold tabular-nums">
                {stats.estimatedCoveragePct}%
              </div>
            </div>
            <div>
              <div className="font-mono text-[9px] uppercase tracking-wider text-[#635E56] dark:text-[#968E82]">
                Due Today
              </div>
              <div className="font-mono text-sm sm:text-base font-semibold text-[#B57C24] tabular-nums">
                {stats.dueCount}
              </div>
            </div>
          </div>
        </div>

        {/* Filter Bar: Due / Tier 1 / Tier 2 / Tier 3 / Surah Specific / Weak 10 */}
        <div className="pt-3 border-t border-[#DCD6C8] dark:border-[#2B2824] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'due', label: 'Due Reviews' },
                { id: 'tier1', label: 'Tier 1: Glue' },
                { id: 'tier2', label: 'Tier 2: Nouns' },
                { id: 'tier3', label: 'Tier 3: Verbs' },
                { id: 'surah', label: 'By Surah' },
                { id: 'weak', label: 'Missed / Starred' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setFilterMode(f.id);
                  refreshQueue(f.id, selectedSurahId);
                }}
                className={cn(
                  'min-h-[38px] px-2.5 py-1 border font-mono text-[11px] rounded-[2px] cursor-pointer transition-colors',
                  filterMode === f.id
                    ? 'border-[#181715] dark:border-[#EDE8DE] bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110]'
                    : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] text-[#635E56] dark:text-[#968E82]'
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter unlearned words by Surah"
              value={selectedSurahId}
              onChange={(e) => {
                const nextS = Number(e.target.value);
                setSelectedSurahId(nextS);
                setFilterMode('surah');
                refreshQueue('surah', nextS);
              }}
              className="px-2.5 py-1.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] text-[16px] md:text-xs font-mono rounded-[2px] max-w-[230px]"
            >
              {surahDropdownOptions.map((s) => (
                <option key={s.number} value={s.number}>
                  {String(s.number).padStart(3, '0')} · {s.englishName}
                </option>
              ))}
            </select>

            <span className="font-mono text-[11px] tabular-nums text-[#236B4E]">
              Surah {selectedSurahId}: {selectedSurahComp.comprehensionPct}% understood
            </span>
          </div>
        </div>

        {/* Live Selected Surah Comprehension Progress Strip */}
        {filterMode === 'surah' && (
          <div className="p-3 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px] space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono tabular-nums">
              <span>
                Drilling Unlearned Words in Surah {String(selectedSurahId).padStart(3, '0')} ({queue.length} queued)
              </span>
              <span className="text-[#236B4E] font-semibold">
                {selectedSurahComp.comprehensionPct}% Surah Comprehension
              </span>
            </div>
            <div className="h-[3px] w-full bg-[#DCD6C8] dark:bg-[#2B2824]">
              <div
                className="h-full bg-[#236B4E] transition-all"
                style={{ width: `${selectedSurahComp.comprehensionPct}%` }}
              />
            </div>
          </div>
        )}

        {/* 4-Mode Switcher */}
        <div
          role="tablist"
          aria-label="Vocabulary Study & Test Modes"
          className="grid grid-cols-2 lg:grid-cols-4 border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] overflow-hidden divide-y sm:divide-y-0 sm:divide-x divide-[#DCD6C8] dark:divide-[#2B2824]"
        >
          {(
            [
              { id: 'flashcards', title: '1. Flashcards (FSRS)', sub: 'Space flip · 1–4 rate' },
              { id: 'mcq', title: '2. Multiple Choice', sub: 'Same-POS 4-option quiz' },
              { id: 'cloze', title: '3. Ayah Cloze', sub: 'Blanked Uthmani context' },
              { id: 'typed', title: '4. Typed Meaning', sub: 'Synonym & typo grading' },
            ] as const
          ).map((m) => {
            const active = studyMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setStudyMode(m.id);
                  clearCardInteractionState();
                }}
                className={cn(
                  'p-2.5 text-left cursor-pointer transition-colors min-h-[52px]',
                  active
                    ? 'bg-[#236B4E] text-[#F6F3EC]'
                    : 'bg-[#F6F3EC] dark:bg-[#121110] text-[#181715] dark:text-[#EDE8DE] hover:bg-[#EFECE3]/60 dark:hover:bg-[#1A1816]/60'
                )}
              >
                <div className="text-xs font-semibold">{m.title}</div>
                <div className={cn('font-mono text-[10px]', active ? 'text-[#F6F3EC]/80' : 'text-[#635E56] dark:text-[#968E82]')}>
                  {m.sub}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ─── Active 4-Mode Card Canvas ─────────────────────────────────────── */}
      {currentItem ? (
        <section className="max-w-3xl mx-auto border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] rounded-[2px] overflow-hidden">
          {/* Card Telemetry Bar */}
          <div className="px-4 py-2.5 bg-[#F6F3EC] dark:bg-[#121110] border-b border-[#DCD6C8] dark:border-[#2B2824] flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 border border-[#DCD6C8] dark:border-[#2B2824] uppercase">
                {currentItem.tier}
              </span>
              <span className="px-2 py-0.5 border border-[#DCD6C8] dark:border-[#2B2824] text-[#B57C24]">
                {currentItem.quranFrequency}× in Quran
              </span>
              <span className="text-[#635E56] dark:text-[#968E82]">
                {currentItem.partOfSpeech}
              </span>
            </div>

            <div className="flex items-center gap-2.5 tabular-nums">
              <span className="text-[#635E56] dark:text-[#968E82]">
                Card {Math.min(cardIdx + 1, queue.length)}/{queue.length} · Acc {accuracyPct}%
              </span>
              <button
                type="button"
                onClick={() => toggleStar(currentItem.id)}
                aria-label="Star difficult word"
                className="p-1 border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] cursor-pointer"
              >
                <Star
                  className={cn(
                    'w-3.5 h-3.5',
                    starredIds.includes(currentItem.id)
                      ? 'text-[#B57C24] fill-[#B57C24]'
                      : 'text-[#635E56] dark:text-[#968E82]'
                  )}
                  strokeWidth={1.5}
                />
              </button>
            </div>
          </div>

          <div className="p-5 sm:p-7 space-y-5">
            {/* MODE 1: FSRS FLASHCARDS */}
            {studyMode === 'flashcards' && (
              <div className="text-center space-y-4">
                <div
                  dir="rtl"
                  lang="ar"
                  className="font-quran text-[36px] sm:text-[46px] leading-[1.9] text-[#181715] dark:text-[#EDE8DE]"
                >
                  {currentItem.arabic}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-xs">
                  <span
                    dir="rtl"
                    lang="ar"
                    className="px-2.5 py-1 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] text-[#B57C24] rounded-[2px]"
                  >
                    Root: {currentItem.root}
                  </span>
                  <span className="px-2.5 py-1 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px]">
                    {currentItem.transliteration}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleToggleAyahAudio(
                        currentItem.sampleAyah.surah,
                        currentItem.sampleAyah.ayah,
                        `fc-${currentItem.id}`
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px] hover:border-[#B57C24] cursor-pointer"
                  >
                    {playingAudioKey === `fc-${currentItem.id}` ? (
                      <Square className="w-3 h-3 text-[#A8382B] fill-current" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-[#B57C24]" strokeWidth={1.5} />
                    )}
                    <span>Listen</span>
                  </button>
                </div>

                {!isFlipped ? (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => setIsFlipped(true)}
                      className="w-full sm:w-auto min-h-[48px] px-6 py-3 bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110] font-mono text-xs uppercase tracking-wider rounded-[2px] cursor-pointer"
                    >
                      Show Meaning &amp; Ayah Context (Space)
                    </button>
                  </div>
                ) : (
                  <div className="pt-4 border-t border-[#DCD6C8] dark:border-[#2B2824] space-y-4">
                    <div className="space-y-1">
                      <div className="text-xl font-semibold text-[#236B4E]">
                        {currentItem.primaryMeaning}
                      </div>
                      {currentItem.acceptedSynonyms.length > 1 && (
                        <div className="text-xs text-[#635E56] dark:text-[#968E82]">
                          Also: {currentItem.acceptedSynonyms.slice(0, 4).join(' · ')}
                        </div>
                      )}
                    </div>

                    <div className="p-3.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px] text-left space-y-2">
                      <p
                        dir="rtl"
                        lang="ar"
                        className="font-quran text-[24px] leading-[2.1] text-right text-[#181715] dark:text-[#EDE8DE]"
                      >
                        {currentItem.sampleAyah.arabicSnippet}
                      </p>
                      <p className="text-xs text-[#635E56] dark:text-[#968E82]">
                        {currentItem.sampleAyah.englishTranslation}
                      </p>
                      <Link
                        href={`/surah/${currentItem.sampleAyah.surah}?ayah=${currentItem.sampleAyah.ayah}`}
                        className="inline-block font-mono text-[10px] text-[#236B4E] hover:underline"
                      >
                        Open Surah {currentItem.sampleAyah.surah}:{currentItem.sampleAyah.ayah} →
                      </Link>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {intervalPreviews.map((iv, idx) => {
                        const cls: Record<FsrsRating, string> = {
                          again: 'border-[#A8382B] text-[#A8382B] hover:bg-[#A8382B] hover:text-white',
                          hard: 'border-[#B57C24] text-[#B57C24] hover:bg-[#B57C24] hover:text-white',
                          good: 'border-[#236B4E] bg-[#236B4E] text-[#F6F3EC] hover:opacity-90',
                          easy: 'border-[#236B4E] text-[#236B4E] hover:bg-[#236B4E] hover:text-white',
                        };
                        return (
                          <button
                            key={iv.rating}
                            type="button"
                            onClick={() => commitFsrsOutcome(currentItem, iv.rating, true)}
                            className={cn(
                              'min-h-[48px] px-3 py-2 border rounded-[2px] flex flex-col items-center justify-center cursor-pointer transition-colors',
                              cls[iv.rating]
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
            )}

            {/* MODE 2: MULTIPLE CHOICE TEST */}
            {studyMode === 'mcq' && (
              <div className="space-y-4">
                <div className="text-center space-y-2">
                  <div className="font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
                    Choose Accurate Meaning ({currentItem.partOfSpeech} Distractors)
                  </div>
                  <div
                    dir="rtl"
                    lang="ar"
                    className="font-quran text-[36px] sm:text-[44px] leading-[1.9] text-[#181715] dark:text-[#EDE8DE]"
                  >
                    {currentItem.arabic}
                  </div>
                  <div className="font-mono text-xs text-[#635E56] dark:text-[#968E82]">
                    {currentItem.transliteration}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {currentChoices.map((choice) => {
                    const isSelected = mcqSelectedId === choice.id;
                    const isCorrectChoice = choice.id === currentItem.id;
                    const showOutcome = mcqSelectedId !== null;
                    return (
                      <button
                        key={choice.id}
                        type="button"
                        disabled={showOutcome}
                        onClick={() => handleSelectMcqOption(choice.id)}
                        className={cn(
                          'min-h-[48px] p-3 border text-left rounded-[2px] transition-colors cursor-pointer disabled:cursor-default',
                          showOutcome && isCorrectChoice
                            ? 'border-[#236B4E] bg-[#236B4E]/15 text-[#236B4E] font-semibold'
                            : showOutcome && isSelected && !isCorrectChoice
                            ? 'border-[#A8382B] bg-[#A8382B]/15 text-[#A8382B]'
                            : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] hover:border-[#B57C24]'
                        )}
                      >
                        <div className="text-sm">{choice.primaryMeaning}</div>
                        {showOutcome && (
                          <div className="font-mono text-[10px] opacity-80 mt-0.5">
                            {choice.arabic} · Root: {choice.root}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                {mcqSelectedId !== null && (
                  <div className="p-3.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs space-y-1">
                      <div
                        className={cn(
                          'font-semibold flex items-center gap-1.5',
                          mcqSelectedId === currentItem.id ? 'text-[#236B4E]' : 'text-[#A8382B]'
                        )}
                      >
                        {mcqSelectedId === currentItem.id ? (
                          <Check className="w-4 h-4" />
                        ) : (
                          <X className="w-4 h-4" />
                        )}
                        <span>
                          {mcqSelectedId === currentItem.id
                            ? 'Correct — FSRS interval extended!'
                            : `Root Cue: ${currentItem.root} ("${currentItem.primaryMeaning}") — Logged for re-test.`}
                        </span>
                      </div>
                      <p className="text-[#635E56] dark:text-[#968E82]">
                        Surah {currentItem.sampleAyah.surah}:{currentItem.sampleAyah.ayah} ·{' '}
                        {currentItem.sampleAyah.englishTranslation}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={advanceToNextCard}
                      className="min-h-[44px] px-4 py-2 bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110] font-mono text-xs uppercase rounded-[2px] cursor-pointer shrink-0"
                    >
                      Next Word →
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* MODE 3: AYAH FILL-IN-THE-BLANK (CLOZE) */}
            {studyMode === 'cloze' && (
              <div className="space-y-4">
                <div className="p-4 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px] space-y-3">
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider text-[#B57C24]">
                    <span>
                      Surah {currentItem.sampleAyah.surah}:{currentItem.sampleAyah.ayah} · Fill Missing Arabic Word
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleToggleAyahAudio(
                          currentItem.sampleAyah.surah,
                          currentItem.sampleAyah.ayah,
                          `cloze-${currentItem.id}`
                        )
                      }
                      className="inline-flex items-center gap-1 px-2 py-0.5 border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] text-[#181715] dark:text-[#EDE8DE] cursor-pointer"
                    >
                      <Volume2 className="w-3 h-3 text-[#B57C24]" strokeWidth={1.5} />
                      <span>Hear Ayah</span>
                    </button>
                  </div>

                  <p
                    dir="rtl"
                    lang="ar"
                    className="font-quran text-[26px] sm:text-[32px] leading-[2.2] py-1 text-center text-[#181715] dark:text-[#EDE8DE]"
                  >
                    {clozeResult
                      ? currentItem.sampleAyah.arabicSnippet
                      : currentItem.sampleAyah.blankedSnippet}
                  </p>

                  <p className="text-xs text-center text-[#635E56] dark:text-[#968E82] italic">
                    &ldquo;{currentItem.sampleAyah.englishTranslation}&rdquo; (Cue:{' '}
                    <strong className="not-italic text-[#181715] dark:text-[#EDE8DE]">
                      {currentItem.primaryMeaning}
                    </strong>
                    )
                  </p>
                </div>

                {/* Option A: Tap 1 of 4 Arabic Words */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {currentChoices.map((choice) => {
                    const isPicked = clozeTapId === choice.id;
                    const isCorrect = choice.id === currentItem.id;
                    return (
                      <button
                        key={choice.id}
                        type="button"
                        disabled={Boolean(clozeResult)}
                        onClick={() => handleSelectClozeChoice(choice.id)}
                        className={cn(
                          'min-h-[54px] px-3 py-2 border rounded-[2px] cursor-pointer transition-colors disabled:cursor-default',
                          clozeResult && isCorrect
                            ? 'border-[#236B4E] bg-[#236B4E]/15 text-[#236B4E]'
                            : clozeResult && isPicked && !isCorrect
                            ? 'border-[#A8382B] bg-[#A8382B]/15 text-[#A8382B]'
                            : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] hover:border-[#B57C24]'
                        )}
                      >
                        <span dir="rtl" lang="ar" className="font-quran text-2xl block">
                          {choice.arabic}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Option B: Type Arabic Word or Root Directly */}
                <form onSubmit={handleSubmitClozeTyped} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    dir="rtl"
                    lang="ar"
                    disabled={Boolean(clozeResult)}
                    value={clozeTypedArabic}
                    onChange={(e) => setClozeTypedArabic(e.target.value)}
                    placeholder="أو اكتب الكلمة أو الجذر (Type Arabic word or root)..."
                    className="flex-1 px-3 py-2.5 text-[16px] md:text-sm font-quran bg-[#F6F3EC] dark:bg-[#121110] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] focus:outline-none focus:border-[#236B4E]"
                  />
                  <button
                    type="submit"
                    disabled={Boolean(clozeResult) || !clozeTypedArabic.trim()}
                    className="min-h-[44px] px-4 py-2 bg-[#236B4E] text-[#F6F3EC] font-mono text-xs uppercase rounded-[2px] disabled:opacity-40 cursor-pointer"
                  >
                    Check Arabic
                  </button>
                </form>

                {clozeResult && (
                  <div className="p-3.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <span
                      className={cn(
                        'text-xs font-medium',
                        clozeResult.ok ? 'text-[#236B4E]' : 'text-[#A8382B]'
                      )}
                    >
                      {clozeResult.ok ? '✓ ' : '✗ '}
                      {clozeResult.note}
                    </span>
                    <button
                      type="button"
                      onClick={advanceToNextCard}
                      className="min-h-[44px] px-4 py-2 bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110] font-mono text-xs uppercase rounded-[2px] cursor-pointer shrink-0"
                    >
                      Next Cloze →
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* MODE 4: TYPED MEANING FILL-IN */}
            {studyMode === 'typed' && (
              <div className="space-y-4">
                <div className="text-center space-y-2">
                  <div className="font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
                    Type English Meaning From Memory (Typo &amp; Synonym Tolerant)
                  </div>
                  <div
                    dir="rtl"
                    lang="ar"
                    className="font-quran text-[36px] sm:text-[44px] leading-[1.9] text-[#181715] dark:text-[#EDE8DE]"
                  >
                    {currentItem.arabic}
                  </div>
                  <div className="flex flex-wrap justify-center gap-2 font-mono text-xs text-[#635E56] dark:text-[#968E82]">
                    <span dir="rtl" lang="ar" className="text-[#B57C24]">
                      Root: {currentItem.root}
                    </span>
                    <span>·</span>
                    <span>{currentItem.partOfSpeech}</span>
                  </div>
                </div>

                <form onSubmit={handleSubmitTypedMeaning} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    disabled={Boolean(typedGrade)}
                    value={typedMeaningInput}
                    onChange={(e) => setTypedMeaningInput(e.target.value)}
                    placeholder="Type English meaning (e.g., mercy, from, to believe)..."
                    className="flex-1 px-3 py-2.5 text-[16px] md:text-sm bg-[#F6F3EC] dark:bg-[#121110] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] focus:outline-none focus:border-[#236B4E]"
                  />
                  <button
                    type="submit"
                    disabled={Boolean(typedGrade) || !typedMeaningInput.trim()}
                    className="min-h-[44px] px-5 py-2 bg-[#236B4E] text-[#F6F3EC] font-mono text-xs uppercase tracking-wider rounded-[2px] disabled:opacity-40 cursor-pointer"
                  >
                    Grade Answer
                  </button>
                </form>

                {typedGrade && (
                  <div className="p-4 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px] space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div
                          className={cn(
                            'text-xs font-semibold',
                            typedGrade.isCorrect ? 'text-[#236B4E]' : 'text-[#A8382B]'
                          )}
                        >
                          {typedGrade.isCorrect
                            ? typedGrade.matchType === 'typo-tolerant'
                              ? `✓ Accepted (minor typo tolerance matched "${typedGrade.matchedTarget}")`
                              : typedGrade.matchType === 'synonym'
                              ? `✓ Accepted synonym ("${typedGrade.matchedTarget}")`
                              : '✓ Exact Match!'
                            : `✗ Expected: "${currentItem.primaryMeaning}"`}
                        </div>
                        <div className="text-xs text-[#635E56] dark:text-[#968E82] mt-0.5">
                          Synonyms: {currentItem.acceptedSynonyms.join(' · ')}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={advanceToNextCard}
                        className="min-h-[44px] px-4 py-2 bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110] font-mono text-xs uppercase rounded-[2px] cursor-pointer shrink-0"
                      >
                        Next Word →
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      ) : (
        <section className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] p-8 text-center space-y-3 rounded-[2px]">
          <p className="text-sm font-medium">All words in this filter are reviewed.</p>
          <button
            type="button"
            onClick={() => refreshQueue('all', selectedSurahId)}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 bg-[#236B4E] text-[#F6F3EC] font-mono text-xs uppercase rounded-[2px] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Load Full 320 Deck</span>
          </button>
        </section>
      )}

      {/* ─── Browseable High-Yield Frequency Ledger & Weak-Word Drill ─────── */}
      <section className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] rounded-[2px] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#DCD6C8] dark:border-[#2B2824] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="font-mono text-[10px] uppercase tracking-widest text-[#B57C24] block">
                Browseable Lexicon Ledger ({filteredLedger.length} / 320 Words)
              </span>
              <h3 className="font-display text-base sm:text-lg font-medium">
                High-Yield Frequency Table &amp; Weak-Word Drill
              </h3>
            </div>
            <button
              type="button"
              onClick={handleStartWeak10Test}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110] font-mono text-[11px] uppercase tracking-wider rounded-[2px] cursor-pointer shrink-0"
            >
              <span>Test 10 Missed / Weak Words</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
            <div className="md:col-span-5 relative">
              <Search
                className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#635E56] dark:text-[#968E82] pointer-events-none"
                strokeWidth={1.5}
              />
              <input
                type="text"
                value={ledgerSearch}
                onChange={(e) => setLedgerSearch(e.target.value)}
                placeholder="Search Arabic, root, or English meaning..."
                className="w-full pl-9 pr-3 py-2 text-[16px] md:text-xs bg-[#F6F3EC] dark:bg-[#121110] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] focus:outline-none focus:border-[#236B4E]"
              />
            </div>

            <select
              aria-label="Filter ledger by Tier"
              value={ledgerTierFilter}
              onChange={(e) => setLedgerTierFilter(e.target.value as 'all' | HighYieldTier)}
              className="md:col-span-4 px-2.5 py-2 text-[16px] md:text-xs bg-[#F6F3EC] dark:bg-[#121110] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px]"
            >
              <option value="all">All Tiers (Top 320)</option>
              <option value="1: Top 50% Glue">Tier 1: Top 50% Glue</option>
              <option value="2: Core 80% Nouns & Attributes">Tier 2: Core 80% Nouns &amp; Attributes</option>
              <option value="3: Essential Quranic Verbs">Tier 3: Essential Quranic Verbs</option>
            </select>

            <select
              aria-label="Filter ledger by FSRS mastery status"
              value={ledgerStatusFilter}
              onChange={(e) => setLedgerStatusFilter(e.target.value as LedgerStatusFilter)}
              className="md:col-span-3 px-2.5 py-2 text-[16px] md:text-xs bg-[#F6F3EC] dark:bg-[#121110] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px]"
            >
              <option value="all">All Statuses</option>
              <option value="unseen">Unseen</option>
              <option value="learning">Learning</option>
              <option value="mastered">Mastered</option>
              <option value="starred">Starred ({starredIds.length})</option>
            </select>
          </div>
        </div>

        {/* Table Rows */}
        <div className="divide-y divide-[#DCD6C8] dark:divide-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110]">
          {filteredLedger.slice(0, ledgerLimit).map((item) => {
            const mastery: FsrsMasteryState = fsrsDeck.cards[item.id]?.state ?? 'unseen';
            const isStarred = starredIds.includes(item.id);
            return (
              <div
                key={item.id}
                className="px-4 py-2.5 grid grid-cols-12 gap-2 items-center text-xs hover:bg-[#EFECE3]/60 dark:hover:bg-[#1A1816]/60"
              >
                <div className="col-span-3 sm:col-span-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleStar(item.id)}
                    aria-label={`Star ${item.bareArabic}`}
                    className="p-1 cursor-pointer shrink-0"
                  >
                    <Star
                      className={cn(
                        'w-3.5 h-3.5',
                        isStarred
                          ? 'text-[#B57C24] fill-[#B57C24]'
                          : 'text-[#635E56]/60 dark:text-[#968E82]/60'
                      )}
                      strokeWidth={1.5}
                    />
                  </button>
                  <span dir="rtl" lang="ar" className="font-quran text-xl text-[#181715] dark:text-[#EDE8DE]">
                    {item.arabic}
                  </span>
                </div>

                <div className="col-span-2 hidden sm:block text-center">
                  <span dir="rtl" lang="ar" className="font-quran text-base text-[#B57C24]">
                    {item.root}
                  </span>
                </div>

                <div className="col-span-5 sm:col-span-4 min-w-0">
                  <div className="font-medium truncate">{item.primaryMeaning}</div>
                  <div className="font-mono text-[10px] text-[#635E56] dark:text-[#968E82] truncate">
                    {item.partOfSpeech} · {item.transliteration}
                  </div>
                </div>

                <div className="col-span-2 font-mono text-[11px] tabular-nums text-[#635E56] dark:text-[#968E82] text-right">
                  {item.quranFrequency}×
                </div>

                <div className="col-span-2 flex items-center justify-end gap-1.5">
                  <span
                    className={cn(
                      'hidden md:inline-block font-mono text-[9px] uppercase px-1.5 py-0.5 border rounded-[2px]',
                      mastery === 'mastered'
                        ? 'border-[#236B4E] text-[#236B4E]'
                        : mastery === 'learning'
                        ? 'border-[#B57C24] text-[#B57C24]'
                        : 'border-[#DCD6C8] dark:border-[#2B2824] text-[#635E56] dark:text-[#968E82]'
                    )}
                  >
                    {mastery}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleStartSingleWordDrill(item)}
                    className="px-2 py-1 border border-[#DCD6C8] dark:border-[#2B2824] font-mono text-[10px] rounded-[2px] hover:border-[#236B4E] cursor-pointer"
                  >
                    Drill
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {filteredLedger.length > ledgerLimit && (
          <div className="p-3 border-t border-[#DCD6C8] dark:border-[#2B2824] text-center">
            <button
              type="button"
              onClick={() => setLedgerLimit((l) => l + 60)}
              className="min-h-[40px] px-4 py-1.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] font-mono text-xs rounded-[2px] cursor-pointer hover:border-[#236B4E]"
            >
              Show More ({filteredLedger.length - ledgerLimit} remaining)
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
