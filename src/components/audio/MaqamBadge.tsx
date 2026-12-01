'use client';

// ============================================================================
// components/audio/MaqamBadge.tsx — Tactile Maqam Classification Pill
// ============================================================================

import React, { useState } from 'react';
import { useAudioStore } from '@/store/audioStore';
import { MaqamInfoModal } from './MaqamInfoModal';

export const MaqamBadge: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { activeMaqam } = useAudioStore();

  return (
    <>
      <button
        type="button"
        onClick={() => setIsModalOpen(true)}
        className="group inline-flex items-center gap-1.5 px-2.5 py-1 bg-obsidian-800 border border-slate-800/80 hover:border-gold-antique/60 transition-all text-xs focus:outline-none focus:ring-1 focus:ring-gold-antique"
        title="View Maqam melodic analysis"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-gold-antique group-hover:scale-125 transition-transform" />
        <span className="font-ceremonial text-[11px] uppercase tracking-wider text-sand-300 group-hover:text-gold-antique transition-colors">
          Maqam: {activeMaqam.nameEnglish}
        </span>
        <span
          dir="rtl"
          lang="ar"
          className="font-uthmani text-xs text-gold-muted/80 ml-1"
        >
          {activeMaqam.nameArabic}
        </span>
      </button>

      <MaqamInfoModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        maqam={activeMaqam}
      />
    </>
  );
};
