'use client';

// ============================================================================
// components/audio/MaqamBadge.tsx — Archival Qari & Learner Maqam Readout
// ============================================================================

import React, { useState } from 'react';
import { useAudioStore } from '@/store/audioStore';
import { MAQAM_METADATA } from '@/types/quran';
import type { MaqamIdentificationResult } from '@/lib/audio/pitchEngine';
import { MaqamInfoModal } from './MaqamInfoModal';

export interface MaqamBadgeProps {
  refMaqam?: MaqamIdentificationResult | null;
  userMaqam?: MaqamIdentificationResult | null;
  matchPct?: number | null;
  /** 'surface' blends with Raw Cotton Paper / Lampblack cards; 'bar' fits compact dark audio bar */
  variant?: 'surface' | 'bar';
}

export const MaqamBadge: React.FC<MaqamBadgeProps> = ({
  refMaqam: propRefMaqam,
  userMaqam: propUserMaqam,
  matchPct: propMatchPct,
  variant = 'bar',
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { activeMaqam, detectedRefMaqam, detectedUserMaqam, maqamMatchPct } = useAudioStore();

  const refMaqam = propRefMaqam !== undefined ? propRefMaqam : detectedRefMaqam;
  const userMaqam = propUserMaqam !== undefined ? propUserMaqam : detectedUserMaqam;
  const effectiveMatchPct = propMatchPct !== undefined ? propMatchPct : maqamMatchPct;

  const primaryMeta = refMaqam ? MAQAM_METADATA[refMaqam.id] ?? activeMaqam : activeMaqam;
  const qariLabel = refMaqam ? refMaqam.primaryMaqam : primaryMeta.nameEnglish;
  const qariArabic = refMaqam ? refMaqam.arabicName : primaryMeta.nameArabic;

  const isSurface = variant === 'surface';

  return (
    <>
      <button
        type="button"
        onClick={() => setIsModalOpen(true)}
        className={`group inline-flex flex-wrap items-center gap-2 px-2.5 py-1 border rounded-[2px] transition-colors text-left focus:outline-none focus:ring-1 focus:ring-[#B57C24] ${
          isSurface
            ? 'bg-[#F6F3EC] dark:bg-[#121110] border-[#DCD6C8] dark:border-[#2B2824] hover:border-[#B57C24] text-[#181715] dark:text-[#EDE7DB]'
            : 'bg-[#1A1816] border-[#2B2824] hover:border-[#B57C24] text-[#EDE7DB]'
        }`}
        title="Inspect Maqam quarter-tone interval ladder & phrasing guidance"
      >
        <span className="w-1.5 h-1.5 rounded-[1px] bg-[#B57C24] shrink-0" />
        <span className="font-mono text-[11px] tracking-wide tabular-nums">
          <span>Qari: </span>
          <strong className="font-semibold">{qariLabel}</strong>
          {userMaqam ? (
            <>
              <span className="mx-1.5 text-[#635E56] dark:text-[#968E82]">·</span>
              <span>You: </span>
              <strong
                className={`font-semibold ${
                  userMaqam.id === (refMaqam?.id ?? primaryMeta.id)
                    ? 'text-[#236B4E] dark:text-[#4FA680]'
                    : 'text-[#B57C24]'
                }`}
              >
                {userMaqam.primaryMaqam}
              </strong>
              {typeof effectiveMatchPct === 'number' && (
                <span className="ml-1 text-[#635E56] dark:text-[#968E82]">
                  ({effectiveMatchPct}% match)
                </span>
              )}
            </>
          ) : refMaqam ? (
            <span className="ml-1 text-[#635E56] dark:text-[#968E82]">
              ({refMaqam.confidence}%)
            </span>
          ) : null}
        </span>
        <span dir="rtl" lang="ar" className="font-uthmani text-xs text-[#B57C24]">
          {qariArabic}
        </span>
      </button>

      <MaqamInfoModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        maqam={primaryMeta}
        refMaqam={refMaqam}
        userMaqam={userMaqam}
        matchPct={effectiveMatchPct}
      />
    </>
  );
};
