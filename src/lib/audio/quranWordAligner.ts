// ============================================================================
// lib/audio/quranWordAligner.ts — Needleman-Wunsch + Dual-Mode Tracking/Search
// Quran Recitation Aligner (ported from yayaiu6/Real-Time-Quran-recitation-tracker-System)
// & Mutashabihat Verse-Jump Detector
// ============================================================================

import { normalizeArabicSkeleton, reshapeTokens } from '../asr/reshape';
import { useDevConsoleStore } from '../stores/devConsoleStore';

const MATCH_DIACRITICS_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

/**
 * Strips Tashkeel ([\u064B-\u065F\u0670]), Tatweel (\u0640), Waqf marks ([\u06D6-\u06ED]),
 * and normalizes Alif variants (أ إ آ ٱ → ا), Alif Maqsurah (ى → ي), and Ta-Marbuta (ة → ه)
 * for text-space matching while preserving original Uthmani glyphs for display.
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

export type WordAlignmentStatus = 'correct' | 'substituted' | 'skipped' | 'repeated';

export interface AlignedWordToken {
  expectedIndex: number;
  expectedWord: string;
  spokenWord: string | null;
  spokenText?: string;
  mistakeReason?: 'substituted' | 'skipped' | 'tajweed';
  status: WordAlignmentStatus;
  similarity: number;
}

export interface QuranWordAlignmentResult {
  tokens: AlignedWordToken[];
  matchedIndices: number[];
  substitutions: Array<{ expectedIndex: number; expectedWord: string; spokenWord: string }>;
  skippedIndices: number[];
  repeatedSpokenWords: string[];
  extraSpokenWords: string[];
  accuracyPct: number;
  sourceIndices?: number[];
}

/**
 * Scores a candidate Quran segment Q against normalized transcript T:
 * 0.7 * (1 - Lev(T, Q) / max(|T|, |Q|)) - 0.3 * (|len(T) - len(Q)| / max(|T|, |Q|))
 */
export function scoreQuranSegment(transcriptNorm: string, candidateNorm: string): number {
  const maxLen = Math.max(transcriptNorm.length, candidateNorm.length);
  if (maxLen === 0) return 0;
  const lev = levenshteinDistance(transcriptNorm, candidateNorm);
  const lenDiff = Math.abs(transcriptNorm.length - candidateNorm.length);
  return 0.7 * (1 - lev / maxLen) - 0.3 * (lenDiff / maxLen);
}

export interface BestQuranSegmentMatch {
  startIndex: number;
  endIndex: number; // exclusive
  score: number;
  words: string[];
}

/**
 * Sliding-window segment scorer (min_len=3, max_len=25, stride=2) over a word window.
 */
export function findBestQuranSegment(
  spokenText: string,
  corpusWords: string[],
  rangeStart = 0,
  rangeEnd = corpusWords.length,
  minLen = 3,
  maxLen = 25,
  stride = 2
): BestQuranSegmentMatch {
  const tNorm = normalizeArabicForMatching(spokenText);
  const safeStart = Math.max(0, rangeStart);
  const safeEnd = Math.min(corpusWords.length, rangeEnd);
  const available = safeEnd - safeStart;

  if (!tNorm || available <= 0) {
    return { startIndex: safeStart, endIndex: safeStart, score: 0, words: [] };
  }

  const effMin = Math.min(minLen, available);
  const effMax = Math.min(maxLen, available);
  const spokenWordCount = tNorm.split(' ').filter(Boolean).length;

  let best: BestQuranSegmentMatch = {
    startIndex: safeStart,
    endIndex: Math.min(safeEnd, safeStart + effMin),
    score: -1,
    words: corpusWords.slice(safeStart, Math.min(safeEnd, safeStart + effMin)),
  };

  for (let start = safeStart; start <= safeEnd - effMin; start += stride) {
    for (let len = effMin; len <= effMax && start + len <= safeEnd; len += 1) {
      // Prune segments wildly longer/shorter than spoken utterance when corpus is large
      if (available > 30 && Math.abs(len - spokenWordCount) > 8) continue;
      const segWords = corpusWords.slice(start, start + len);
      const qNorm = normalizeArabicForMatching(segWords.join(' '));
      const score = scoreQuranSegment(tNorm, qNorm);
      if (score > best.score) {
        best = { startIndex: start, endIndex: start + len, score, words: segWords };
      }
    }
  }

  return best;
}

/**
 * Needleman-Wunsch dynamic programming word aligner classifying every word as
 * `correct` (match_score >= 0.72), `substituted`, `skipped`, or `repeated`.
 */
export function alignSpokenWordsToTarget(
  spokenText: string,
  expectedWords: string[],
  matchThreshold = 0.72
): QuranWordAlignmentResult {
  const spokenRaw = spokenText.trim().split(/\s+/).filter(Boolean);
  const expNorm = expectedWords.map((w) => normalizeArabicForMatching(w));
  const rawSpkNorm = spokenRaw.map((w) => normalizeArabicForMatching(w));
  const reshapeEnabled = useDevConsoleStore.getState().abDebugToggles.tokenReshapingEnabled;
  const reshaped = reshapeEnabled
    ? reshapeTokens(
        normalizeArabicSkeleton(spokenText),
        expectedWords.map((w) => normalizeArabicSkeleton(w).join(''))
      )
    : {
        tokens: rawSpkNorm,
        sourceIndices: rawSpkNorm.map((_, idx) => idx),
        stats: {
          rawCount: rawSpkNorm.length,
          reshapedCount: rawSpkNorm.length,
          splitsRepaired: 0,
          mergesRepaired: 0,
          stuttersDropped: 0,
        },
      };
  useDevConsoleStore.getState().pulseReshapeTelemetry(reshaped.stats);
  const spkNorm = reshaped.tokens;

  const m = expNorm.length;
  const n = spkNorm.length;

  if (m === 0) {
    return {
      tokens: [],
      matchedIndices: [],
      substitutions: [],
      skippedIndices: [],
      repeatedSpokenWords: [],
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
      repeatedSpokenWords: [],
      extraSpokenWords: [],
      accuracyPct: 0,
    };
  }

  const GAP_EXPECTED = -0.65;
  const GAP_SPOKEN = -0.45;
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

  const tokens: AlignedWordToken[] = new Array(m);
  const extraSpokenWords: string[] = [];
  const repeatedSpokenWords: string[] = [];
  let i = m;
  let j = n;

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0) {
      const sim = simMatrix[i - 1][j - 1];
      const pairScore = sim >= matchThreshold ? 1.0 + sim * 0.5 : sim - 0.5;
      if (Math.abs(dp[i][j] - (dp[i - 1][j - 1] + pairScore)) < 1e-6) {
        const status: WordAlignmentStatus = sim >= matchThreshold ? 'correct' : 'substituted';
        tokens[i - 1] = {
          expectedIndex: i - 1,
          expectedWord: expectedWords[i - 1],
          spokenWord: spokenRaw[j - 1],
          ...(status === 'substituted'
            ? { spokenText: spokenRaw[j - 1], mistakeReason: 'substituted' as const }
            : {}),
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
        spokenText: undefined,
        mistakeReason: 'skipped',
        status: 'skipped',
        similarity: 0,
      };
      i--;
    } else {
      const extra = spokenRaw[j - 1];
      extraSpokenWords.unshift(extra);
      // Flag as repeated if it matches the preceding or current expected word
      const extraNorm = spkNorm[j - 1];
      if (
        (i > 0 && wordSimilarity(expNorm[i - 1], extraNorm) >= matchThreshold) ||
        (i < m && wordSimilarity(expNorm[i], extraNorm) >= matchThreshold)
      ) {
        repeatedSpokenWords.unshift(extra);
      }
      j--;
    }
  }

  const matchedIndices: number[] = [];
  const substitutions: Array<{ expectedIndex: number; expectedWord: string; spokenWord: string }> = [];
  const skippedIndices: number[] = [];

  for (const t of tokens) {
    if (t.status === 'correct') matchedIndices.push(t.expectedIndex);
    else if (t.status === 'substituted' && t.spokenWord) {
      substitutions.push({
        expectedIndex: t.expectedIndex,
        expectedWord: t.expectedWord,
        spokenWord: t.spokenWord,
      });
    } else if (t.status === 'skipped') {
      skippedIndices.push(t.expectedIndex);
    }
  }

  const accuracyPct = Math.round((matchedIndices.length / m) * 100);
  return {
    tokens,
    matchedIndices,
    substitutions,
    skippedIndices,
    repeatedSpokenWords,
    extraSpokenWords,
    accuracyPct,
  };
}

export type AlignerCursorMode = 'tracking' | 'search';

export interface DualModeAlignerState {
  mode: AlignerCursorMode;
  anchorIndex: number;
  consecutiveLowConfidence: number;
}

export interface DualModeAlignerStepResult {
  state: DualModeAlignerState;
  segment: BestQuranSegmentMatch;
  alignment: QuranWordAlignmentResult;
}

const LOW_CONFIDENCE_SEGMENT_THRESHOLD = 0.42;

/**
 * Dual-mode cursor (`tracking` vs `search`):
 * - In `tracking` mode: stays locked within `[anchor - 2, anchor + 12]`.
 * - After 2 consecutive low-confidence chunks, switches to Surah-wide `search` mode
 *   so pauses, self-corrections, or skipped lines re-lock immediately.
 */
export function stepDualModeQuranAligner(
  prevState: DualModeAlignerState,
  spokenText: string,
  corpusWords: string[]
): DualModeAlignerStepResult {
  const isTracking = prevState.mode === 'tracking';
  const searchStart = isTracking ? Math.max(0, prevState.anchorIndex - 2) : 0;
  const searchEnd = isTracking
    ? Math.min(corpusWords.length, prevState.anchorIndex + 12)
    : corpusWords.length;

  let segment = findBestQuranSegment(spokenText, corpusWords, searchStart, searchEnd);
  let consecutiveLowConfidence = prevState.consecutiveLowConfidence;
  let nextMode: AlignerCursorMode = prevState.mode;
  let nextAnchor = prevState.anchorIndex;

  if (segment.score < LOW_CONFIDENCE_SEGMENT_THRESHOLD) {
    consecutiveLowConfidence += 1;
    if (consecutiveLowConfidence >= 2) {
      nextMode = 'search';
      // Immediately run Surah-wide search to re-lock if possible
      const wideSegment = findBestQuranSegment(spokenText, corpusWords, 0, corpusWords.length);
      if (wideSegment.score >= LOW_CONFIDENCE_SEGMENT_THRESHOLD) {
        segment = wideSegment;
        nextMode = 'tracking';
        nextAnchor = wideSegment.endIndex;
        consecutiveLowConfidence = 0;
      }
    }
  } else {
    consecutiveLowConfidence = 0;
    nextMode = 'tracking';
    nextAnchor = segment.endIndex;
  }

  const alignment = alignSpokenWordsToTarget(spokenText, segment.words);

  return {
    state: {
      mode: nextMode,
      anchorIndex: nextAnchor,
      consecutiveLowConfidence,
    },
    segment,
    alignment,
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
 * Slices a trailing audio window (default 4.5s @ 16 kHz) anchored to the active
 * word cursor so long Surahs (Al-Mulk, Al-Baqarah) never re-encode 28s of audio.
 */
export function sliceCursorAnchoredAudioWindow(
  fullPcm: Float32Array,
  cursorWordIndex: number,
  sampleRate = 16000,
  maxWindowSec = 4.5
): { windowPcm: Float32Array; cursorWordIndex: number; startSample: number } {
  const maxSamples = Math.max(1, Math.floor(sampleRate * maxWindowSec));
  if (fullPcm.length <= maxSamples) {
    return { windowPcm: fullPcm, cursorWordIndex, startSample: 0 };
  }
  const startSample = fullPcm.length - maxSamples;
  return {
    windowPcm: fullPcm.slice(startSample),
    cursorWordIndex,
    startSample,
  };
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
