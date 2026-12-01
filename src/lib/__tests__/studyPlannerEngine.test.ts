import test from 'node:test';
import assert from 'node:assert/strict';
import {
  build30DayHeatmap,
  calculatePracticeStreak,
  detectLearnerLevel,
  generateDailyStudyPlan,
  type DailyTimeBudget,
  type StudyFocus,
  type UnifiedTelemetrySnapshot,
} from '../planner/studyPlannerEngine';

function makeMockTelemetry(
  overrides: Partial<UnifiedTelemetrySnapshot> = {}
): UnifiedTelemetrySnapshot {
  return {
    latestDiagnostic: null,
    weakestRule: {
      category: 'ghunnah',
      label: 'Ghunnah Resonance',
      scorePct: 61,
      attempts: 4,
      sampleSurah: 114,
      sampleAyah: 1,
      atlasAnchor: 'ghunnah',
    },
    ruleBreakdown: [
      { category: 'ghunnah', label: 'Ghunnah Resonance', scorePct: 61, attempts: 4, sampleSurah: 114, sampleAyah: 1, atlasAnchor: 'ghunnah' },
      { category: 'madd', label: 'Madd Durations', scorePct: 86, attempts: 4, sampleSurah: 1, sampleAyah: 7, atlasAnchor: 'madd_lazim' },
      { category: 'tafkheem', label: 'Tafkheem / Heavy', scorePct: 79, attempts: 3, sampleSurah: 1, sampleAyah: 6, atlasAnchor: 'tafkheem_istila' },
      { category: 'qalqalah', label: 'Qalqalah Echo', scorePct: 90, attempts: 5, sampleSurah: 112, sampleAyah: 1, atlasAnchor: 'qalqalah' },
      { category: 'noon_meem', label: 'Noon / Meem Sakinah', scorePct: 72, attempts: 2, sampleSurah: 108, sampleAyah: 2, atlasAnchor: 'izhar_halqi' },
    ],
    weakestAyah: { surah: 114, ayah: 1, accuracy: 74, mistakes: 2 },
    weakAyahCount: 1,
    masteredAyahCount: 5,
    completedSyllabusModules: ['makharij-tafkheem'],
    nextUncompletedSyllabusModule: { id: 'sifat-qalqalah', title: 'Sifat & Qalqalah' },
    fsrsMastered320: 25,
    fsrsDueCount: 18,
    overallQuranCoveragePct: 12,
    bestQariContourMatchPct: 84,
    harakatTempoMsPerBeat: 122,
    maqamMatchPct: 78,
    practiceLogByDate: { '2026-12-01': 20, '2026-11-30': 30 },
    currentStreakDays: 2,
    totalPracticeMinutes: 50,
    ...overrides,
  };
}

test('Daily time budgets (15/30/45/60) always sum exactly across all focus tracks', () => {
  const telemetry = makeMockTelemetry();
  const budgets: DailyTimeBudget[] = [15, 30, 45, 60];
  const focuses: StudyFocus[] = [
    'Balanced',
    'Tajweed Precision',
    'Quranic Arabic',
    'Vocal Imitation',
  ];

  for (const dailyMinutes of budgets) {
    for (const focus of focuses) {
      const plan = generateDailyStudyPlan({
        level: 'Auto',
        dailyMinutes,
        focus,
        telemetry,
        dateKey: '2026-12-01',
      });
      const sum = plan.blocks.reduce((acc, b) => acc + b.minutes, 0);
      assert.equal(sum, dailyMinutes, `Sum mismatch for ${dailyMinutes}m / ${focus}`);
      assert.equal(plan.totalMinutes, dailyMinutes);
      assert.ok(plan.blocks.length >= 3 && plan.blocks.length <= 4);

      if (focus === 'Tajweed Precision') {
        assert.ok(plan.blocks[0].minutes >= plan.blocks[1].minutes);
      } else if (focus === 'Quranic Arabic') {
        assert.ok(plan.blocks[1].minutes >= plan.blocks[0].minutes);
      } else if (focus === 'Vocal Imitation') {
        assert.ok(plan.blocks[2].minutes >= plan.blocks[0].minutes);
      }
    }
  }
});

test('Automatic level detection classifies Beginner, Intermediate & Advanced cleanly with manual override', () => {
  assert.equal(
    detectLearnerLevel({
      latestDiagnostic: null,
      fsrsMastered320: 5,
      overallQuranCoveragePct: 3,
    }),
    'Beginner'
  );

  assert.equal(
    detectLearnerLevel({
      latestDiagnostic: {
        id: 't1',
        mode: 'quick',
        attemptNumber: 1,
        createdAt: 1,
        overallScore: 72,
        stages: [],
        weakPointsSummary: [],
        lowestStage: null,
      },
      fsrsMastered320: 20,
      overallQuranCoveragePct: 10,
    }),
    'Intermediate'
  );

  assert.equal(
    detectLearnerLevel({
      latestDiagnostic: {
        id: 't2',
        mode: 'comprehensive',
        attemptNumber: 2,
        createdAt: 2,
        overallScore: 89,
        stages: [],
        weakPointsSummary: [],
        lowestStage: null,
      },
      fsrsMastered320: 150,
      overallQuranCoveragePct: 52,
    }),
    'Advanced'
  );

  const manualPlan = generateDailyStudyPlan({
    level: 'Advanced',
    dailyMinutes: 30,
    focus: 'Balanced',
    telemetry: makeMockTelemetry({ fsrsMastered320: 0, overallQuranCoveragePct: 0 }),
    dateKey: '2026-12-01',
  });
  assert.equal(manualPlan.effectiveLevel, 'Advanced');
});

test('Weakest Tajweed rule and due FSRS queue are surfaced in planner blocks with direct links', () => {
  const telemetry = makeMockTelemetry({
    weakestRule: {
      category: 'tafkheem',
      label: 'Tafkheem / Heavy',
      scorePct: 58,
      attempts: 3,
      sampleSurah: 1,
      sampleAyah: 6,
      atlasAnchor: 'tafkheem_istila',
    },
  });

  const plan = generateDailyStudyPlan({
    level: 'Auto',
    dailyMinutes: 30,
    focus: 'Balanced',
    telemetry,
    dateKey: '2026-12-01',
    completedBlockIds: ['block-tajweed-weak-rule'],
  });

  const first = plan.blocks[0];
  assert.ok(first.title.includes('Tafkheem'));
  assert.ok(first.rationale.includes('58%'));
  assert.equal(first.href, '/surah/1?ayah=6&studio=1');
  assert.equal(first.completed, true);
  assert.equal(plan.completedMinutes, first.minutes);

  const arabicBlock = plan.blocks[1];
  assert.equal(arabicBlock.href, '/learn?tab=vocab');
  assert.ok(arabicBlock.rationale.includes('25 / 320'));
});

test('30-day heatmap and practice streak calculate consecutive active days accurately', () => {
  const log = {
    '2026-12-01': 15,
    '2026-11-30': 30,
    '2026-11-29': 10,
    '2026-11-27': 45, // gap on Nov 28 ends streak
  };
  assert.equal(calculatePracticeStreak(log, '2026-12-01'), 3);

  const heatmap = build30DayHeatmap(log, '2026-12-01');
  assert.equal(heatmap.length, 30);
  assert.equal(heatmap[29].dateKey, '2026-12-01');
  assert.equal(heatmap[29].intensity, 2); // 15 mins -> intensity 2
  assert.equal(heatmap[28].intensity, 3); // 30 mins -> intensity 3
  assert.equal(heatmap[27].intensity, 1); // 10 mins -> intensity 1
  assert.equal(heatmap[26].intensity, 0); // 0 mins -> intensity 0
});
