import type { TajweedFormerWordFlags, UnifiedRecitationEvaluation } from '../../lib/audio/unifiedRecitationEvaluator';
import type { EngineResult } from '../../lib/feedback/engine';
import {
  computeCompositeWordScore,
  type AyahTajweedAnalysis,
  type CompositeWordScore,
  type FrameTelemetry,
} from '../../lib/tajweedRules';
import { SITE_CLASS_LABELS } from './voiceRecorderUtils';

export interface TakeWordScoringResult {
  scores: CompositeWordScore[];
  gradedScores: CompositeWordScore[];
  wordCount: number;
  avgAccuracy: number;
  flaggedWordsCount: number;
  flaggedComposite: CompositeWordScore[];
}

export interface CoachingMetricsSummary {
  sessionAccuracy: number | null;
  maddBeatsRounded: number;
  flaggedComposite: CompositeWordScore[];
  ghunnahPct: number | null;
  tafkheemPct: number | null;
  consonantClarityPct: number | null;
  alignmentStatus: UnifiedRecitationEvaluation['alignmentStatus'] | null;
  ruleCuesCount: number;
  weakSpotFlaggedRuleId: string | null;
}

export function buildWordFlagsFromEngineResult(
  expectedWordCount: number,
  result: EngineResult,
  siteLabels: Record<string, string> = SITE_CLASS_LABELS
): Record<number, TajweedFormerWordFlags> {
  const flags: Record<number, TajweedFormerWordFlags> = {};
  for (let wi = 0; wi < expectedWordCount; wi++) {
    const wEng = result.words.find((w) => w.word === wi);
    const reasons: string[] = [];
    for (const [siteIdx, cls] of result.must_flag.strict) {
      const site = result.sites.find((s) => s.i === siteIdx);
      if (site && site.word === wi) {
        reasons.push(siteLabels[cls] ?? cls);
      }
    }
    const maddOnWord = result.madd.items.find((m) => result.path_word[m.i] === wi);
    const qalOnWord = result.qalqalah.find((q) => result.path_word[q.i] === wi);
    flags[wi] = {
      wordFlagged: Boolean(wEng?.flagged.strict),
      qalqalahFlagged: Boolean(qalOnWord?.flagged),
      maddFlagged: Boolean(maddOnWord?.flagged),
      reasons,
    };
  }
  return flags;
}

export function buildCompositeWordScoresFromTake(params: {
  expectedWords: string[];
  ayahAnalysis: AyahTajweedAnalysis;
  result: EngineResult;
  lastObservedWordCount: number;
  finalSettledWordsCount: number;
  wordTelemetrySnapshots: Map<number, FrameTelemetry>;
  siteLabels?: Record<string, string>;
}): TakeWordScoringResult {
  const siteLabels = params.siteLabels ?? SITE_CLASS_LABELS;
  const wordCount = Math.max(params.expectedWords.length, params.result.words.length);
  const spokenCutoff =
    params.lastObservedWordCount > 0
      ? Math.max(params.lastObservedWordCount, params.finalSettledWordsCount)
      : wordCount;

  const scores: CompositeWordScore[] = [];
  for (let wi = 0; wi < wordCount; wi++) {
    const isUngradedTrailing = wi >= spokenCutoff;
    const wEngine = params.result.words.find((w) => w.word === wi);
    const siteReasons: string[] = [];
    for (const [siteIdx, cls] of params.result.must_flag.strict) {
      const site = params.result.sites.find((s) => s.i === siteIdx);
      if (site && site.word === wi) {
        siteReasons.push(siteLabels[cls] ?? cls);
      }
    }
    const maddOnWord = params.result.madd.items.find((m) => params.result.path_word[m.i] === wi);
    const qalOnWord = params.result.qalqalah.find((q) => params.result.path_word[q.i] === wi);

    scores.push(
      computeCompositeWordScore({
        wordIndex: wi,
        rules: params.ayahAnalysis.words[wi]?.rules ?? [],
        phonemeSettled: !isUngradedTrailing,
        ungraded: isUngradedTrailing,
        engineWordFlagged: Boolean(wEngine?.flagged.strict),
        engineSiteReasons: siteReasons,
        engineMaddRatio: maddOnWord?.ratio ?? null,
        engineMaddFlagged: Boolean(maddOnWord?.flagged.strict),
        engineQalqalahFlagged: Boolean(qalOnWord?.flagged.strict),
        telemetrySnapshot: params.wordTelemetrySnapshots.get(wi) ?? null,
      })
    );
  }

  const gradedScores = scores.filter((s) => s.status !== 'ungraded');
  const avgAccuracy =
    gradedScores.length > 0
      ? Math.round(gradedScores.reduce((acc, s) => acc + s.score, 0) / gradedScores.length)
      : 100;
  const flaggedWordsCount = gradedScores.filter((s) => s.status !== 'mastered').length;
  const flaggedComposite = scores.filter(
    (c) => c.status !== 'ungraded' && c.reasons.length > 0
  );

  return {
    scores,
    gradedScores,
    wordCount,
    avgAccuracy,
    flaggedWordsCount,
    flaggedComposite,
  };
}

export function deriveCoachingMetricsSummary(params: {
  compositeScores: CompositeWordScore[];
  telemetry: FrameTelemetry | null;
  evaluation?: UnifiedRecitationEvaluation | null;
}): CoachingMetricsSummary {
  const graded = params.compositeScores.filter((s) => s.status !== 'ungraded');
  const sessionAccuracy =
    graded.length > 0
      ? Math.round(graded.reduce((sum, s) => sum + s.score, 0) / graded.length)
      : null;

  const flaggedComposite = params.compositeScores.filter(
    (c) => c.status !== 'ungraded' && c.reasons.length > 0
  );

  return {
    sessionAccuracy,
    maddBeatsRounded: params.telemetry?.maddBeats ?? 0,
    flaggedComposite,
    ghunnahPct: params.telemetry?.ghunnahPct ?? null,
    tafkheemPct: params.telemetry?.tafkheemPct ?? null,
    consonantClarityPct: params.telemetry?.consonantClarityPct ?? null,
    alignmentStatus: params.evaluation?.alignmentStatus ?? null,
    ruleCuesCount: params.evaluation?.ruleCues.length ?? 0,
    weakSpotFlaggedRuleId: params.evaluation?.flaggedWeakness?.ruleId ?? null,
  };
}
