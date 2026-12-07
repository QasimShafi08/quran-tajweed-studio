// ============================================================================
// lib/study/khatmahPlanner.ts — 604-Page Khatmah Completion Tracker &
// Juz (1-30) / Hizb (1-60) Madani Page Mapping
// ============================================================================

export const KHATMAH_STORAGE_KEY = 'qts_khatmah_plan_v1';
export const TOTAL_MADANI_PAGES = 604;

export type KhatmahTargetDays = 7 | 15 | 30 | 60;

export interface KhatmahPlanState {
  targetDays: KhatmahTargetDays;
  startDate: string; // YYYY-MM-DD
  currentPage: number; // 1..604
  completedPages: number[]; // sorted unique 1..604
}

export interface KhatmahProgressMetrics {
  completedCount: number;
  remainingPages: number;
  dailyQuota: number;
  pagesLeftToday: number;
  expectedPagesByToday: number;
  deltaPages: number; // + ahead, - behind
  status: 'ahead' | 'on_track' | 'behind' | 'completed';
  progressPct: number;
}

// Standard Madani Mushaf Juz start pages (1..30)
const JUZ_START_PAGES: readonly number[] = [
  1, 22, 42, 62, 82, 102, 121, 142, 162, 182,
  201, 222, 242, 262, 282, 302, 322, 342, 362, 382,
  402, 422, 442, 462, 482, 502, 522, 542, 562, 582,
];

export function clampMadaniPage(page: number): number {
  if (!Number.isFinite(page)) return 1;
  return Math.max(1, Math.min(TOTAL_MADANI_PAGES, Math.floor(page)));
}

export function getJuzForMadaniPage(page: number): number {
  const p = clampMadaniPage(page);
  let juz = 1;
  for (let i = 0; i < JUZ_START_PAGES.length; i += 1) {
    if (p >= JUZ_START_PAGES[i]) {
      juz = i + 1;
    } else {
      break;
    }
  }
  return juz;
}

export function getHizbForMadaniPage(page: number): number {
  const p = clampMadaniPage(page);
  return Math.max(1, Math.min(60, Math.ceil((p / TOTAL_MADANI_PAGES) * 60)));
}

export function createDefaultKhatmahPlan(todayIso = new Date().toISOString().slice(0, 10)): KhatmahPlanState {
  return {
    targetDays: 30,
    startDate: todayIso,
    currentPage: 1,
    completedPages: [],
  };
}

export function loadKhatmahPlan(): KhatmahPlanState {
  const fallback = createDefaultKhatmahPlan();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(KHATMAH_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<KhatmahPlanState>;
    const targetDays: KhatmahTargetDays =
      parsed.targetDays === 7 ||
      parsed.targetDays === 15 ||
      parsed.targetDays === 30 ||
      parsed.targetDays === 60
        ? parsed.targetDays
        : 30;
    const startDate =
      typeof parsed.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.startDate)
        ? parsed.startDate
        : fallback.startDate;
    const currentPage = clampMadaniPage(parsed.currentPage ?? 1);
    const completedPages = Array.isArray(parsed.completedPages)
      ? Array.from(new Set(parsed.completedPages.map(clampMadaniPage))).sort((a, b) => a - b)
      : [];
    return { targetDays, startDate, currentPage, completedPages };
  } catch {
    return fallback;
  }
}

export function saveKhatmahPlan(plan: KhatmahPlanState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(KHATMAH_STORAGE_KEY, JSON.stringify(plan));
  } catch {
    // ignore storage errors
  }
}

export function markKhatmahPageRead(
  plan: KhatmahPlanState,
  page: number
): KhatmahPlanState {
  const safePage = clampMadaniPage(page);
  const set = new Set(plan.completedPages);
  set.add(safePage);
  const nextPage = safePage < TOTAL_MADANI_PAGES ? safePage + 1 : TOTAL_MADANI_PAGES;
  return {
    ...plan,
    currentPage: nextPage,
    completedPages: Array.from(set).sort((a, b) => a - b),
  };
}

export function computeKhatmahMetrics(
  plan: KhatmahPlanState,
  todayIso = new Date().toISOString().slice(0, 10)
): KhatmahProgressMetrics {
  const completedCount = plan.completedPages.length;
  const remainingPages = Math.max(0, TOTAL_MADANI_PAGES - completedCount);
  const dailyQuota = Math.ceil(TOTAL_MADANI_PAGES / plan.targetDays);

  const startMs = Date.parse(`${plan.startDate}T00:00:00Z`);
  const todayMs = Date.parse(`${todayIso}T00:00:00Z`);
  const elapsedDays =
    Number.isFinite(startMs) && Number.isFinite(todayMs)
      ? Math.max(1, Math.floor((todayMs - startMs) / 86_400_000) + 1)
      : 1;

  const expectedPagesByToday = Math.min(
    TOTAL_MADANI_PAGES,
    elapsedDays * dailyQuota
  );
  const pagesLeftToday = Math.max(0, Math.min(remainingPages, expectedPagesByToday - completedCount));
  const deltaPages = completedCount - expectedPagesByToday;

  const status: KhatmahProgressMetrics['status'] =
    remainingPages === 0
      ? 'completed'
      : deltaPages > 0
        ? 'ahead'
        : deltaPages < -dailyQuota
          ? 'behind'
          : 'on_track';

  const progressPct = Math.round((completedCount / TOTAL_MADANI_PAGES) * 100);

  return {
    completedCount,
    remainingPages,
    dailyQuota,
    pagesLeftToday,
    expectedPagesByToday,
    deltaPages,
    status,
    progressPct,
  };
}
