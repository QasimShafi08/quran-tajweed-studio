// ============================================================================
// lib/hifz/hifzReviewEngine.ts — 3-Level Blind Hifz Masking, Recall Scoring
// & Spaced-Repetition Queue Persistence
// ============================================================================

export type BlindnessLevel = 'first_word' | 'first_letter' | 'pure_blind';

export interface BlindWordDisplay {
  wordIndex: number;
  displayText: string;
  isHidden: boolean;
  isPeeked: boolean;
  isRevealed: boolean;
}

export interface HifzTakeScoreInput {
  totalWords: number;
  revealedCount: number;
  peekCount: number;
  swapCount: number;
  tajweedIntegrityPct: number;
}

export interface HifzTakeScore {
  memoryRecallPct: number;
  tajweedIntegrityPct: number;
  status: 'mastered' | 'needs_review';
}

export interface HifzSrsEntry {
  id: string;
  surah: number;
  ayahStart: number;
  ayahEnd: number;
  level: BlindnessLevel;
  memoryRecallPct: number;
  tajweedIntegrityPct: number;
  intervalDays: number;
  dueAt: number;
  lastReviewedAt: number;
}

export const HIFZ_SRS_STORAGE_KEY = 'quranlab_hifz_srs_v1';
export const HIFZ_UPDATED_EVENT = 'quranlab-hifz-updated';

const DIACRITICS_RE = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

/**
 * Formats a single Arabic word according to the selected progressive blindness level
 * and whether it has already been spoken/revealed or peeked.
 */
export function formatWordForBlindMode(
  word: string,
  wordIndex: number,
  level: BlindnessLevel,
  revealedIndices: Set<number>,
  peekedIndices: Set<number>
): BlindWordDisplay {
  const isRevealed = revealedIndices.has(wordIndex);
  const isPeeked = peekedIndices.has(wordIndex);

  if (isRevealed || isPeeked) {
    return {
      wordIndex,
      displayText: word,
      isHidden: false,
      isPeeked,
      isRevealed,
    };
  }

  if (level === 'first_word' && wordIndex === 0) {
    return {
      wordIndex,
      displayText: word,
      isHidden: false,
      isPeeked: false,
      isRevealed: true,
    };
  }

  if (level === 'first_letter') {
    const base = word.replace(DIACRITICS_RE, '').trim();
    const firstChar = base.charAt(0) || word.charAt(0) || '•';
    return {
      wordIndex,
      displayText: `${firstChar}•••`,
      isHidden: true,
      isPeeked: false,
      isRevealed: false,
    };
  }

  return {
    wordIndex,
    displayText: '••••',
    isHidden: true,
    isPeeked: false,
    isRevealed: false,
  };
}

/**
 * Scores a blind Hifz recitation take across Memory Recall % and Tajweed Integrity %.
 */
export function scoreHifzTake(input: HifzTakeScoreInput): HifzTakeScore {
  const total = Math.max(1, input.totalWords);
  const rawCoverage = (Math.min(total, Math.max(0, input.revealedCount)) / total) * 100;
  const penalty = input.peekCount * 8 + input.swapCount * 10;
  const memoryRecallPct = Math.max(0, Math.min(100, Math.round(rawCoverage - penalty)));
  const tajweedIntegrityPct = Math.max(0, Math.min(100, Math.round(input.tajweedIntegrityPct)));
  return {
    memoryRecallPct,
    tajweedIntegrityPct,
    status: memoryRecallPct >= 90 && tajweedIntegrityPct >= 85 ? 'mastered' : 'needs_review',
  };
}

export function loadHifzSrsQueue(): HifzSrsEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(HIFZ_SRS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHifzReviewResult(params: {
  surah: number;
  ayahStart: number;
  ayahEnd: number;
  level: BlindnessLevel;
  memoryRecallPct: number;
  tajweedIntegrityPct: number;
  now?: number;
}): HifzSrsEntry[] {
  const now = params.now ?? Date.now();
  const id = `${params.surah}:${params.ayahStart}-${params.ayahEnd}`;
  const existing = loadHifzSrsQueue();
  const prev = existing.find((e) => e.id === id);

  const passed = params.memoryRecallPct >= 85 && params.tajweedIntegrityPct >= 80;
  const nextIntervalDays = passed
    ? Math.min(30, prev ? Math.max(1, prev.intervalDays * 2) : 2)
    : 1;

  const entry: HifzSrsEntry = {
    id,
    surah: params.surah,
    ayahStart: params.ayahStart,
    ayahEnd: params.ayahEnd,
    level: params.level,
    memoryRecallPct: params.memoryRecallPct,
    tajweedIntegrityPct: params.tajweedIntegrityPct,
    intervalDays: nextIntervalDays,
    dueAt: now + nextIntervalDays * 86_400_000,
    lastReviewedAt: now,
  };

  const nextList = [entry, ...existing.filter((e) => e.id !== id)].slice(0, 40);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(HIFZ_SRS_STORAGE_KEY, JSON.stringify(nextList));
      window.dispatchEvent(new CustomEvent(HIFZ_UPDATED_EVENT));
    } catch {
      // ignore
    }
  }
  return nextList;
}

export function getDueHifzReviews(now = Date.now()): HifzSrsEntry[] {
  return loadHifzSrsQueue().filter((e) => e.dueAt <= now);
}
