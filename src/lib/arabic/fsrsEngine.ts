// ============================================================================
// lib/arabic/fsrsEngine.ts — Client-Side FSRS Scheduler & 3-Tier Lexical Deck
// ============================================================================
// Deterministic Free Spaced Repetition Scheduler (FSRS-4.5 power forgetting
// curve) tracking Stability (S), Difficulty (D), due timestamps, and mastery
// state ('unseen' | 'learning' | 'mastered') with localStorage + IndexedDB sync
// and portable JSON export/import.
// ============================================================================

import {
  QURANIC_ROOTS_LEXICON,
  type QuranicRootEntry,
  type RootPosCategory,
} from '../../data/quranicRoots';

export type FsrsRating = 'again' | 'hard' | 'good' | 'easy';
export type FsrsMasteryState = 'unseen' | 'learning' | 'mastered';
export type FsrsTier = 1 | 2 | 3;

export interface FsrsCard {
  id: string;
  compactRoot: string;
  tier: FsrsTier;
  tierLabel: string;
  arabic: string;
  rootSpaced: string;
  meaning: string;
  frequency: number;
  posCategory: RootPosCategory;
  verbForms: string[];
  exampleArabic: string;
  exampleTranslation: string;
  surah: number;
  ayah: number;
  /** Memory stability in days (time until retrievability drops to 90%) */
  stability: number;
  /** Item difficulty D in [1, 10] */
  difficulty: number;
  reps: number;
  lapses: number;
  lastReview: number | null;
  dueAt: number;
  intervalDays: number;
  state: FsrsMasteryState;
}

export interface FsrsDeckState {
  version: 1;
  updatedAt: number;
  cards: Record<string, FsrsCard>;
  totalReviews: number;
  streakDays: number;
  lastReviewDate: string | null;
}

export interface FsrsIntervalPreview {
  rating: FsrsRating;
  intervalDays: number;
  label: string;
  nextState: FsrsMasteryState;
}

export interface FsrsDeckSummary {
  totalCards: number;
  unseenCount: number;
  learningCount: number;
  masteredCount: number;
  knownCount: number;
  dueCount: number;
  tier1Total: number;
  tier1Mastered: number;
  tier2Total: number;
  tier2Mastered: number;
  tier3Total: number;
  tier3Mastered: number;
}

export const FSRS_STORAGE_KEY = 'quranlab_fsrs_deck_v1';
export const FSRS_UPDATED_EVENT = 'quranlab:fsrs-updated';

const FSRS_IDB_NAME = 'quranlab_fsrs_db';
const FSRS_IDB_STORE = 'decks';
const FSRS_IDB_KEY = 'primary';

const DAY_MS = 86_400_000;
const FSRS_FACTOR = 19 / 81;
const FSRS_DECAY = -0.5;

// Standard FSRS initial parameters & recall growth weights
const W_INIT_S = {
  again: 0.4,
  hard: 1.2,
  good: 3.1,
  easy: 8.2,
} as const;

const W_INIT_D: Record<FsrsRating, number> = {
  again: 7.2,
  hard: 6.1,
  good: 4.9,
  easy: 3.4,
};

const TIER1_FUNCTIONAL_NOUN_IDS = new Set([
  'كل',
  'ذو',
  'عند',
  'بين',
  'بعد',
  'قبل',
  'غير',
  'بعض',
  'جميع',
  'فوق',
  'امام',
  'ربما',
  'سائر',
]);

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function roundTo(val: number, decimals = 2): number {
  const f = Math.pow(10, decimals);
  return Math.round(val * f) / f;
}

export function classifyEntryTier(entry: QuranicRootEntry, tier2AssignedCount: number): FsrsTier {
  if (
    entry.posCategory === 'particle' ||
    entry.posCategory === 'pronoun' ||
    TIER1_FUNCTIONAL_NOUN_IDS.has(entry.id)
  ) {
    return 1;
  }
  if (tier2AssignedCount < 300) {
    return 2;
  }
  return 3;
}

export function getTierLabel(tier: FsrsTier): string {
  if (tier === 1) return 'Tier 1 · 50% Glue';
  if (tier === 2) return 'Tier 2 · Top 300 Roots';
  return 'Tier 3 · Extended Lemmas & Patterns';
}

function buildCardFromLexiconEntry(
  entry: QuranicRootEntry,
  tier: FsrsTier,
  nowMs: number
): FsrsCard {
  const firstSib = entry.siblings[0];
  const primaryArabic = firstSib?.arabic ?? entry.root;
  return {
    id: entry.id,
    compactRoot: entry.compactRoot,
    tier,
    tierLabel: getTierLabel(tier),
    arabic: primaryArabic,
    rootSpaced: entry.root,
    meaning: entry.meaning,
    frequency: entry.frequency,
    posCategory: entry.posCategory,
    verbForms: entry.verbForms,
    exampleArabic: firstSib?.arabic ?? entry.root,
    exampleTranslation: firstSib?.meaning ?? entry.meaning,
    surah: firstSib?.surah ?? 1,
    ayah: firstSib?.ayah ?? 1,
    stability: 0,
    difficulty: 5.0,
    reps: 0,
    lapses: 0,
    lastReview: null,
    dueAt: nowMs,
    intervalDays: 0,
    state: 'unseen',
  };
}

/**
 * Builds the deterministic pre-populated 3-tier FSRS vocabulary deck across:
 *  - Tier 1 (~76): Particles, Prepositions, Pronouns, Demonstratives & Inna/Kana sisters
 *  - Tier 2 (300): Highest-frequency triliteral roots with Verb Forms I–X
 *  - Tier 3 (~720+): Extended weak/hollow roots, nominal patterns & Madinah syntax lemmas
 */
export function buildInitialFsrsDeck(nowMs: number = Date.now()): FsrsDeckState {
  const cards: Record<string, FsrsCard> = {};
  let tier2Count = 0;

  for (const entry of QURANIC_ROOTS_LEXICON) {
    const tier = classifyEntryTier(entry, tier2Count);
    if (tier === 2) tier2Count++;
    cards[entry.id] = buildCardFromLexiconEntry(entry, tier, nowMs);
  }

  return {
    version: 1,
    updatedAt: nowMs,
    cards,
    totalReviews: 0,
    streakDays: 0,
    lastReviewDate: null,
  };
}

/** Computes FSRS retrievability R(t, S) in [0, 1] for elapsed days `t` and stability `S`. */
export function computeRetrievability(elapsedDays: number, stability: number): number {
  if (stability <= 0) return 0;
  const t = Math.max(0, elapsedDays);
  return Math.pow(1 + FSRS_FACTOR * (t / stability), FSRS_DECAY);
}

function ratingNumericValue(rating: FsrsRating): number {
  switch (rating) {
    case 'again':
      return 1;
    case 'hard':
      return 2;
    case 'good':
      return 3;
    case 'easy':
      return 4;
  }
}

/**
 * Core deterministic FSRS review step.
 * Guarantees monotonic intervals: Again < Hard < Good < Easy.
 */
export function reviewFsrsCard(
  card: FsrsCard,
  rating: FsrsRating,
  nowMs: number = Date.now()
): FsrsCard {
  const g = ratingNumericValue(rating);
  const isFirstReview = card.reps === 0 || card.lastReview === null;

  let nextStability: number;
  let nextDifficulty: number;
  let nextIntervalDays: number;
  let nextLapses = card.lapses;
  const nextReps = card.reps + 1;

  if (isFirstReview) {
    nextStability = W_INIT_S[rating];
    nextDifficulty = clamp(W_INIT_D[rating], 1, 10);
    if (rating === 'again') {
      nextIntervalDays = 0;
      nextLapses += 1;
    } else if (rating === 'hard') {
      nextIntervalDays = 1;
    } else if (rating === 'good') {
      nextIntervalDays = 3;
    } else {
      nextIntervalDays = 8;
    }
  } else {
    const elapsedDays = Math.max(0.01, (nowMs - card.lastReview!) / DAY_MS);
    const retrievability = computeRetrievability(elapsedDays, Math.max(0.4, card.stability));

    // Mean-reverting FSRS difficulty update
    const deltaD = -0.75 * (g - 3);
    nextDifficulty = clamp(roundTo(0.85 * (card.difficulty + deltaD) + 0.15 * W_INIT_D.good), 1, 10);

    if (rating === 'again') {
      nextLapses += 1;
      // Lapse stability contraction
      nextStability = roundTo(
        Math.max(0.4, Math.min(card.stability * 0.45, 2.2 * Math.pow(nextDifficulty, -0.35)))
      );
      nextIntervalDays = 0;
    } else {
      const baseGrowth =
        1 +
        Math.exp(1.08) *
          (11 - nextDifficulty) *
          Math.pow(Math.max(0.5, card.stability), -0.18) *
          (Math.exp(0.95 * (1 - retrievability)) - 1);

      const ratingMultiplier = rating === 'hard' ? 0.65 : rating === 'good' ? 1.0 : 1.42;
      // Enforce minimum stability growth proportional to rating so Good/Easy never stagnate
      const minNextS =
        rating === 'hard'
          ? card.stability * 1.15
          : rating === 'good'
          ? card.stability * 1.65
          : card.stability * 2.25;

      nextStability = roundTo(clamp(Math.max(minNextS, card.stability * baseGrowth * ratingMultiplier), 0.5, 3650));

      const rawDays = Math.max(1, Math.round(nextStability));
      if (rating === 'hard') {
        nextIntervalDays = Math.max(1, Math.min(rawDays, Math.max(1, Math.round(card.intervalDays * 1.25))));
      } else if (rating === 'good') {
        nextIntervalDays = Math.max(card.intervalDays + 1, rawDays);
      } else {
        const goodEquivalent = Math.max(card.intervalDays + 1, Math.round(card.stability * 1.65));
        nextIntervalDays = Math.max(goodEquivalent + 2, rawDays);
      }
    }
  }

  let nextState: FsrsMasteryState = 'learning';
  if (rating === 'again') {
    nextState = 'learning';
  } else if (nextStability >= 7 || (rating === 'easy' && nextReps >= 1)) {
    nextState = 'mastered';
  }

  // 'again' schedules an immediate 10-minute relearn step
  const dueAt = rating === 'again' ? nowMs + 10 * 60_000 : nowMs + nextIntervalDays * DAY_MS;

  return {
    ...card,
    stability: roundTo(nextStability),
    difficulty: roundTo(nextDifficulty),
    reps: nextReps,
    lapses: nextLapses,
    lastReview: nowMs,
    dueAt,
    intervalDays: nextIntervalDays,
    state: nextState,
  };
}

export function formatFsrsIntervalLabel(intervalDays: number): string {
  if (intervalDays <= 0) return '10m';
  if (intervalDays === 1) return '1d';
  if (intervalDays < 30) return `${intervalDays}d`;
  if (intervalDays < 365) return `${Math.round((intervalDays / 30) * 10) / 10}mo`;
  return `${Math.round((intervalDays / 365) * 10) / 10}y`;
}

export function previewFsrsIntervals(
  card: FsrsCard,
  nowMs: number = Date.now()
): FsrsIntervalPreview[] {
  const ratings: FsrsRating[] = ['again', 'hard', 'good', 'easy'];
  return ratings.map((rating) => {
    const next = reviewFsrsCard(card, rating, nowMs);
    return {
      rating,
      intervalDays: next.intervalDays,
      label: formatFsrsIntervalLabel(next.intervalDays),
      nextState: next.state,
    };
  });
}

export function applyFsrsReviewToDeck(
  deck: FsrsDeckState,
  cardId: string,
  rating: FsrsRating,
  nowMs: number = Date.now()
): FsrsDeckState {
  const card = deck.cards[cardId];
  if (!card) return deck;
  const updated = reviewFsrsCard(card, rating, nowMs);
  const todayStr = new Date(nowMs).toISOString().slice(0, 10);
  let nextStreak = deck.streakDays;
  if (deck.lastReviewDate !== todayStr) {
    if (!deck.lastReviewDate) {
      nextStreak = 1;
    } else {
      const yesterdayStr = new Date(nowMs - DAY_MS).toISOString().slice(0, 10);
      nextStreak = deck.lastReviewDate === yesterdayStr ? deck.streakDays + 1 : 1;
    }
  }

  return {
    ...deck,
    updatedAt: nowMs,
    totalReviews: deck.totalReviews + 1,
    streakDays: nextStreak,
    lastReviewDate: todayStr,
    cards: {
      ...deck.cards,
      [cardId]: updated,
    },
  };
}

export interface DueQueueOptions {
  tier?: FsrsTier | 'all';
  focusIds?: string[];
  limit?: number;
  nowMs?: number;
  includeAheadIfEmpty?: boolean;
}

/**
 * Returns cards ordered cleanly for study:
 * 1) Explicit `focusIds` (e.g. "Drill These 5 Roots" from a Surah) come first cleanly.
 * 2) Due learning/mastered cards sorted by earliest `dueAt`, then descending Quran frequency.
 * 3) Unseen cards ordered Tier 1 -> Tier 2 -> Tier 3, highest Quran frequency first.
 */
export function getDueFsrsCards(deck: FsrsDeckState, options: DueQueueOptions = {}): FsrsCard[] {
  const {
    tier = 'all',
    focusIds,
    limit = 25,
    nowMs = Date.now(),
    includeAheadIfEmpty = true,
  } = options;

  const allCards = Object.values(deck.cards);

  if (focusIds && focusIds.length > 0) {
    const focusSet = new Set(focusIds);
    const focused = allCards
      .filter((c) => focusSet.has(c.id))
      .sort((a, b) => {
        if (a.state !== b.state) {
          const rank: Record<FsrsMasteryState, number> = { learning: 0, unseen: 1, mastered: 2 };
          return rank[a.state] - rank[b.state];
        }
        return b.frequency - a.frequency;
      });
    if (focused.length > 0) return focused.slice(0, limit);
  }

  const tierFiltered = tier === 'all' ? allCards : allCards.filter((c) => c.tier === tier);
  const dueReview = tierFiltered
    .filter((c) => c.state !== 'unseen' && c.dueAt <= nowMs)
    .sort((a, b) => a.dueAt - b.dueAt || b.frequency - a.frequency);

  const unseen = tierFiltered
    .filter((c) => c.state === 'unseen')
    .sort((a, b) => a.tier - b.tier || b.frequency - a.frequency);

  const combined = [...dueReview, ...unseen];
  if (combined.length === 0 && includeAheadIfEmpty) {
    return tierFiltered
      .slice()
      .sort((a, b) => a.dueAt - b.dueAt || b.frequency - a.frequency)
      .slice(0, limit);
  }

  return combined.slice(0, limit);
}

export function getDeckSummaryStats(
  deck: FsrsDeckState,
  nowMs: number = Date.now()
): FsrsDeckSummary {
  const cards = Object.values(deck.cards);
  let unseenCount = 0;
  let learningCount = 0;
  let masteredCount = 0;
  let dueCount = 0;
  let tier1Total = 0;
  let tier1Mastered = 0;
  let tier2Total = 0;
  let tier2Mastered = 0;
  let tier3Total = 0;
  let tier3Mastered = 0;

  for (const c of cards) {
    if (c.state === 'unseen') unseenCount++;
    else if (c.state === 'learning') learningCount++;
    else masteredCount++;

    if (c.state !== 'unseen' && c.dueAt <= nowMs) dueCount++;

    if (c.tier === 1) {
      tier1Total++;
      if (c.state === 'mastered') tier1Mastered++;
    } else if (c.tier === 2) {
      tier2Total++;
      if (c.state === 'mastered') tier2Mastered++;
    } else {
      tier3Total++;
      if (c.state === 'mastered') tier3Mastered++;
    }
  }

  return {
    totalCards: cards.length,
    unseenCount,
    learningCount,
    masteredCount,
    knownCount: masteredCount + learningCount,
    dueCount,
    tier1Total,
    tier1Mastered,
    tier2Total,
    tier2Mastered,
    tier3Total,
    tier3Mastered,
  };
}

/** Exports the user's FSRS deck progress (plus metadata) as formatted JSON for backup/sync. */
export function exportFsrsDeckJson(deck: FsrsDeckState): string {
  const reviewedCards: Record<string, Pick<
    FsrsCard,
    'id' | 'stability' | 'difficulty' | 'reps' | 'lapses' | 'lastReview' | 'dueAt' | 'intervalDays' | 'state'
  >> = {};

  for (const [id, c] of Object.entries(deck.cards)) {
    if (c.reps > 0 || c.state !== 'unseen') {
      reviewedCards[id] = {
        id: c.id,
        stability: c.stability,
        difficulty: c.difficulty,
        reps: c.reps,
        lapses: c.lapses,
        lastReview: c.lastReview,
        dueAt: c.dueAt,
        intervalDays: c.intervalDays,
        state: c.state,
      };
    }
  }

  return JSON.stringify(
    {
      schema: 'tajweed-studio-fsrs-v1',
      version: 1,
      exportedAt: new Date().toISOString(),
      updatedAt: deck.updatedAt,
      totalReviews: deck.totalReviews,
      streakDays: deck.streakDays,
      lastReviewDate: deck.lastReviewDate,
      reviewedCards,
    },
    null,
    2
  );
}

/** Imports a previously exported JSON FSRS deck backup, merging cleanly onto the full 3-tier deck. */
export function importFsrsDeckJson(jsonString: string, nowMs: number = Date.now()): FsrsDeckState {
  const parsed = JSON.parse(jsonString);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid FSRS JSON payload');
  }

  const base = buildInitialFsrsDeck(nowMs);
  const incomingCards =
    parsed.reviewedCards && typeof parsed.reviewedCards === 'object'
      ? parsed.reviewedCards
      : parsed.cards && typeof parsed.cards === 'object'
      ? parsed.cards
      : null;

  if (!incomingCards) {
    throw new Error('Backup JSON is missing reviewedCards/cards map');
  }

  for (const [id, patch] of Object.entries(incomingCards as Record<string, Partial<FsrsCard>>)) {
    const existing = base.cards[id];
    if (!existing || !patch) continue;
    const state: FsrsMasteryState =
      patch.state === 'mastered' || patch.state === 'learning' || patch.state === 'unseen'
        ? patch.state
        : existing.state;
    base.cards[id] = {
      ...existing,
      stability: typeof patch.stability === 'number' ? patch.stability : existing.stability,
      difficulty: typeof patch.difficulty === 'number' ? clamp(patch.difficulty, 1, 10) : existing.difficulty,
      reps: typeof patch.reps === 'number' ? Math.max(0, patch.reps) : existing.reps,
      lapses: typeof patch.lapses === 'number' ? Math.max(0, patch.lapses) : existing.lapses,
      lastReview: typeof patch.lastReview === 'number' ? patch.lastReview : existing.lastReview,
      dueAt: typeof patch.dueAt === 'number' ? patch.dueAt : existing.dueAt,
      intervalDays: typeof patch.intervalDays === 'number' ? patch.intervalDays : existing.intervalDays,
      state,
    };
  }

  base.updatedAt = typeof parsed.updatedAt === 'number' ? parsed.updatedAt : nowMs;
  base.totalReviews = typeof parsed.totalReviews === 'number' ? parsed.totalReviews : base.totalReviews;
  base.streakDays = typeof parsed.streakDays === 'number' ? parsed.streakDays : base.streakDays;
  base.lastReviewDate = typeof parsed.lastReviewDate === 'string' ? parsed.lastReviewDate : null;

  return base;
}

function mirrorDeckToIndexedDb(deck: FsrsDeckState): void {
  if (typeof window === 'undefined' || !('indexedDB' in window)) return;
  try {
    const req = window.indexedDB.open(FSRS_IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(FSRS_IDB_STORE)) {
        db.createObjectStore(FSRS_IDB_STORE);
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      try {
        const tx = db.transaction(FSRS_IDB_STORE, 'readwrite');
        tx.objectStore(FSRS_IDB_STORE).put(deck, FSRS_IDB_KEY);
      } catch {
        // Non-fatal IDB write error
      }
    };
  } catch {
    // Non-fatal IDB open error
  }
}

export type UnifiedComprehensionLevel = 'needs_review' | 'familiar' | 'mastered';

/** Maps an FSRS card's state/stability into the 3-level comprehension mastery scale. */
export function fsrsCardToComprehensionLevel(card: FsrsCard): UnifiedComprehensionLevel | null {
  if (card.state === 'unseen') return null;
  if (card.state === 'mastered') return 'mastered';
  return card.stability < 2.5 ? 'needs_review' : 'familiar';
}

/** Applies a comprehension mastery level ('needs_review' | 'familiar' | 'mastered') onto an FSRS card. */
export function applyComprehensionMasteryToCard(
  card: FsrsCard,
  level: UnifiedComprehensionLevel,
  nowMs: number = Date.now()
): FsrsCard {
  const rating: FsrsRating =
    level === 'mastered' ? 'easy' : level === 'familiar' ? 'good' : 'again';
  const reviewed = reviewFsrsCard(card, rating, nowMs);
  if (level === 'mastered' && reviewed.state !== 'mastered') {
    return { ...reviewed, state: 'mastered', stability: Math.max(reviewed.stability, 8.2) };
  }
  if (level === 'needs_review') {
    return {
      ...reviewed,
      state: 'learning',
      stability: Math.min(reviewed.stability, 1.2),
      dueAt: nowMs,
    };
  }
  if (level === 'familiar') {
    return {
      ...reviewed,
      state: 'learning',
      stability: Math.max(2.6, Math.min(reviewed.stability, 6.5)),
    };
  }
  return reviewed;
}

/** Migrates legacy `qts_quranic_comprehension` wordMastery records into an FSRS deck without overwriting reviewed cards. */
export function migrateLegacyComprehensionToFsrs(
  deck: FsrsDeckState,
  wordMastery: Record<string, string> | undefined,
  nowMs: number = Date.now()
): { deck: FsrsDeckState; migratedCount: number } {
  if (!wordMastery || typeof wordMastery !== 'object') {
    return { deck, migratedCount: 0 };
  }
  let migratedCount = 0;
  let nextCards: Record<string, FsrsCard> | null = null;

  for (const [id, rawLevel] of Object.entries(wordMastery)) {
    if (rawLevel !== 'needs_review' && rawLevel !== 'familiar' && rawLevel !== 'mastered') {
      continue;
    }
    const existing = (nextCards ?? deck.cards)[id];
    if (!existing || existing.state !== 'unseen') {
      continue;
    }
    if (!nextCards) {
      nextCards = { ...deck.cards };
    }
    nextCards[id] = applyComprehensionMasteryToCard(existing, rawLevel, nowMs);
    migratedCount += 1;
  }

  if (!nextCards || migratedCount === 0) {
    return { deck, migratedCount: 0 };
  }
  return {
    deck: {
      ...deck,
      updatedAt: nowMs,
      totalReviews: deck.totalReviews + migratedCount,
      cards: nextCards,
    },
    migratedCount,
  };
}

export function loadFsrsDeck(): FsrsDeckState {
  if (typeof window === 'undefined') {
    return buildInitialFsrsDeck(0);
  }
  const nowMs = Date.now();
  let deck: FsrsDeckState;
  try {
    const raw = window.localStorage.getItem(FSRS_STORAGE_KEY);
    deck = raw ? importFsrsDeckJson(raw, nowMs) : buildInitialFsrsDeck(nowMs);
  } catch {
    deck = buildInitialFsrsDeck(nowMs);
  }

  try {
    const legacyRaw = window.localStorage.getItem('qts_quranic_comprehension');
    if (legacyRaw) {
      const parsed = JSON.parse(legacyRaw) as { wordMastery?: Record<string, string> };
      const { deck: migrated, migratedCount } = migrateLegacyComprehensionToFsrs(
        deck,
        parsed?.wordMastery,
        nowMs
      );
      if (migratedCount > 0) {
        deck = migrated;
        window.localStorage.setItem(FSRS_STORAGE_KEY, exportFsrsDeckJson(deck));
      }
    }
  } catch {
    // Ignore malformed legacy comprehension payload
  }

  return deck;
}

export function saveFsrsDeck(deck: FsrsDeckState): void {
  if (typeof window === 'undefined') return;
  try {
    const compactPayload = exportFsrsDeckJson(deck);
    window.localStorage.setItem(FSRS_STORAGE_KEY, compactPayload);
    mirrorDeckToIndexedDb(deck);
    window.dispatchEvent(new CustomEvent(FSRS_UPDATED_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}
