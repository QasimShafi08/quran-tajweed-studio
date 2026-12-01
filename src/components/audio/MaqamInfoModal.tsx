'use client';

// ============================================================================
// components/audio/MaqamInfoModal.tsx — Quarter-Tone Interval & Phrasing Modal
// ============================================================================

import React, { useEffect } from 'react';
import type { MaqamMetadata } from '@/types/quran';
import {
  MAQAM_JINS_TEMPLATES,
  type MaqamIdentificationResult,
} from '@/lib/audio/pitchEngine';

interface MaqamInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  maqam: MaqamMetadata;
  refMaqam?: MaqamIdentificationResult | null;
  userMaqam?: MaqamIdentificationResult | null;
  matchPct?: number | null;
}

function formatCentsStep(c: number): string {
  return c === 0 ? '0¢ (Qarar)' : `+${c}¢`;
}

export const MaqamInfoModal: React.FC<MaqamInfoModalProps> = ({
  isOpen,
  onClose,
  maqam,
  refMaqam,
  userMaqam,
  matchPct,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activeId = refMaqam?.id ?? maqam.id;
  const jinsTemplate =
    MAQAM_JINS_TEMPLATES.find((t) => t.id === activeId) ?? MAQAM_JINS_TEMPLATES[0];
  const ladderCents = refMaqam?.jinsDegreesCents ?? jinsTemplate.jinsDegreesCents;

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="maqam-modal-title"
    >
      {/* Dimmed backdrop */}
      <div
        className="fixed inset-0 bg-[#121110]/80"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="flex min-h-full items-center justify-center p-4 text-center">
        <div
          className="relative w-full max-w-lg overflow-hidden bg-[#F6F3EC] dark:bg-[#1A1816] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] p-6 sm:p-7 text-left text-[#181715] dark:text-[#EDE7DB]"
          dir="ltr"
        >
          {/* Top hairline accent */}
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-[#B57C24]" />

          {/* Modal Header */}
          <div className="flex items-start justify-between pb-4 border-b border-[#DCD6C8] dark:border-[#2B2824] mb-5">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-widest text-[#B57C24]">
                Vocal Prosody &bull; &apos;Ilm al-Maqamat
              </span>
              <h3 id="maqam-modal-title" className="text-xl font-semibold tracking-tight mt-1">
                Maqam {maqam.nameEnglish}
              </h3>
            </div>

            <div className="text-right">
              <span
                dir="rtl"
                lang="ar"
                className="font-uthmani text-3xl text-[#B57C24] block leading-none"
              >
                مقام {maqam.nameArabic}
              </span>
            </div>
          </div>

          <div className="space-y-4 text-xs">
            {/* Live Qari vs User Maqam Readout when analyzed */}
            {(refMaqam || userMaqam) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {refMaqam && (
                  <div className="p-3 bg-[#EFECE3] dark:bg-[#121110] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px]">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[#635E56] dark:text-[#968E82]">
                      Qari Recitation
                    </div>
                    <div className="mt-1 font-semibold text-sm flex items-center justify-between">
                      <span>{refMaqam.primaryMaqam}</span>
                      <span className="font-mono text-[11px] text-[#B57C24] tabular-nums">
                        {refMaqam.confidence}% conf
                      </span>
                    </div>
                    <div className="mt-1 font-mono text-[10px] text-[#635E56] dark:text-[#968E82] tabular-nums">
                      Qarar {refMaqam.tonicHz} Hz · Alt: {refMaqam.runnerUp.maqam} ({refMaqam.runnerUp.confidence}%)
                    </div>
                  </div>
                )}

                {userMaqam && (
                  <div className="p-3 bg-[#EFECE3] dark:bg-[#121110] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px]">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[#635E56] dark:text-[#968E82]">
                      Your Recitation
                    </div>
                    <div className="mt-1 font-semibold text-sm flex items-center justify-between">
                      <span>{userMaqam.primaryMaqam}</span>
                      {typeof matchPct === 'number' && (
                        <span
                          className={`font-mono text-[11px] tabular-nums ${
                            matchPct >= 75
                              ? 'text-[#236B4E] dark:text-[#4FA680]'
                              : 'text-[#B57C24]'
                          }`}
                        >
                          {matchPct}% match
                        </span>
                      )}
                    </div>
                    <div className="mt-1 font-mono text-[10px] text-[#635E56] dark:text-[#968E82] tabular-nums">
                      Qarar {userMaqam.tonicHz} Hz · {userMaqam.confidence}% conf
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Quarter-Tone Interval Ladder (Strictly Descriptive Vocal Intervals) */}
            <div className="p-3.5 bg-[#EFECE3] dark:bg-[#121110] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#B57C24]">
                  Lower Jins Quarter-Tone Ladder
                </span>
                <span className="font-mono text-[11px] text-[#181715] dark:text-[#EDE7DB] tabular-nums">
                  {ladderCents.map((c) => `${c === 0 ? '0' : `+${c}`}¢`).join(' → ')}
                </span>
              </div>

              <div className="grid grid-cols-4 gap-2 pt-1">
                {ladderCents.map((cents, idx) => {
                  const isQuarterTone = cents % 100 === 50;
                  return (
                    <div
                      key={cents}
                      className={`p-2 border rounded-[2px] text-center bg-[#F6F3EC] dark:bg-[#1A1816] ${
                        isQuarterTone
                          ? 'border-[#B57C24]'
                          : 'border-[#DCD6C8] dark:border-[#2B2824]'
                      }`}
                    >
                      <div className="font-mono text-[9px] uppercase text-[#635E56] dark:text-[#968E82]">
                        Step {idx + 1}
                      </div>
                      <div
                        className={`font-mono text-xs font-semibold tabular-nums mt-0.5 ${
                          isQuarterTone ? 'text-[#B57C24]' : ''
                        }`}
                      >
                        {formatCentsStep(cents)}
                      </div>
                      <div className="font-mono text-[9px] text-[#635E56] dark:text-[#968E82] mt-0.5">
                        {cents === 0
                          ? 'Tonic'
                          : isQuarterTone
                          ? 'Half-flat'
                          : `${(cents / 100).toFixed(0)} st`}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Plain-English Phrasing Guidance */}
            <div className="p-3.5 bg-[#F6F3EC] dark:bg-[#121110] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] space-y-1.5">
              <span className="text-[10px] font-mono uppercase text-[#236B4E] dark:text-[#4FA680] tracking-wider block">
                A Cappella Vocal Phrasing Guidance
              </span>
              <p className="text-[#181715] dark:text-[#EDE7DB] leading-relaxed text-[13px]">
                {jinsTemplate.phrasingGuidance}
              </p>
            </div>

            {/* Character & Exposition */}
            <div className="space-y-2">
              <div className="text-[11px] font-medium text-[#181715] dark:text-[#EDE7DB]">
                <span className="font-mono uppercase text-[10px] text-[#635E56] dark:text-[#968E82] mr-2">
                  Character:
                </span>
                {maqam.emotionalCharacter}
              </div>
              <p className="text-[#635E56] dark:text-[#968E82] leading-relaxed text-[13px]">
                {maqam.description}
              </p>
            </div>

            {/* Recommended Passages */}
            <div>
              <span className="text-[10px] font-mono uppercase text-[#635E56] dark:text-[#968E82] tracking-wider block mb-2">
                Traditional Tilawah Contexts
              </span>
              <div className="flex flex-wrap gap-1.5">
                {maqam.recommendedFor.map((rec, i) => (
                  <span
                    key={i}
                    className="px-2 py-0.5 bg-[#EFECE3] dark:bg-[#121110] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] text-[11px]"
                  >
                    {rec}
                  </span>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-[#DCD6C8] dark:border-[#2B2824] text-[11px] text-[#635E56] dark:text-[#968E82] leading-relaxed">
              Vocal-only acoustic analysis: intervals represent human speech/recitation F0 pitch ratios; no musical tones are synthesized, and Tajweed timings always take precedence.
            </div>
          </div>

          {/* Close Button */}
          <div className="mt-5 pt-3 border-t border-[#DCD6C8] dark:border-[#2B2824] flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-1.5 bg-[#EFECE3] dark:bg-[#121110] border border-[#DCD6C8] dark:border-[#2B2824] hover:border-[#B57C24] rounded-[2px] font-mono text-xs uppercase tracking-wider transition-colors focus:outline-none focus:ring-1 focus:ring-[#B57C24]"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
