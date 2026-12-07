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
  detectMutashabihatJump,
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
import {
  applyTilawaEvent,
  createInitialTilawaTrackingState,
  scoreWordAyahAlignment,
  type AlignmentStatusSummary,
  type LahnJaliLetterDiff,
  type TilawaCheckerState,
  type TilawaEventLike,
  type TilawaSessionTrackingState,
  type TilawaTrackedMistake,
  type TilawaWordRefLike,
} from './recitationAlignmentScorer';
import {
  crossReferenceTilawaAndTajweedFormer,
  evaluateConfidenceGatedRuleCues,
  type CrossReferencedWordFinding,
  type RuleCueFinding,
  type TajweedFormerWordFlags,
  type TimedFrameTelemetrySample,
} from './tajweedRuleCueEvaluator';
import {
  recordTajweedWeaknessForPlanner,
  recordWeakSpot,
  resolveFlaggedWeakness,
  type TajweedWeaknessAction,
} from './recitationWeakSpotAggregator';

export {
  extractFirstLahnJaliLetterDiff,
  scoreWordAyahAlignment,
  clampAyahToSurah,
  applyAtomicSurahAyahSelection,
  splitUthmaniAyahWords,
  getMushafWordHighlightState,
  isBismillahPreambleAllowed,
  classifyPreambleTokens,
  createInitialTilawaTrackingState,
  applyTilawaEvent,
  dismissTilawaMistake,
  shouldAutoReverifyTake,
  formatMistakeLabel,
  type LahnJaliLetterDiff,
  type AlignmentStatusSummary,
  type TilawaTrackerMode,
  type TilawaCheckerState,
  type TilawaWordRefLike,
  type TilawaPositionEventLike,
  type TilawaCheckerEventLike,
  type TilawaEventLike,
  type TilawaTrackedMistake,
  type LiveRecitedWordLike,
  type MushafWordHighlightState,
  type TilawaPreambleState,
  type TilawaSessionTrackingState,
} from './recitationAlignmentScorer';

export {
  MIN_RULE_CUE_CONFIDENCE,
  evaluateConfidenceGatedRuleCues,
  buildTajweedLetterFindings,
  aggregateWindowedTelemetryFromTilawaSpans,
  crossReferenceTilawaAndTajweedFormer,
  type TimedFrameTelemetrySample,
  type TajweedFormerWordFlags,
  type TajweedRuleCueCategory,
  type RuleCueFinding,
  type CrossReferenceSeverity,
  type CrossReferencedWordFinding,
  type TajweedLetterFinding,
  type WindowedWordTelemetrySummary,
} from './tajweedRuleCueEvaluator';

export {
  TAJWEED_WEAKNESS_STORAGE_KEY,
  TAJWEED_WEAK_SPOT_STATS_KEY,
  resolveFlaggedWeakness,
  updateWeakSpotStats,
  summarizeWeakSpotTrends,
  recordTajweedWeaknessForPlanner,
  loadWeakSpotStats,
  recordWeakSpot,
  resetWeakSpotStats,
  type TajweedWeaknessAction,
  type WeakSpotStatsState,
  type WeakSpotTrendSummary,
} from './recitationWeakSpotAggregator';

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

  const { alignment, nextDualModeState, letterDiffs, alignmentStatus } = scoreWordAyahAlignment({
    expectedWords: params.expectedWords,
    spokenText: params.spokenText,
    dualModeState: params.dualModeState,
    tilawaTrackingState: params.tilawaTrackingState,
    extraLahnJaliCount: lahnJaliFindings.length,
  });

  const { sampleConfidence, ruleCues } = evaluateConfidenceGatedRuleCues({
    isHifzRecall,
    ruleCueConfidence: params.ruleCueConfidence,
    timedTelemetrySamples: params.timedTelemetrySamples,
    avgGhunnahPct: params.avgGhunnahPct,
    avgTafkheemPct: params.avgTafkheemPct,
    avgMaddPct: params.avgMaddPct,
    avgQalqalahPct: params.avgQalqalahPct,
    tajweedFormerFlagsByWord: params.tajweedFormerFlagsByWord,
  });

  const flaggedWeakness = resolveFlaggedWeakness({
    letterDiffs,
    lahnJaliFindings,
    isHifzRecall,
    sampleConfidence,
    ruleCues,
    lahnKhafiNotes,
  });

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
    await session.pushAudio(new Float32Array(2560), 16000);

    const CHUNK = 2048;
    for (let offset = 0; offset < pcm16k.length; offset += CHUNK) {
      const end = Math.min(pcm16k.length, offset + CHUNK);
      const slice = pcm16k.subarray(offset, end);
      await session.pushAudio(slice, 16000);
    }

    await session.pushAudio(new Float32Array(7680), 16000);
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
