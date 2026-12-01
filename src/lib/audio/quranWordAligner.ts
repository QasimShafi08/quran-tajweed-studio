// ============================================================================
// lib/audio/quranWordAligner.ts — Fuzzy Arabic Word Sequence Alignment
// & Mutashabihat Verse-Jump Detector for Hifz Blind Review
// ============================================================================

const MATCH_DIACRITICS_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

/**
 * Strips Tashkeel, Tatweel, and Quranic stop marks, and unifies Alif/Ya/Ta-Marbuta
 * variants for accurate spoken-vs-expected Arabic word comparison.
 */
export function normalizeArabicForMatching(text: string): string {
  if (!text) return '';
  return text
    .replace(MATCH_DIACRITICS_RE, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\u0621-\u064A\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    const chA = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j++) {
      const cost = chA === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[n];
}

export function wordSimilarity(aNorm: string, bNorm: string): number {
  if (!aNorm && !bNorm) return 1;
  if (!aNorm || !bNorm) return 0;
  if (aNorm === bNorm) return 1;
  const dist = levenshteinDistance(aNorm, bNorm);
  return Math.max(0, 1 - dist / Math.max(aNorm.length, bNorm.length));
}

export type WordAlignmentStatus = 'matched' | 'substituted' | 'skipped';

export interface AlignedWordToken {
  expectedIndex: number;
  expectedWord: string;
  spokenWord: string | null;
  status: WordAlignmentStatus;
  similarity: number;
}

export interface QuranWordAlignmentResult {
  tokens: AlignedWordToken[];
  matchedIndices: number[];
  substitutions: Array<{ expectedIndex: number; expectedWord: string; spokenWord: string }>;
  skippedIndices: number[];
  extraSpokenWords: string[];
  accuracyPct: number;
}

/**
 * Aligns a recognized Arabic word stream against the expected ayah words using
 * Needleman-Wunsch dynamic programming with Levenshtein word similarity.
 */
export function alignSpokenWordsToTarget(
  spokenText: string,
  expectedWords: string[],
  matchThreshold = 0.65
): QuranWordAlignmentResult {
  const spokenRaw = spokenText.trim().split(/\s+/).filter(Boolean);
  const expNorm = expectedWords.map((w) => normalizeArabicForMatching(w));
  const spkNorm = spokenRaw.map((w) => normalizeArabicForMatching(w));

  const m = expNorm.length;
  const n = spkNorm.length;

  if (m === 0) {
    return {
      tokens: [],
      matchedIndices: [],
      substitutions: [],
      skippedIndices: [],
      extraSpokenWords: spokenRaw,
      accuracyPct: 100,
    };
  }

  if (n === 0) {
    const tokens: AlignedWordToken[] = expectedWords.map((w, idx) => ({
      expectedIndex: idx,
      expectedWord: w,
      spokenWord: null,
      status: 'skipped',
      similarity: 0,
    }));
    return {
      tokens,
      matchedIndices: [],
      substitutions: [],
      skippedIndices: expectedWords.map((_, idx) => idx),
      extraSpokenWords: [],
      accuracyPct: 0,
    };
  }

  // DP score matrix (maximize alignment score)
  const GAP_EXPECTED = -0.65; // skip expected word
  const GAP_SPOKEN = -0.45; // extra spoken word
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  const simMatrix: number[][] = Array.from({ length: m }, () => new Array<number>(n).fill(0));

  for (let i = 1; i <= m; i++) dp[i][0] = i * GAP_EXPECTED;
  for (let j = 1; j <= n; j++) dp[0][j] = j * GAP_SPOKEN;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const sim = wordSimilarity(expNorm[i - 1], spkNorm[j - 1]);
      simMatrix[i - 1][j - 1] = sim;
      const pairScore = sim >= matchThreshold ? 1.0 + sim * 0.5 : sim - 0.5;

      const diag = dp[i - 1][j - 1] + pairScore;
      const up = dp[i - 1][j] + GAP_EXPECTED;
      const left = dp[i][j - 1] + GAP_SPOKEN;
      dp[i][j] = Math.max(diag, up, left);
    }
  }

  // Backtrack
  const tokens: AlignedWordToken[] = new Array(m);
  const extraSpokenWords: string[] = [];
  let i = m;
  let j = n;

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0) {
      const sim = simMatrix[i - 1][j - 1];
      const pairScore = sim >= matchThreshold ? 1.0 + sim * 0.5 : sim - 0.5;
      if (Math.abs(dp[i][j] - (dp[i - 1][j - 1] + pairScore)) < 1e-6) {
        const status: WordAlignmentStatus = sim >= matchThreshold ? 'matched' : 'substituted';
        tokens[i - 1] = {
          expectedIndex: i - 1,
          expectedWord: expectedWords[i - 1],
          spokenWord: spokenRaw[j - 1],
          status,
          similarity: sim,
        };
        i--;
        j--;
        continue;
      }
    }
    if (i > 0 && Math.abs(dp[i][j] - (dp[i - 1][j] + GAP_EXPECTED)) < 1e-6) {
      tokens[i - 1] = {
        expectedIndex: i - 1,
        expectedWord: expectedWords[i - 1],
        spokenWord: null,
        status: 'skipped',
        similarity: 0,
      };
      i--;
    } else {
      extraSpokenWords.unshift(spokenRaw[j - 1]);
      j--;
    }
  }

  const matchedIndices: number[] = [];
  const substitutions: Array<{ expectedIndex: number; expectedWord: string; spokenWord: string }> = [];
  const skippedIndices: number[] = [];

  for (const t of tokens) {
    if (t.status === 'matched') matchedIndices.push(t.expectedIndex);
    else if (t.status === 'substituted' && t.spokenWord) {
      substitutions.push({
        expectedIndex: t.expectedIndex,
        expectedWord: t.expectedWord,
        spokenWord: t.spokenWord,
      });
    } else {
      skippedIndices.push(t.expectedIndex);
    }
  }

  const accuracyPct = Math.round((matchedIndices.length / m) * 100);
  return {
    tokens,
    matchedIndices,
    substitutions,
    skippedIndices,
    extraSpokenWords,
    accuracyPct,
  };
}

export interface MutashabihatVerseRefLike {
  surah: number;
  ayah: number;
  surahName: string;
  arabic: string;
}

export interface MutashabihatEntryLike {
  id: string;
  topic: string;
  note: string;
  verses: [MutashabihatVerseRefLike, MutashabihatVerseRefLike];
}

export interface MutashabihatJumpAlert {
  id: string;
  topic: string;
  note: string;
  expected: MutashabihatVerseRefLike;
  jumpedTo: MutashabihatVerseRefLike;
  confidencePct: number;
}

function phraseSimilarity(aNorm: string, bNorm: string): number {
  const aWords = aNorm.split(' ').filter(Boolean);
  const bWords = bNorm.split(' ').filter(Boolean);
  if (aWords.length === 0 || bWords.length === 0) return 0;

  let matched = 0;
  for (const bw of bWords) {
    let best = 0;
    for (const aw of aWords) {
      const s = wordSimilarity(aw, bw);
      if (s > best) best = s;
    }
    if (best >= 0.72) matched += best;
  }
  const recall = matched / bWords.length;
  const fullSim = wordSimilarity(aNorm.replace(/\s+/g, ''), bNorm.replace(/\s+/g, ''));
  return 0.65 * recall + 0.35 * fullSim;
}

/**
 * Detects if the reciter accidentally jumped from the target ayah into a
 * similar-sounding Mutashabihat twin verse.
 */
export function detectMutashabihatJump(
  spokenText: string,
  expectedSurah: number,
  expectedAyah: number,
  entries: MutashabihatEntryLike[]
): MutashabihatJumpAlert | null {
  const spokenNorm = normalizeArabicForMatching(spokenText);
  if (spokenNorm.split(' ').filter(Boolean).length < 2) return null;

  let bestAlert: MutashabihatJumpAlert | null = null;
  let bestMargin = 0;

  for (const entry of entries) {
    const [v0, v1] = entry.verses;
    let current: MutashabihatVerseRefLike | null = null;
    let twin: MutashabihatVerseRefLike | null = null;

    if (v0.surah === expectedSurah && v0.ayah === expectedAyah) {
      current = v0;
      twin = v1;
    } else if (v1.surah === expectedSurah && v1.ayah === expectedAyah) {
      current = v1;
      twin = v0;
    }
    if (!current || !twin) continue;

    const currentSim = phraseSimilarity(spokenNorm, normalizeArabicForMatching(current.arabic));
    const twinSim = phraseSimilarity(spokenNorm, normalizeArabicForMatching(twin.arabic));
    const margin = twinSim - currentSim;

    if (twinSim >= 0.55 && margin >= 0.06 && margin > bestMargin) {
      bestMargin = margin;
      bestAlert = {
        id: entry.id,
        topic: entry.topic,
        note: entry.note,
        expected: current,
        jumpedTo: twin,
        confidencePct: Math.round(Math.min(99, twinSim * 100)),
      };
    }
  }

  return bestAlert;
}
