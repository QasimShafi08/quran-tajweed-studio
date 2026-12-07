import { arabicWordSimilarity } from './reshape';
import type { MushafPageData } from '../quran/mushafLoader';
import {
  findAnywhereInQuran,
  type FlattenedQuranIndex,
  type QuranMatch,
} from '../quran/quranIndex';

export const ISTIADHA = ['اعوذ', 'بالله', 'من', 'الشيطان', 'الرجيم'] as const;
export const BASMALAH = ['بسم', 'الله', 'الرحمن', 'الرحيم'] as const;

export interface RecitationGateResult {
  status: 'gating' | 'locked' | 'skipped_ayahs' | 'cross_surah_switch';
  istiMatched: boolean;
  basmMatched: boolean;
  sliceOffset: number;
  lockedAyahIndex: number | null;
  lockedWordIndex: number | null;
  skippedAyahKeys: string[];
  crossSurahMatch: QuranMatch | null;
  pageBestScore: number;
}

function matchPhraseWithLookahead(
  hypothesis: string[],
  startIdx: number,
  phrase: readonly string[],
  minMatches = 3
): { matched: boolean; nextOffset: number } {
  if (startIdx >= hypothesis.length) {
    return { matched: false, nextOffset: startIdx };
  }

  let hypPos = startIdx;
  let matchedCount = 0;

  for (let p = 0; p < phrase.length && hypPos < hypothesis.length; p += 1) {
    const limit = Math.min(hypothesis.length, hypPos + 3);
    for (let k = hypPos; k < limit; k += 1) {
      if (arabicWordSimilarity(hypothesis[k], phrase[p]) >= 0.6) {
        matchedCount += 1;
        hypPos = k + 1;
        break;
      }
    }
  }

  if (matchedCount >= minMatches) {
    return { matched: true, nextOffset: hypPos };
  }
  return { matched: false, nextOffset: startIdx };
}

export function evaluateRecitationGate(params: {
  hypothesis: string[];
  pageData: MushafPageData;
  expectedAyahIndex: number;
  startAnchorWordId?: string | null;
  quranIndex?: FlattenedQuranIndex | null;
  dismissedSwitchKeys?: ReadonlySet<string>;
}): RecitationGateResult {
  const {
    hypothesis,
    pageData,
    expectedAyahIndex,
    startAnchorWordId,
    quranIndex = null,
    dismissedSwitchKeys,
  } = params;

  const expectedAyah = pageData.ayahs[expectedAyahIndex];
  const isFatihahAyah1 =
    expectedAyah?.surahNumber === 1 && expectedAyah?.ayahNumber === 1;

  let k = 0;
  const isti = matchPhraseWithLookahead(hypothesis, k, ISTIADHA, 3);
  const istiMatched = isti.matched;
  if (istiMatched) {
    k = isti.nextOffset;
  }

  let basmMatched = false;
  if (!isFatihahAyah1) {
    const basm = matchPhraseWithLookahead(hypothesis, k, BASMALAH, 3);
    if (basm.matched) {
      basmMatched = true;
      k = basm.nextOffset;
    }
  }

  const R = hypothesis.slice(k);
  if (R.length < 2) {
    return {
      status: 'gating',
      istiMatched,
      basmMatched,
      sliceOffset: k,
      lockedAyahIndex: null,
      lockedWordIndex: null,
      skippedAyahKeys: [],
      crossSurahMatch: null,
      pageBestScore: 0,
    };
  }

  // Flatten page words
  const pageWords: Array<{ ayahIndex: number; wordIndex: number; ayahKey: string; norm: string }> =
    [];
  pageData.ayahs.forEach((ayah, aIdx) => {
    ayah.normalizedWords.forEach((norm, wIdx) => {
      pageWords.push({
        ayahIndex: aIdx,
        wordIndex: wIdx,
        ayahKey: ayah.ayahKey,
        norm,
      });
    });
  });

  // Slide c = R.slice(0, 3) across pageWords
  const c = R.slice(0, 3);
  let pageBestScore = 0;
  let bestWordMatch: { ayahIndex: number; wordIndex: number } | null = null;

  for (let i = 0; i <= pageWords.length - c.length; i += 1) {
    let simSum = 0;
    for (let j = 0; j < c.length; j += 1) {
      simSum += arabicWordSimilarity(c[j], pageWords[i + j].norm);
    }
    let avg = simSum / c.length;
    const candidateId = `${pageWords[i].ayahKey}:${pageWords[i].wordIndex}`;
    if (startAnchorWordId && candidateId === startAnchorWordId) {
      avg += 0.05;
    }
    if (avg > pageBestScore) {
      pageBestScore = avg;
      bestWordMatch = {
        ayahIndex: pageWords[i].ayahIndex,
        wordIndex: pageWords[i].wordIndex,
      };
    }
  }

  // Cross-surah check if R.length >= 3
  let crossSurahMatch: QuranMatch | null = null;
  if (quranIndex && R.length >= 3) {
    const candidate = findAnywhereInQuran(R, 0.78, quranIndex);
    if (candidate) {
      const key = `${candidate.ref.surah}:${candidate.ref.ayah}`;
      const sameSurah = expectedAyah?.surahNumber === candidate.ref.surah;
      if (
        !sameSurah &&
        !dismissedSwitchKeys?.has(key) &&
        candidate.score >= pageBestScore + 0.1
      ) {
        crossSurahMatch = candidate;
      }
    }
  }

  if (crossSurahMatch) {
    return {
      status: 'cross_surah_switch',
      istiMatched,
      basmMatched,
      sliceOffset: k,
      lockedAyahIndex: null,
      lockedWordIndex: null,
      skippedAyahKeys: [],
      crossSurahMatch,
      pageBestScore,
    };
  }

  // Skipped-ayah guard: check 3-word ayah prefixes
  let bestPrefixAyahIdx = -1;
  let bestPrefixScore = 0;
  pageData.ayahs.forEach((ayah, aIdx) => {
    const prefixLen = Math.min(3, ayah.normalizedWords.length, R.length);
    if (prefixLen < 2) return;
    let sum = 0;
    for (let j = 0; j < prefixLen; j += 1) {
      sum += arabicWordSimilarity(R[j], ayah.normalizedWords[j]);
    }
    const score = sum / prefixLen;
    if (score > 0.7 && score > bestPrefixScore) {
      bestPrefixScore = score;
      bestPrefixAyahIdx = aIdx;
    }
  });

  if (bestPrefixAyahIdx > expectedAyahIndex) {
    const skippedAyahKeys = pageData.ayahs
      .slice(expectedAyahIndex, bestPrefixAyahIdx)
      .map((a) => a.ayahKey);
    return {
      status: 'skipped_ayahs',
      istiMatched,
      basmMatched,
      sliceOffset: k,
      lockedAyahIndex: null,
      lockedWordIndex: null,
      skippedAyahKeys,
      crossSurahMatch: null,
      pageBestScore,
    };
  }

  if (bestWordMatch && pageBestScore >= 0.65) {
    return {
      status: 'locked',
      istiMatched,
      basmMatched,
      sliceOffset: k,
      lockedAyahIndex: bestWordMatch.ayahIndex,
      lockedWordIndex: bestWordMatch.wordIndex,
      skippedAyahKeys: [],
      crossSurahMatch: null,
      pageBestScore,
    };
  }

  // Fallback lock after 8 tokens so alignment never stalls indefinitely
  if (R.length >= 8) {
    return {
      status: 'locked',
      istiMatched,
      basmMatched,
      sliceOffset: k,
      lockedAyahIndex: expectedAyahIndex,
      lockedWordIndex: 0,
      skippedAyahKeys: [],
      crossSurahMatch: null,
      pageBestScore,
    };
  }

  return {
    status: 'gating',
    istiMatched,
    basmMatched,
    sliceOffset: k,
    lockedAyahIndex: null,
    lockedWordIndex: null,
    skippedAyahKeys: [],
    crossSurahMatch: null,
    pageBestScore,
  };
}

export interface SessionDriftResult {
  drifted: boolean;
  unmatchedCount: number;
  checkedCount: number;
  crossSurahMatch: QuranMatch | null;
}

export function detectSessionDrift(params: {
  hypothesis: string[];
  expectedQueueWords: string[];
  currentSurah: number;
  quranIndex: FlattenedQuranIndex | null;
  dismissedSwitchKeys?: ReadonlySet<string>;
  lastDriftCheckAtMs: number;
  nowMs?: number;
}): SessionDriftResult {
  const {
    hypothesis,
    expectedQueueWords,
    currentSurah,
    quranIndex,
    dismissedSwitchKeys,
    lastDriftCheckAtMs,
    nowMs = Date.now(),
  } = params;

  const trailing = hypothesis.filter((t) => t.length >= 3).slice(-8);
  const checkedCount = trailing.length;
  if (checkedCount < 6) {
    return { drifted: false, unmatchedCount: 0, checkedCount, crossSurahMatch: null };
  }

  const windowExpected = expectedQueueWords.slice(0, 40);
  let unmatchedCount = 0;
  for (const tok of trailing) {
    const hasMatch = windowExpected.some((exp) => arabicWordSimilarity(tok, exp) >= 0.6);
    if (!hasMatch) unmatchedCount += 1;
  }

  if (unmatchedCount < 4 || unmatchedCount < checkedCount * 0.66) {
    return { drifted: false, unmatchedCount, checkedCount, crossSurahMatch: null };
  }

  if (nowMs - lastDriftCheckAtMs < 6000 || !quranIndex) {
    return { drifted: true, unmatchedCount, checkedCount, crossSurahMatch: null };
  }

  const candidate = findAnywhereInQuran(hypothesis.slice(-4), 0.8, quranIndex);
  if (
    candidate &&
    candidate.ref.surah !== currentSurah &&
    !dismissedSwitchKeys?.has(`${candidate.ref.surah}:${candidate.ref.ayah}`)
  ) {
    return { drifted: true, unmatchedCount, checkedCount, crossSurahMatch: candidate };
  }

  return { drifted: true, unmatchedCount, checkedCount, crossSurahMatch: null };
}
