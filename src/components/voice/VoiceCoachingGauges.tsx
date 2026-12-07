'use client';

import React from 'react';
import Link from 'next/link';
import type { FrameTelemetry } from '@/lib/tajweedRules';
import { cn } from '@/lib/utils';

export interface VoiceCoachingGaugesProps {
  telemetry: FrameTelemetry | null;
  maddBeatsRounded: number;
}

export function VoiceCoachingGauges({
  telemetry,
  maddBeatsRounded,
}: VoiceCoachingGaugesProps) {
  return (
    <>
      <div className="space-y-3">
        <div className="font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
          Tajweed Clarity &amp; Timing
        </div>

        {/* Nasal Hold (Ghunnah) */}
        <div className="space-y-1">
          <div className="flex justify-between font-mono text-[11px] tabular-nums">
            <span className="text-[#635E56] dark:text-[#968E82]">Nasal Hold (Ghunnah)</span>
            <span>
              {telemetry?.ghunnahPct !== null && telemetry?.ghunnahPct !== undefined
                ? `${telemetry.ghunnahPct}%`
                : '—'}
            </span>
          </div>
          <div className="h-[3px] bg-[#DCD6C8] dark:bg-[#2B2824] relative">
            <div className="absolute top-0 bottom-0 left-[40%] w-px bg-[#181715]/40 dark:bg-[#EDE8DE]/40" />
            <div
              className="h-full bg-[#236B4E] transition-all duration-150"
              style={{ width: `${telemetry?.ghunnahPct ?? 0}%` }}
            />
          </div>
        </div>

        {/* Heavy Letter Depth (Tafkheem) */}
        <div className="space-y-1">
          <div className="flex justify-between font-mono text-[11px] tabular-nums">
            <span className="text-[#635E56] dark:text-[#968E82]">Heavy Letter Depth (Tafkheem)</span>
            <span>
              {telemetry?.tafkheemPct !== null && telemetry?.tafkheemPct !== undefined
                ? `${telemetry.tafkheemPct}%`
                : '—'}
            </span>
          </div>
          <div className="h-[3px] bg-[#DCD6C8] dark:bg-[#2B2824] relative">
            <div className="absolute top-0 bottom-0 left-[40%] w-px bg-[#181715]/40 dark:bg-[#EDE8DE]/40" />
            <div
              className="h-full bg-[#3B5278] transition-all duration-150"
              style={{ width: `${telemetry?.tafkheemPct ?? 0}%` }}
            />
          </div>
        </div>

        {/* 6-Segment Madd Beat Bar */}
        <div className="space-y-1">
          <div className="flex justify-between font-mono text-[11px] tabular-nums">
            <span className="text-[#635E56] dark:text-[#968E82]">Madd Hold Duration</span>
            <span className="text-[#B57C24]">
              {telemetry?.maddBeats !== null && telemetry?.maddBeats !== undefined
                ? `${telemetry.maddBeats.toFixed(1)} beats`
                : '—'}
            </span>
          </div>
          <div className="grid grid-cols-6 gap-1">
            {[1, 2, 3, 4, 5, 6].map((beat) => (
              <div
                key={beat}
                className={cn(
                  'h-1.5 transition-colors',
                  maddBeatsRounded >= beat - 0.3
                    ? 'bg-[#B57C24]'
                    : 'bg-[#DCD6C8] dark:bg-[#2B2824]'
                )}
              />
            ))}
          </div>
        </div>

        {/* Consonant Clarity */}
        <div className="space-y-1">
          <div className="flex justify-between font-mono text-[11px] tabular-nums">
            <span className="text-[#635E56] dark:text-[#968E82]">Consonant Clarity</span>
            <span>
              {telemetry?.consonantClarityPct !== null &&
              telemetry?.consonantClarityPct !== undefined
                ? `${telemetry.consonantClarityPct}%`
                : '—'}
            </span>
          </div>
          <div className="h-[3px] bg-[#DCD6C8] dark:bg-[#2B2824]">
            <div
              className="h-full bg-[#236B4E] transition-all duration-150"
              style={{ width: `${telemetry?.consonantClarityPct ?? 0}%` }}
            />
          </div>
        </div>
      </div>

      {/* Active Rule Coaching Box */}
      <div className="p-3.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase tracking-widest text-[#B57C24]">
            Active Rule Coaching
          </span>
          {telemetry?.activeRule && (
            <Link
              href={`/tajweed-atlas#${telemetry.activeRule.kind}`}
              className="font-mono text-[10px] text-[#236B4E] hover:underline"
            >
              Atlas →
            </Link>
          )}
        </div>
        <p className="text-xs text-[#181715] dark:text-[#EDE8DE] leading-relaxed">
          {telemetry?.coachingMessage ??
            'Press Recite (R) to receive real-time Makhraj and Tajweed duration coaching.'}
        </p>
      </div>
    </>
  );
}
