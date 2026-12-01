// ============================================================================
// lib/arabic/comprehensionEngine.ts — Real-Time 114-Surah Comprehension Engine
// ============================================================================
// Cross-references FSRS lexical mastery state against precomputed word-root
// frequency tables across all 114 Surahs (78,245 Quranic Arabic words).
// ============================================================================

import { QURANIC_ROOTS_BY_COMPACT } from '../../data/quranicRoots';
import { SURAH_ROOT_PROFILES } from '../../data/surahRootProfiles';
import type { FsrsDeckState, FsrsMasteryState, FsrsTier } from './fsrsEngine';
import { segmentCliticsOffline } from './morphologyService';

export interface UnlearnedSurahRoot {
  id: string;
  arabic: string;
  rootSpaced: string;
  meaning: string;
  countInSurah: number;
  quranFrequency: number;
  tier: FsrsTier;
  state: FsrsMasteryState;
}

export interface SurahComprehensionResult {
  surahId: number;
  totalWords: number;
  lexiconMappedWords: number;
  masteredWords: number;
  learningWords: number;
  /** Weighted expected comprehension % in [0, 100] */
  comprehensionPct: number;
  /** Strictly mastered percentage in [0, 100] */
  strictMasteredPct: number;
  /** Maximum lexical coverage ceiling for this Surah in [0, 100] */
  lexiconCoveragePct: number;
  knownRootsCount: number;
  totalUniqueRoots: number;
  unlearnedTopRoots: UnlearnedSurahRoot[];
}

export interface GlobalQuranComprehension {
  totalQuranWords: number;
  knownWordsEquivalent: number;
  masteredWordsCount: number;
  overallComprehensionPct: number;
  knownRootsCount: number;
  masteredRootsCount: number;
  learningRootsCount: number;
}

/**
 * Calculates real-time Expected Comprehension % and Top 5 Unlearned Roots
 * for any Surah (`1..114`) given the learner's FSRS deck state.
 */
export function calculateSurahComprehension(
  surahId: number,
  fsrsState: FsrsDeckState,
  topUnlearnedLimit = 5
): SurahComprehensionResult {
  const tuple = SURAH_ROOT_PROFILES[surahId];
  if (!tuple) {
    return {
      surahId,
      totalWords: 0,
      lexiconMappedWords: 0,
      masteredWords: 0,
      learningWords: 0,
      comprehensionPct: 0,
      strictMasteredPct: 0,
      lexiconCoveragePct: 0,
      knownRootsCount: 0,
      totalUniqueRoots: 0,
      unlearnedTopRoots: [],
    };
  }

  const [totalWords, lexiconMappedWords, rootCounts] = tuple;
  let masteredWords = 0;
  let learningWords = 0;
  let knownRootsCount = 0;
  const unlearned: UnlearnedSurahRoot[] = [];

  for (const [rootId, count] of rootCounts) {
    const card = fsrsState.cards[rootId];
    const state: FsrsMasteryState = card?.state ?? 'unseen';
    if (state === 'mastered') {
      masteredWords += count;
      knownRootsCount++;
    } else if (state === 'learning') {
      learningWords += count;
      knownRootsCount++;
      const lex = QURANIC_ROOTS_BY_COMPACT.get(rootId);
      unlearned.push({
        id: rootId,
        arabic: card?.arabic ?? lex?.siblings[0]?.arabic ?? lex?.root ?? rootId,
        rootSpaced: card?.rootSpaced ?? lex?.root ?? rootId,
        meaning: card?.meaning ?? lex?.meaning ?? 'Quranic root',
        countInSurah: count,
        quranFrequency: card?.frequency ?? lex?.frequency ?? count,
        tier: card?.tier ?? 2,
        state,
      });
    } else {
      const lex = QURANIC_ROOTS_BY_COMPACT.get(rootId);
      unlearned.push({
        id: rootId,
        arabic: card?.arabic ?? lex?.siblings[0]?.arabic ?? lex?.root ?? rootId,
        rootSpaced: card?.rootSpaced ?? lex?.root ?? rootId,
        meaning: card?.meaning ?? lex?.meaning ?? 'Quranic root',
        countInSurah: count,
        quranFrequency: card?.frequency ?? lex?.frequency ?? count,
        tier: card?.tier ?? 2,
        state: 'unseen',
      });
    }
  }

  const denom = Math.max(1, totalWords);
  // Mastered cards give 100% token comprehension; actively learning cards count 40% credit
  const weightedKnown = masteredWords + learningWords * 0.4;
  const comprehensionPct = Math.min(100, Math.round((weightedKnown / denom) * 100));
  const strictMasteredPct = Math.min(100, Math.round((masteredWords / denom) * 100));
  const lexiconCoveragePct = Math.min(100, Math.round((lexiconMappedWords / denom) * 100));

  // Prioritize unseen roots first, then highest occurrences inside this Surah & Quran frequency
  unlearned.sort((a, b) => {
    if (a.state !== b.state) return a.state === 'unseen' ? -1 : 1;
    if (b.countInSurah !== a.countInSurah) return b.countInSurah - a.countInSurah;
    return b.quranFrequency - a.quranFrequency;
  });

  return {
    surahId,
    totalWords,
    lexiconMappedWords,
    masteredWords,
    learningWords,
    comprehensionPct,
    strictMasteredPct,
    lexiconCoveragePct,
    knownRootsCount,
    totalUniqueRoots: rootCounts.length,
    unlearnedTopRoots: unlearned.slice(0, topUnlearnedLimit),
  };
}

/** Computes aggregate corpus-wide Quran comprehension % and root totals across all 114 Surahs. */
export function calculateGlobalQuranComprehension(fsrsState: FsrsDeckState): GlobalQuranComprehension {
  let totalQuranWords = 0;
  let masteredWordsCount = 0;
  let learningWordsCount = 0;

  for (let s = 1; s <= 114; s++) {
    const tuple = SURAH_ROOT_PROFILES[s];
    if (!tuple) continue;
    totalQuranWords += tuple[0];
    for (const [rootId, count] of tuple[2]) {
      const st = fsrsState.cards[rootId]?.state;
      if (st === 'mastered') masteredWordsCount += count;
      else if (st === 'learning') learningWordsCount += count;
    }
  }

  let masteredRootsCount = 0;
  let learningRootsCount = 0;
  for (const card of Object.values(fsrsState.cards)) {
    if (card.state === 'mastered') masteredRootsCount++;
    else if (card.state === 'learning') learningRootsCount++;
  }

  const knownWordsEquivalent = masteredWordsCount + learningWordsCount * 0.4;
  const overallComprehensionPct =
    totalQuranWords > 0
      ? Math.min(100, Math.round((knownWordsEquivalent / totalQuranWords) * 100))
      : 0;

  return {
    totalQuranWords,
    knownWordsEquivalent,
    masteredWordsCount,
    overallComprehensionPct,
    knownRootsCount: masteredRootsCount + learningRootsCount,
    masteredRootsCount,
    learningRootsCount,
  };
}

/** Resolves any single Mushaf Arabic word against the learner's FSRS mastery deck. */
export function classifyWordComprehensionStatus(
  arabicWord: string,
  fsrsState: FsrsDeckState
): {
  status: FsrsMasteryState;
  cardId: string | null;
  rootSpaced: string | null;
  meaning: string | null;
} {
  const seg = segmentCliticsOffline(arabicWord);
  if (!seg.rootEntry) {
    return { status: 'unseen', cardId: null, rootSpaced: null, meaning: null };
  }
  const card = fsrsState.cards[seg.rootEntry.id];
  return {
    status: card?.state ?? 'unseen',
    cardId: seg.rootEntry.id,
    rootSpaced: seg.rootEntry.root,
    meaning: seg.rootEntry.meaning,
  };
}
