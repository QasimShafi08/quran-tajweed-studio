// ============================================================================
// lib/planner/studyPlannerEngine.ts — Unified Telemetry & Adaptive Planner
// ============================================================================
// Aggregates Recitation Studio, /tajweed-test, /training-ground, and FSRS
// Quranic Arabic progress into an adaptive daily minute-allocated study plan.
// ============================================================================

import { TAJWEED_SYLLABUS } from '../../data/tajweedSyllabus';
import { calculateGlobalQuranComprehension } from '../arabic/comprehensionEngine';
import { loadFsrsDeck, type FsrsDeckState } from '../arabic/fsrsEngine';
import { getHighYieldVocabStats } from '../arabic/highYieldQuizEngine';
import { loadTajweedTestStorage, type TajweedTestReport } from '../tajweedTest';

export type LearnerLevel = 'Beginner' | 'Intermediate' | 'Advanced';
export type LevelSetting = 'Auto' | LearnerLevel;
export type DailyTimeBudget = 15 | 30 | 45 | 60;
export type StudyFocus =
  | 'Balanced'
  | 'Tajweed Precision'
  | 'Quranic Arabic'
  | 'Vocal Imitation';

export type RuleCategoryKey = 'ghunnah' | 'madd' | 'tafkheem' | 'qalqalah' | 'noon_meem';

export interface TajweedCategoryAccuracy {
  category: RuleCategoryKey;
  label: string;
  scorePct: number | null;
  attempts: number;
  sampleSurah: number;
  sampleAyah: number;
  atlasAnchor: string;
}

export interface VocalImitationStats {
  bestContourMatchPct: number | null;
  latestContourMatchPct: number | null;
  harakatTempoMsPerBeat: number | null;
  maqamMatchPct: number | null;
  latestMaqam: string | null;
  takesCount: number;
  updatedAt: number;
}

export interface UnifiedTelemetrySnapshot {
  latestDiagnostic: TajweedTestReport | null;
  weakestRule: TajweedCategoryAccuracy | null;
  ruleBreakdown: TajweedCategoryAccuracy[];
  weakestAyah: {
    surah: number;
    ayah: number;
    accuracy: number;
    mistakes: number;
  } | null;
  weakAyahCount: number;
  masteredAyahCount: number;
  completedSyllabusModules: string[];
  nextUncompletedSyllabusModule: { id: string; title: string } | null;
  fsrsMastered320: number;
  fsrsDueCount: number;
  overallQuranCoveragePct: number;
  bestQariContourMatchPct: number | null;
  harakatTempoMsPerBeat: number | null;
  maqamMatchPct: number | null;
  practiceLogByDate: Record<string, number>;
  currentStreakDays: number;
  totalPracticeMinutes: number;
  loggedWeaknesses?: Array<{ ruleId: string; label: string; reason: string; drillHref: string }>;
}

export interface StudyPlanBlock {
  id: string;
  title: string;
  category: 'tajweed' | 'arabic' | 'vocal' | 'hifz';
  minutes: number;
  rationale: string;
  href: string;
  completed: boolean;
}

export interface DailyStudyPlan {
  dateKey: string;
  effectiveLevel: LearnerLevel;
  levelSetting: LevelSetting;
  dailyMinutes: DailyTimeBudget;
  focus: StudyFocus;
  blocks: StudyPlanBlock[];
  completedMinutes: number;
  totalMinutes: number;
}

export interface PlannerPreferences {
  dailyMinutes: DailyTimeBudget;
  levelSetting: LevelSetting;
  focus: StudyFocus;
}

export interface HeatmapDayCell {
  dateKey: string;
  minutes: number;
  intensity: 0 | 1 | 2 | 3;
}

export const STUDY_PLANNER_PREFS_KEY = 'quranlab_planner_prefs_v1';
export const STUDY_PLANNER_COMPLETIONS_KEY = 'quranlab_planner_completions_v1';
export const PRACTICE_MINUTES_LOG_KEY = 'quranlab_practice_minutes_v1';
export const VOCAL_IMITATION_STATS_KEY = 'quranlab_vocal_imitation_stats_v1';
export const PLANNER_UPDATED_EVENT = 'quranlab:planner-updated';

const TRAINING_RULE_HISTORY_KEY = 'quranlab_training_rule_history_v1';
const MASTERY_STORAGE_KEY = 'quranlab_ayah_mastery_v1';
const LEARN_COMPLETED_STORAGE_KEY = 'quranlab_learn_completed_v1';

const DEFAULT_PREFS: PlannerPreferences = {
  dailyMinutes: 30,
  levelSetting: 'Auto',
  focus: 'Balanced',
};

export function getLocalDateKey(nowMs: number = Date.now()): string {
  const d = new Date(nowMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function detectLearnerLevel(telemetry: {
  latestDiagnostic: TajweedTestReport | null;
  fsrsMastered320: number;
  overallQuranCoveragePct: number;
}): LearnerLevel {
  const diagScore = telemetry.latestDiagnostic?.overallScore ?? null;
  if (
    diagScore !== null &&
    diagScore >= 84 &&
    (telemetry.overallQuranCoveragePct >= 40 || telemetry.fsrsMastered320 >= 120)
  ) {
    return 'Advanced';
  }
  if (
    (diagScore !== null && diagScore >= 65) ||
    telemetry.fsrsMastered320 >= 40 ||
    telemetry.overallQuranCoveragePct >= 15
  ) {
    return 'Intermediate';
  }
  return 'Beginner';
}

export function calculatePracticeStreak(
  practiceLogByDate: Record<string, number>,
  todayKey: string = getLocalDateKey()
): number {
  const [y, m, d] = todayKey.split('-').map(Number);
  const baseDate = new Date(y, (m || 1) - 1, d || 1);
  let streak = 0;

  // Allow today to be 0 if yesterday was active, so streak doesn't look broken before completing today's session
  for (let offset = 0; offset < 365; offset++) {
    const dt = new Date(baseDate);
    dt.setDate(baseDate.getDate() - offset);
    const key = getLocalDateKey(dt.getTime());
    const mins = practiceLogByDate[key] ?? 0;
    if (mins > 0) {
      streak++;
    } else if (offset === 0) {
      continue;
    } else {
      break;
    }
  }
  return streak;
}

export function build30DayHeatmap(
  practiceLogByDate: Record<string, number>,
  todayKey: string = getLocalDateKey()
): HeatmapDayCell[] {
  const [y, m, d] = todayKey.split('-').map(Number);
  const end = new Date(y, (m || 1) - 1, d || 1);
  const cells: HeatmapDayCell[] = [];

  for (let i = 29; i >= 0; i--) {
    const dt = new Date(end);
    dt.setDate(end.getDate() - i);
    const dateKey = getLocalDateKey(dt.getTime());
    const minutes = Math.max(0, Math.round(practiceLogByDate[dateKey] ?? 0));
    const intensity: 0 | 1 | 2 | 3 =
      minutes === 0 ? 0 : minutes < 15 ? 1 : minutes < 30 ? 2 : 3;
    cells.push({ dateKey, minutes, intensity });
  }
  return cells;
}

function safeJsonParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/**
 * Aggregates live browser telemetry across Recitation Studio, /tajweed-test,
 * /training-ground, and FSRS / High-Yield Vocab.
 */
export function collectUnifiedTelemetry(fsrsDeckOverride?: FsrsDeckState): UnifiedTelemetrySnapshot {
  const deck = fsrsDeckOverride ?? loadFsrsDeck();
  const vaultStats = getHighYieldVocabStats(deck);
  const globalComp = calculateGlobalQuranComprehension(deck);

  if (typeof window === 'undefined') {
    const fallbackBreakdown: TajweedCategoryAccuracy[] = [
      { category: 'ghunnah', label: 'Ghunnah Resonance', scorePct: null, attempts: 0, sampleSurah: 114, sampleAyah: 1, atlasAnchor: 'ghunnah' },
      { category: 'madd', label: 'Madd Durations', scorePct: null, attempts: 0, sampleSurah: 1, sampleAyah: 7, atlasAnchor: 'madd_lazim' },
      { category: 'tafkheem', label: 'Tafkheem / Heavy', scorePct: null, attempts: 0, sampleSurah: 1, sampleAyah: 6, atlasAnchor: 'tafkheem_istila' },
      { category: 'qalqalah', label: 'Qalqalah Echo', scorePct: null, attempts: 0, sampleSurah: 112, sampleAyah: 1, atlasAnchor: 'qalqalah' },
      { category: 'noon_meem', label: 'Noon / Meem Sakinah', scorePct: null, attempts: 0, sampleSurah: 108, sampleAyah: 2, atlasAnchor: 'izhar_halqi' },
    ];
    return {
      latestDiagnostic: null,
      weakestRule: null,
      ruleBreakdown: fallbackBreakdown,
      weakestAyah: null,
      weakAyahCount: 0,
      masteredAyahCount: 0,
      completedSyllabusModules: [],
      nextUncompletedSyllabusModule: { id: TAJWEED_SYLLABUS[0].id, title: TAJWEED_SYLLABUS[0].title },
      fsrsMastered320: vaultStats.masteredCount,
      fsrsDueCount: vaultStats.dueCount,
      overallQuranCoveragePct: globalComp.overallComprehensionPct,
      bestQariContourMatchPct: null,
      harakatTempoMsPerBeat: null,
      maqamMatchPct: null,
      practiceLogByDate: {},
      currentStreakDays: 0,
      totalPracticeMinutes: 0,
    };
  }

  const testStorage = loadTajweedTestStorage();
  const latestDiagnostic = testStorage.latest;

  // Aggregate training rule history + latest diagnostic axes into the 5 canonical categories
  const trainingRules = safeJsonParse<
    Partial<Record<'ghunnah' | 'madd' | 'tafkheem' | 'qalqalah' | 'vowels', { attempts: number; avgAccuracy: number }>>
  >(window.localStorage.getItem(TRAINING_RULE_HISTORY_KEY), {});

  const axisScores: Partial<Record<string, { sum: number; count: number }>> = {};
  if (latestDiagnostic) {
    for (const st of latestDiagnostic.stages) {
      if (st.skipped) continue;
      const cur = axisScores[st.axis] ?? { sum: 0, count: 0 };
      cur.sum += st.score;
      cur.count += 1;
      axisScores[st.axis] = cur;
    }
  }

  const mergeMetric = (
    diagAxisKey: string,
    trainKey: 'ghunnah' | 'madd' | 'tafkheem' | 'qalqalah' | 'vowels'
  ): { scorePct: number | null; attempts: number } => {
    const tr = trainingRules[trainKey];
    const dg = axisScores[diagAxisKey];
    const samples: number[] = [];
    let attempts = tr?.attempts ?? 0;
    if (tr && tr.attempts > 0) samples.push(tr.avgAccuracy);
    if (dg && dg.count > 0) {
      samples.push(Math.round(dg.sum / dg.count));
      attempts += dg.count;
    }
    if (samples.length === 0) return { scorePct: null, attempts: 0 };
    const avg = Math.round(samples.reduce((a, b) => a + b, 0) / samples.length);
    return { scorePct: avg, attempts };
  };

  // Noon/Meem Sakinah draws from diagnostic Izhar/Idgham/Ikhfa/Iqlab/Meem stages + ghunnah baseline
  let noonMeemScore: number | null = null;
  let noonMeemAttempts = 0;
  if (latestDiagnostic) {
    const nmStages = latestDiagnostic.stages.filter(
      (s) =>
        !s.skipped &&
        (s.stageId.includes('izhar') ||
          s.stageId.includes('idgham') ||
          s.stageId.includes('ikhfa') ||
          s.stageId.includes('iqlab') ||
          s.stageId.includes('meem'))
    );
    if (nmStages.length > 0) {
      noonMeemScore = Math.round(nmStages.reduce((acc, s) => acc + s.score, 0) / nmStages.length);
      noonMeemAttempts = nmStages.length;
    }
  }

  const gh = mergeMetric('ghunnah', 'ghunnah');
  const md = mergeMetric('madd', 'madd');
  const tk = mergeMetric('tafkheem', 'tafkheem');
  const qq = mergeMetric('qalqalah', 'qalqalah');
  if (noonMeemScore === null && gh.scorePct !== null) {
    noonMeemScore = gh.scorePct;
    noonMeemAttempts = gh.attempts;
  }

  const ruleBreakdown: TajweedCategoryAccuracy[] = [
    {
      category: 'ghunnah',
      label: 'Ghunnah Resonance',
      scorePct: gh.scorePct,
      attempts: gh.attempts,
      sampleSurah: 114,
      sampleAyah: 1,
      atlasAnchor: 'ghunnah',
    },
    {
      category: 'madd',
      label: 'Madd Durations',
      scorePct: md.scorePct,
      attempts: md.attempts,
      sampleSurah: 1,
      sampleAyah: 7,
      atlasAnchor: 'madd_lazim',
    },
    {
      category: 'tafkheem',
      label: 'Tafkheem / Heavy',
      scorePct: tk.scorePct,
      attempts: tk.attempts,
      sampleSurah: 1,
      sampleAyah: 6,
      atlasAnchor: 'tafkheem_istila',
    },
    {
      category: 'qalqalah',
      label: 'Qalqalah Echo',
      scorePct: qq.scorePct,
      attempts: qq.attempts,
      sampleSurah: 112,
      sampleAyah: 1,
      atlasAnchor: 'qalqalah',
    },
    {
      category: 'noon_meem',
      label: 'Noon / Meem Sakinah',
      scorePct: noonMeemScore,
      attempts: noonMeemAttempts,
      sampleSurah: 108,
      sampleAyah: 2,
      atlasAnchor: 'izhar_halqi',
    },
  ];

  const scoredRules = ruleBreakdown
    .filter((r) => r.scorePct !== null)
    .sort((a, b) => (a.scorePct ?? 100) - (b.scorePct ?? 100));
  const weakestRule = scoredRules[0] ?? null;

  // Ayah Mastery Ledger
  const masteryRaw = safeJsonParse<
    Array<{ surah: number; ayah: number; status: string; accuracy: number; mistakes: number }>
  >(window.localStorage.getItem(MASTERY_STORAGE_KEY), []);
  const weakAyahs = masteryRaw
    .filter((m) => m && m.status === 'needs_review')
    .sort((a, b) => a.accuracy - b.accuracy);
  const masteredAyahCount = masteryRaw.filter((m) => m && m.status === 'mastered').length;

  // Completed Learn Syllabus Modules
  const completedModulesMap = safeJsonParse<Record<string, unknown>>(
    window.localStorage.getItem(LEARN_COMPLETED_STORAGE_KEY),
    {}
  );
  const completedSyllabusModules = Object.keys(completedModulesMap);
  const nextMod = TAJWEED_SYLLABUS.find((m) => !completedModulesMap[m.id]) ?? null;

  // Vocal Imitation telemetry
  const vocalStats = safeJsonParse<VocalImitationStats | null>(
    window.localStorage.getItem(VOCAL_IMITATION_STATS_KEY),
    null
  );

  // 30-Day Practice Log
  const practiceLogByDate = safeJsonParse<Record<string, number>>(
    window.localStorage.getItem(PRACTICE_MINUTES_LOG_KEY),
    {}
  );
  const todayKey = getLocalDateKey();
  const totalPracticeMinutes = Object.values(practiceLogByDate).reduce(
    (sum, v) => sum + (typeof v === 'number' && v > 0 ? v : 0),
    0
  );

  const loggedWeaknesses = safeJsonParse<
    Array<{ ruleId: string; label: string; reason: string; drillHref: string }>
  >(window.localStorage.getItem('quranlab_tajweed_weakness_log_v1'), []);

  return {
    latestDiagnostic,
    weakestRule,
    ruleBreakdown,
    weakestAyah: weakAyahs[0] ?? null,
    weakAyahCount: weakAyahs.length,
    masteredAyahCount,
    completedSyllabusModules,
    nextUncompletedSyllabusModule: nextMod ? { id: nextMod.id, title: nextMod.title } : null,
    fsrsMastered320: vaultStats.masteredCount,
    fsrsDueCount: vaultStats.dueCount,
    overallQuranCoveragePct: globalComp.overallComprehensionPct,
    bestQariContourMatchPct: vocalStats?.bestContourMatchPct ?? null,
    harakatTempoMsPerBeat: vocalStats?.harakatTempoMsPerBeat ?? null,
    maqamMatchPct: vocalStats?.maqamMatchPct ?? null,
    practiceLogByDate,
    currentStreakDays: calculatePracticeStreak(practiceLogByDate, todayKey),
    totalPracticeMinutes,
    loggedWeaknesses,
  };
}

function allocateBudget(
  dailyMinutes: DailyTimeBudget,
  focus: StudyFocus
): [number, number, number, number?] {
  if (dailyMinutes === 15) {
    if (focus === 'Tajweed Precision') return [7, 4, 4];
    if (focus === 'Quranic Arabic') return [4, 7, 4];
    if (focus === 'Vocal Imitation') return [4, 4, 7];
    return [6, 5, 4];
  }
  if (dailyMinutes === 30) {
    if (focus === 'Tajweed Precision') return [13, 7, 6, 4];
    if (focus === 'Quranic Arabic') return [7, 13, 6, 4];
    if (focus === 'Vocal Imitation') return [6, 6, 13, 5];
    return [10, 9, 6, 5];
  }
  if (dailyMinutes === 45) {
    if (focus === 'Tajweed Precision') return [20, 10, 9, 6];
    if (focus === 'Quranic Arabic') return [10, 20, 9, 6];
    if (focus === 'Vocal Imitation') return [9, 9, 20, 7];
    return [15, 13, 10, 7];
  }
  // 60 minutes
  if (focus === 'Tajweed Precision') return [26, 14, 12, 8];
  if (focus === 'Quranic Arabic') return [14, 26, 12, 8];
  if (focus === 'Vocal Imitation') return [12, 12, 26, 10];
  return [20, 18, 13, 9];
}

export interface GenerateStudyPlanParams {
  level?: LevelSetting;
  dailyMinutes: DailyTimeBudget;
  focus: StudyFocus;
  telemetry: UnifiedTelemetrySnapshot;
  dateKey?: string;
  completedBlockIds?: string[];
}

/**
 * Generates 3–4 time-boxed study blocks summing strictly to `dailyMinutes`,
 * grounded in the learner's real weakest rule, weakest Ayah, due FSRS cards,
 * uncompleted /learn modules, and vocal contour telemetry.
 */
export function generateDailyStudyPlan({
  level = 'Auto',
  dailyMinutes,
  focus,
  telemetry,
  dateKey = getLocalDateKey(),
  completedBlockIds = [],
}: GenerateStudyPlanParams): DailyStudyPlan {
  const effectiveLevel: LearnerLevel =
    level === 'Auto' ? detectLearnerLevel(telemetry) : level;

  const doneSet = new Set(completedBlockIds);
  const [mTajweed, mArabic, mVocal, mOptional] = allocateBudget(dailyMinutes, focus);

  // Block 1: Tajweed Precision / Weakest Rule / Cross-Referenced Lahn Jali & Khafi
  const weakRule = telemetry.weakestRule;
  const loggedWeakness = telemetry.loggedWeaknesses?.[0] ?? null;
  const tajweedBlock: StudyPlanBlock = weakRule
    ? {
        id: 'block-tajweed-weak-rule',
        title: `Drill ${weakRule.label} in Recitation Studio`,
        category: 'tajweed',
        minutes: mTajweed,
        rationale: `Your ${weakRule.label} accuracy is ${weakRule.scorePct}% (${weakRule.attempts} logged checks). Practice live on Surah ${weakRule.sampleSurah}:${weakRule.sampleAyah} with 20ms Tajweed telemetry.`,
        href: `/surah/${weakRule.sampleSurah}?ayah=${weakRule.sampleAyah}&studio=1`,
        completed: doneSet.has('block-tajweed-weak-rule'),
      }
    : loggedWeakness
    ? {
        id: 'block-tajweed-logged-weakness',
        title: `Remediate ${loggedWeakness.label}`,
        category: 'tajweed',
        minutes: mTajweed,
        rationale: `Cross-referenced take log: ${loggedWeakness.reason}. Drill this rule directly in Tajweed Lab.`,
        href: loggedWeakness.drillHref,
        completed: doneSet.has('block-tajweed-logged-weakness'),
      }
    : telemetry.weakestAyah
    ? {
        id: 'block-tajweed-weak-ayah',
        title: `Resolve Flagged Ayah ${telemetry.weakestAyah.surah}:${telemetry.weakestAyah.ayah}`,
        category: 'tajweed',
        minutes: mTajweed,
        rationale: `${telemetry.weakAyahCount} flagged ayah(s) awaiting polish (lowest score: ${telemetry.weakestAyah.accuracy}%).`,
        href: `/surah/${telemetry.weakestAyah.surah}?ayah=${telemetry.weakestAyah.ayah}&studio=1`,
        completed: doneSet.has('block-tajweed-weak-ayah'),
      }
    : {
        id: 'block-tajweed-diagnostic',
        title:
          effectiveLevel === 'Beginner'
            ? 'Run Quick 6-Stage Tajweed Calibration'
            : 'Complete Comprehensive 12-Stage Tajweed Exam',
        category: 'tajweed',
        minutes: mTajweed,
        rationale: telemetry.latestDiagnostic
          ? `Last diagnostic overall score: ${telemetry.latestDiagnostic.overallScore}%. Re-verify Hafs 'an 'Asim pillars cleanly.`
          : 'No diagnostic baseline recorded yet — pinpoint weak Tajweed rules across Makharij, Ghunnah, Qalqalah, and Madd.',
        href: effectiveLevel === 'Beginner' ? '/tajweed-test?mode=quick' : '/tajweed-test',
        completed: doneSet.has('block-tajweed-diagnostic'),
      };

  // Block 2: Quranic Arabic & FSRS Vault
  const arabicBlock: StudyPlanBlock = {
    id: 'block-arabic-fsrs',
    title:
      telemetry.fsrsDueCount > 0
        ? `Review ${Math.min(25, telemetry.fsrsDueCount)} Due Words`
        : 'Learn Next High-Yield Quranic Words',
    category: 'arabic',
    minutes: mArabic,
    rationale: `${telemetry.fsrsMastered320} / 320 high-yield words mastered (${telemetry.overallQuranCoveragePct}% Quran text comprehension). Focus on ${
      effectiveLevel === 'Beginner'
        ? 'Tier 1 50% Glue Particles'
        : effectiveLevel === 'Intermediate'
        ? 'Tier 2 Nouns & R/N/J Endings'
        : 'Ayah Cloze & Tier 3 Verbs'
    }.`,
    href: '/learn?tab=vocab',
    completed: doneSet.has('block-arabic-fsrs'),
  };

  // Block 3: Vocal Imitation & Maqam Contour
  const vocalSurah = telemetry.weakestAyah?.surah ?? (effectiveLevel === 'Beginner' ? 112 : 93);
  const vocalBlock: StudyPlanBlock = {
    id: 'block-vocal-imitation',
    title: 'Practice Qari Melody & Tone',
    category: 'vocal',
    minutes: mVocal,
    rationale:
      telemetry.bestQariContourMatchPct !== null
        ? `Best contour match: ${telemetry.bestQariContourMatchPct}% · Harakat tempo: ${
            telemetry.harakatTempoMsPerBeat ?? '—'
          } ms/beat. Sharpen Maqam transitions without tension.`
        : 'Trace Al-Husary vocal pitch contour frame-by-frame to align breath phrasing and Harakat tempo cleanly.',
    href: `/training-ground?surah=${vocalSurah}`,
    completed: doneSet.has('block-vocal-imitation'),
  };

  const blocks: StudyPlanBlock[] = [tajweedBlock, arabicBlock, vocalBlock];

  // Block 4 (for 30, 45, 60m budgets): Concept Module OR Hifz Fluency Review
  if (mOptional !== undefined && mOptional > 0) {
    const nextMod = telemetry.nextUncompletedSyllabusModule;
    const fourthBlock: StudyPlanBlock = nextMod
      ? {
          id: 'block-learn-concept-mod',
          title: `Complete Lesson: ${nextMod.title}`,
          category: 'hifz',
          minutes: mOptional,
          rationale: `${telemetry.completedSyllabusModules.length}/${TAJWEED_SYLLABUS.length} Tajweed syllabus modules mastered. Finish concept & teach-back verification.`,
          href: '/learn',
          completed: doneSet.has('block-learn-concept-mod'),
        }
      : {
          id: 'block-hifz-retention',
          title: 'Hifz Masked Recall & Juz Continuation',
          category: 'hifz',
          minutes: mOptional,
          rationale: `${telemetry.masteredAyahCount} ayah(s) marked mastered. Test recall with Harakat/Words Masked mode in Recitation Studio.`,
          href: telemetry.weakestAyah
            ? `/surah/${telemetry.weakestAyah.surah}?ayah=${telemetry.weakestAyah.ayah}&studio=1`
            : '/surah/1?ayah=1&studio=1',
          completed: doneSet.has('block-hifz-retention'),
        };
    blocks.push(fourthBlock);
  }

  const totalMinutes = blocks.reduce((sum, b) => sum + b.minutes, 0);
  const completedMinutes = blocks
    .filter((b) => b.completed)
    .reduce((sum, b) => sum + b.minutes, 0);

  return {
    dateKey,
    effectiveLevel,
    levelSetting: level,
    dailyMinutes,
    focus,
    blocks,
    completedMinutes,
    totalMinutes,
  };
}

// ─── Persistence Helpers ──────────────────────────────────────────────────────

export function loadPlannerPreferences(): PlannerPreferences {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  const parsed = safeJsonParse<Partial<PlannerPreferences>>(
    window.localStorage.getItem(STUDY_PLANNER_PREFS_KEY),
    {}
  );
  const validMins: DailyTimeBudget[] = [15, 30, 45, 60];
  return {
    dailyMinutes: validMins.includes(parsed.dailyMinutes as DailyTimeBudget)
      ? (parsed.dailyMinutes as DailyTimeBudget)
      : 30,
    levelSetting:
      parsed.levelSetting === 'Auto' ||
      parsed.levelSetting === 'Beginner' ||
      parsed.levelSetting === 'Intermediate' ||
      parsed.levelSetting === 'Advanced'
        ? parsed.levelSetting
        : 'Auto',
    focus:
      parsed.focus === 'Balanced' ||
      parsed.focus === 'Tajweed Precision' ||
      parsed.focus === 'Quranic Arabic' ||
      parsed.focus === 'Vocal Imitation'
        ? parsed.focus
        : 'Balanced',
  };
}

export function savePlannerPreferences(prefs: PlannerPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STUDY_PLANNER_PREFS_KEY, JSON.stringify(prefs));
    window.dispatchEvent(new CustomEvent(PLANNER_UPDATED_EVENT));
  } catch {
    // ignore storage quota errors
  }
}

export function loadTodayCompletedBlockIds(dateKey: string = getLocalDateKey()): string[] {
  if (typeof window === 'undefined') return [];
  const map = safeJsonParse<Record<string, string[]>>(
    window.localStorage.getItem(STUDY_PLANNER_COMPLETIONS_KEY),
    {}
  );
  return Array.isArray(map[dateKey]) ? map[dateKey] : [];
}

export function toggleStudyBlockCompletion(
  blockId: string,
  blockMinutes: number,
  dateKey: string = getLocalDateKey()
): { completedIds: string[]; practiceLogByDate: Record<string, number> } {
  if (typeof window === 'undefined') {
    return { completedIds: [], practiceLogByDate: {} };
  }

  const map = safeJsonParse<Record<string, string[]>>(
    window.localStorage.getItem(STUDY_PLANNER_COMPLETIONS_KEY),
    {}
  );
  const current = Array.isArray(map[dateKey]) ? map[dateKey] : [];
  const wasDone = current.includes(blockId);
  const nextIds = wasDone
    ? current.filter((id) => id !== blockId)
    : [...current, blockId];
  map[dateKey] = nextIds;

  const log = safeJsonParse<Record<string, number>>(
    window.localStorage.getItem(PRACTICE_MINUTES_LOG_KEY),
    {}
  );
  const prevMins = typeof log[dateKey] === 'number' ? log[dateKey] : 0;
  log[dateKey] = Math.max(0, prevMins + (wasDone ? -blockMinutes : blockMinutes));

  try {
    window.localStorage.setItem(STUDY_PLANNER_COMPLETIONS_KEY, JSON.stringify(map));
    window.localStorage.setItem(PRACTICE_MINUTES_LOG_KEY, JSON.stringify(log));
    window.dispatchEvent(new CustomEvent(PLANNER_UPDATED_EVENT));
  } catch {
    // ignore storage errors
  }

  return { completedIds: nextIds, practiceLogByDate: log };
}

export function logVocalImitationTelemetry(metrics: {
  contourMatchPct: number | null;
  harakatTempoMsPerBeat: number | null;
  maqamMatchPct: number | null;
  latestMaqam: string | null;
}): void {
  if (typeof window === 'undefined') return;
  const existing = safeJsonParse<VocalImitationStats | null>(
    window.localStorage.getItem(VOCAL_IMITATION_STATS_KEY),
    null
  );
  const nextBest =
    metrics.contourMatchPct !== null
      ? Math.max(existing?.bestContourMatchPct ?? 0, metrics.contourMatchPct)
      : existing?.bestContourMatchPct ?? null;

  const next: VocalImitationStats = {
    bestContourMatchPct: nextBest,
    latestContourMatchPct: metrics.contourMatchPct ?? existing?.latestContourMatchPct ?? null,
    harakatTempoMsPerBeat: metrics.harakatTempoMsPerBeat ?? existing?.harakatTempoMsPerBeat ?? null,
    maqamMatchPct: metrics.maqamMatchPct ?? existing?.maqamMatchPct ?? null,
    latestMaqam: metrics.latestMaqam ?? existing?.latestMaqam ?? null,
    takesCount: (existing?.takesCount ?? 0) + 1,
    updatedAt: Date.now(),
  };

  try {
    window.localStorage.setItem(VOCAL_IMITATION_STATS_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(PLANNER_UPDATED_EVENT));
  } catch {
    // ignore storage errors
  }
}
