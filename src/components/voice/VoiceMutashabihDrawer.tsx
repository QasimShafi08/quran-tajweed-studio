'use client';

import React from 'react';
import { BookOpen } from 'lucide-react';
import { computeMutashabihDiffMask, type MutashabihMatch } from '@/data/mutashabihat';

export interface VoiceMutashabihDrawerProps {
  matches: MutashabihMatch[];
  onClose: () => void;
}

export function VoiceMutashabihDrawer({ matches, onClose }: VoiceMutashabihDrawerProps) {
  if (matches.length === 0) return null;

  return (
    <div className="px-5 py-4 bg-[#EFECE3] dark:bg-[#1A1816] space-y-3" dir="ltr">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-[#B57C24]">
          <BookOpen className="w-3.5 h-3.5" strokeWidth={1.5} />
          <span>Mutashabihat Comparison · Word-Diff Highlighter</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="font-mono text-[10px] text-[#635E56] dark:text-[#968E82] hover:underline cursor-pointer"
        >
          Close
        </button>
      </div>
      {matches.map((m) => {
        const diffMask = computeMutashabihDiffMask(m.current.arabic, m.twin.arabic);
        const twinWords = m.twin.arabic.trim().split(/\s+/).filter(Boolean);
        return (
          <div
            key={m.id}
            className="p-3 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] space-y-2 rounded-[2px]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold">{m.topic}</span>
              <span className="font-mono text-[10px] text-[#635E56] dark:text-[#968E82]">
                Twin: {m.twin.surahName} {m.twin.surah}:{m.twin.ayah}
              </span>
            </div>
            <p className="text-[11px] text-[#635E56] dark:text-[#968E82] leading-relaxed">
              {m.note}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-[#DCD6C8] dark:border-[#2B2824]">
              <div>
                <div className="font-mono text-[9px] uppercase tracking-wider text-[#236B4E]">
                  Current ({m.current.surah}:{m.current.ayah})
                </div>
                <p dir="rtl" lang="ar" className="font-quran text-xl leading-[2.1]">
                  {m.current.arabic}
                </p>
              </div>
              <div>
                <div className="font-mono text-[9px] uppercase tracking-wider text-[#B57C24]">
                  Similar ({m.twin.surah}:{m.twin.ayah} · Diff Highlighted)
                </div>
                <p dir="rtl" lang="ar" className="font-quran text-xl leading-[2.1]">
                  {twinWords.map((w, wi) => (
                    <React.Fragment key={wi}>
                      <span
                        className={
                          diffMask[wi]
                            ? 'border-b-2 border-[#A8382B] text-[#A8382B] px-0.5'
                            : undefined
                        }
                      >
                        {w}
                      </span>
                      {wi < twinWords.length - 1 ? ' ' : ''}
                    </React.Fragment>
                  ))}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
