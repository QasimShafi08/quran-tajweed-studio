'use client';

// ============================================================================
// components/planner/StudyPlanDashboard.tsx — Adaptive Planner & Mastery Matrix
// ============================================================================
// Strictly adheres to "Raw Cotton Paper & Sumi Ink" / "Lampblack & Warm Vellum":
// crisp 1px hairline borders, IBM Plex Mono tabular-nums, zero AI gradients.
// ============================================================================

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Clock } from 'lucide-react';
import {
  build30DayHeatmap,
  collectUnifiedTelemetry,
  generateDailyStudyPlan,
  getLocalDateKey,
  loadPlannerPreferences,
  loadTodayCompletedBlockIds,
  PLANNER_UPDATED_EVENT,
  savePlannerPreferences,
  toggleStudyBlockCompletion,
  type DailyTimeBudget,
  type LevelSetting,
  type PlannerPreferences,
  type StudyFocus,
  type UnifiedTelemetrySnapshot,
} from '@/lib/planner/studyPlannerEngine';
import { FSRS_UPDATED_EVENT } from '@/lib/arabic/fsrsEngine';
import { cn } from '@/lib/utils';

const TIME_BUDGETS: DailyTimeBudget[] = [15, 30, 45, 60];
const LEVEL_SETTINGS: LevelSetting[] = ['Auto', 'Beginner', 'Intermediate', 'Advanced'];
const FOCUS_TRACKS: StudyFocus[] = [
  'Balanced',
  'Tajweed Precision',
  'Quranic Arabic',
  'Vocal Imitation',
];

const CATEGORY_ACCENTS = {
  tajweed: 'border-[#236B4E] text-[#236B4E]',
  arabic: 'border-[#B57C24] text-[#B57C24]',
  vocal: 'border-[#181715] dark:border-[#EDE8DE] text-[#181715] dark:text-[#EDE8DE]',
  hifz: 'border-[#635E56] text-[#635E56] dark:text-[#968E82]',
} as const;

export function StudyPlanDashboard() {
  const [prefs, setPrefs] = useState<PlannerPreferences>({
    dailyMinutes: 30,
    levelSetting: 'Auto',
    focus: 'Balanced',
  });
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [telemetry, setTelemetry] = useState<UnifiedTelemetrySnapshot>(() =>
    collectUnifiedTelemetry()
  );

  const syncFromStorage = () => {
    setPrefs(loadPlannerPreferences());
    setCompletedIds(loadTodayCompletedBlockIds(getLocalDateKey()));
    setTelemetry(collectUnifiedTelemetry());
  };

  useEffect(() => {
    syncFromStorage();
    const onRefresh = () => syncFromStorage();
    window.addEventListener(FSRS_UPDATED_EVENT, onRefresh);
    window.addEventListener(PLANNER_UPDATED_EVENT, onRefresh);
    return () => {
      window.removeEventListener(FSRS_UPDATED_EVENT, onRefresh);
      window.removeEventListener(PLANNER_UPDATED_EVENT, onRefresh);
    };
  }, []);

  const updatePrefs = (patch: Partial<PlannerPreferences>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    savePlannerPreferences(next);
  };

  const todayKey = useMemo(() => getLocalDateKey(), []);
  const plan = useMemo(
    () =>
      generateDailyStudyPlan({
        level: prefs.levelSetting,
        dailyMinutes: prefs.dailyMinutes,
        focus: prefs.focus,
        telemetry,
        dateKey: todayKey,
        completedBlockIds: completedIds,
      }),
    [completedIds, prefs, telemetry, todayKey]
  );

  const heatmap = useMemo(
    () => build30DayHeatmap(telemetry.practiceLogByDate, todayKey),
    [telemetry.practiceLogByDate, todayKey]
  );

  const handleToggleBlock = (blockId: string, minutes: number) => {
    const res = toggleStudyBlockCompletion(blockId, minutes, todayKey);
    setCompletedIds(res.completedIds);
    setTelemetry(collectUnifiedTelemetry());
  };

  const completionPct =
    plan.totalMinutes > 0
      ? Math.round((plan.completedMinutes / plan.totalMinutes) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* ─── Configuration Strip ───────────────────────────────────────────── */}
      <section className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#DCD6C8] dark:border-[#2B2824] pb-3">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-widest text-[#236B4E] block">
              Unified Progress Ledger · Adaptive Daily Planner
            </span>
            <h2 className="font-display text-lg sm:text-xl font-medium">
              Personalized Study Schedule ({plan.effectiveLevel} Track)
            </h2>
          </div>

          <div className="flex items-center gap-3 font-mono text-xs tabular-nums border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] px-3 py-2 rounded-[2px]">
            <Clock className="w-3.5 h-3.5 text-[#B57C24]" strokeWidth={1.5} />
            <span>
              Today: <strong className="text-[#236B4E]">{plan.completedMinutes}</strong> /{' '}
              {plan.totalMinutes} mins ({completionPct}%)
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Daily Practice Time */}
          <div className="lg:col-span-4 space-y-1.5">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#635E56] dark:text-[#968E82] block">
              Daily Practice Time
            </span>
            <div className="grid grid-cols-4 border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] overflow-hidden divide-x divide-[#DCD6C8] dark:divide-[#2B2824]">
              {TIME_BUDGETS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => updatePrefs({ dailyMinutes: m })}
                  className={cn(
                    'min-h-[40px] py-1.5 font-mono text-xs tabular-nums cursor-pointer transition-colors',
                    prefs.dailyMinutes === m
                      ? 'bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110] font-semibold'
                      : 'bg-[#F6F3EC] dark:bg-[#121110] text-[#635E56] dark:text-[#968E82]'
                  )}
                >
                  {m}m
                </button>
              ))}
            </div>
          </div>

          {/* Level (Auto / Manual Override) */}
          <div className="lg:col-span-4 space-y-1.5">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#635E56] dark:text-[#968E82] block">
              Level Calibration ({prefs.levelSetting === 'Auto' ? `Auto → ${plan.effectiveLevel}` : prefs.levelSetting})
            </span>
            <div className="grid grid-cols-4 border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] overflow-hidden divide-x divide-[#DCD6C8] dark:divide-[#2B2824]">
              {LEVEL_SETTINGS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => updatePrefs({ levelSetting: lvl })}
                  className={cn(
                    'min-h-[40px] px-1 py-1.5 font-mono text-[11px] cursor-pointer transition-colors truncate',
                    prefs.levelSetting === lvl
                      ? 'bg-[#236B4E] text-[#F6F3EC] font-semibold'
                      : 'bg-[#F6F3EC] dark:bg-[#121110] text-[#635E56] dark:text-[#968E82]'
                  )}
                >
                  {lvl === 'Intermediate' ? 'Interm.' : lvl}
                </button>
              ))}
            </div>
          </div>

          {/* Focus Track */}
          <div className="lg:col-span-4 space-y-1.5">
            <label
              htmlFor="planner-focus-select"
              className="font-mono text-[10px] uppercase tracking-wider text-[#635E56] dark:text-[#968E82] block"
            >
              Primary Focus Track
            </label>
            <select
              id="planner-focus-select"
              value={prefs.focus}
              onChange={(e) => updatePrefs({ focus: e.target.value as StudyFocus })}
              className="w-full min-h-[40px] px-3 py-1.5 text-[16px] md:text-xs font-mono bg-[#F6F3EC] dark:bg-[#121110] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px]"
            >
              {FOCUS_TRACKS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* ─── Today's Time-Boxed Checklist ──────────────────────────────────── */}
      <section className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] rounded-[2px] overflow-hidden">
        <div className="px-4 sm:px-5 py-3 border-b border-[#DCD6C8] dark:border-[#2B2824] flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[10px] uppercase tracking-widest text-[#B57C24]">
            Today&apos;s Time-Boxed Blocks ({plan.blocks.length} Tasks · {plan.totalMinutes}m Total)
          </span>
          <span className="font-mono text-[11px] tabular-nums text-[#635E56] dark:text-[#968E82]">
            {Math.max(0, plan.totalMinutes - plan.completedMinutes)} mins remaining today
          </span>
        </div>

        <div className="h-[3px] w-full bg-[#DCD6C8] dark:bg-[#2B2824]">
          <div
            className="h-full bg-[#236B4E] transition-all"
            style={{ width: `${completionPct}%` }}
          />
        </div>

        <div className="divide-y divide-[#DCD6C8] dark:divide-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110]">
          {plan.blocks.map((block) => (
            <div
              key={block.id}
              className={cn(
                'p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors',
                block.completed && 'bg-[#236B4E]/5'
              )}
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={block.completed}
                  aria-label={`Mark ${block.title} complete`}
                  onClick={() => handleToggleBlock(block.id, block.minutes)}
                  className={cn(
                    'mt-0.5 w-6 h-6 shrink-0 border rounded-[2px] flex items-center justify-center cursor-pointer transition-colors',
                    block.completed
                      ? 'border-[#236B4E] bg-[#236B4E] text-[#F6F3EC]'
                      : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] hover:border-[#236B4E]'
                  )}
                >
                  {block.completed && <Check className="w-3.5 h-3.5" strokeWidth={2} />}
                </button>

                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold tabular-nums px-1.5 py-0.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] rounded-[2px]">
                      {block.minutes}m
                    </span>
                    <span
                      className={cn(
                        'font-mono text-[9px] uppercase px-1.5 py-0.5 border rounded-[2px]',
                        CATEGORY_ACCENTS[block.category]
                      )}
                    >
                      {block.category}
                    </span>
                    <h3
                      className={cn(
                        'text-sm font-medium',
                        block.completed && 'line-through text-[#635E56] dark:text-[#968E82]'
                      )}
                    >
                      {block.title}
                    </h3>
                  </div>
                  <p className="text-xs text-[#635E56] dark:text-[#968E82] leading-relaxed">
                    {block.rationale}
                  </p>
                </div>
              </div>

              <Link
                href={block.href}
                className="w-full md:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] font-mono text-xs font-medium rounded-[2px] hover:border-[#236B4E] shrink-0 whitespace-nowrap"
              >
                <span>Start Block</span>
                <ArrowRight className="w-3.5 h-3.5 pointer-events-none" strokeWidth={1.5} />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* ─── Unified Mastery Matrix (4 Hairline Cards) ───────────────────────── */}
      <section aria-label="Unified Mastery Matrix" className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Card 1: Tajweed Rule Accuracy Breakdown */}
        <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] p-4 sm:p-5 space-y-3.5 rounded-[2px]">
          <div className="flex items-center justify-between gap-2 border-b border-[#DCD6C8] dark:border-[#2B2824] pb-2.5">
            <div>
              <span className="font-mono text-[10px] uppercase tracking-widest text-[#236B4E] block">
                01 · Recitation Telemetry
              </span>
              <h3 className="font-display text-base font-medium">
                Tajweed Rule Accuracy Breakdown
              </h3>
            </div>
            <Link
              href="/tajweed-test"
              className="font-mono text-[10px] text-[#236B4E] hover:underline"
            >
              Diagnostic →
            </Link>
          </div>

          <div className="space-y-2.5">
            {telemetry.ruleBreakdown.map((rule) => (
              <div key={rule.category} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium">{rule.label}</span>
                  <span className="font-mono tabular-nums text-[11px] text-[#635E56] dark:text-[#968E82]">
                    {rule.scorePct !== null ? `${rule.scorePct}%` : 'No data'}
                  </span>
                </div>
                <div className="h-[3px] w-full bg-[#DCD6C8] dark:bg-[#2B2824]">
                  <div
                    className={cn(
                      'h-full transition-all',
                      rule.scorePct === null
                        ? 'bg-transparent'
                        : rule.scorePct >= 82
                        ? 'bg-[#236B4E]'
                        : rule.scorePct >= 65
                        ? 'bg-[#B57C24]'
                        : 'bg-[#A8382B]'
                    )}
                    style={{ width: `${rule.scorePct ?? 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Card 2: Quranic Arabic & Comprehension */}
        <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] p-4 sm:p-5 space-y-3.5 rounded-[2px] flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 border-b border-[#DCD6C8] dark:border-[#2B2824] pb-2.5">
            <div>
              <span className="font-mono text-[10px] uppercase tracking-widest text-[#B57C24] block">
                02 · FSRS Lexical Vault
              </span>
              <h3 className="font-display text-base font-medium">
                Quranic Arabic &amp; Comprehension
              </h3>
            </div>
            <Link
              href="/learn?tab=vocab"
              className="font-mono text-[10px] text-[#236B4E] hover:underline"
            >
              Vocab Vault →
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px]">
              <div className="font-mono text-[10px] uppercase text-[#635E56] dark:text-[#968E82]">
                High-Yield Mastered
              </div>
              <div className="font-mono text-xl font-semibold tabular-nums text-[#236B4E] mt-1">
                {telemetry.fsrsMastered320} / 320
              </div>
            </div>
            <div className="p-3 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px]">
              <div className="font-mono text-[10px] uppercase text-[#635E56] dark:text-[#968E82]">
                Quran Unlocked
              </div>
              <div className="font-mono text-xl font-semibold tabular-nums text-[#B57C24] mt-1">
                {telemetry.overallQuranCoveragePct}%
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between font-mono text-[11px] text-[#635E56] dark:text-[#968E82] tabular-nums">
              <span>Syllabus Modules: {telemetry.completedSyllabusModules.length}/6</span>
              <span>Due FSRS Reviews: {telemetry.fsrsDueCount}</span>
            </div>
            <div className="h-[3px] w-full bg-[#DCD6C8] dark:bg-[#2B2824]">
              <div
                className="h-full bg-[#236B4E]"
                style={{ width: `${Math.min(100, telemetry.overallQuranCoveragePct)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Card 3: Vocal Imitation & Maqam */}
        <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] p-4 sm:p-5 space-y-3.5 rounded-[2px] flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 border-b border-[#DCD6C8] dark:border-[#2B2824] pb-2.5">
            <div>
              <span className="font-mono text-[10px] uppercase tracking-widest text-[#181715] dark:text-[#EDE8DE] block">
                03 · A Cappella Contour
              </span>
              <h3 className="font-display text-base font-medium">
                Vocal Imitation &amp; Maqam
              </h3>
            </div>
            <Link
              href="/training-ground"
              className="font-mono text-[10px] text-[#236B4E] hover:underline"
            >
              Training Ground →
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px]">
              <div className="font-mono text-[10px] uppercase text-[#635E56] dark:text-[#968E82]">
                Best Contour Match
              </div>
              <div className="font-mono text-xl font-semibold tabular-nums text-[#B57C24] mt-1">
                {telemetry.bestQariContourMatchPct !== null
                  ? `${telemetry.bestQariContourMatchPct}%`
                  : '—'}
              </div>
            </div>
            <div className="p-3 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px]">
              <div className="font-mono text-[10px] uppercase text-[#635E56] dark:text-[#968E82]">
                Harakat Tempo
              </div>
              <div className="font-mono text-lg font-semibold tabular-nums mt-1">
                {telemetry.harakatTempoMsPerBeat !== null
                  ? `${telemetry.harakatTempoMsPerBeat} ms/beat`
                  : '—'}
              </div>
            </div>
          </div>

          <div className="font-mono text-[11px] text-[#635E56] dark:text-[#968E82] flex justify-between tabular-nums">
            <span>Ayahs Mastered: {telemetry.masteredAyahCount}</span>
            <span>
              Maqam Alignment:{' '}
              {telemetry.maqamMatchPct !== null ? `${telemetry.maqamMatchPct}%` : 'Record take'}
            </span>
          </div>
        </div>

        {/* Card 4: 30-Day Consistency & Practice Minutes */}
        <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] p-4 sm:p-5 space-y-3.5 rounded-[2px]">
          <div className="flex items-center justify-between gap-2 border-b border-[#DCD6C8] dark:border-[#2B2824] pb-2.5">
            <div>
              <span className="font-mono text-[10px] uppercase tracking-widest text-[#236B4E] block">
                04 · Daily Cadence
              </span>
              <h3 className="font-display text-base font-medium">
                30-Day Consistency &amp; Minutes
              </h3>
            </div>
            <div className="font-mono text-xs tabular-nums text-[#B57C24]">
              {telemetry.currentStreakDays}d streak · {telemetry.totalPracticeMinutes}m total
            </div>
          </div>

          <div className="grid grid-cols-10 gap-1.5 pt-1" role="grid" aria-label="30-day practice consistency grid">
            {heatmap.map((cell) => (
              <div
                key={cell.dateKey}
                title={`${cell.dateKey}: ${cell.minutes} min`}
                className={cn(
                  'h-6 border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] flex items-center justify-center font-mono text-[9px] tabular-nums',
                  cell.intensity === 0
                    ? 'bg-[#F6F3EC] dark:bg-[#121110] text-transparent'
                    : cell.intensity === 1
                    ? 'bg-[#236B4E]/25 text-[#181715] dark:text-[#EDE8DE]'
                    : cell.intensity === 2
                    ? 'bg-[#236B4E]/60 text-[#F6F3EC]'
                    : 'bg-[#236B4E] text-[#F6F3EC]'
                )}
              >
                {cell.minutes > 0 ? cell.minutes : ''}
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between font-mono text-[10px] text-[#635E56] dark:text-[#968E82]">
            <span>30 days ago</span>
            <span>Completed blocks log daily minutes automatically</span>
            <span>Today</span>
          </div>
        </div>
      </section>
    </div>
  );
}
