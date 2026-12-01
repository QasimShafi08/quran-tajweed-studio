'use client';

// ============================================================================
// components/mushaf/SurahHeader.tsx — Illuminated Classical Surah "Unwan"
// ============================================================================

import React from 'react';
import type { Surah } from '@/types/quran';

interface SurahHeaderProps {
  surah: Surah | null;
  showBismillah?: boolean;
}

export const SurahHeader: React.FC<SurahHeaderProps> = ({ surah, showBismillah = true }) => {
  if (!surah) {
    return (
      <header className="relative w-full max-w-4xl mx-auto my-8 px-6 py-10 border-y border-slate-800/60 animate-pulse text-center">
        <div className="h-4 w-32 mx-auto bg-slate-800/60 mb-4" />
        <div className="h-10 w-48 mx-auto bg-slate-800/80 mb-3" />
        <div className="h-4 w-40 mx-auto bg-slate-800/60" />
      </header>
    );
  }

  // Bismillah is not recited at the start of Surah At-Tawbah (9)
  const shouldRenderBismillah = showBismillah && surah.number !== 9 && surah.number !== 1;

  return (
    <header className="relative w-full max-w-4xl mx-auto my-10 px-6 py-8 border-y border-gold-antique/25 text-center">
      {/* Corner Geometric Brackets */}
      <div className="absolute top-0 left-0 w-3 h-3 border-t border-l border-gold-antique" />
      <div className="absolute top-0 right-0 w-3 h-3 border-t border-r border-gold-antique" />
      <div className="absolute bottom-0 left-0 w-3 h-3 border-b border-l border-gold-antique" />
      <div className="absolute bottom-0 right-0 w-3 h-3 border-b border-r border-gold-antique" />

      {/* Surah Classification & Revelation Metadata */}
      <div className="text-[11px] uppercase tracking-[0.25em] font-ceremonial text-gold-muted mb-4 flex items-center justify-center gap-2">
        <span>Surah {surah.number}</span>
        <span className="text-slate-700">•</span>
        <span>{surah.revelationType}</span>
        <span className="text-slate-700">•</span>
        <span>{surah.numberOfAyahs} Verses</span>
      </div>

      {/* Primary Sacred Calligraphic Surah Name */}
      <h1
        dir="rtl"
        lang="ar"
        className="font-uthmani text-4xl sm:text-6xl text-sand-50 mb-3 tracking-normal"
      >
        {surah.name}
      </h1>

      {/* Latin Title & Meaning */}
      <div className="space-y-1">
        <h2 className="font-ceremonial text-base sm:text-lg text-gold-antique tracking-wider uppercase">
          {surah.englishName}
        </h2>
        <p className="font-sans text-xs text-sand-400 tracking-wide">
          {surah.englishNameTranslation}
        </p>
      </div>

      {/* Classical Bismillah Calligraphy */}
      {shouldRenderBismillah && (
        <div className="mt-8 pt-6 border-t border-slate-800/40">
          <p
            dir="rtl"
            lang="ar"
            className="font-uthmani text-2xl sm:text-3xl text-sand-100/90 leading-loose select-text"
          >
            بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ
          </p>
        </div>
      )}
    </header>
  );
};
