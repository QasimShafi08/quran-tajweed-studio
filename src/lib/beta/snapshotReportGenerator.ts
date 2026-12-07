import { getDeckSummaryStats, loadFsrsDeck } from '../arabic/fsrsEngine';
import { useArabicComprehensionStore } from '../study/arabicComprehensionStore';
import { loadWeakSpotStats, type WeakSpotStatsState } from '../audio/unifiedRecitationEvaluator';
import {
  exportSanitizedFlaggedAiErrors,
  useMistakeHistoryStore,
  type SanitizedAiErrorReportEntry,
} from '../stores/mistakeHistoryStore';
import { useBetaModeStore, type BetaFeatureFlags } from './betaModeStore';

const BLOCKED_SNAPSHOT_KEYS = new Set([
  'userid',
  'user',
  'email',
  'name',
  'ip',
  'transcript',
  'audiobase64',
  'audio',
  'rawtext',
  'note',
]);

export interface BetaSnapshotInput {
  generatedAtIso?: string;
  online: boolean;
  betaUnlocked: boolean;
  betaFeatures: BetaFeatureFlags;
  study: {
    masteredRoots: number;
    learningRoots: number;
    dueFsrsCards: number;
    comprehensionSummary: { needsReview: number; familiar: number; mastered: number };
  };
  weakSpots: WeakSpotStatsState;
  flaggedAiErrors?: SanitizedAiErrorReportEntry[];
  extraNonPii?: Record<string, unknown>;
}

export interface BetaSnapshotReport {
  payload: Record<string, unknown>;
  jsonReport: string;
  markdownReport: string;
}

export function sanitizeSnapshotExtras(
  extras?: Record<string, unknown>
): Record<string, string | number | boolean> {
  if (!extras || typeof extras !== 'object') return {};
  const out: Record<string, string | number | boolean> = {};
  for (const [rawKey, val] of Object.entries(extras)) {
    const key = rawKey.trim();
    if (!key || BLOCKED_SNAPSHOT_KEYS.has(key.toLowerCase())) continue;
    if (typeof val === 'number' || typeof val === 'boolean') {
      out[key] = val;
    } else if (typeof val === 'string' && val.length <= 64) {
      out[key] = val;
    }
  }
  return out;
}

export function buildBetaSnapshotReport(input: BetaSnapshotInput): BetaSnapshotReport {
  const generatedAt = input.generatedAtIso ?? new Date().toISOString();
  const topRules = Object.entries(input.weakSpots.byRule)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const topAyahs = Object.entries(input.weakSpots.byAyah)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const safeExtras = sanitizeSnapshotExtras(input.extraNonPii);

  const payload: Record<string, unknown> = {
    schema: 'itqan-non-pii-snapshot-v1',
    generatedAt,
    connectivity: input.online ? 'online' : 'offline',
    betaUnlocked: input.betaUnlocked,
    betaFeatures: input.betaFeatures,
    study: input.study,
    weakSpots: {
      totalFlags: input.weakSpots.totalFlags,
      topRules: Object.fromEntries(topRules),
      topAyahs: Object.fromEntries(topAyahs),
    },
    ...(input.flaggedAiErrors && input.flaggedAiErrors.length > 0
      ? { flaggedAiErrors: input.flaggedAiErrors }
      : {}),
    ...(Object.keys(safeExtras).length > 0 ? { metadata: safeExtras } : {}),
  };

  const mdLines = [
    `# Itqan Non-PII Study & Diagnostic Snapshot`,
    `- **Generated:** ${generatedAt}`,
    `- **Connectivity:** ${input.online ? 'Online' : 'Offline (Local Cache Active)'}`,
    `- **Beta Mode:** ${input.betaUnlocked ? 'Unlocked' : 'Locked'}`,
    `- **FSRS & Comprehension:** ${input.study.masteredRoots} mastered · ${input.study.learningRoots} learning · ${input.study.dueFsrsCards} due`,
    `- **Weak-Spot Flags:** ${input.weakSpots.totalFlags} total`,
    topRules.length > 0
      ? `- **Top Rules to Practice:** ${topRules.map(([r, c]) => `${r} (${c})`).join(', ')}`
      : `- **Top Rules to Practice:** None recorded`,
    topAyahs.length > 0
      ? `- **Top Ayahs to Revisit:** ${topAyahs.map(([a, c]) => `${a} (${c})`).join(', ')}`
      : `- **Top Ayahs to Revisit:** None recorded`,
  ];

  return {
    payload,
    jsonReport: JSON.stringify(payload, null, 2),
    markdownReport: mdLines.join('\n'),
  };
}

export function collectLiveBetaSnapshotReport(): BetaSnapshotReport {
  const deck = loadFsrsDeck();
  const deckStats = getDeckSummaryStats(deck);
  const compSummary = useArabicComprehensionStore.getState().getMasterySummary();
  const weakSpots = loadWeakSpotStats();
  const beta = useBetaModeStore.getState();
  const flaggedAiErrors = exportSanitizedFlaggedAiErrors(
    useMistakeHistoryStore.getState().entries
  );

  return buildBetaSnapshotReport({
    online: typeof navigator !== 'undefined' ? navigator.onLine : true,
    betaUnlocked: beta.unlocked,
    betaFeatures: beta.features,
    study: {
      masteredRoots: deckStats.masteredCount,
      learningRoots: deckStats.learningCount,
      dueFsrsCards: deckStats.dueCount,
      comprehensionSummary: compSummary,
    },
    weakSpots,
    flaggedAiErrors,
  });
}
