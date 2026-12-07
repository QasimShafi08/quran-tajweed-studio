import { getDeckSummaryStats, loadFsrsDeck } from '../arabic/fsrsEngine';
import {
  buildBetaSnapshotReport,
  type BetaSnapshotReport,
} from '../beta/snapshotReportGenerator';
import { useBetaModeStore } from '../beta/betaModeStore';
import { useArabicComprehensionStore } from '../study/arabicComprehensionStore';
import { trackBetaReportExported } from '../telemetry/usageMetrics';
import type { MaqamAnalysisResult } from './maqamPitch';
import type { PaceMetrics } from './pace';
import {
  loadWeakSpotStats,
  recordWeakSpot,
  type WeakSpotStatsState,
} from './unifiedRecitationEvaluator';

export interface SimpleSessionSummary {
  surah: number;
  fromAyah: number;
  toAyah: number;
  cleanTake: boolean;
  mistakesCount: number;
  paceScorePct: number | null;
  paceStatus: string | null;
  maqamName: string | null;
  maqamAccuracyPct: number | null;
  weakSpots: WeakSpotStatsState;
}

export function mergePcm16kChunks(chunks: Float32Array[]): Float32Array {
  const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
  const merged = new Float32Array(totalLen);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.length;
  }
  return merged;
}

export function buildSimpleSessionSummary(params: {
  surah: number;
  fromAyah: number;
  toAyah: number;
  mistakesCount: number;
  paceMetrics?: PaceMetrics | null;
  maqamResult?: MaqamAnalysisResult | null;
  recordWeaknessOnMistake?: boolean;
}): SimpleSessionSummary {
  const cleanTake = params.mistakesCount === 0;
  const weakSpots =
    !cleanTake && params.recordWeaknessOnMistake
      ? recordWeakSpot({
          ruleId: 'recite_mistake',
          surahNumber: params.surah,
          ayahNumber: params.fromAyah,
        })
      : loadWeakSpotStats();

  return {
    surah: params.surah,
    fromAyah: params.fromAyah,
    toAyah: params.toAyah,
    cleanTake,
    mistakesCount: params.mistakesCount,
    paceScorePct: params.paceMetrics ? params.paceMetrics.score : null,
    paceStatus: params.paceMetrics ? params.paceMetrics.status : null,
    maqamName:
      params.maqamResult && params.maqamResult.status === 'ok'
        ? params.maqamResult.best.maqam
        : null,
    maqamAccuracyPct:
      params.maqamResult && params.maqamResult.status === 'ok'
        ? params.maqamResult.best.accuracyPct
        : null,
    weakSpots,
  };
}

export function exportSimpleSessionSnapshot(
  summary: SimpleSessionSummary,
  options: {
    format?: 'md' | 'json';
    action?: 'copy' | 'download';
    analyticsEndpoint?: string;
    fetchImpl?: typeof fetch;
  } = {}
): BetaSnapshotReport {
  const format = options.format ?? 'md';
  const action = options.action ?? 'copy';
  const deckStats = getDeckSummaryStats(loadFsrsDeck());
  const compSummary = useArabicComprehensionStore.getState().getMasterySummary();
  const beta = useBetaModeStore.getState();

  const report = buildBetaSnapshotReport({
    online: typeof navigator !== 'undefined' ? navigator.onLine : true,
    betaUnlocked: beta.unlocked,
    betaFeatures: beta.features,
    study: {
      masteredRoots: deckStats.masteredCount,
      learningRoots: deckStats.learningCount,
      dueFsrsCards: deckStats.dueCount,
      comprehensionSummary: compSummary,
    },
    weakSpots: summary.weakSpots,
    extraNonPii: {
      mode: 'simple_recite',
      surah: summary.surah,
      fromAyah: summary.fromAyah,
      toAyah: summary.toAyah,
      cleanTake: summary.cleanTake,
      mistakesCount: summary.mistakesCount,
      ...(summary.paceScorePct !== null ? { paceScorePct: summary.paceScorePct } : {}),
      ...(summary.maqamName ? { maqamName: summary.maqamName } : {}),
    },
  });

  trackBetaReportExported(
    format,
    action,
    { mode: 'recite', surah: summary.surah },
    {
      analyticsEndpoint: options.analyticsEndpoint,
      fetchImpl: options.fetchImpl,
    }
  );

  return report;
}
