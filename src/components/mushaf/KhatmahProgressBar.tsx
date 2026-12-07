'use client';

import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import {
  computeKhatmahMetrics,
  createDefaultKhatmahPlan,
  getJuzForMadaniPage,
  loadKhatmahPlan,
  markKhatmahPageRead,
  saveKhatmahPlan,
  type KhatmahPlanState,
  type KhatmahTargetDays,
} from '../../lib/study/khatmahPlanner';

export interface KhatmahProgressBarProps {
  currentPage: number;
  onAdvancePage?: (nextPage: number) => void;
  onOpenNavigator?: () => void;
}

export function KhatmahProgressBar({
  currentPage,
  onAdvancePage,
  onOpenNavigator,
}: KhatmahProgressBarProps) {
  const [plan, setPlan] = useState<KhatmahPlanState>(() =>
    createDefaultKhatmahPlan('2026-01-01')
  );

  useEffect(() => {
    setPlan(loadKhatmahPlan());
  }, []);

  const metrics = computeKhatmahMetrics(plan);
  const juz = getJuzForMadaniPage(currentPage);
  const isCurrentRead = plan.completedPages.includes(currentPage);

  const handleMarkRead = () => {
    const next = markKhatmahPageRead(plan, currentPage);
    setPlan(next);
    saveKhatmahPlan(next);
    if (next.currentPage !== currentPage) {
      onAdvancePage?.(next.currentPage);
    }
  };

  const handleTargetDaysChange = (days: KhatmahTargetDays) => {
    const next: KhatmahPlanState = { ...plan, targetDays: days };
    setPlan(next);
    saveKhatmahPlan(next);
  };

  return (
    <div dir="ltr" className="space-y-1.5">
      {/* 3px Progress Hairline */}
      <div className="w-full h-[3px] rounded-full bg-[var(--border-hairline)] overflow-hidden">
        <div
          className="h-full bg-[#236B4E] transition-all duration-300"
          style={{ width: `${Math.max(1, metrics.progressPct)}%` }}
        />
      </div>

      {/* Compact Pill & 1-Tap Action */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
        <button
          type="button"
          onClick={onOpenNavigator}
          className="px-2.5 py-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
        >
          Juz {juz} &middot; Page {currentPage}/604 &middot; {metrics.pagesLeftToday} pages left today
        </button>

        <div className="flex items-center gap-1.5">
          <select
            aria-label="Khatmah target days"
            value={plan.targetDays}
            onChange={(e) =>
              handleTargetDaysChange(Number(e.target.value) as KhatmahTargetDays)
            }
            className="px-1.5 py-1 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] text-[10px]"
          >
            <option value={7}>7d</option>
            <option value={15}>15d</option>
            <option value={30}>30d</option>
            <option value={60}>60d</option>
          </select>

          <button
            type="button"
            onClick={handleMarkRead}
            className="px-2.5 py-1 rounded-full border border-[#236B4E]/50 bg-[#236B4E]/15 text-[#236B4E] inline-flex items-center gap-1 font-medium cursor-pointer"
          >
            <Check className="w-3 h-3" />
            <span>{isCurrentRead ? 'Page Read' : 'Mark Page Read'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
