'use client';

import React, { useEffect, useRef } from 'react';
import { Check, Copy } from 'lucide-react';
import {
  buildWordDurationComparisons,
  type EstimatedWordTiming,
} from '@/lib/audio/ayahTimingEstimator';
import type { PostTakePronunciationReport } from '@/lib/audio/postTakePronunciationAnalyzer';
import type { MistakeAudioSnippet } from '@/lib/offline/storage';
import type { TajweedWord } from '@quran-lab/tajweedformer';
import type { CompositeWordScore, FrameTelemetry } from '@/lib/tajweedRules';
import {
  MistakeSnippetCompareList,
  PostTakePronunciationBreakdown,
} from '@/components/coach/RecitationFeedbackCard';
import { cn } from '@/lib/utils';
import { buildUstadhReportText } from './voiceRecorderUtils';

export interface VoiceTakeSummaryPanelProps {
  surahNumber: number;
  ayahNumber: number;
  totalAyahs?: number;
  reciterName: string;
  reciterBaseUrl: string;
  sessionAccuracy: number | null;
  flaggedComposite: CompositeWordScore[];
  isFinalTake: boolean;
  wordTimings: TajweedWord[];
  estimatedWordTimings: EstimatedWordTiming[];
  compositeScores: CompositeWordScore[];
  postTakeReport: PostTakePronunciationReport | null;
  takeMistakeSnippets: MistakeAudioSnippet[];
  telemetry: FrameTelemetry | null;
  maddBeatsRounded: number;
  copiedReport: boolean;
  setCopiedReport: (copied: boolean) => void;
  onRetry: () => void;
  onNavigateAyah?: (nextAyah: number) => void;
}

export function VoiceTakeSummaryPanel({
  surahNumber,
  ayahNumber,
  totalAyahs,
  reciterName,
  reciterBaseUrl,
  sessionAccuracy,
  flaggedComposite,
  isFinalTake,
  wordTimings,
  estimatedWordTimings,
  compositeScores,
  postTakeReport,
  takeMistakeSnippets,
  telemetry,
  maddBeatsRounded,
  copiedReport,
  setCopiedReport,
  onRetry,
  onNavigateAyah,
}: VoiceTakeSummaryPanelProps) {
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current) {
        clearTimeout(copiedTimerRef.current);
        copiedTimerRef.current = null;
      }
    };
  }, []);

  return (
    <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] p-4 space-y-3">
      <div className="flex items-baseline justify-between border-b border-[#DCD6C8] dark:border-[#2B2824] pb-2">
        <span className="font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
          Take Summary
        </span>
        <span
          className={cn(
            'font-mono tabular-nums text-base font-semibold',
            (sessionAccuracy ?? 100) >= 88 ? 'text-[#236B4E]' : 'text-[#B57C24]'
          )}
        >
          {sessionAccuracy !== null ? `${sessionAccuracy}%` : '—'}
        </span>
      </div>

      {flaggedComposite.length === 0 ? (
        <p className="text-xs text-[#236B4E]">All words verified cleanly.</p>
      ) : (
        <div className="divide-y divide-[#DCD6C8] dark:divide-[#2B2824]">
          {flaggedComposite.map((fc) => (
            <div key={fc.wordIndex} className="py-1.5 flex items-center justify-between gap-2 text-xs">
              <span className="font-mono tabular-nums text-[#635E56] dark:text-[#968E82]">
                W{String(fc.wordIndex + 1).padStart(2, '0')}
              </span>
              <span className="text-[#B57C24] truncate flex-1">{fc.reasons[0]}</span>
              <span className="font-mono tabular-nums">{fc.score}%</span>
            </div>
          ))}
        </div>
      )}

      {isFinalTake && wordTimings.length > 0 && (
        <details className="pt-2 border-t border-[#DCD6C8] dark:border-[#2B2824]">
          <summary className="cursor-pointer font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82] select-none">
            Word Duration Comparison (Qari vs. You)
          </summary>
          <div className="pt-2 space-y-2">
            {buildWordDurationComparisons(
              estimatedWordTimings,
              wordTimings,
              compositeScores
            )
              .filter((row) => row.status !== 'ungraded')
              .map((row) => {
                const maxSec = Math.max(
                  0.5,
                  row.qariDurationSec,
                  row.userDurationSec ?? 0
                );
                const qariPct = Math.round((row.qariDurationSec / maxSec) * 100);
                const userPct =
                  row.userDurationSec !== null
                    ? Math.round((row.userDurationSec / maxSec) * 100)
                    : 0;
                return (
                  <div key={row.wordIndex} className="space-y-1 text-[11px]">
                    <div className="flex items-center justify-between gap-2 font-mono tabular-nums">
                      <span dir="rtl" className="font-quran text-base">
                        {row.word}
                      </span>
                      <span className="text-[#635E56] dark:text-[#968E82]">
                        Qari {row.qariDurationSec.toFixed(1)}s · You{' '}
                        {row.userDurationSec !== null
                          ? `${row.userDurationSec.toFixed(1)}s`
                          : '—'}
                        {row.score !== null ? ` · ${row.score}%` : ''}
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      <div className="h-1 bg-[#DCD6C8] dark:bg-[#2B2824] rounded-[1px] overflow-hidden">
                        <div
                          className="h-full bg-[#B57C24]"
                          style={{ width: `${qariPct}%` }}
                        />
                      </div>
                      <div className="h-1 bg-[#DCD6C8] dark:bg-[#2B2824] rounded-[1px] overflow-hidden">
                        <div
                          className="h-full bg-[#236B4E]"
                          style={{ width: `${userPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        </details>
      )}

      {isFinalTake && postTakeReport && (
        <PostTakePronunciationBreakdown report={postTakeReport} />
      )}

      {takeMistakeSnippets.length > 0 && (
        <div className="pt-2 space-y-1.5 border-t border-[#DCD6C8] dark:border-[#2B2824]">
          <div className="font-mono text-[10px] uppercase tracking-widest text-[#A8382B]">
            2-Second Mistake Audio Replay
          </div>
          <MistakeSnippetCompareList
            snippets={takeMistakeSnippets}
            reciterSubfolder={reciterBaseUrl.replace('https://everyayah.com/data/', '')}
            compact
          />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#DCD6C8] dark:border-[#2B2824]">
        <button
          type="button"
          onClick={() => {
            const reportText = buildUstadhReportText({
              surahNumber,
              ayahNumber,
              reciterName,
              sessionAccuracy,
              ghunnahPct: telemetry?.ghunnahPct,
              tafkheemPct: telemetry?.tafkheemPct,
              maddBeatsRounded,
              consonantClarityPct: telemetry?.consonantClarityPct,
              flaggedComposite,
            });
            navigator.clipboard?.writeText(reportText).then(() => {
              setCopiedReport(true);
              if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
              copiedTimerRef.current = setTimeout(() => setCopiedReport(false), 2000);
            });
          }}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-[#DCD6C8] dark:border-[#2B2824] text-[11px] font-medium rounded-[2px] cursor-pointer hover:border-[#236B4E]"
        >
          {copiedReport ? (
            <>
              <Check className="w-3 h-3 text-[#236B4E]" strokeWidth={1.5} />
              <span className="text-[#236B4E]">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" strokeWidth={1.5} />
              <span>Copy Report for Ustadh</span>
            </>
          )}
        </button>

        <div className="flex items-center gap-2 ml-auto">
          <button
            type="button"
            onClick={onRetry}
            className="px-3 py-1.5 border border-[#DCD6C8] dark:border-[#2B2824] text-xs font-medium rounded-[2px] cursor-pointer"
          >
            Retry
          </button>
          {onNavigateAyah && (!totalAyahs || ayahNumber < totalAyahs) && (
            <button
              type="button"
              onClick={() => onNavigateAyah(ayahNumber + 1)}
              className="px-3 py-1.5 bg-[#236B4E] text-[#F6F3EC] text-xs font-medium rounded-[2px] cursor-pointer"
            >
              Next Ayah →
            </button>
          )}
        </div>
      </div>

      <p className="text-[10px] text-[#635E56] dark:text-[#968E82]">
        Automatic tajweed feedback can be wrong. It does not replace a qualified teacher.
      </p>
    </div>
  );
}
