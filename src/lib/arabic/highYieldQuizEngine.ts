// ============================================================================
// lib/arabic/highYieldQuizEngine.ts — Active-Recall Grading, Distractors & Queue
// ============================================================================
// Pure deterministic functions driving the 4-mode High-Yield Vocab Studio:
//   1. FSRS Flashcards
//   2. Multiple Choice Test (same-POS distractors)
//   3. Ayah Fill-in-the-Blank (Cloze tap + typed Arabic/root)
//   4. Typed Meaning Fill-In (synonym + Levenshtein <= 1 typo tolerance)
// ============================================================================

import {
  HIGH_YIELD_VOCAB_320,
  HIGH_YIELD_VOCAB_BY_ID,
  type HighYieldVocabEntry,
} from '../../data/highYieldVocab';
import { SURAH_ROOT_PROFILES } from '../../data/surahRootProfiles';
import { calculateGlobalQuranComprehension } from './comprehensionEngine';
import { type FsrsDeckState } from './fsrsEngine';
import { normalizeArabicSurface } from './morphologyService';

export type VocabFilterMode = 'due' | 'tier1' | 'tier2' | 'tier3' | 'surah' | 'weak' | 'all';

export interface TypedMeaningGrade {
  isCorrect: boolean;
  matchType: 'exact' | 'synonym' | 'typo-tolerant' | 'incorrect';
  matchedTarget: string;
  distance: number;
}

export interface HighYieldVaultStats {
  totalWords: number;
  masteredCount: number;
  learningCount: number;
  dueCount: number;
  estimatedCoveragePct: number;
  quranCorpusCoveragePct: number;
}

export const STARRED_VOCAB_STORAGE_KEY = 'quranlab_high_yield_starred_v1';
export const WEAK_VOCAB_STORAGE_KEY = 'quranlab_high_yield_weak_v1';

/** Standard iterative Wagner-Fischer Levenshtein edit distance. */
export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  const la = a.length;
  const lb = b.length;
  if (la === 0) return lb;
  if (lb === 0) return la;

  const prev = new Array<number>(lb + 1);
  const curr = new Array<number>(lb + 1);
  for (let j = 0; j <= lb; j++) prev[j] = j;

  for (let i = 1; i <= la; i++) {
    curr[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= lb; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= lb; j++) prev[j] = curr[j];
  }
  return prev[lb];
}

function normalizeEnglishAnswer(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/['"`.,!?;:()\[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(to|the|a|an|be)\s+/i, '')
    .trim();
}

/**
 * Grades a learner's typed English meaning against `primaryMeaning` and `acceptedSynonyms`,
 * tolerating missing leading articles ('to', 'a', 'the') and Levenshtein distance <= 1
 * on targets of 4+ characters.
 */
export function gradeTypedMeaning(
  userInput: string,
  entry: HighYieldVocabEntry
): TypedMeaningGrade {
  const cleanedRaw = userInput.toLowerCase().trim();
  const normalizedInput = normalizeEnglishAnswer(userInput);

  if (!normalizedInput && !cleanedRaw) {
    return {
      isCorrect: false,
      matchType: 'incorrect',
      matchedTarget: entry.primaryMeaning,
      distance: 99,
    };
  }

  const primaryNorm = normalizeEnglishAnswer(entry.primaryMeaning);
  const rawPrimary = entry.primaryMeaning.toLowerCase().trim();

  if (cleanedRaw === rawPrimary || (normalizedInput && normalizedInput === primaryNorm)) {
    return {
      isCorrect: true,
      matchType: 'exact',
      matchedTarget: entry.primaryMeaning,
      distance: 0,
    };
  }

  const synonymCandidates = Array.from(
    new Set(
      entry.acceptedSynonyms
        .flatMap((s) => [s.toLowerCase().trim(), normalizeEnglishAnswer(s)])
        .filter((s) => s.length >= 2)
    )
  );

  for (const syn of synonymCandidates) {
    if (cleanedRaw === syn || (normalizedInput && normalizedInput === syn)) {
      return {
        isCorrect: true,
        matchType: 'synonym',
        matchedTarget: syn,
        distance: 0,
      };
    }
  }

  // Typo tolerance: Levenshtein distance <= 1 when target length >= 4
  const allTargets = Array.from(new Set([rawPrimary, primaryNorm, ...synonymCandidates])).filter(
    (t) => t.length >= 4
  );

  let bestDist = 99;
  let bestTarget = entry.primaryMeaning;
  for (const target of allTargets) {
    const d1 = levenshteinDistance(normalizedInput, target);
    const d2 = levenshteinDistance(cleanedRaw, target);
    const d = Math.min(d1, d2);
    if (d < bestDist) {
      bestDist = d;
      bestTarget = target;
    }
  }

  if (bestDist <= 1) {
    return {
      isCorrect: true,
      matchType: 'typo-tolerant',
      matchedTarget: bestTarget,
      distance: bestDist,
    };
  }

  return {
    isCorrect: false,
    matchType: 'incorrect',
    matchedTarget: entry.primaryMeaning,
    distance: bestDist,
  };
}

/** Grades typed Arabic Cloze input against the vocalized/bare word or normalized root. */
export function gradeClozeTypedInput(
  userInput: string,
  entry: HighYieldVocabEntry
): boolean {
  const normInput = normalizeArabicSurface(userInput);
  if (!normInput) return false;
  const normBare = normalizeArabicSurface(entry.bareArabic);
  const normRoot = normalizeArabicSurface(entry.root);
  const normId = normalizeArabicSurface(entry.id);
  return normInput === normBare || normInput === normRoot || normInput === normId;
}

/**
 * Generates `count` distinct distractors sharing the exact same `partOfSpeech`
 * (falling back cleanly to same `tier`, then rest of pool if needed).
 */
export function generateSamePosDistractors(
  target: HighYieldVocabEntry,
  pool: HighYieldVocabEntry[] = HIGH_YIELD_VOCAB_320,
  count = 3,
  seedOffset = 0
): HighYieldVocabEntry[] {
  const targetMeaningNorm = normalizeEnglishAnswer(target.primaryMeaning);
  const seenMeanings = new Set<string>([targetMeaningNorm]);
  const chosen: HighYieldVocabEntry[] = [];

  const buckets = [
    pool.filter((c) => c.id !== target.id && c.partOfSpeech === target.partOfSpeech),
    pool.filter((c) => c.id !== target.id && c.tier === target.tier),
    pool.filter((c) => c.id !== target.id),
  ];

  // Deterministic pseudo-hash rotation so items distribute evenly across sessions & tests
  let baseHash = seedOffset;
  for (let i = 0; i < target.id.length; i++) {
    baseHash = (baseHash * 31 + target.id.charCodeAt(i)) >>> 0;
  }

  for (const bucket of buckets) {
    if (chosen.length >= count || bucket.length === 0) continue;
    const step = bucket.length > 7 ? 7 : 1;
    let idx = baseHash % bucket.length;
    let visited = 0;
    while (visited < bucket.length && chosen.length < count) {
      const candidate = bucket[idx];
      const meaningNorm = normalizeEnglishAnswer(candidate.primaryMeaning);
      if (!seenMeanings.has(meaningNorm) && !chosen.some((x) => x.id === candidate.id)) {
        seenMeanings.add(meaningNorm);
        chosen.push(candidate);
      }
      idx = (idx + step) % bucket.length;
      visited++;
    }
  }

  return chosen.slice(0, count);
}

/** Builds shuffled 4-option choices including the target cleanly. */
export function buildQuizChoices(
  target: HighYieldVocabEntry,
  pool: HighYieldVocabEntry[] = HIGH_YIELD_VOCAB_320,
  seedOffset = 0
): HighYieldVocabEntry[] {
  const distractors = generateSamePosDistractors(target, pool, 3, seedOffset);
  const combined = [target, ...distractors];
  // Deterministic Fisher-Yates rotation seeded by target.quranFrequency + seedOffset
  let s = (target.quranFrequency + seedOffset * 17) >>> 0;
  for (let i = combined.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    const tmp = combined[i];
    combined[i] = combined[j];
    combined[j] = tmp;
  }
  return combined;
}

/** Computes aggregate High-Yield Vault stats synced live with `FsrsDeckState` & Surah comprehension. */
export function getHighYieldVocabStats(
  fsrsDeck: FsrsDeckState,
  nowMs: number = Date.now()
): HighYieldVaultStats {
  let masteredCount = 0;
  let learningCount = 0;
  let dueCount = 0;
  let totalFreqWeight = 0;
  let knownFreqWeight = 0;

  for (const item of HIGH_YIELD_VOCAB_320) {
    totalFreqWeight += item.quranFrequency;
    const card = fsrsDeck.cards[item.id];
    if (!card || card.state === 'unseen') {
      dueCount++;
    } else if (card.state === 'mastered') {
      masteredCount++;
      knownFreqWeight += item.quranFrequency;
      if (card.dueAt <= nowMs) dueCount++;
    } else {
      learningCount++;
      knownFreqWeight += item.quranFrequency * 0.4;
      if (card.dueAt <= nowMs) dueCount++;
    }
  }

  // The top 320 high-frequency entries cover ~82% of Quranic word occurrences
  const estimatedCoveragePct =
    totalFreqWeight > 0
      ? Math.min(85, Math.round((knownFreqWeight / totalFreqWeight) * 82))
      : 0;
  const globalComp = calculateGlobalQuranComprehension(fsrsDeck);

  return {
    totalWords: HIGH_YIELD_VOCAB_320.length,
    masteredCount,
    learningCount,
    dueCount,
    estimatedCoveragePct,
    quranCorpusCoveragePct: globalComp.overallComprehensionPct,
  };
}

/**
 * Returns unlearned High-Yield Vocab items occurring inside a specific Surah (1..114),
 * ordered by frequency inside that Surah so comprehension jumps fastest.
 */
export function getUnlearnedVocabForSurah(
  surahId: number,
  fsrsDeck: FsrsDeckState,
  includeLearning = true
): Array<HighYieldVocabEntry & { countInSurah: number }> {
  const profile = SURAH_ROOT_PROFILES[surahId];
  if (!profile) return [];

  const matches: Array<HighYieldVocabEntry & { countInSurah: number }> = [];
  for (const [rootId, countInSurah] of profile[2]) {
    const entry = HIGH_YIELD_VOCAB_BY_ID[rootId];
    if (!entry) continue;
    const state = fsrsDeck.cards[rootId]?.state ?? 'unseen';
    if (state === 'unseen' || (includeLearning && state === 'learning')) {
      matches.push({ ...entry, countInSurah });
    }
  }

  matches.sort((a, b) => b.countInSurah - a.countInSurah || b.quranFrequency - a.quranFrequency);
  return matches;
}

export interface QueueFilterOptions {
  filterMode: VocabFilterMode;
  surahId?: number;
  fsrsDeck: FsrsDeckState;
  weakIds?: string[];
  starredIds?: string[];
  nowMs?: number;
}

export function buildHighYieldStudyQueue(opts: QueueFilterOptions): HighYieldVocabEntry[] {
  const {
    filterMode,
    surahId = 1,
    fsrsDeck,
    weakIds = [],
    starredIds = [],
    nowMs = Date.now(),
  } = opts;

  if (filterMode === 'surah') {
    const surahItems = getUnlearnedVocabForSurah(surahId, fsrsDeck, true);
    if (surahItems.length > 0) return surahItems;
    // Fallback to all high-yield words appearing in this Surah if all already mastered
    const profile = SURAH_ROOT_PROFILES[surahId];
    if (profile) {
      return profile[2]
        .map(([rid]) => HIGH_YIELD_VOCAB_BY_ID[rid])
        .filter((x): x is HighYieldVocabEntry => Boolean(x));
    }
    return HIGH_YIELD_VOCAB_320.slice(0, 20);
  }

  if (filterMode === 'weak') {
    const mergedIds = Array.from(new Set([...weakIds, ...starredIds]));
    const weakEntries = mergedIds
      .map((id) => HIGH_YIELD_VOCAB_BY_ID[id])
      .filter((x): x is HighYieldVocabEntry => Boolean(x));
    if (weakEntries.length > 0) return weakEntries.slice(0, 10);
    // Otherwise return currently 'learning' or lowest-stability cards
    const learning = HIGH_YIELD_VOCAB_320.filter(
      (item) => fsrsDeck.cards[item.id]?.state === 'learning'
    );
    if (learning.length > 0) return learning.slice(0, 10);
    return HIGH_YIELD_VOCAB_320.slice(0, 10);
  }

  if (filterMode === 'tier1') {
    return HIGH_YIELD_VOCAB_320.filter((i) => i.tier === '1: Top 50% Glue');
  }
  if (filterMode === 'tier2') {
    return HIGH_YIELD_VOCAB_320.filter((i) => i.tier === '2: Core 80% Nouns & Attributes');
  }
  if (filterMode === 'tier3') {
    return HIGH_YIELD_VOCAB_320.filter((i) => i.tier === '3: Essential Quranic Verbs');
  }
  if (filterMode === 'all') {
    return HIGH_YIELD_VOCAB_320;
  }

  // 'due': review due items first, then unseen ranked by frequency
  const dueReviews = HIGH_YIELD_VOCAB_320.filter((item) => {
    const c = fsrsDeck.cards[item.id];
    return c && c.state !== 'unseen' && c.dueAt <= nowMs;
  }).sort((a, b) => (fsrsDeck.cards[a.id]?.dueAt ?? 0) - (fsrsDeck.cards[b.id]?.dueAt ?? 0));

  const unseen = HIGH_YIELD_VOCAB_320.filter((item) => {
    const c = fsrsDeck.cards[item.id];
    return !c || c.state === 'unseen';
  });

  const combined = [...dueReviews, ...unseen];
  return combined.length > 0 ? combined : HIGH_YIELD_VOCAB_320;
}
