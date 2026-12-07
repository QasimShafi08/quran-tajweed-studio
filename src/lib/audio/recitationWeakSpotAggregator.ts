import type { LahnJaliLetterDiff } from './recitationAlignmentScorer';
import {
  MIN_RULE_CUE_CONFIDENCE,
  RULE_FAMILY_TO_LAB_ID,
  type CrossReferencedWordFinding,
  type RuleCueFinding,
} from './tajweedRuleCueEvaluator';

export const TAJWEED_WEAKNESS_STORAGE_KEY = 'quranlab_tajweed_weakness_log_v1';
export const TAJWEED_WEAK_SPOT_STATS_KEY = 'qts_tajweed_weak_spots_v1';

export interface TajweedWeaknessAction {
  ruleId: string;
  label: string;
  reason: string;
  drillHref: string;
}

export interface WeakSpotStatsState {
  byRule: Record<string, number>;
  byAyah: Record<string, number>;
  totalFlags: number;
  updatedAt: number;
}

export interface WeakSpotTrendSummary {
  topRules: Array<{ ruleId: string; count: number; weightPct: number }>;
  topAyahs: Array<{ ayahKey: string; count: number; weightPct: number }>;
  totalFlags: number;
}

/**
 * Resolves the highest-priority actionable weakness for the current take,
 * honoring confidence gating for `ruleCues` and `lahnKhafiNotes`.
 */
export function resolveFlaggedWeakness(params: {
  letterDiffs: LahnJaliLetterDiff[];
  lahnJaliFindings: CrossReferencedWordFinding[];
  isHifzRecall: boolean;
  sampleConfidence: number;
  ruleCues: RuleCueFinding[];
  lahnKhafiNotes: CrossReferencedWordFinding[];
}): TajweedWeaknessAction | null {
  if (params.letterDiffs.length > 0) {
    const firstDiff = params.letterDiffs[0];
    const mapped = RULE_FAMILY_TO_LAB_ID.makhraj;
    return {
      ruleId: mapped.ruleId,
      label: mapped.label,
      reason: `Expected ${firstDiff.expectedChar} · Heard ${firstDiff.spokenChar} (${firstDiff.expectedWord})`,
      drillHref: `/tajweed-test?rule=${mapped.ruleId}`,
    };
  }
  if (params.lahnJaliFindings.length > 0) {
    const first = params.lahnJaliFindings[0];
    const mapped = RULE_FAMILY_TO_LAB_ID.makhraj;
    return {
      ruleId: mapped.ruleId,
      label: mapped.label,
      reason: first.reason,
      drillHref: first.drillHref,
    };
  }
  if (!params.isHifzRecall && params.sampleConfidence >= MIN_RULE_CUE_CONFIDENCE) {
    const firstRuleCue = params.ruleCues.find((c) => c.status === 'needs_attention');
    if (firstRuleCue) {
      return {
        ruleId: firstRuleCue.ruleId,
        label: firstRuleCue.label,
        reason: firstRuleCue.message,
        drillHref: `/tajweed-test?rule=${firstRuleCue.ruleId}`,
      };
    }
    if (params.lahnKhafiNotes.length > 0) {
      const firstNote = params.lahnKhafiNotes[0];
      const mapped = RULE_FAMILY_TO_LAB_ID.tafkheem;
      return {
        ruleId: mapped.ruleId,
        label: mapped.label,
        reason: firstNote.reason,
        drillHref: firstNote.drillHref,
      };
    }
  }
  return null;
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

/**
 * Computes recurrence-weighted weak-spot trends across rules and ayahs.
 */
export function summarizeWeakSpotTrends(
  stats: WeakSpotStatsState,
  limit = 5
): WeakSpotTrendSummary {
  const totalRuleHits = Object.values(stats.byRule).reduce((sum, n) => sum + Math.max(0, n), 0);
  const totalAyahHits = Object.values(stats.byAyah).reduce((sum, n) => sum + Math.max(0, n), 0);

  const topRules = Object.entries(stats.byRule)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, Math.max(1, limit))
    .map(([ruleId, count]) => ({
      ruleId,
      count,
      weightPct: totalRuleHits > 0 ? Math.round((count / totalRuleHits) * 100) : 0,
    }));

  const topAyahs = Object.entries(stats.byAyah)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, Math.max(1, limit))
    .map(([ayahKey, count]) => ({
      ayahKey,
      count,
      weightPct: totalAyahHits > 0 ? Math.round((count / totalAyahHits) * 100) : 0,
    }));

  return {
    topRules,
    topAyahs,
    totalFlags: stats.totalFlags,
  };
}

export function recordTajweedWeaknessForPlanner(action: TajweedWeaknessAction): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(TAJWEED_WEAKNESS_STORAGE_KEY);
    const existing: Array<TajweedWeaknessAction & { recordedAt: number }> = raw
      ? JSON.parse(raw)
      : [];
    const next = [
      { ...action, recordedAt: Date.now() },
      ...existing.filter((x) => x.ruleId !== action.ruleId),
    ].slice(0, 12);
    window.localStorage.setItem(TAJWEED_WEAKNESS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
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
