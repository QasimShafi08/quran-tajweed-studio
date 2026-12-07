'use client';

import React from 'react';
import type { FormantAnalysisResult } from '@/lib/audio/pitchEngine';
import type { CompositeWordScore } from '@/lib/tajweedRules';
import { cn } from '@/lib/utils';

export interface VoiceHeardTranscriptPanelProps {
  settledText: string;
  tailText: string;
  liveWordCount: number;
  settledWordCount: number;
  isFinalTake: boolean;
  isListening: boolean;
  userAudioUrl: string | null;
  ayahWords: string[];
  compositeScores: CompositeWordScore[];
  scoreByWord: Map<number, CompositeWordScore>;
  formantData: FormantAnalysisResult | null;
  noCalibrationNote: boolean;
  onWordClick: (
    wordIndex: number,
    isSkipped: boolean,
    word: string,
    extra: null
  ) => void;
}

export function VoiceHeardTranscriptPanel({
  settledText,
  tailText,
  liveWordCount,
  settledWordCount,
  isFinalTake,
  isListening,
  userAudioUrl,
  ayahWords,
  compositeScores,
  scoreByWord,
  formantData,
  noCalibrationNote,
  onWordClick,
}: VoiceHeardTranscriptPanelProps) {
  const gradedList = compositeScores.filter((s) => s.status !== 'ungraded');
  const visibleCount = isFinalTake
    ? Math.max(gradedList.length, liveWordCount, settledWordCount)
    : Math.max(liveWordCount, settledWordCount);
  const visibleWords = ayahWords.slice(0, Math.min(ayahWords.length, visibleCount));

  return (
    <>
      {(settledText || tailText || liveWordCount > 0 || isFinalTake) && (
        <div className="p-3.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] space-y-2">
          <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
            <span>Heard · {isFinalTake ? 'Final' : 'Live'}</span>
            {userAudioUrl && <span>Tap word to replay</span>}
          </div>
          <div
            dir="rtl"
            lang="ar"
            className="font-quran text-xl leading-[2.2] text-right flex flex-wrap justify-start gap-x-1.5 gap-y-1"
          >
            {visibleWords.length === 0 ? (
              <span className="text-sm font-sans text-[#635E56]">
                {isListening ? 'Listening…' : 'Ready — press Recite (R) to begin'}
              </span>
            ) : (
              visibleWords.map((w, wi) => {
                const comp = scoreByWord.get(wi);
                const tone =
                  comp?.status === 'missed'
                    ? 'text-[#A8382B]'
                    : comp?.status === 'needs_polish'
                    ? 'text-[#B57C24]'
                    : comp?.status === 'mastered'
                    ? 'text-[#236B4E]'
                    : 'text-[#181715] dark:text-[#EDE8DE]';
                return (
                  <React.Fragment key={wi}>
                    <button
                      type="button"
                      onClick={() => onWordClick(wi, false, w, null)}
                      className={cn('hover:underline cursor-pointer', tone)}
                    >
                      {w}
                    </button>
                    {wi < visibleWords.length - 1 && (
                      <span className="text-[#635E56] dark:text-[#968E82]">·</span>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </div>

          {!formantData && (settledText || tailText) && (
            <details className="pt-1 border-t border-[#DCD6C8] dark:border-[#2B2824]">
              <summary className="cursor-pointer font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82] select-none">
                Phoneme Stream
              </summary>
              <p
                className="font-mono text-xs text-[#635E56] dark:text-[#968E82] pt-1.5 break-words"
                dir="rtl"
              >
                <span>{settledText}</span>
                {tailText && <span className="opacity-50">{tailText}</span>}
              </p>
            </details>
          )}
        </div>
      )}

      {noCalibrationNote && (
        <p className="text-xs text-[#635E56] dark:text-[#968E82]">
          Calibrated feedback unavailable for this model build; showing decoded output.
        </p>
      )}

      {formantData && formantData.f1MeanHz !== null && (
        <details className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] p-3.5 rounded-[2px]">
          <summary className="cursor-pointer font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82] flex items-center justify-between gap-2 select-none">
            <span>Acoustic Details (F₁/F₂ · Cavity DSP)</span>
            <span className="text-[#B57C24]">
              {formantData.tafkheemIndexPct !== null
                ? `Depth ${formantData.tafkheemIndexPct}%`
                : 'Expand'}
            </span>
          </summary>
          <div className="pt-3 mt-2 border-t border-[#DCD6C8] dark:border-[#2B2824] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-[#635E56] dark:text-[#968E82]">
                {formantData.tafkheemLabel}
              </span>
              <span
                className={cn(
                  'font-mono text-[10px] uppercase tracking-wider px-1.5 py-0.5 border rounded-[2px]',
                  formantData.source === 'praat-dsp'
                    ? 'border-[#236B4E] text-[#236B4E]'
                    : 'border-[#B57C24] text-[#B57C24]'
                )}
              >
                {formantData.source === 'praat-dsp' ? 'Praat DSP' : 'On-Device LPC'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 font-mono text-xs tabular-nums">
              <div>
                <div className="text-[9px] text-[#635E56] dark:text-[#968E82]">F1 MEAN</div>
                <div className="font-semibold">{formantData.f1MeanHz} Hz</div>
              </div>
              <div>
                <div className="text-[9px] text-[#635E56] dark:text-[#968E82]">F2 MEAN</div>
                <div className="font-semibold">{formantData.f2MeanHz ?? '—'} Hz</div>
              </div>
              <div>
                <div className="text-[9px] text-[#635E56] dark:text-[#968E82]">F2 − F1</div>
                <div className="font-semibold text-[#B57C24]">
                  {formantData.f2MinusF1Hz !== null ? `${formantData.f2MinusF1Hz} Hz` : '—'}
                </div>
              </div>
            </div>
            {(settledText || tailText) && (
              <details className="pt-2 border-t border-[#DCD6C8] dark:border-[#2B2824]">
                <summary className="cursor-pointer font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82] select-none">
                  Phoneme Stream
                </summary>
                <p
                  className="font-mono text-xs text-[#635E56] dark:text-[#968E82] pt-1.5 break-words"
                  dir="rtl"
                >
                  <span>{settledText}</span>
                  {tailText && <span className="opacity-50">{tailText}</span>}
                </p>
              </details>
            )}
          </div>
        </details>
      )}
    </>
  );
}
