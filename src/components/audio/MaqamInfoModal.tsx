'use client';

// ============================================================================
// components/audio/MaqamInfoModal.tsx — Classical Maqamat Acoustics & Educational Modal
// ============================================================================

import React, { useEffect } from 'react';
import type { MaqamMetadata } from '@/types/quran';

interface MaqamInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  maqam: MaqamMetadata;
}

export const MaqamInfoModal: React.FC<MaqamInfoModalProps> = ({ isOpen, onClose, maqam }) => {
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

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="maqam-modal-title"
    >
      {/* Dimmed backdrop */}
      <div
        className="fixed inset-0 bg-obsidian-900/85 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="flex min-h-full items-center justify-center p-4 text-center">
        <div
          className="relative w-full max-w-lg overflow-hidden bg-obsidian-900 border border-slate-800/80 p-8 text-left shadow-2xl transition-all"
          dir="ltr"
        >
          {/* Subtle 8-fold lattice corner accent */}
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-gold-antique to-transparent" />

          {/* Modal Header */}
          <div className="flex items-start justify-between pb-4 border-b border-slate-800/60 mb-6">
            <div>
              <span className="text-[10px] font-ceremonial uppercase tracking-widest text-gold-muted">
                Acoustic Science &bull; 'Ilm al-Maqamat
              </span>
              <h3 id="maqam-modal-title" className="text-xl font-ceremonial text-sand-50 mt-1">
                Maqam {maqam.nameEnglish}
              </h3>
            </div>

            <div className="text-right">
              <span
                dir="rtl"
                lang="ar"
                className="font-uthmani text-3xl text-gold-antique block"
              >
                مقام {maqam.nameArabic}
              </span>
            </div>
          </div>

          {/* Emotional Timbre */}
          <div className="space-y-6 text-xs font-sans">
            <div className="p-3 bg-slate-mineral/40 border border-slate-800/60">
              <span className="text-[10px] uppercase font-ceremonial text-gold-muted tracking-wider block mb-1">
                Spiritual & Emotional Character
              </span>
              <p className="text-sand-100 font-medium text-sm">
                {maqam.emotionalCharacter}
              </p>
            </div>

            {/* Description */}
            <div>
              <span className="text-[10px] uppercase font-ceremonial text-gold-muted tracking-wider block mb-1.5">
                Classical Exposition
              </span>
              <p className="text-sand-300 leading-relaxed text-[13px]">
                {maqam.description}
              </p>
            </div>

            {/* Recommended Passages */}
            <div>
              <span className="text-[10px] uppercase font-ceremonial text-gold-muted tracking-wider block mb-2">
                Traditional Liturgical Contexts
              </span>
              <div className="flex flex-wrap gap-2">
                {maqam.recommendedFor.map((rec, i) => (
                  <span
                    key={i}
                    className="px-2.5 py-1 bg-obsidian-800 border border-slate-800 text-sand-200 text-xs tracking-wide"
                  >
                    {rec}
                  </span>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-800/60 text-[11px] text-sand-400 italic leading-relaxed">
              * Note on Tilawah: The maqamat in Quranic recitation serve to deepen reflection upon divine meanings (*Tadabbur*) through natural pitch inflection, strictly subordinated to the immutable laws of Tajweed.
            </div>
          </div>

          {/* Tactile Close Button */}
          <div className="mt-8 pt-4 border-t border-slate-800/60 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2 bg-slate-mineral border border-slate-800 text-sand-200 text-xs font-sans uppercase tracking-wider hover:border-gold-antique hover:text-gold-antique transition-colors focus:outline-none focus:ring-1 focus:ring-gold-antique"
            >
              Dismiss
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
