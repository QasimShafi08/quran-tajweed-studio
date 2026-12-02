// ============================================================================
// lib/audio/unifiedRecitationEvaluator.ts — Shared Recitation Take Evaluator
// Unifies Tajweed 12-bucket + Hafs exception analysis, Needleman-Wunsch
// consonantal skeleton Lahn Jali alignment, Waqf/Ibtida check, and
// Tajweed Lab / Study Planner remediation deep-linking.
// ============================================================================

import {
  analyzeAyahTajweed,
  shouldShowIbtidaGuidance,
  type AyahTajweedAnalysis,
  type IbtidaRecommendation,
} from '../tajweedRules';
import {
  alignSpokenWordsToTarget,
  detectMutashabihatJump,
  stepDualModeQuranAligner,
  normalizeArabicForMatching,
  type DualModeAlignerState,
  type QuranWordAlignmentResult,
  type MutashabihatJumpAlert,
  type MutashabihatEntryLike,
} from './quranWordAligner';

export const TAJWEED_WEAKNESS_STORAGE_KEY = 'quranlab_tajweed_weakness_log_v1';

export interface TajweedWeaknessAction {
  ruleId: string;
  label: string;
  reason: string;
  drillHref: string;
}

export interface LahnJaliLetterDiff {
  expectedIndex: number;
  expectedWord: string;
  spokenWord: string;
  expectedChar: string;
  spokenChar: string;
}

export interface UnifiedRecitationEvaluation {
  analysis: AyahTajweedAnalysis;
  alignment: QuranWordAlignmentResult | null;
  nextDualModeState?: DualModeAlignerState;
  letterDiffs: LahnJaliLetterDiff[];
  mutashabihatAlert: MutashabihatJumpAlert | null;
  ibtidaGuidance: IbtidaRecommendation | null;
  flaggedWeakness: TajweedWeaknessAction | null;
  overallIntegrityPct: number;
}

const RULE_FAMILY_TO_LAB_ID: Record<string, { ruleId: string; label: string }> = {
  ghunnah: { ruleId: 'hafs-01-ghunnah', label: 'Ghunnah & Noon/Meem Mushaddadah' },
  noon_sakinah: { ruleId: 'hafs-02-izhar', label: 'Noon Sakinah & Tanween' },
  meem_sakinah: { ruleId: 'hafs-05-ikhfa-shafawi', label: 'Meem Sakinah' },
  qalqalah: { ruleId: 'hafs-06-qalqalah', label: 'Qalqalah Echo' },
  tafkheem: { ruleId: 'hafs-07-tafkheem', label: 'Tafkheem & Tarqeeq' },
  madd: { ruleId: 'hafs-08-madd-muttasil', label: 'Madd Elongation' },
  makhraj: { ruleId: 'hafs-07-tafkheem', label: 'Makhraj Letter Articulation' },
};

export function recordTajweedWeaknessForPlanner(action: TajweedWeaknessAction): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(TAJWEED_WEAKNESS_STORAGE_KEY);
    const existing: Array<TajweedWeaknessAction & { recordedAt: number }> = raw ? JSON.parse(raw) : [];
    const next = [
      { ...action, recordedAt: Date.now() },
      ...existing.filter((x) => x.ruleId !== action.ruleId),
    ].slice(0, 12);
    window.localStorage.setItem(TAJWEED_WEAKNESS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export interface EvaluateRecitationTakeParams {
  expectedWords: string[];
  surahNumber: number;
  ayahNumber: number;
  spokenText?: string;
  dualModeState?: DualModeAlignerState;
  avgGhunnahPct?: number | null;
  avgTafkheemPct?: number | null;
  pausedWordIndex?: number;
  resumedWordIndex?: number;
  mutashabihatEntries?: MutashabihatEntryLike[];
}

export function extractFirstLahnJaliLetterDiff(
  expectedIndex: number,
  expectedWord: string,
  spokenWord: string
): LahnJaliLetterDiff {
  const eNorm = normalizeArabicForMatching(expectedWord);
  const sNorm = normalizeArabicForMatching(spokenWord);
  const maxL = Math.max(eNorm.length, sNorm.length);
  for (let i = 0; i < maxL; i++) {
    const ec = eNorm[i] ?? '∅';
    const sc = sNorm[i] ?? '∅';
    if (ec !== sc) {
      return { expectedIndex, expectedWord, spokenWord, expectedChar: ec, spokenChar: sc };
    }
  }
  return {
    expectedIndex,
    expectedWord,
    spokenWord,
    expectedChar: eNorm[0] ?? expectedWord[0] ?? '—',
    spokenChar: sNorm[0] ?? spokenWord[0] ?? '—',
  };
}

/**
 * Shared evaluator across Mushaf, Tajweed Lab, Hifz Blind Review, and Training Ground.
 * Combines 12-bucket + Hafs exception analysis, Lahn Jali consonantal alignment,
 * Waqf/Ibtida validation, and Study Planner / Tajweed Lab deep-link remediation.
 */
export function evaluateRecitationTake(
  params: EvaluateRecitationTakeParams
): UnifiedRecitationEvaluation {
  const analysis = analyzeAyahTajweed(params.expectedWords, {
    surahNumber: params.surahNumber,
    ayahNumber: params.ayahNumber,
  });

  let alignment: QuranWordAlignmentResult | null = null;
  let nextDualModeState: DualModeAlignerState | undefined = params.dualModeState;

  if (params.spokenText && params.spokenText.trim().length > 0) {
    if (params.dualModeState && params.expectedWords.length > 25) {
      const step = stepDualModeQuranAligner(
        params.dualModeState,
        params.spokenText,
        params.expectedWords
      );
      alignment = step.alignment;
      nextDualModeState = step.state;
    } else {
      alignment = alignSpokenWordsToTarget(params.spokenText, params.expectedWords);
    }
  }

  const letterDiffs: LahnJaliLetterDiff[] = (alignment?.substitutions ?? []).map((sub) =>
    extractFirstLahnJaliLetterDiff(sub.expectedIndex, sub.expectedWord, sub.spokenWord)
  );

  const mutashabihatAlert =
    params.spokenText && params.mutashabihatEntries
      ? detectMutashabihatJump(
          params.spokenText,
          params.surahNumber,
          params.ayahNumber,
          params.mutashabihatEntries
        )
      : null;

  const ibtidaGuidance =
    params.pausedWordIndex !== undefined
      ? shouldShowIbtidaGuidance(
          params.expectedWords,
          params.pausedWordIndex,
          params.resumedWordIndex
        )
      : null;

  let flaggedWeakness: TajweedWeaknessAction | null = null;
  if (letterDiffs.length > 0) {
    const firstDiff = letterDiffs[0];
    const mapped = RULE_FAMILY_TO_LAB_ID.makhraj;
    flaggedWeakness = {
      ruleId: mapped.ruleId,
      label: mapped.label,
      reason: `Expected ${firstDiff.expectedChar} · Heard ${firstDiff.spokenChar} (${firstDiff.expectedWord})`,
      drillHref: `/tajweed-test?rule=${mapped.ruleId}`,
    };
  } else if (typeof params.avgGhunnahPct === 'number' && params.avgGhunnahPct < 75) {
    const mapped = RULE_FAMILY_TO_LAB_ID.ghunnah;
    flaggedWeakness = {
      ruleId: mapped.ruleId,
      label: mapped.label,
      reason: `Nasal Ghunnah hold averaged ${Math.round(params.avgGhunnahPct)}%`,
      drillHref: `/tajweed-test?rule=${mapped.ruleId}`,
    };
  } else if (typeof params.avgTafkheemPct === 'number' && params.avgTafkheemPct < 75) {
    const mapped = RULE_FAMILY_TO_LAB_ID.tafkheem;
    flaggedWeakness = {
      ruleId: mapped.ruleId,
      label: mapped.label,
      reason: `Heavy-letter Tafkheem averaged ${Math.round(params.avgTafkheemPct)}%`,
      drillHref: `/tajweed-test?rule=${mapped.ruleId}`,
    };
  }

  if (flaggedWeakness) {
    recordTajweedWeaknessForPlanner(flaggedWeakness);
  }

  const wordAcc = alignment ? alignment.accuracyPct : 92;
  const acousticAvg =
    typeof params.avgGhunnahPct === 'number' && typeof params.avgTafkheemPct === 'number'
      ? (params.avgGhunnahPct + params.avgTafkheemPct) / 2
      : typeof params.avgGhunnahPct === 'number'
      ? params.avgGhunnahPct
      : typeof params.avgTafkheemPct === 'number'
      ? params.avgTafkheemPct
      : 92;

  const overallIntegrityPct = Math.round(0.6 * wordAcc + 0.4 * acousticAvg);

  return {
    analysis,
    alignment,
    nextDualModeState,
    letterDiffs,
    mutashabihatAlert,
    ibtidaGuidance,
    flaggedWeakness,
    overallIntegrityPct,
  };
}

// ============================================================================
// Tilawa Position & Checker Event Reducer (Pure, Tested State Machine)
// ============================================================================

export type TilawaTrackerMode = 'acquiring' | 'locked' | 'ambiguous' | 'lost';
export type TilawaCheckerState = 'suspected' | 'confirmed' | 'resolved' | 'uncertain';

export interface TilawaWordRefLike {
  surah: number;
  ayah: number;
  word: number; // 1-based
}

export interface TilawaPositionEventLike {
  type: 'position';
  timeMs: number;
  observed: Array<{ word: TilawaWordRefLike; confidence: number }>;
  state: TilawaTrackerMode;
}

export interface TilawaCheckerEventLike {
  type: 'checker';
  id: string;
  timeMs: number;
  state: TilawaCheckerState;
  errorClass: string;
  location: TilawaWordRefLike;
  expected?: string;
  observed?: string;
  confidence: number;
}

export type TilawaEventLike = TilawaPositionEventLike | TilawaCheckerEventLike | { type: string };

export interface TilawaTrackedMistake {
  id: string;
  state: TilawaCheckerState;
  errorClass: string;
  location: TilawaWordRefLike;
  wordIndex0: number;
  expected?: string;
  observed?: string;
  expectedWord: string;
  letterDiff: LahnJaliLetterDiff | null;
  timeMs: number;
  confidence: number;
}

export interface LiveRecitedWordLike {
  surah: number;
  ayah: number;
  wordIndex: number;
  confidence: number;
  flaggedErrorIndices?: number[];
}

export type MushafWordHighlightState = 'active' | 'recited' | 'error' | 'idle';

export function getMushafWordHighlightState(
  liveRecitedWord: LiveRecitedWordLike | null,
  surahNumber: number,
  ayahNumber: number,
  wordIndex: number
): MushafWordHighlightState {
  if (!liveRecitedWord || liveRecitedWord.surah !== surahNumber) return 'idle';
  if (liveRecitedWord.ayah === ayahNumber) {
    if (liveRecitedWord.flaggedErrorIndices?.includes(wordIndex)) return 'error';
    if (wordIndex === liveRecitedWord.wordIndex) return 'active';
    if (wordIndex < liveRecitedWord.wordIndex) return 'recited';
    return 'idle';
  }
  if (ayahNumber < liveRecitedWord.ayah) return 'recited';
  return 'idle';
}

export interface TilawaSessionTrackingState {
  trackerState: TilawaTrackerMode;
  activeWordRef: TilawaWordRefLike | null;
  activeWordIndex0: number | null;
  unlockedWordIndices: number[];
  wordTimeSpansMs: Record<number, { startMs: number; endMs: number }>;
  mistakesById: Record<string, TilawaTrackedMistake>;
  confirmedMistakes: TilawaTrackedMistake[];
}

export function createInitialTilawaTrackingState(): TilawaSessionTrackingState {
  return {
    trackerState: 'acquiring',
    activeWordRef: null,
    activeWordIndex0: null,
    unlockedWordIndices: [],
    wordTimeSpansMs: {},
    mistakesById: {},
    confirmedMistakes: [],
  };
}

/**
 * Pure reducer for Tilawa `position` and `checker` events:
 * - `position`: updates activeWordIndex0 (from 1-based `e.observed[0].word`),
 *   records word `timeMs` spans for TajweedFormer V4, and unlocks accurate words.
 * - `checker`: tracks `e.id` across `suspected -> confirmed` (automatically
 *   removing if `e.state === 'resolved'` on self-correction) and combines
 *   `e.expected` / `e.observed` phonemes with consonantal skeleton Makhraj diff.
 */
export function applyTilawaEvent(
  prev: TilawaSessionTrackingState,
  event: TilawaEventLike,
  expectedWords: string[] = []
): TilawaSessionTrackingState {
  if (!event || typeof event !== 'object') return prev;

  if (event.type === 'position') {
    const pos = event as TilawaPositionEventLike;
    const top = pos.observed?.[0]?.word ?? null;
    const idx0 = top ? Math.max(0, top.word - 1) : prev.activeWordIndex0;
    const nextSpans = { ...prev.wordTimeSpansMs };

    if (idx0 !== null) {
      const existing = nextSpans[idx0];
      nextSpans[idx0] = existing
        ? { startMs: existing.startMs, endMs: Math.max(existing.endMs, pos.timeMs) }
        : { startMs: pos.timeMs, endMs: pos.timeMs };
    }

    const unlockedSet = new Set(prev.unlockedWordIndices);
    if (idx0 !== null && (pos.state === 'locked' || pos.state === 'acquiring')) {
      unlockedSet.add(idx0);
    }

    return {
      ...prev,
      trackerState: pos.state,
      activeWordRef: top ?? prev.activeWordRef,
      activeWordIndex0: idx0,
      unlockedWordIndices: Array.from(unlockedSet).sort((a, b) => a - b),
      wordTimeSpansMs: nextSpans,
    };
  }

  if (event.type === 'checker') {
    const chk = event as TilawaCheckerEventLike;
    const nextMistakes = { ...prev.mistakesById };

    if (chk.state === 'resolved') {
      // Reciter self-corrected: automatically unmark
      delete nextMistakes[chk.id];
    } else {
      const wordIndex0 = Math.max(0, (chk.location?.word ?? 1) - 1);
      const expectedWord = expectedWords[wordIndex0] ?? chk.expected ?? '';
      let letterDiff: LahnJaliLetterDiff | null = null;

      if (chk.errorClass === 'wrong_word' || (chk.expected && chk.observed)) {
        const expChar = chk.expected ? normalizeArabicForMatching(chk.expected) || chk.expected : '';
        const obsChar = chk.observed ? normalizeArabicForMatching(chk.observed) || chk.observed : '';
        if (expChar && obsChar && expChar !== obsChar) {
          letterDiff = {
            expectedIndex: wordIndex0,
            expectedWord,
            spokenWord: chk.observed ?? '',
            expectedChar: expChar[0] ?? expChar,
            spokenChar: obsChar[0] ?? obsChar,
          };
        } else if (expectedWord && chk.observed) {
          letterDiff = extractFirstLahnJaliLetterDiff(wordIndex0, expectedWord, chk.observed);
        }
      }

      nextMistakes[chk.id] = {
        id: chk.id,
        state: chk.state,
        errorClass: chk.errorClass,
        location: chk.location,
        wordIndex0,
        expected: chk.expected,
        observed: chk.observed,
        expectedWord,
        letterDiff,
        timeMs: chk.timeMs,
        confidence: chk.confidence,
      };
    }

    const confirmedMistakes = Object.values(nextMistakes).filter((m) => m.state === 'confirmed');
    return {
      ...prev,
      mistakesById: nextMistakes,
      confirmedMistakes,
    };
  }

  return prev;
}
