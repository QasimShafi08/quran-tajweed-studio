const SKELETON_DIACRITICS_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

export interface ReshapeStats {
  rawCount: number;
  reshapedCount: number;
  splitsRepaired: number;
  mergesRepaired: number;
  stuttersDropped: number;
}

export interface ReshapeTokensResult {
  tokens: string[];
  sourceIndices: number[];
  stats: ReshapeStats;
}

/**
 * Strips Quranic diacritics/harakat, tatweel, normalizes Hamza/Alif/Maqsura/TaMarbuta,
 * and splits on whitespace.
 */
export function normalizeArabicSkeleton(input: string): string[] {
  if (!input) return [];
  const cleaned = input
    .replace(SKELETON_DIACRITICS_RE, '')
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\u0621-\u064A\s]/g, ' ')
    .trim();

  if (!cleaned) return [];
  return cleaned.split(/\s+/).filter(Boolean);
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j += 1) prev[j] = j;

  for (let i = 1; i <= m; i += 1) {
    curr[0] = i;
    const chA = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j += 1) {
      const cost = chA === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[n];
}

function normalizedLevenshtein(a: string, b: string): number {
  if (!a && !b) return 1;
  if (!a || !b) return 0;
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  return Math.max(0, 1 - levenshtein(a, b) / maxLen);
}

function stripAlif(s: string): string {
  return s.replace(/ا/g, '');
}

const MAX_SIM_CACHE_ENTRIES = 30_000;
const similarityCache = new Map<string, number>();

export function arabicWordSimilarity(a: string, b: string): number {
  const key = a <= b ? `${a}\u0000${b}` : `${b}\u0000${a}`;
  const cached = similarityCache.get(key);
  if (cached !== undefined) {
    // Refresh LRU order
    similarityCache.delete(key);
    similarityCache.set(key, cached);
    return cached;
  }

  const sim = Math.max(
    normalizedLevenshtein(a, b),
    normalizedLevenshtein(stripAlif(a), stripAlif(b))
  );

  if (similarityCache.size >= MAX_SIM_CACHE_ENTRIES) {
    const oldestKey = similarityCache.keys().next().value;
    if (oldestKey !== undefined) {
      similarityCache.delete(oldestKey);
    }
  }
  similarityCache.set(key, sim);
  return sim;
}

function hasSingleLocalMatch(
  token: string,
  expected: string[],
  winStart: number,
  winEnd: number,
  minSim = 0.7
): boolean {
  for (let k = winStart; k <= winEnd; k += 1) {
    if (arabicWordSimilarity(token, expected[k]) >= minSim) {
      return true;
    }
  }
  return false;
}

function hasConsecutiveIdenticalExpected(
  expected: string[],
  winStart: number,
  winEnd: number
): boolean {
  for (let k = winStart; k < winEnd; k += 1) {
    if (expected[k] === expected[k + 1]) {
      return true;
    }
  }
  return false;
}

/**
 * Pre-alignment Arabic clitic split/merge & stutter filter.
 * Preserves `sourceIndices` mapping back to the original ASR hypothesis stream.
 */
export function reshapeTokens(
  hypothesis: string[],
  expected: string[],
  threshold = 0.85
): ReshapeTokensResult {
  const tokens: string[] = [];
  const sourceIndices: number[] = [];
  let splitsRepaired = 0;
  let mergesRepaired = 0;
  let stuttersDropped = 0;

  let i = 0;
  while (i < hypothesis.length) {
    const cur = hypothesis[i];
    const winStart = Math.max(0, i - 4);
    const winEnd = Math.min(expected.length - 1, i + 7);

    // 3. Duplicate stutter filter
    if (
      i > 0 &&
      cur === hypothesis[i - 1] &&
      !hasConsecutiveIdenticalExpected(expected, winStart, winEnd)
    ) {
      stuttersDropped += 1;
      i += 1;
      continue;
    }

    const curHasMatch =
      winEnd >= winStart && hasSingleLocalMatch(cur, expected, winStart, winEnd, 0.7);

    // 1. 1-to-2 Split (e.g. merged clitic hypothesis[i] matching expected[k] + expected[k+1])
    if (!curHasMatch && winEnd > winStart) {
      let splitMatched = false;
      for (let k = winStart; k < winEnd; k += 1) {
        const joinedExpected = expected[k] + expected[k + 1];
        if (arabicWordSimilarity(cur, joinedExpected) >= threshold) {
          tokens.push(expected[k], expected[k + 1]);
          sourceIndices.push(i, i);
          splitsRepaired += 1;
          splitMatched = true;
          break;
        }
      }
      if (splitMatched) {
        i += 1;
        continue;
      }
    }

    // 2. 2-to-1 Merge (e.g. split hypothesis[i] + hypothesis[i+1] matching expected[k])
    if (i + 1 < hypothesis.length && winEnd >= winStart) {
      const nextTok = hypothesis[i + 1];
      const nextHasMatch = hasSingleLocalMatch(nextTok, expected, winStart, winEnd, 0.7);
      if (!curHasMatch || !nextHasMatch) {
        const joinedHyp = cur + nextTok;
        let mergeMatched = false;
        for (let k = winStart; k <= winEnd; k += 1) {
          if (arabicWordSimilarity(joinedHyp, expected[k]) >= threshold) {
            tokens.push(expected[k]);
            sourceIndices.push(i + 1);
            mergesRepaired += 1;
            mergeMatched = true;
            break;
          }
        }
        if (mergeMatched) {
          i += 2;
          continue;
        }
      }
    }

    tokens.push(cur);
    sourceIndices.push(i);
    i += 1;
  }

  return {
    tokens,
    sourceIndices,
    stats: {
      rawCount: hypothesis.length,
      reshapedCount: tokens.length,
      splitsRepaired,
      mergesRepaired,
      stuttersDropped,
    },
  };
}
