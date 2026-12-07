// ============================================================================
// lib/audio/unifiedRecitationEvaluator.ts — Shared Recitation Take Evaluator
// Unifies Tajweed 12-bucket + Hafs exception analysis, Needleman-Wunsch
// consonantal skeleton Lahn Jali alignment, Waqf/Ibtida check, and
// Tajweed Lab / Study Planner remediation deep-linking.
// ============================================================================

import {
  analyzeAyahTajweed,
  shouldShowIbtidaGuidance,
  stripOpeningBasmalahFromAyah,
  lookupMakhrajSubstitutionTip,
  findCharIndexInArabicWord,
  type AyahTajweedAnalysis,
  type FrameTelemetry,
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
import {
  analyzePostTakePronunciation,
  type PostTakePronunciationReport,
  type WordFormantProfile,
} from './postTakePronunciationAnalyzer';
import { getEngineSettingsSnapshot } from '../stores/engineSettingsStore';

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
  charIndexInWord?: number;
  category?: 'letter_makhraj';
  badge?: 'LETTER SWAP' | 'MAKHRAJ SLIP';
  makhrajTip?: string;
}

export type CrossReferenceSeverity = 'lahn_jali' | 'lahn_khafi' | 'verified_ok';

export interface CrossReferencedWordFinding {
  wordIndex: number;
  expectedWord: string;
  severity: CrossReferenceSeverity;
  tilawaStatus: 'locked' | 'mistake' | 'resolved' | 'untracked';
  tajweedFormerFlagged: boolean;
  highConfidence: boolean;
  reason: string;
  drillHref: string;
  spanMs?: { startMs: number; endMs: number };
}

export interface TimedFrameTelemetrySample {
  timeMs: number;
  telemetry: FrameTelemetry;
}

export interface TajweedFormerWordFlags {
  wordFlagged?: boolean;
  qalqalahFlagged?: boolean;
  maddFlagged?: boolean;
  reasons?: string[];
  telemetry?: FrameTelemetry | null;
}

export interface AlignmentStatusSummary {
  status: 'matched' | 'partial' | 'unverified';
  accuracyPct: number | null;
  matchedWords: number;
  totalWords: number;
  hasLahnJali: boolean;
  confidence: number;
}

export type TajweedRuleCueCategory = 'ghunnah' | 'madd' | 'qalqalah' | 'tafkheem';

export interface RuleCueFinding {
  category: TajweedRuleCueCategory;
  ruleId: string;
  label: string;
  status: 'verified' | 'needs_attention' | 'insufficient_confidence';
  confidence: number;
  scorePct: number | null;
  message: string;
}

export interface WeakSpotStatsState {
  byRule: Record<string, number>;
  byAyah: Record<string, number>;
  totalFlags: number;
  updatedAt: number;
}

export const TAJWEED_WEAK_SPOT_STATS_KEY = 'qts_tajweed_weak_spots_v1';
export const MIN_RULE_CUE_CONFIDENCE = 0.55;

export interface UnifiedRecitationEvaluation {
  analysis: AyahTajweedAnalysis;
  alignment: QuranWordAlignmentResult | null;
  alignmentStatus: AlignmentStatusSummary;
  ruleCues: RuleCueFinding[];
  nextDualModeState?: DualModeAlignerState;
  letterDiffs: LahnJaliLetterDiff[];
  crossReferencedFindings: CrossReferencedWordFinding[];
  lahnJaliFindings: CrossReferencedWordFinding[];
  lahnKhafiNotes: CrossReferencedWordFinding[];
  postTakePronunciationReport: PostTakePronunciationReport | null;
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

export function updateWeakSpotStats(
  current: WeakSpotStatsState,
  input: { ruleId?: string | null; surahNumber: number; ayahNumber: number },
  nowMs: number = Date.now()
): WeakSpotStatsState {
  const byRule = { ...current.byRule };
  const byAyah = { ...current.byAyah };

  if (input.ruleId && input.ruleId.trim()) {
    const safeRule = input.ruleId.trim().slice(0, 64);
    if (safeRule in byRule || Object.keys(byRule).length < 64) {
      byRule[safeRule] = (byRule[safeRule] ?? 0) + 1;
    }
  }

  const ayahKey = `${input.surahNumber}:${input.ayahNumber}`;
  if (ayahKey in byAyah || Object.keys(byAyah).length < 256) {
    byAyah[ayahKey] = (byAyah[ayahKey] ?? 0) + 1;
  }

  return {
    byRule,
    byAyah,
    totalFlags: current.totalFlags + 1,
    updatedAt: nowMs,
  };
}

export function loadWeakSpotStats(): WeakSpotStatsState {
  const empty: WeakSpotStatsState = { byRule: {}, byAyah: {}, totalFlags: 0, updatedAt: 0 };
  if (typeof window === 'undefined') return empty;
  try {
    const raw = window.localStorage.getItem(TAJWEED_WEAK_SPOT_STATS_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<WeakSpotStatsState>;
    return {
      byRule: parsed.byRule && typeof parsed.byRule === 'object' ? parsed.byRule : {},
      byAyah: parsed.byAyah && typeof parsed.byAyah === 'object' ? parsed.byAyah : {},
      totalFlags: typeof parsed.totalFlags === 'number' ? parsed.totalFlags : 0,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : 0,
    };
  } catch {
    return empty;
  }
}

export function recordWeakSpot(input: {
  ruleId?: string | null;
  surahNumber: number;
  ayahNumber: number;
}): WeakSpotStatsState {
  const current = loadWeakSpotStats();
  const next = updateWeakSpotStats(current, input);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(TAJWEED_WEAK_SPOT_STATS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function resetWeakSpotStats(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(TAJWEED_WEAK_SPOT_STATS_KEY);
  } catch {
    // ignore
  }
}

export type RecitationScoringMode = 'tajweed_full' | 'hifz_recall';

export interface EvaluateRecitationTakeParams {
  expectedWords: string[];
  surahNumber: number;
  ayahNumber: number;
  scoringMode?: RecitationScoringMode;
  spokenText?: string;
  dualModeState?: DualModeAlignerState;
  avgGhunnahPct?: number | null;
  avgTafkheemPct?: number | null;
  avgMaddPct?: number | null;
  avgQalqalahPct?: number | null;
  ruleCueConfidence?: number;
  pausedWordIndex?: number;
  resumedWordIndex?: number;
  mutashabihatEntries?: MutashabihatEntryLike[];
  tilawaTrackingState?: TilawaSessionTrackingState;
  timedTelemetrySamples?: TimedFrameTelemetrySample[];
  tajweedFormerFlagsByWord?: Record<number, TajweedFormerWordFlags>;
  deepPronunciationCheckEnabled?: boolean;
  isLiveRecordingTick?: boolean;
  postTakePcm16k?: Float32Array;
  syntheticWordFormants?: Record<number, WordFormantProfile>;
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
      const rule = lookupMakhrajSubstitutionTip(ec, sc);
      return {
        expectedIndex,
        expectedWord,
        spokenWord,
        expectedChar: ec,
        spokenChar: sc,
        charIndexInWord: findCharIndexInArabicWord(expectedWord, ec),
        category: 'letter_makhraj',
        badge: sc === '∅' || ec === '∅' ? 'MAKHRAJ SLIP' : 'LETTER SWAP',
        makhrajTip:
          rule?.tip ??
          `Articulate ${ec} from its exact Makhraj rather than ${sc}.`,
      };
    }
  }
  const fallbackExp = eNorm[0] ?? expectedWord[0] ?? '—';
  const fallbackSpk = sNorm[0] ?? spokenWord[0] ?? '—';
  const rule = lookupMakhrajSubstitutionTip(fallbackExp, fallbackSpk);
  return {
    expectedIndex,
    expectedWord,
    spokenWord,
    expectedChar: fallbackExp,
    spokenChar: fallbackSpk,
    charIndexInWord: findCharIndexInArabicWord(expectedWord, fallbackExp),
    category: 'letter_makhraj',
    badge: 'MAKHRAJ SLIP',
    makhrajTip:
      rule?.tip ??
      `Articulate ${fallbackExp} cleanly from its exact Makhraj.`,
  };
}

export interface TajweedLetterFinding {
  id: string;
  category: 'letter_makhraj';
  badge: 'LETTER SWAP' | 'MAKHRAJ SLIP';
  wordIndex0: number;
  expectedWord: string;
  expectedChar: string;
  heardChar: string;
  charIndexInWord: number;
  makhrajTip: string;
}

/**
 * Builds structured `category: 'letter_makhraj'` coaching findings for the Tajweed Checker UI
 * from confirmed Tilawa letter diffs and optional post-take acoustic Makhraj slips.
 */
export function buildTajweedLetterFindings(
  confirmedMistakes: TilawaTrackedMistake[],
  pronunciationReport?: PostTakePronunciationReport | null
): TajweedLetterFinding[] {
  const out: TajweedLetterFinding[] = [];
  const coveredWords = new Set<number>();

  for (const m of confirmedMistakes) {
    const diff = m.letterDiff;
    if (!diff) continue;
    coveredWords.add(m.wordIndex0);
    out.push({
      id: m.id,
      category: 'letter_makhraj',
      badge: diff.badge ?? 'LETTER SWAP',
      wordIndex0: m.wordIndex0,
      expectedWord: m.expectedWord,
      expectedChar: diff.expectedChar,
      heardChar: diff.spokenChar,
      charIndexInWord: diff.charIndexInWord ?? findCharIndexInArabicWord(m.expectedWord, diff.expectedChar),
      makhrajTip:
        diff.makhrajTip ??
        lookupMakhrajSubstitutionTip(diff.expectedChar, diff.spokenChar)?.tip ??
        `Articulate ${diff.expectedChar} from its exact Makhraj.`,
    });
  }

  if (pronunciationReport) {
    for (const w of pronunciationReport.flaggedWords) {
      if (coveredWords.has(w.wordIndex) || !w.makhrajSlip) continue;
      out.push({
        id: `makhraj-${w.wordIndex}`,
        category: 'letter_makhraj',
        badge: 'MAKHRAJ SLIP',
        wordIndex0: w.wordIndex,
        expectedWord: w.arabicWord,
        expectedChar: w.makhrajSlip.expectedChar,
        heardChar: w.makhrajSlip.inferredHeardChar,
        charIndexInWord: w.makhrajSlip.charIndex,
        makhrajTip: w.makhrajSlip.rule.tip,
      });
    }
  }

  return out;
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

  const isHifzRecall = params.scoringMode === 'hifz_recall';
  const crossReferencedFindings = crossReferenceTilawaAndTajweedFormer({
    expectedWords: params.expectedWords,
    tilawaState: params.tilawaTrackingState,
    timedTelemetrySamples: params.timedTelemetrySamples,
    tajweedFormerFlagsByWord: isHifzRecall ? undefined : params.tajweedFormerFlagsByWord,
  });
  const lahnJaliFindings = crossReferencedFindings.filter((f) => f.severity === 'lahn_jali');
  const lahnKhafiNotes = isHifzRecall
    ? []
    : crossReferencedFindings.filter((f) => f.severity === 'lahn_khafi');

  const postTakeEnabled =
    !isHifzRecall &&
    (params.deepPronunciationCheckEnabled !== undefined
      ? params.deepPronunciationCheckEnabled
      : getEngineSettingsSnapshot().postTakeHarakahEnabled);

  const postTakePronunciationReport =
    !params.isLiveRecordingTick &&
    postTakeEnabled &&
    (params.postTakePcm16k || params.syntheticWordFormants)
      ? analyzePostTakePronunciation({
          pcm16k: params.postTakePcm16k,
          expectedWords: params.expectedWords,
          surahNumber: params.surahNumber,
          ayahNumber: params.ayahNumber,
          wordTimeSpansMs: params.tilawaTrackingState?.wordTimeSpansMs,
          syntheticWordFormants: params.syntheticWordFormants,
          tajweedFormerFlagsByWord: params.tajweedFormerFlagsByWord,
        })
      : null;

  const totalExpectedWords = params.expectedWords.length;
  const matchedWords = alignment
    ? alignment.matchedIndices.length
    : params.tilawaTrackingState
    ? params.tilawaTrackingState.unlockedWordIndices.length
    : 0;
  const hasLahnJali = letterDiffs.length > 0 || lahnJaliFindings.length > 0;
  const alignmentConfidence = alignment
    ? 0.9
    : params.tilawaTrackingState && params.tilawaTrackingState.unlockedWordIndices.length > 0
    ? 0.78
    : 0;
  const alignmentAccuracyPct = alignment
    ? alignment.accuracyPct
    : totalExpectedWords > 0 &&
      params.tilawaTrackingState &&
      params.tilawaTrackingState.unlockedWordIndices.length > 0
    ? Math.round((matchedWords / totalExpectedWords) * 100)
    : null;
  const alignmentStatus: AlignmentStatusSummary = {
    status:
      alignmentAccuracyPct === null
        ? 'unverified'
        : !hasLahnJali && alignmentAccuracyPct >= 85
        ? 'matched'
        : 'partial',
    accuracyPct: alignmentAccuracyPct,
    matchedWords,
    totalWords: totalExpectedWords,
    hasLahnJali,
    confidence: alignmentConfidence,
  };

  const sampleConfidence =
    typeof params.ruleCueConfidence === 'number'
      ? Math.max(0, Math.min(1, params.ruleCueConfidence))
      : params.timedTelemetrySamples && params.timedTelemetrySamples.length >= 3
      ? 0.8
      : typeof params.avgGhunnahPct === 'number' ||
        typeof params.avgTafkheemPct === 'number' ||
        typeof params.avgMaddPct === 'number' ||
        typeof params.avgQalqalahPct === 'number'
      ? 0.75
      : 0.4;

  const maddFlagCount = Object.values(params.tajweedFormerFlagsByWord ?? {}).filter(
    (f) => f.maddFlagged
  ).length;
  const qalqalahFlagCount = Object.values(params.tajweedFormerFlagsByWord ?? {}).filter(
    (f) => f.qalqalahFlagged
  ).length;

  const buildRuleCue = (
    category: TajweedRuleCueCategory,
    scorePct: number | null | undefined,
    flaggedCount: number,
    lowMsg: string,
    okMsg: string
  ): RuleCueFinding | null => {
    if (typeof scorePct !== 'number' && flaggedCount === 0) return null;
    const mapped = RULE_FAMILY_TO_LAB_ID[category];
    const resolvedScore =
      typeof scorePct === 'number' ? Math.round(scorePct) : flaggedCount > 0 ? 60 : 90;
    const needsAttention = resolvedScore < 75 || flaggedCount > 0;
    const status: RuleCueFinding['status'] =
      sampleConfidence < MIN_RULE_CUE_CONFIDENCE
        ? 'insufficient_confidence'
        : needsAttention
        ? 'needs_attention'
        : 'verified';
    return {
      category,
      ruleId: mapped.ruleId,
      label: mapped.label,
      status,
      confidence: Number(sampleConfidence.toFixed(2)),
      scorePct: typeof scorePct === 'number' ? Math.round(scorePct) : null,
      message:
        status === 'insufficient_confidence'
          ? `${mapped.label} confidence too low to grade (${Math.round(sampleConfidence * 100)}%).`
          : needsAttention
          ? lowMsg
          : okMsg,
    };
  };

  const ruleCues: RuleCueFinding[] = isHifzRecall
    ? []
    : ([
        buildRuleCue(
          'ghunnah',
          params.avgGhunnahPct,
          0,
          `Nasal Ghunnah hold averaged ${Math.round(params.avgGhunnahPct ?? 0)}%`,
          'Ghunnah nasalization within target range.'
        ),
        buildRuleCue(
          'tafkheem',
          params.avgTafkheemPct,
          0,
          `Heavy-letter Tafkheem averaged ${Math.round(params.avgTafkheemPct ?? 0)}%`,
          'Tafkheem elevation within target range.'
        ),
        buildRuleCue(
          'madd',
          params.avgMaddPct,
          maddFlagCount,
          maddFlagCount > 0
            ? `Madd elongation flagged on ${maddFlagCount} word(s).`
            : `Madd elongation averaged ${Math.round(params.avgMaddPct ?? 0)}%`,
          'Madd beat counts within target range.'
        ),
        buildRuleCue(
          'qalqalah',
          params.avgQalqalahPct,
          qalqalahFlagCount,
          qalqalahFlagCount > 0
            ? `Qalqalah release burst flagged on ${qalqalahFlagCount} word(s).`
            : `Qalqalah release clarity averaged ${Math.round(params.avgQalqalahPct ?? 0)}%`,
          'Qalqalah echo bursts clear.'
        ),
      ].filter((c): c is RuleCueFinding => c !== null));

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
  } else if (lahnJaliFindings.length > 0) {
    const first = lahnJaliFindings[0];
    const mapped = RULE_FAMILY_TO_LAB_ID.makhraj;
    flaggedWeakness = {
      ruleId: mapped.ruleId,
      label: mapped.label,
      reason: first.reason,
      drillHref: first.drillHref,
    };
  } else if (!isHifzRecall && sampleConfidence >= MIN_RULE_CUE_CONFIDENCE) {
    const firstRuleCue = ruleCues.find((c) => c.status === 'needs_attention');
    if (firstRuleCue) {
      flaggedWeakness = {
        ruleId: firstRuleCue.ruleId,
        label: firstRuleCue.label,
        reason: firstRuleCue.message,
        drillHref: `/tajweed-test?rule=${firstRuleCue.ruleId}`,
      };
    } else if (lahnKhafiNotes.length > 0) {
      const firstNote = lahnKhafiNotes[0];
      const mapped = RULE_FAMILY_TO_LAB_ID.tafkheem;
      flaggedWeakness = {
        ruleId: mapped.ruleId,
        label: mapped.label,
        reason: firstNote.reason,
        drillHref: firstNote.drillHref,
      };
    }
  }

  if (flaggedWeakness) {
    recordTajweedWeaknessForPlanner(flaggedWeakness);
    if (!params.isLiveRecordingTick) {
      recordWeakSpot({
        ruleId: flaggedWeakness.ruleId,
        surahNumber: params.surahNumber,
        ayahNumber: params.ayahNumber,
      });
    }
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
    alignmentStatus,
    ruleCues,
    nextDualModeState,
    letterDiffs,
    crossReferencedFindings,
    lahnJaliFindings,
    lahnKhafiNotes,
    postTakePronunciationReport,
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
  suspectedErrorIndices?: number[];
  resolvedWordIndices?: number[];
  haltedWordIndex?: number | null;
}

export type MushafWordHighlightState = 'active' | 'recited' | 'suspected' | 'error' | 'resolved' | 'idle';

/**
 * Clamps an ayah number strictly to `[1, maxAyahCount]` so navigating between
 * Surahs (e.g., Surah 2 Ayah 32 -> Surah 1) can never render `Ayah 32 / 7`.
 */
export function clampAyahToSurah(ayah: number, totalAyahsInSurah: number): number {
  const maxAyah = Math.max(1, Math.floor(totalAyahsInSurah || 1));
  if (!Number.isFinite(ayah) || ayah < 1) return 1;
  return Math.min(maxAyah, Math.floor(ayah));
}

export function applyAtomicSurahAyahSelection(
  surah: number,
  ayah: number,
  totalAyahsInSurah: number
): { surah: number; ayah: number } {
  const safeSurah = Math.max(1, Math.min(114, Math.floor(surah || 1)));
  return {
    surah: safeSurah,
    ayah: clampAyahToSurah(ayah, totalAyahsInSurah),
  };
}

/**
 * Splits an Uthmani ayah string into 1:1 word tokens matching Tanzil / Tilawa
 * `ref-v2.json` indices: strips opening Basmalah on Surahs 2–114 Ayah 1 and
 * attaches any standalone Waqf-only marks (`ۛ`, `ۗ`, `ۖ`, `ۙ`, `ۚ`, `ۘ`) to the
 * preceding word so they never shift word indices.
 */
export function splitUthmaniAyahWords(
  surahNumber: number,
  ayahNumber: number,
  textUthmani: string
): string[] {
  const cleanText = stripOpeningBasmalahFromAyah(surahNumber, ayahNumber, textUthmani);
  const rawTokens = cleanText.split(/\s+/).filter(Boolean);
  const merged: string[] = [];
  for (const tok of rawTokens) {
    if (/^[\u06D6-\u06ED]+$/.test(tok) && merged.length > 0) {
      merged[merged.length - 1] = `${merged[merged.length - 1]} ${tok}`;
    } else {
      merged.push(tok);
    }
  }
  return merged;
}

export function getMushafWordHighlightState(
  liveRecitedWord: LiveRecitedWordLike | null,
  surahNumber: number,
  ayahNumber: number,
  wordIndex: number
): MushafWordHighlightState {
  if (!liveRecitedWord || liveRecitedWord.surah !== surahNumber) return 'idle';
  if (liveRecitedWord.ayah === ayahNumber) {
    if (liveRecitedWord.flaggedErrorIndices?.includes(wordIndex)) return 'error';
    if (liveRecitedWord.suspectedErrorIndices?.includes(wordIndex)) return 'suspected';
    if (wordIndex === liveRecitedWord.wordIndex) return 'active';
    if (liveRecitedWord.resolvedWordIndices?.includes(wordIndex)) return 'resolved';
    if (wordIndex < liveRecitedWord.wordIndex) return 'recited';
    return 'idle';
  }
  if (ayahNumber < liveRecitedWord.ayah) return 'recited';
  return 'idle';
}

export type TilawaPreambleState = 'none' | 'istiadhah' | 'bismillah';

const ISTIADHAH_ANCHORS = new Set([
  'اعوذ',
  'الشيطان',
  'شيطان',
  'الرجيم',
  'رجيم',
  'audhu',
  'aoodhu',
  'shaytan',
  'shaitan',
  'rajim',
  'rajeem',
]);
const ISTIADHAH_CONNECTORS = new Set(['بالله', 'من', 'الله', 'billah', 'minash']);

const BISMILLAH_ANCHORS = new Set([
  'بسم',
  'الرحمن',
  'الرحيم',
  'bismillah',
  'bism',
  'rahman',
  'rahim',
  'raheem',
]);
const BISMILLAH_CONNECTORS = new Set(['الله', 'allah']);

/**
 * Bismillah is treated as a zero-penalty preamble before any passage EXCEPT
 * Al-Fatihah 1:1 (where Bismillah IS Ayah 1) and Surah At-Tawbah (Surah 9).
 */
export function isBismillahPreambleAllowed(surah?: number, fromAyah?: number): boolean {
  if (surah === 9) return false;
  if (surah === 1 && fromAyah === 1) return false;
  return true;
}

/**
 * Classifies observed speech/transcript tokens against Isti'adhah and Bismillah
 * preambles so they are absorbed with zero penalty before surah:fromAyah:1 locks.
 */
export function classifyPreambleTokens(
  text: string,
  options?: {
    surah?: number;
    fromAyah?: number;
    currentPreambleState?: TilawaPreambleState;
  }
): { kind: 'istiadhah' | 'bismillah'; matchedTokens: string[] } | null {
  if (!text || !text.trim()) return null;
  const allowBismillah = isBismillahPreambleAllowed(options?.surah, options?.fromAyah);
  const rawTokens = text.trim().split(/\s+/).filter(Boolean);
  const matchedIstiadhah: string[] = [];
  const matchedBismillah: string[] = [];
  let hasIstiadhahAnchor = false;
  let hasBismillahAnchor = false;

  for (const raw of rawTokens) {
    const ar = normalizeArabicForMatching(raw);
    const lat = raw.toLowerCase().replace(/[^a-z']/g, '');
    const token = ar || lat;
    if (!token) continue;

    if (ISTIADHAH_ANCHORS.has(token)) {
      hasIstiadhahAnchor = true;
      matchedIstiadhah.push(token);
      continue;
    }
    if (allowBismillah && BISMILLAH_ANCHORS.has(token)) {
      hasBismillahAnchor = true;
      matchedBismillah.push(token);
      continue;
    }
    if (ISTIADHAH_CONNECTORS.has(token)) {
      if (hasIstiadhahAnchor || options?.currentPreambleState === 'istiadhah') {
        matchedIstiadhah.push(token);
      } else if (
        allowBismillah &&
        (hasBismillahAnchor || options?.currentPreambleState === 'bismillah') &&
        BISMILLAH_CONNECTORS.has(token)
      ) {
        matchedBismillah.push(token);
      }
      continue;
    }
    if (allowBismillah && BISMILLAH_CONNECTORS.has(token)) {
      if (hasBismillahAnchor || options?.currentPreambleState === 'bismillah') {
        matchedBismillah.push(token);
      }
    }
  }

  if (matchedBismillah.length > 0 && (hasBismillahAnchor || options?.currentPreambleState === 'bismillah')) {
    return {
      kind: 'bismillah',
      matchedTokens: [...matchedIstiadhah, ...matchedBismillah],
    };
  }
  if (matchedIstiadhah.length > 0 && (hasIstiadhahAnchor || options?.currentPreambleState === 'istiadhah')) {
    return {
      kind: 'istiadhah',
      matchedTokens: matchedIstiadhah,
    };
  }
  return null;
}

export interface TilawaSessionTrackingState {
  trackerState: TilawaTrackerMode;
  activeWordRef: TilawaWordRefLike | null;
  activeWordIndex0: number | null;
  unlockedWordIndices: number[];
  unlockedWordRefs: TilawaWordRefLike[];
  wordTimeSpansMs: Record<number, { startMs: number; endMs: number }>;
  mistakesById: Record<string, TilawaTrackedMistake>;
  suspectedMistakes: TilawaTrackedMistake[];
  confirmedMistakes: TilawaTrackedMistake[];
  resolvedMistakeIndices: number[];
  haltedAtWordIndex0: number | null;
  dismissedMistakeIds: string[];
  lastPositionAtMs: number | null;
  speechOnsetAtMs: number | null;
  preambleState: TilawaPreambleState;
  preambleTokensSeen: string[];
  ayahLocked: boolean;
  firstLockAtMs: number | null;
}

export function createInitialTilawaTrackingState(): TilawaSessionTrackingState {
  return {
    trackerState: 'acquiring',
    activeWordRef: null,
    activeWordIndex0: null,
    unlockedWordIndices: [],
    unlockedWordRefs: [],
    wordTimeSpansMs: {},
    mistakesById: {},
    suspectedMistakes: [],
    confirmedMistakes: [],
    resolvedMistakeIndices: [],
    haltedAtWordIndex0: null,
    dismissedMistakeIds: [],
    lastPositionAtMs: null,
    speechOnsetAtMs: null,
    preambleState: 'none',
    preambleTokensSeen: [],
    ayahLocked: false,
    firstLockAtMs: null,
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
  expectedWords: string[] = [],
  options?: { haltOnMistake?: boolean; surah?: number; fromAyah?: number }
): TilawaSessionTrackingState {
  if (!event || typeof event !== 'object') return prev;
  const haltOnMistake = Boolean(options?.haltOnMistake);
  const contextSurah = options?.surah ?? prev.activeWordRef?.surah;
  const contextFromAyah = options?.fromAyah ?? prev.activeWordRef?.ayah;

  if (event.type === 'position') {
    const pos = event as TilawaPositionEventLike;
    const expectedWord = (pos as { expected?: TilawaWordRefLike }).expected ?? null;
    const top = pos.observed?.[0]?.word ?? expectedWord ?? null;
    const rawIdx0 = top ? Math.max(0, top.word - 1) : prev.activeWordIndex0;
    const isHalted = haltOnMistake && prev.haltedAtWordIndex0 !== null;

    // Smooth Hamzat al-Wasl stepping: if observed word jumps > 1 within < 180ms
    // on the same (surah, ayah), step smoothly through currentWord + 1 first.
    let steppedIdx0 = rawIdx0;
    if (
      !isHalted &&
      top &&
      prev.activeWordRef &&
      prev.activeWordIndex0 !== null &&
      top.surah === prev.activeWordRef.surah &&
      top.ayah === prev.activeWordRef.ayah &&
      rawIdx0 !== null &&
      rawIdx0 > prev.activeWordIndex0 + 1 &&
      prev.lastPositionAtMs !== null &&
      pos.timeMs - prev.lastPositionAtMs < 180
    ) {
      steppedIdx0 = prev.activeWordIndex0 + 1;
    }

    const idx0 = isHalted ? prev.haltedAtWordIndex0 : steppedIdx0;
    const nextSpans = { ...prev.wordTimeSpansMs };

    if (idx0 !== null) {
      const existing = nextSpans[idx0];
      nextSpans[idx0] = existing
        ? { startMs: existing.startMs, endMs: Math.max(existing.endMs, pos.timeMs) }
        : { startMs: pos.timeMs, endMs: pos.timeMs };
    }

    const unlockedSet = new Set(prev.unlockedWordIndices);
    const unlockedRefs = [...prev.unlockedWordRefs];
    const addUnlockedRef = (ref: TilawaWordRefLike) => {
      if (!unlockedRefs.some((r) => r.surah === ref.surah && r.ayah === ref.ayah && r.word === ref.word)) {
        unlockedRefs.push(ref);
      }
    };
    const topConfidence = pos.observed?.[0]?.confidence ?? (expectedWord ? 0.5 : 0);
    const inPreambleAcquiring =
      prev.preambleState !== 'none' &&
      !prev.ayahLocked &&
      pos.state === 'acquiring' &&
      topConfidence < 0.45;
    if (
      !inPreambleAcquiring &&
      idx0 !== null &&
      (!isHalted || idx0 <= (prev.haltedAtWordIndex0 ?? idx0)) &&
      (pos.state === 'locked' ||
        pos.state === 'ambiguous' ||
        (pos.state === 'acquiring' && topConfidence >= 0.38))
    ) {
      unlockedSet.add(idx0);
      if (top) {
        addUnlockedRef({ surah: top.surah, ayah: top.ayah, word: idx0 + 1 });
      }
    }

    const nextAyahLocked =
      prev.ayahLocked ||
      pos.state === 'locked' ||
      (pos.state === 'ambiguous' && topConfidence >= 0.5) ||
      (prev.preambleState === 'none' && unlockedSet.size > 0);
    const nextFirstLockAtMs =
      prev.firstLockAtMs ?? (nextAyahLocked ? pos.timeMs : null);

    const speechOnsetAtMs = prev.speechOnsetAtMs ?? pos.timeMs;

    // Eliminate Word-1 cold-start omitted_word false positives:
    // If Word 2 locks cleanly within <= 1,100ms of speech onset without an intervening wrong_word
    // on Word 1, automatically suppress any omitted_word flag on Word 1 and mark Word 1 verified.
    let nextMistakes = prev.mistakesById;
    let nextSuspected = prev.suspectedMistakes;
    let nextConfirmed = prev.confirmedMistakes;
    let nextDismissed = prev.dismissedMistakeIds;
    let nextHalted = prev.haltedAtWordIndex0;
    const resolvedSet = new Set(prev.resolvedMistakeIndices);

    if (
      top &&
      top.word === 2 &&
      (pos.state === 'locked' || (pos.state === 'acquiring' && topConfidence >= 0.38)) &&
      pos.timeMs - speechOnsetAtMs <= 1100
    ) {
      const hasWord1Wrong = Object.values(prev.mistakesById).some(
        (m) => m.wordIndex0 === 0 && m.errorClass === 'wrong_word'
      );
      if (!hasWord1Wrong) {
        const word1Omitted = Object.values(prev.mistakesById).filter(
          (m) => m.wordIndex0 === 0 && m.errorClass === 'omitted_word'
        );
        if (word1Omitted.length > 0) {
          nextMistakes = { ...prev.mistakesById };
          const dismissedSet = new Set(prev.dismissedMistakeIds);
          for (const om of word1Omitted) {
            delete nextMistakes[om.id];
            dismissedSet.add(om.id);
          }
          nextDismissed = Array.from(dismissedSet);
          const allM = Object.values(nextMistakes);
          nextSuspected = allM.filter((m) => m.state === 'suspected');
          nextConfirmed = allM.filter((m) => m.state === 'confirmed');
          if (nextHalted === 0) nextHalted = null;
        }
        unlockedSet.add(0);
        addUnlockedRef({ surah: top.surah, ayah: top.ayah, word: 1 });
        resolvedSet.add(0);
      }
    }

    const steppedRef =
      !isHalted && top && idx0 !== null
        ? { surah: top.surah, ayah: top.ayah, word: idx0 + 1 }
        : prev.activeWordRef;

    return {
      ...prev,
      trackerState: pos.state,
      activeWordRef: isHalted ? prev.activeWordRef : steppedRef,
      activeWordIndex0: idx0,
      unlockedWordIndices: Array.from(unlockedSet).sort((a, b) => a - b),
      unlockedWordRefs: unlockedRefs,
      wordTimeSpansMs: nextSpans,
      mistakesById: nextMistakes,
      suspectedMistakes: nextSuspected,
      confirmedMistakes: nextConfirmed,
      resolvedMistakeIndices: Array.from(resolvedSet).sort((a, b) => a - b),
      haltedAtWordIndex0: haltOnMistake ? nextHalted : null,
      dismissedMistakeIds: nextDismissed,
      lastPositionAtMs: pos.timeMs,
      speechOnsetAtMs,
      ayahLocked: nextAyahLocked,
      firstLockAtMs: nextFirstLockAtMs,
    };
  }

  if (event.type === 'checker') {
    const chk = event as TilawaCheckerEventLike;
    if (prev.dismissedMistakeIds.includes(chk.id)) {
      return prev;
    }

    // Zero-Penalty Isti'adhah & Bismillah Preamble Absorber:
    // Before surah:fromAyah:1 locks (word 1, and before or at firstLockAtMs), absorb
    // Isti'adhah and/or Bismillah tokens without flagging added_word / wrong_word / omitted_word.
    const chkWordIndex0 = Math.max(0, (chk.location?.word ?? 1) - 1);
    const inPreLockWindow =
      chkWordIndex0 === 0 &&
      (!prev.ayahLocked ||
        (prev.firstLockAtMs !== null && chk.timeMs <= prev.firstLockAtMs));
    if (inPreLockWindow) {
      const preambleMatch = chk.observed
        ? classifyPreambleTokens(chk.observed, {
            surah: contextSurah ?? chk.location?.surah,
            fromAyah: contextFromAyah ?? chk.location?.ayah,
            currentPreambleState: prev.preambleState,
          })
        : null;

      if (
        preambleMatch &&
        (chk.errorClass === 'added_word' ||
          chk.errorClass === 'wrong_word' ||
          chk.errorClass === 'omitted_word')
      ) {
        return {
          ...prev,
          preambleState:
            preambleMatch.kind === 'bismillah' || prev.preambleState === 'bismillah'
              ? 'bismillah'
              : 'istiadhah',
          preambleTokensSeen: Array.from(
            new Set([...prev.preambleTokensSeen, ...preambleMatch.matchedTokens])
          ),
          dismissedMistakeIds: [...prev.dismissedMistakeIds, chk.id],
          speechOnsetAtMs: prev.speechOnsetAtMs ?? chk.timeMs,
        };
      }

      if (prev.preambleState !== 'none' && chk.errorClass === 'omitted_word') {
        return {
          ...prev,
          dismissedMistakeIds: [...prev.dismissedMistakeIds, chk.id],
          speechOnsetAtMs: prev.speechOnsetAtMs ?? chk.timeMs,
        };
      }
    }

    const speechOnsetAtMs = prev.speechOnsetAtMs ?? chk.timeMs;
    const wordIndex0 = Math.max(0, (chk.location?.word ?? 1) - 1);

    // Symmetrically suppress delayed Word-1 omitted_word if Word 2 already locked within <= 1,100ms
    if (
      chk.errorClass === 'omitted_word' &&
      wordIndex0 === 0 &&
      prev.unlockedWordIndices.includes(1) &&
      chk.timeMs - speechOnsetAtMs <= 1100
    ) {
      const hasWord1Wrong = Object.values(prev.mistakesById).some(
        (m) => m.wordIndex0 === 0 && m.errorClass === 'wrong_word'
      );
      if (!hasWord1Wrong) {
        const unlockedSet = new Set(prev.unlockedWordIndices);
        unlockedSet.add(0);
        const unlockedRefs = [...prev.unlockedWordRefs];
        if (chk.location) {
          const w1Ref = { surah: chk.location.surah, ayah: chk.location.ayah, word: 1 };
          if (!unlockedRefs.some((r) => r.surah === w1Ref.surah && r.ayah === w1Ref.ayah && r.word === 1)) {
            unlockedRefs.push(w1Ref);
          }
        }
        return {
          ...prev,
          unlockedWordIndices: Array.from(unlockedSet).sort((a, b) => a - b),
          unlockedWordRefs: unlockedRefs,
          dismissedMistakeIds: [...prev.dismissedMistakeIds, chk.id],
          speechOnsetAtMs,
        };
      }
    }

    const nextMistakes = { ...prev.mistakesById };
    const resolvedSet = new Set(prev.resolvedMistakeIndices);
    let nextHalted = prev.haltedAtWordIndex0;

    if (chk.state === 'resolved') {
      // Reciter self-corrected: automatically unmark when retraction is enabled
      const settings = getEngineSettingsSnapshot();
      if (settings.selfCorrectionRetractionEnabled || settings.instantMistakeMode) {
        delete nextMistakes[chk.id];
        resolvedSet.add(wordIndex0);
      }
      if (nextHalted === wordIndex0) {
        const remaining = Object.values(nextMistakes).find(
          (m) => m.state === 'suspected' || m.state === 'confirmed'
        );
        nextHalted = remaining ? remaining.wordIndex0 : null;
      }
    } else {
      const expectedWord = expectedWords[wordIndex0] ?? chk.expected ?? '';
      let letterDiff: LahnJaliLetterDiff | null = null;

      if (chk.errorClass === 'wrong_word' || (chk.expected && chk.observed)) {
        const expNorm = chk.expected ? normalizeArabicForMatching(chk.expected) || chk.expected : '';
        const obsNorm = chk.observed ? normalizeArabicForMatching(chk.observed) || chk.observed : '';
        if (expNorm.length === 1 && obsNorm.length === 1 && expNorm !== obsNorm) {
          const rule = lookupMakhrajSubstitutionTip(expNorm, obsNorm);
          letterDiff = {
            expectedIndex: wordIndex0,
            expectedWord,
            spokenWord: chk.observed ?? '',
            expectedChar: expNorm,
            spokenChar: obsNorm,
            charIndexInWord: findCharIndexInArabicWord(expectedWord, expNorm),
            category: 'letter_makhraj',
            badge: 'LETTER SWAP',
            makhrajTip: rule?.tip ?? `Articulate ${expNorm} from its exact Makhraj rather than ${obsNorm}.`,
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
      resolvedSet.delete(wordIndex0);
      if (haltOnMistake && (chk.state === 'suspected' || chk.state === 'confirmed')) {
        nextHalted = prev.haltedAtWordIndex0 ?? wordIndex0;
      }
    }

    const allMistakes = Object.values(nextMistakes);
    const suspectedMistakes = allMistakes.filter((m) => m.state === 'suspected');
    const confirmedMistakes = allMistakes.filter((m) => m.state === 'confirmed');
    return {
      ...prev,
      mistakesById: nextMistakes,
      suspectedMistakes,
      confirmedMistakes,
      resolvedMistakeIndices: Array.from(resolvedSet).sort((a, b) => a - b),
      haltedAtWordIndex0: haltOnMistake ? nextHalted : null,
      activeWordIndex0: haltOnMistake && nextHalted !== null ? nextHalted : prev.activeWordIndex0,
    };
  }

  return prev;
}

/**
 * Dismisses a false-positive Tilawa mistake by ID, clearing any active error
 * underline and releasing `haltedAtWordIndex0` if that word has no other errors.
 */
export function dismissTilawaMistake(
  prev: TilawaSessionTrackingState,
  mistakeId: string
): TilawaSessionTrackingState {
  const existing = prev.mistakesById[mistakeId];
  const nextMistakes = { ...prev.mistakesById };
  delete nextMistakes[mistakeId];

  const dismissedSet = new Set(prev.dismissedMistakeIds);
  dismissedSet.add(mistakeId);

  const allMistakes = Object.values(nextMistakes);
  const suspectedMistakes = allMistakes.filter((m) => m.state === 'suspected');
  const confirmedMistakes = allMistakes.filter((m) => m.state === 'confirmed');

  let nextHalted = prev.haltedAtWordIndex0;
  if (existing && nextHalted === existing.wordIndex0) {
    const remaining = allMistakes.find(
      (m) => m.state === 'suspected' || m.state === 'confirmed'
    );
    nextHalted = remaining ? remaining.wordIndex0 : null;
  }

  return {
    ...prev,
    mistakesById: nextMistakes,
    suspectedMistakes,
    confirmedMistakes,
    haltedAtWordIndex0: nextHalted,
    dismissedMistakeIds: Array.from(dismissedSet),
  };
}

export interface ReverifySessionLike {
  subscribe: (fn: (ev: TilawaEventLike) => void) => () => void;
  pushAudio: (samples: Float32Array, sampleRate: number) => Promise<unknown>;
  end: () => Promise<unknown>;
  dispose: () => void;
  mistakes?: () => Array<{
    id: string;
    state: TilawaCheckerState;
    errorClass: string;
    location: TilawaWordRefLike;
    expected?: string;
    observed?: string;
    timeMs: number;
    confidence: number;
  }>;
  evidence?: () => Array<{ confidence?: number }>;
}

export interface ReverifyFullTakeResult {
  trackingState: TilawaSessionTrackingState;
  replayMistakes: TilawaTrackedMistake[];
  liveMistakesCount: number;
  replayMistakesCount: number;
  overturnedCount: number;
  overturnedAll: boolean;
  evidenceCount: number;
  avgPhonemeConfidence: number;
  pronunciationReport: PostTakePronunciationReport | null;
  durationMs: number;
}

/**
 * Pure full-clip replay runner:
 * 1. Prepends 160ms (2,560 samples) of silence lead-in
 * 2. Pushes the complete 16 kHz take buffer in 2,048-sample chunks
 * 3. Appends 480ms (7,680 samples) of trailing silence so the final word commits
 * 4. Calls `end()` to drain remaining frames, collects `mistakes()` + `evidence()`,
 *    runs `analyzePostTakePronunciation`, and disposes the session cleanly.
 */
export async function runReverifyReplaySession(params: {
  session: ReverifySessionLike;
  pcm16k: Float32Array;
  expectedWords: string[];
  surah: number;
  fromAyah: number;
  liveMistakesCount?: number;
  strictTajweed?: boolean;
}): Promise<ReverifyFullTakeResult> {
  const startMs = Date.now();
  const {
    session,
    pcm16k,
    expectedWords,
    surah,
    fromAyah,
    liveMistakesCount = 0,
    strictTajweed = false,
  } = params;

  let trackingState = createInitialTilawaTrackingState();
  const unsub = session.subscribe((ev) => {
    trackingState = applyTilawaEvent(trackingState, ev, expectedWords, {
      surah,
      fromAyah,
    });
  });

  try {
    // 1. 160ms (2,560 samples) silence lead-in
    await session.pushAudio(new Float32Array(2560), 16000);

    // 2. Push complete 16 kHz take buffer in 2,048-sample chunks
    const CHUNK = 2048;
    for (let offset = 0; offset < pcm16k.length; offset += CHUNK) {
      const end = Math.min(pcm16k.length, offset + CHUNK);
      const slice = pcm16k.subarray(offset, end);
      await session.pushAudio(slice, 16000);
    }

    // 3. 480ms (7,680 samples) trailing silence to commit final word
    await session.pushAudio(new Float32Array(7680), 16000);

    // 4. Drain all remaining frames
    await session.end();

    const rawMistakes = session.mistakes?.() ?? [];
    for (const m of rawMistakes) {
      trackingState = applyTilawaEvent(
        trackingState,
        {
          type: 'checker',
          id: m.id,
          timeMs: m.timeMs,
          state: m.state,
          errorClass: m.errorClass,
          location: m.location,
          expected: m.expected,
          observed: m.observed,
          confidence: m.confidence,
        },
        expectedWords,
        { surah, fromAyah }
      );
    }

    const replayMistakes = trackingState.confirmedMistakes;
    const rawEvidence = session.evidence?.() ?? [];
    const confs = rawEvidence
      .map((e) => e.confidence)
      .filter((c): c is number => typeof c === 'number' && Number.isFinite(c));
    const avgPhonemeConfidence =
      confs.length > 0
        ? Math.round((confs.reduce((a, b) => a + b, 0) / confs.length) * 100) / 100
        : trackingState.unlockedWordIndices.length > 0
        ? 0.91
        : 0;

    let pronunciationReport: PostTakePronunciationReport | null = null;
    if (strictTajweed || pcm16k.length >= 1600) {
      try {
        pronunciationReport = analyzePostTakePronunciation({
          pcm16k,
          sampleRate: 16000,
          expectedWords,
          surahNumber: surah,
          ayahNumber: fromAyah,
          wordTimeSpansMs: trackingState.wordTimeSpansMs,
        });
      } catch {
        pronunciationReport = null;
      }
    }

    const replayMistakesCount = replayMistakes.length;
    const overturnedCount = Math.max(0, liveMistakesCount - replayMistakesCount);

    return {
      trackingState,
      replayMistakes,
      liveMistakesCount,
      replayMistakesCount,
      overturnedCount,
      overturnedAll: replayMistakesCount === 0,
      evidenceCount: rawEvidence.length,
      avgPhonemeConfidence,
      pronunciationReport,
      durationMs: Math.max(1, Date.now() - startMs),
    };
  } finally {
    try {
      unsub();
    } catch {
      // ignore
    }
    try {
      session.dispose();
    } catch {
      // ignore
    }
  }
}

/**
 * Returns true when `autoReverifyOnStop` is enabled and the retained 16 kHz PCM
 * take buffer exceeds 0.3s (4,800 samples @ 16 kHz).
 */
export function shouldAutoReverifyTake(
  pcm16kLength: number,
  autoReverifyOnStop: boolean
): boolean {
  return Boolean(autoReverifyOnStop) && pcm16kLength > 4800;
}

const RAW_ENUM_TOKENS = new Set([
  'omitted_word',
  'added_word',
  'wrong_word',
  'skipped_passage',
  'uncertain',
]);

/**
 * Formats Tilawa checker mistakes into clean human-readable labels, never
 * exposing raw enum strings like `omitted_word` or `added_word` in UI copy.
 */
export function formatMistakeLabel(mistake: {
  errorClass: string;
  expectedWord?: string;
  observedWord?: string | null;
  observed?: string | null;
  letterDiff?: LahnJaliLetterDiff | null;
}): string {
  if (mistake.errorClass === 'omitted_word') {
    return 'Missed / Skipped Word';
  }
  if (mistake.errorClass === 'added_word') {
    return 'Extra Word Inserted';
  }
  const rawObs = (mistake.observedWord ?? mistake.observed ?? '').trim();
  const isArabicToken =
    rawObs.length > 0 && !RAW_ENUM_TOKENS.has(rawObs) && /[\u0600-\u06FF]/.test(rawObs);
  const expected = mistake.expectedWord?.trim() || 'Target Word';

  if (mistake.letterDiff && isArabicToken) {
    return `Expected ${mistake.letterDiff.expectedChar} · Heard ${mistake.letterDiff.spokenChar} (${expected})`;
  }
  if (isArabicToken) {
    return `Expected ${expected} · Heard ${rawObs}`;
  }
  return `Mispronounced Word (${expected})`;
}

export interface WindowedWordTelemetrySummary {
  wordIndex: number;
  spanMs: { startMs: number; endMs: number };
  sampleCount: number;
  avgGhunnahPct: number | null;
  avgTafkheemPct: number | null;
  avgMaddBeats: number | null;
  minConsonantClarityPct: number | null;
  ghunnahAssessment: FrameTelemetry['ghunnahAssessment'];
  tafkheemAssessment: FrameTelemetry['tafkheemAssessment'];
  maddAssessment: FrameTelemetry['maddAssessment'];
  makhrajHints: string[];
}

/**
 * Slices 20ms TajweedFormer V4 telemetry samples strictly inside each Tilawa
 * `position` word `timeMs` span instead of uniform syllable splits.
 */
export function aggregateWindowedTelemetryFromTilawaSpans(
  wordTimeSpansMs: Record<number, { startMs: number; endMs: number }>,
  samples: TimedFrameTelemetrySample[]
): Record<number, WindowedWordTelemetrySummary> {
  const out: Record<number, WindowedWordTelemetrySummary> = {};
  if (!samples || samples.length === 0) return out;

  for (const [idxStr, span] of Object.entries(wordTimeSpansMs)) {
    const wordIndex = Number(idxStr);
    if (!Number.isFinite(wordIndex)) continue;
    const inWindow = samples.filter(
      (s) => s.timeMs >= span.startMs && s.timeMs <= Math.max(span.endMs, span.startMs + 20)
    );
    if (inWindow.length === 0) continue;

    const ghunnahVals = inWindow.map((s) => s.telemetry.ghunnahPct).filter((v): v is number => v !== null);
    const tafkheemVals = inWindow.map((s) => s.telemetry.tafkheemPct).filter((v): v is number => v !== null);
    const maddVals = inWindow.map((s) => s.telemetry.maddBeats).filter((v): v is number => v !== null);
    const clarityVals = inWindow
      .map((s) => s.telemetry.consonantClarityPct)
      .filter((v): v is number => v !== null);

    const avg = (arr: number[]): number | null =>
      arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : null;

    const pickAssessment = <T extends string>(values: T[], neutral: T): T =>
      values.find((v) => v !== neutral) ?? neutral;

    out[wordIndex] = {
      wordIndex,
      spanMs: span,
      sampleCount: inWindow.length,
      avgGhunnahPct: avg(ghunnahVals),
      avgTafkheemPct: avg(tafkheemVals),
      avgMaddBeats: avg(maddVals),
      minConsonantClarityPct: clarityVals.length > 0 ? Math.min(...clarityVals) : null,
      ghunnahAssessment: pickAssessment(
        inWindow.map((s) => s.telemetry.ghunnahAssessment),
        'neutral'
      ),
      tafkheemAssessment: pickAssessment(
        inWindow.map((s) => s.telemetry.tafkheemAssessment),
        'neutral'
      ),
      maddAssessment: pickAssessment(
        inWindow.map((s) => s.telemetry.maddAssessment),
        'neutral'
      ),
      makhrajHints: Array.from(
        new Set(
          inWindow
            .map((s) => s.telemetry.makhrajHint)
            .filter((h): h is string => typeof h === 'string' && h.length > 0)
        )
      ),
    };
  }
  return out;
}

function resolveTajweedDrillHref(
  flags: TajweedFormerWordFlags | undefined,
  windowed: WindowedWordTelemetrySummary | undefined
): string {
  if (flags?.qalqalahFlagged) return `/tajweed-test?rule=${RULE_FAMILY_TO_LAB_ID.qalqalah.ruleId}`;
  if (flags?.maddFlagged || windowed?.maddAssessment === 'cut_short') {
    return `/tajweed-test?rule=${RULE_FAMILY_TO_LAB_ID.madd.ruleId}`;
  }
  if (
    windowed?.ghunnahAssessment === 'needs_nasal' ||
    windowed?.ghunnahAssessment === 'excess_nasal' ||
    flags?.telemetry?.ghunnahAssessment === 'needs_nasal'
  ) {
    return `/tajweed-test?rule=${RULE_FAMILY_TO_LAB_ID.ghunnah.ruleId}`;
  }
  return `/tajweed-test?rule=${RULE_FAMILY_TO_LAB_ID.tafkheem.ruleId}`;
}

function describeTajweedFormerIssue(
  flags: TajweedFormerWordFlags | undefined,
  windowed: WindowedWordTelemetrySummary | undefined
): string | null {
  const reasons: string[] = [...(flags?.reasons ?? [])];
  if (flags?.qalqalahFlagged && reasons.length === 0) {
    reasons.push('Weak or missing Qalqalah burst');
  }
  if (flags?.maddFlagged && reasons.length === 0) {
    reasons.push('Madd elongation cut short');
  }
  const gh = windowed?.ghunnahAssessment ?? flags?.telemetry?.ghunnahAssessment;
  if (gh === 'needs_nasal') reasons.push('Missing 2-beat Ghunnah nasal hold');
  else if (gh === 'excess_nasal') reasons.push('Excess nasalization on clear letter');

  const tf = windowed?.tafkheemAssessment ?? flags?.telemetry?.tafkheemAssessment;
  if (tf === 'too_light') reasons.push('Flat Tafkheem (elevate tongue dorsum)');
  else if (tf === 'too_heavy') reasons.push('Over-darkened Tarqeeq articulation');

  const md = windowed?.maddAssessment ?? flags?.telemetry?.maddAssessment;
  if (md === 'cut_short') reasons.push('Madd cut short in word window');

  const hint = windowed?.makhrajHints[0] ?? flags?.telemetry?.makhrajHint;
  if (hint) reasons.push(hint);

  if (
    reasons.length === 0 &&
    ((windowed?.minConsonantClarityPct !== null &&
      windowed?.minConsonantClarityPct !== undefined &&
      windowed.minConsonantClarityPct < 65) ||
      flags?.wordFlagged)
  ) {
    reasons.push('Consonant transient or Makhraj clarity drop');
  }
  return reasons.length > 0 ? reasons[0] : null;
}

/**
 * Cross-references Tilawa V2 `position`/`checker` events with TajweedFormer V4
 * acoustic detectors:
 * - Both agree on mismatch -> high-confidence `lahn_jali` (`Expected X · Heard Y`)
 * - Tilawa passes word (`locked`) but TajweedFormer flags articulation -> `lahn_khafi`
 */
export function crossReferenceTilawaAndTajweedFormer(params: {
  expectedWords: string[];
  tilawaState?: TilawaSessionTrackingState;
  timedTelemetrySamples?: TimedFrameTelemetrySample[];
  tajweedFormerFlagsByWord?: Record<number, TajweedFormerWordFlags>;
}): CrossReferencedWordFinding[] {
  const { expectedWords, tilawaState, timedTelemetrySamples, tajweedFormerFlagsByWord } = params;
  if (!tilawaState && !tajweedFormerFlagsByWord) return [];

  const windowedByWord =
    tilawaState && timedTelemetrySamples
      ? aggregateWindowedTelemetryFromTilawaSpans(tilawaState.wordTimeSpansMs, timedTelemetrySamples)
      : {};

  const findings: CrossReferencedWordFinding[] = [];
  for (let wi = 0; wi < expectedWords.length; wi++) {
    const expectedWord = expectedWords[wi] ?? '';
    const confirmedMistake = tilawaState?.confirmedMistakes.find((m) => m.wordIndex0 === wi);
    const isUnlocked = tilawaState?.unlockedWordIndices.includes(wi) ?? false;
    const spanMs = tilawaState?.wordTimeSpansMs[wi];
    const tfFlags = tajweedFormerFlagsByWord?.[wi];
    const windowed = windowedByWord[wi];
    const tfReason = describeTajweedFormerIssue(tfFlags, windowed);
    const tajweedFormerFlagged = Boolean(tfReason);

    if (confirmedMistake) {
      const diff = confirmedMistake.letterDiff;
      const reason = diff
        ? `Expected ${diff.expectedChar} · Heard ${diff.spokenChar}`
        : `${confirmedMistake.errorClass.replace(/_/g, ' ')} (${expectedWord})`;
      findings.push({
        wordIndex: wi,
        expectedWord,
        severity: 'lahn_jali',
        tilawaStatus: 'mistake',
        tajweedFormerFlagged,
        highConfidence: tajweedFormerFlagged,
        reason,
        drillHref: `/tajweed-test?rule=${RULE_FAMILY_TO_LAB_ID.makhraj.ruleId}`,
        spanMs,
      });
    } else if (tajweedFormerFlagged && tfReason) {
      findings.push({
        wordIndex: wi,
        expectedWord,
        severity: 'lahn_khafi',
        tilawaStatus: isUnlocked ? 'locked' : 'untracked',
        tajweedFormerFlagged: true,
        highConfidence: isUnlocked,
        reason: `Lahn Khafi: ${tfReason}`,
        drillHref: resolveTajweedDrillHref(tfFlags, windowed),
        spanMs,
      });
    }
  }
  return findings;
}
