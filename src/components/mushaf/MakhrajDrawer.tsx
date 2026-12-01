'use client';

// ============================================================================
// components/mushaf/MakhrajDrawer.tsx — Classical Phonology & Articulation Drawer
// ============================================================================

import React, { useEffect } from 'react';
import { useQuranStore } from '@/store/quranStore';
import { TAJWEED_RULES, type TajweedRuleId, type ArticulationArea } from '@/types/tajweed';

const AREA_LABELS: Record<ArticulationArea, { en: string; ar: string; desc: string }> = {
  al_jawf: {
    en: 'Al-Jawf (The Open Cavity)',
    ar: 'الجَوْف',
    desc: 'The hollow space within the mouth and throat through which the prolonged vowel sounds flow without blockage.',
  },
  al_halq: {
    en: 'Al-Halq (The Throat)',
    ar: 'الحَلْق',
    desc: 'Divided into bottom (vocal cords), middle (epiglottis), and top (near uvula) articulators.',
  },
  al_lisan: {
    en: 'Al-Lisan (The Tongue)',
    ar: 'اللِّسَان',
    desc: 'The principal organ containing 10 specific articulation points producing 18 distinct Arabic consonants.',
  },
  al_shafatayn: {
    en: 'Al-Shafatayn (The Lips)',
    ar: 'الشَّفَتَان',
    desc: 'Forming consonants through mutual contact or lower lip contact with the upper central incisors.',
  },
  al_khayshum: {
    en: 'Al-Khayshum (The Nasal Passage)',
    ar: 'الخَيْشُوم',
    desc: 'The resonance chamber above the roof of the mouth responsible for emitting the sacred Ghunnah sound.',
  },
};

export const MakhrajDrawer: React.FC = () => {
  const { activeWordInspection, isMakhrajDrawerOpen, closeMakhrajInspection } = useQuranStore();

  // Close on Escape key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isMakhrajDrawerOpen) {
        closeMakhrajInspection();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMakhrajDrawerOpen, closeMakhrajInspection]);

  if (!isMakhrajDrawerOpen || !activeWordInspection) {
    return null;
  }

  const word = activeWordInspection;
  const rules = (word.tajweedRules.length > 0 ? word.tajweedRules : (['madd_tabee'] as TajweedRuleId[]))
    .map((id) => TAJWEED_RULES[id])
    .filter(Boolean);

  const primaryRule = rules[0] || TAJWEED_RULES.madd_tabee;

  return (
    <div
      className="fixed inset-0 z-50 overflow-hidden"
      aria-labelledby="makhraj-drawer-title"
      role="dialog"
      aria-modal="true"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-obsidian-900/80 backdrop-blur-sm transition-opacity duration-300"
        onClick={closeMakhrajInspection}
        aria-hidden="true"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <aside
          className="w-screen max-w-md bg-obsidian-900 border-l border-slate-800/80 text-sand-50 shadow-2xl flex flex-col justify-between"
          dir="ltr"
        >
          {/* Top Bar with 8-fold lattice accent */}
          <div className="p-6 border-b border-slate-800/60 relative">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[11px] font-ceremonial uppercase tracking-widest text-gold-antique">
                  Phonetics & Makhraj
                </span>
                <h2 id="makhraj-drawer-title" className="text-lg font-sans font-medium text-sand-100">
                  Word Analysis
                </h2>
              </div>

              <button
                type="button"
                onClick={closeMakhrajInspection}
                className="p-2 text-sand-400 hover:text-sand-100 hover:bg-slate-mineral border border-slate-800 transition-colors focus:outline-none focus:ring-1 focus:ring-gold-antique"
                aria-label="Close phonetics drawer"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          {/* Drawer Body: Scrollable Articulation Details */}
          <div className="flex-1 overflow-y-auto p-6 space-y-8 scrollbar-thin">
            {/* Primary Word Banner */}
            <div className="py-6 px-4 bg-slate-mineral/40 border border-slate-800/60 text-center">
              <div
                dir="rtl"
                lang="ar"
                className="font-uthmani text-5xl text-sand-50 mb-3"
              >
                {word.arabic}
              </div>

              <div className="flex items-center justify-center gap-3 text-xs">
                {word.transliteration && (
                  <span className="italic text-sand-300 font-sans">
                    {word.transliteration}
                  </span>
                )}
                <span className="text-slate-700">•</span>
                <span className="text-sand-100 font-medium font-sans">
                  "{word.translation}"
                </span>
              </div>

              {word.root && (
                <div className="mt-4 pt-3 border-t border-slate-800/40 inline-flex items-center gap-2">
                  <span className="text-[10px] uppercase tracking-wider text-gold-muted font-ceremonial">
                    Triliteral Root:
                  </span>
                  <span
                    dir="rtl"
                    lang="ar"
                    className="font-uthmani text-base text-gold-antique px-2 py-0.5 bg-obsidian-800 border border-slate-800"
                  >
                    {word.root}
                  </span>
                </div>
              )}
            </div>

            {/* Applicable Tajweed Rules */}
            <div className="space-y-6">
              <h3 className="text-xs font-ceremonial uppercase tracking-wider text-gold-antique pb-2 border-b border-slate-800/60">
                Active Tajweed Rules
              </h3>

              {rules.map((rule) => {
                const areaInfo = AREA_LABELS[rule.makhraj.area];

                return (
                  <div key={rule.id} className="space-y-4">
                    {/* Rule Header */}
                    <div className="flex items-baseline justify-between">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: rule.inkColor }}
                        />
                        <span className="font-sans font-medium text-sand-100 text-sm">
                          {rule.nameEnglish}
                        </span>
                      </div>
                      <span
                        dir="rtl"
                        lang="ar"
                        className="font-uthmani text-base text-gold-antique"
                      >
                        {rule.nameArabic}
                      </span>
                    </div>

                    <p className="text-xs font-sans text-sand-300 leading-relaxed">
                      {rule.description}
                    </p>

                    {/* Mechanical Execution */}
                    <div className="p-3 bg-slate-mineral/30 border border-slate-800/50 space-y-1">
                      <span className="text-[10px] uppercase tracking-wider font-ceremonial text-gold-muted block">
                        Vocal Mechanics (Tariqah)
                      </span>
                      <p className="text-xs font-sans text-sand-200 leading-relaxed">
                        {rule.mechanics}
                      </p>
                    </div>

                    {/* Makhraj & Anatomical Point */}
                    <div className="p-4 bg-obsidian-800/80 border border-slate-800 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] uppercase tracking-wider font-ceremonial text-gold-antique">
                          Articulation Point (Makhraj)
                        </span>
                        <span
                          dir="rtl"
                          lang="ar"
                          className="font-uthmani text-sm text-sand-200"
                        >
                          {rule.makhraj.locationArabic}
                        </span>
                      </div>

                      <div className="text-xs font-sans font-medium text-sand-100">
                        {areaInfo.en}
                      </div>

                      <p className="text-xs font-sans text-sand-400 leading-relaxed">
                        {rule.makhraj.anatomicalDescription}
                      </p>

                      <div className="flex items-center gap-2 pt-2 border-t border-slate-800/60">
                        <span className="text-[10px] text-gold-muted uppercase font-ceremonial">
                          Associated Letters:
                        </span>
                        <div className="flex gap-1.5" dir="rtl">
                          {rule.makhraj.associatedLetters.map((letter, i) => (
                            <span
                              key={i}
                              className="font-uthmani text-sm px-2 py-0.5 bg-slate-mineral text-sand-50 border border-slate-800"
                            >
                              {letter}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Sifat al-Huroof (Characteristics) */}
                    {rule.sifat.length > 0 && (
                      <div className="space-y-2">
                        <span className="text-[10px] uppercase tracking-wider font-ceremonial text-gold-muted block">
                          Phonetic Characteristics (Sifat)
                        </span>
                        <div className="space-y-2">
                          {rule.sifat.map((sifah, idx) => (
                            <div
                              key={idx}
                              className="p-2.5 bg-slate-mineral/20 border border-slate-800/40 text-xs font-sans"
                            >
                              <div className="flex justify-between items-baseline mb-1">
                                <span className="text-sand-100 font-medium">
                                  {sifah.nameEnglish}
                                </span>
                                <span
                                  dir="rtl"
                                  lang="ar"
                                  className="font-uthmani text-gold-antique text-sm"
                                >
                                  {sifah.nameArabic}
                                </span>
                              </div>
                              <p className="text-sand-400 text-[11px] leading-relaxed">
                                {sifah.description}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Footer Close */}
          <div className="p-4 border-t border-slate-800/60 bg-obsidian-900">
            <button
              type="button"
              onClick={closeMakhrajInspection}
              className="w-full py-2.5 text-xs font-sans uppercase tracking-wider font-medium bg-slate-mineral text-sand-100 border border-slate-800 hover:border-gold-antique hover:text-gold-antique transition-all focus:outline-none focus:ring-1 focus:ring-gold-antique"
            >
              Return to Mushaf
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};
