// ============================================================================
// lib/audio/ayahTimingEstimator.ts — Syllable-, Shaddah-, Ghunnah- &
// Madd-Weighted Word Timing Estimator for Dual Qari vs. User Pace Tracking
// ============================================================================

import {
  detectWordTajweedRules,
  type AyahContextOptions,
  type CompositeWordScore,
  type WordMasteryStatus,
} from '../tajweedRules';

export interface EstimatedWordTiming {
  wordIndex: number;
  word: string;
  weight: number;
  targetBeats: number;
  startSec: number;
  endSec: number;
  durationSec: number;
}

export interface LivePacingDelta {
  deltaSec: number;
  label: string;
  tone: 'on_pace' | 'rushing' | 'holding';
}

export interface WordDurationComparison {
  wordIndex: number;
  word: string;
  qariDurationSec: number;
  userDurationSec: number | null;
  score: number | null;
  status: WordMasteryStatus | 'pending';
}

const SHADDAH = '\u0651';
const DAGGER_ALIF = '\u0670';
const MADDAH = '\u0653';
const HARAKAT_RE = /[\u064E\u064F\u0650\u064B\u064C\u064D\u0652\u06E1]/g;
const STRIP_NON_BASE_RE = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

/**
 * Computes a phonetic duration weight for a single Arabic word based on:
 *  - Base syllable count (short harakat + base consonant clusters)
 *  - Shaddah gemination (+0.85 beat weight each)
 *  - Ghunnah nasal holds (+1.6 beat weight)
 *  - Calibrated Madd beats (2 / 4 / 5 / 6 harakat)
 */
export function computeWordTimingWeight(
  word: string,
  wordIndex: number,
  nextWord?: string,
  prevWord?: string,
  isLastWord = false,
  context?: AyahContextOptions
): { weight: number; targetBeats: number } {
  const baseLetters = word.replace(STRIP_NON_BASE_RE, '').trim();
  const harakatMatches = word.match(HARAKAT_RE) ?? [];
  const baseSyllables = Math.max(1.5, baseLetters.length * 0.65 + harakatMatches.length * 0.35);

  const shaddahCount = (word.match(new RegExp(SHADDAH, 'g')) ?? []).length;
  let weight = baseSyllables + shaddahCount * 0.85;
  let targetBeats = 1;

  const rules = detectWordTajweedRules(
    word,
    wordIndex,
    nextWord,
    prevWord,
    isLastWord,
    context
  );

  let maddBeats = 0;
  let hasGhunnah = false;
  for (const r of rules) {
    if (r.family === 'madd' && r.targetBeats && r.targetBeats > maddBeats) {
      maddBeats = r.targetBeats;
    }
    if (r.family === 'nasal' && r.targetBeats && r.targetBeats >= 2) {
      hasGhunnah = true;
    }
  }

  if (maddBeats > 0) {
    weight += maddBeats * 0.9;
    targetBeats = Math.max(targetBeats, maddBeats);
  } else if (word.includes(DAGGER_ALIF) || word.includes(MADDAH)) {
    weight += 1.8;
    targetBeats = Math.max(targetBeats, 2);
  }

  if (hasGhunnah) {
    weight += 1.6;
    targetBeats = Math.max(targetBeats, 2);
  }

  return {
    weight: Math.max(1.0, Math.round(weight * 100) / 100),
    targetBeats,
  };
}

/**
 * Produces cumulative [startSec, endSec] intervals for each Arabic word,
 * weighted by syllable count, Shaddah, Ghunnah, and Madd beats.
 */
export function estimateAyahWordTimings(
  words: string[],
  totalDurationSec: number,
  beatMs = 260,
  context?: AyahContextOptions
): EstimatedWordTiming[] {
  if (words.length === 0) return [];

  const weighted = words.map((w, idx) =>
    computeWordTimingWeight(
      w,
      idx,
      words[idx + 1],
      words[idx - 1],
      idx === words.length - 1,
      context
    )
  );

  const totalWeight = weighted.reduce((acc, item) => acc + item.weight, 0) || 1;
  const effectiveDuration =
    Number.isFinite(totalDurationSec) && totalDurationSec > 0
      ? totalDurationSec
      : Math.max(1.2, (totalWeight * Math.max(140, beatMs)) / 1000);

  let cursor = 0;
  return words.map((word, idx) => {
    const item = weighted[idx];
    const durationSec = (item.weight / totalWeight) * effectiveDuration;
    const startSec = cursor;
    const endSec = idx === words.length - 1 ? effectiveDuration : cursor + durationSec;
    cursor = endSec;
    return {
      wordIndex: idx,
      word,
      weight: item.weight,
      targetBeats: item.targetBeats,
      startSec,
      endSec,
      durationSec: endSec - startSec,
    };
  });
}

/**
 * Finds the active word index for a given playback timestamp in seconds.
 */
export function findWordIndexAtTime(
  timings: EstimatedWordTiming[],
  currentSec: number
): number {
  if (timings.length === 0) return 0;
  if (currentSec <= 0) return 0;
  for (let i = 0; i < timings.length; i++) {
    if (currentSec <= timings[i].endSec) return i;
  }
  return timings.length - 1;
}

/**
 * Computes live pacing delta comparing user elapsed time at activeWordIndex
 * against the Qari's expected cumulative time at that word.
 */
export function computeLivePacingDelta(
  timings: EstimatedWordTiming[],
  activeWordIndex: number,
  userElapsedSec: number
): LivePacingDelta {
  if (timings.length === 0) {
    return { deltaSec: 0, label: 'On Pace', tone: 'on_pace' };
  }
  const idx = Math.max(0, Math.min(timings.length - 1, activeWordIndex));
  const expectedMidSec = (timings[idx].startSec + timings[idx].endSec) / 2;
  const deltaSec = Math.round((userElapsedSec - expectedMidSec) * 10) / 10;

  if (Math.abs(deltaSec) <= 0.25) {
    return { deltaSec: 0, label: 'On Pace', tone: 'on_pace' };
  }
  if (deltaSec < -0.25) {
    return {
      deltaSec,
      label: `Rushing ${deltaSec.toFixed(1)}s`,
      tone: 'rushing',
    };
  }
  return {
    deltaSec,
    label: `Holding +${deltaSec.toFixed(1)}s`,
    tone: 'holding',
  };
}

/**
 * Builds post-take per-word Qari vs. Your Duration comparison rows.
 */
export function buildWordDurationComparisons(
  timings: EstimatedWordTiming[],
  decodedWords: Array<{ firstMs: number; lastMs: number }>,
  compositeScores: CompositeWordScore[]
): WordDurationComparison[] {
  const scoreMap = new Map(compositeScores.map((s) => [s.wordIndex, s]));
  return timings.map((t) => {
    const dt = decodedWords[t.wordIndex];
    const comp = scoreMap.get(t.wordIndex);
    const userDurationSec =
      dt && dt.lastMs >= dt.firstMs
        ? Math.max(0.1, Math.round(((dt.lastMs - dt.firstMs) / 1000) * 10) / 10)
        : null;
    return {
      wordIndex: t.wordIndex,
      word: t.word,
      qariDurationSec: Math.round(t.durationSec * 10) / 10,
      userDurationSec,
      score: comp ? comp.score : null,
      status: comp ? comp.status : 'pending',
    };
  });
}
