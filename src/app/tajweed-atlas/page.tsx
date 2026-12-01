'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { TAJWEED_SYLLABUS } from '@/data/tajweedSyllabus';
import { cn } from '@/lib/utils';

const RULE_TO_MODULE_MAP: Record<string, string> = {
  ghunnah_mushaddadah: 'meem-sakinah-ghunnah',
  ikhfa_shafawi: 'meem-sakinah-ghunnah',
  idgham_mithlayn_saghir: 'meem-sakinah-ghunnah',
  izhar_shafawi: 'meem-sakinah-ghunnah',
  ikhfa_haqiqi: 'noon-sakinah-tanween',
  idgham_bi_ghunnah: 'noon-sakinah-tanween',
  idgham_bila_ghunnah: 'noon-sakinah-tanween',
  iqlab: 'noon-sakinah-tanween',
  izhar_halqi: 'noon-sakinah-tanween',
  idgham_relations: 'noon-sakinah-tanween',
  qalqalah_sughra: 'sifat-qalqalah',
  qalqalah_kubra: 'sifat-qalqalah',
  tafkheem_istila: 'makharij-tafkheem',
  alif_maddiyah: 'makharij-tafkheem',
  madd_tabii: 'madd-rules-counts',
  madd_wajib_muttasil: 'madd-rules-counts',
  madd_jaiz_munfasil: 'madd-rules-counts',
  madd_lazim_kalimi: 'madd-rules-counts',
  madd_lazim_harfi: 'madd-rules-counts',
  madd_arid_lissukun: 'madd-rules-counts',
  lam_jalalah: 'lam-ra-wasl-waqf',
  raa_ahkam: 'lam-ra-wasl-waqf',
  lam_shamsiyyah: 'lam-ra-wasl-waqf',
  lam_qamariyyah: 'lam-ra-wasl-waqf',
  lam_fiil_ism_harf: 'lam-ra-wasl-waqf',
  sakt_hafs: 'lam-ra-wasl-waqf',
  imalah_kubra: 'lam-ra-wasl-waqf',
  tashil: 'lam-ra-wasl-waqf',
  ishmam_rawm: 'lam-ra-wasl-waqf',
  naql_qasr_specials: 'lam-ra-wasl-waqf',
  istiadhah_basmalah: 'lam-ra-wasl-waqf',
  // Short aliases
  ghunnah: 'meem-sakinah-ghunnah',
  ikhfa: 'noon-sakinah-tanween',
  qalqalah: 'sifat-qalqalah',
  tafkheem: 'makharij-tafkheem',
  madd_farai: 'madd-rules-counts',
};

const ANCHOR_PILL_IDS = [
  'ghunnah',
  'ikhfa',
  'idgham_bi_ghunnah',
  'iqlab',
  'izhar_halqi',
  'qalqalah',
  'tafkheem',
  'madd_tabii',
  'madd_wajib_muttasil',
  'sakt_hafs',
] as const;

const MAKHRAJ_ZONES = [
  { id: 'al-jawf', label: 'Al-Jawf', desc: 'Oral-pharyngeal cavity (Madd vowels)', x: 140, y: 92 },
  { id: 'al-halq', label: 'Al-Halq', desc: 'Pharynx & glottis (ء هـ ع ح غ خ)', x: 175, y: 145 },
  { id: 'al-lisan', label: 'Al-Lisan', desc: 'Tongue dorsum, edge & tip', x: 112, y: 108 },
  { id: 'ash-shafatan', label: 'Ash-Shafatan', desc: 'Upper & lower lips (م ب و ف)', x: 52, y: 110 },
  { id: 'al-khayshum', label: 'Al-Khayshum', desc: 'Nasal passage (Ghunnah resonance)', x: 88, y: 62 },
];

export default function TajweedAtlasPage() {
  const [activeModuleId, setActiveModuleId] = useState<string>(TAJWEED_SYLLABUS[0].id);
  const [highlightedRule, setHighlightedRule] = useState<string | null>(null);

  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    if (TAJWEED_SYLLABUS.some((m) => m.id === hash)) {
      setActiveModuleId(hash);
      setHighlightedRule(null);
    } else if (RULE_TO_MODULE_MAP[hash]) {
      setActiveModuleId(RULE_TO_MODULE_MAP[hash]);
      setHighlightedRule(hash);
    }
  }, []);

  const activeModule =
    TAJWEED_SYLLABUS.find((m) => m.id === activeModuleId) ?? TAJWEED_SYLLABUS[0];

  return (
    <div
      dir="ltr"
      className="min-h-[100dvh] bg-[#F6F3EC] dark:bg-[#121110] text-[#181715] dark:text-[#EDE8DE]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Reference Manual Header */}
        <header className="pb-6 border-b border-[#DCD6C8] dark:border-[#2B2824] flex flex-wrap items-end justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] overflow-hidden">
              <Link
                href="/learn"
                className="px-3.5 py-1.5 text-xs font-medium bg-[#EFECE3] dark:bg-[#1A1816] text-[#635E56] dark:text-[#968E82] hover:text-[#181715] dark:hover:text-[#EDE8DE]"
              >
                Curriculum
              </Link>
              <Link
                href="/tajweed-atlas"
                className="px-3.5 py-1.5 text-xs font-medium border-l border-[#DCD6C8] dark:border-[#2B2824] bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110]"
              >
                Tajweed Atlas
              </Link>
              <Link
                href="/learn?tab=arabic"
                className="px-3.5 py-1.5 text-xs font-medium border-l border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] text-[#635E56] dark:text-[#968E82] hover:text-[#181715] dark:hover:text-[#EDE8DE]"
              >
                Quranic Arabic
              </Link>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-medium tracking-[-0.02em]">
              Tajweed Theory &amp; Makharij Atlas
            </h1>
            <p className="text-sm text-[#635E56] dark:text-[#968E82] leading-relaxed">
              Articulation schematics, intrinsic qualities, Noon/Meem rules, Madd proportions, and stopping signs.
            </p>
          </div>
          <div
            className="font-quran text-3xl sm:text-4xl leading-[2.35] text-[#B57C24]"
            dir="rtl"
            lang="ar"
          >
            أطلس التجويد
          </div>
        </header>

        {/* Rule Anchor Strip */}
        <nav aria-label="Rule Anchors" className="flex flex-wrap gap-1.5">
          {ANCHOR_PILL_IDS.map((ruleId) => {
            const modId = RULE_TO_MODULE_MAP[ruleId];
            return (
              <a
                key={ruleId}
                id={ruleId}
                href={`#${ruleId}`}
                onClick={() => {
                  setActiveModuleId(modId);
                  setHighlightedRule(ruleId);
                }}
                className={cn(
                  'px-2 py-0.5 border rounded-[2px] font-mono text-[10px] uppercase tracking-wider transition-colors',
                  highlightedRule === ruleId
                    ? 'border-[#236B4E] text-[#236B4E] bg-[#EFECE3] dark:bg-[#1A1816]'
                    : 'border-[#DCD6C8] dark:border-[#2B2824] text-[#635E56] dark:text-[#968E82] hover:text-[#181715] dark:hover:text-[#EDE8DE]'
                )}
              >
                #{ruleId}
              </a>
            );
          })}
        </nav>

        {/* Two-Column Reference Manual Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Sticky Index Rail */}
          <aside
            aria-label="Curriculum Modules"
            className="lg:col-span-4 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] divide-y divide-[#DCD6C8] dark:divide-[#2B2824] lg:sticky lg:top-16"
          >
            <div className="px-4 py-2.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
              <span>Index</span>
              <span className="tabular-nums text-[#B57C24]">
                {String(activeModule.number).padStart(2, '0')} /{' '}
                {String(TAJWEED_SYLLABUS.length).padStart(2, '0')}
              </span>
            </div>

            {TAJWEED_SYLLABUS.map((mod) => {
              const isActive = mod.id === activeModule.id;
              return (
                <button
                  key={mod.id}
                  id={mod.id}
                  type="button"
                  onClick={() => {
                    setActiveModuleId(mod.id);
                    setHighlightedRule(null);
                  }}
                  className={cn(
                    'w-full text-left px-4 py-3 transition-colors flex items-start gap-3 cursor-pointer border-l-2',
                    isActive
                      ? 'bg-[#F6F3EC] dark:bg-[#121110] border-l-[#236B4E]'
                      : 'bg-transparent border-l-transparent hover:bg-[#F6F3EC]/50 dark:hover:bg-[#121110]/50'
                  )}
                >
                  <span
                    className={cn(
                      'font-mono tabular-nums text-xs mt-0.5 shrink-0',
                      isActive ? 'text-[#236B4E]' : 'text-[#635E56] dark:text-[#968E82]'
                    )}
                  >
                    {String(mod.number).padStart(2, '0')}
                  </span>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="text-xs font-medium leading-snug">{mod.title}</div>
                    <div
                      className="font-quran text-base leading-relaxed text-[#B57C24] text-right"
                      dir="rtl"
                      lang="ar"
                    >
                      {mod.arabicTitle}
                    </div>
                  </div>
                </button>
              );
            })}

            {/* Minimal 1.5px Vocal-Tract / Makhraj Line Schematic */}
            <div className="p-4 bg-[#F6F3EC] dark:bg-[#121110] space-y-3">
              <div className="font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
                Vocal-Tract Schematic
              </div>
              <svg
                viewBox="0 0 240 190"
                className="w-full h-auto text-[#181715] dark:text-[#EDE8DE]"
                role="img"
                aria-label="Vocal tract Makhraj articulatory schematic"
              >
                {/* Cranial / Nasal Roof & Palate Profile */}
                <path
                  d="M45,86 Q72,46 135,54 Q188,62 194,115 L194,175"
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity="0.45"
                  strokeWidth="1.5"
                />
                {/* Hard & Soft Palate + Uvula */}
                <path
                  d="M52,102 Q105,78 150,92 Q165,98 166,112"
                  fill="none"
                  stroke="#B57C24"
                  strokeWidth="1.5"
                />
                {/* Tongue Body & Tip */}
                <path
                  d="M56,122 Q105,104 148,118 Q162,130 162,175"
                  fill="none"
                  stroke="#236B4E"
                  strokeWidth="1.5"
                />
                {/* Lips */}
                <path
                  d="M45,102 Q38,110 46,120"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
                {/* Zone Markers */}
                {MAKHRAJ_ZONES.map((z) => (
                  <g key={z.id}>
                    <circle cx={z.x} cy={z.y} r="3.2" fill="#B57C24" />
                    <text
                      x={z.x + 6}
                      y={z.y + 3}
                      fontSize="8"
                      fontFamily="monospace"
                      fill="currentColor"
                      opacity="0.8"
                    >
                      {z.label}
                    </text>
                  </g>
                ))}
              </svg>
              <div className="space-y-1 text-[10px] text-[#635E56] dark:text-[#968E82]">
                {MAKHRAJ_ZONES.map((z) => (
                  <div key={z.id} className="flex justify-between gap-2">
                    <span className="font-mono text-[#181715] dark:text-[#EDE8DE]">{z.label}</span>
                    <span className="truncate">{z.desc}</span>
                  </div>
                ))}
              </div>
            </div>
          </aside>

          {/* Editorial Main Pane */}
          <main className="lg:col-span-8 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] divide-y divide-[#DCD6C8] dark:divide-[#2B2824]">
            <div className="p-6 sm:p-8 space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-4">
                <div>
                  <span className="font-mono text-[10px] tabular-nums uppercase tracking-widest text-[#B57C24]">
                    Module {String(activeModule.number).padStart(2, '0')}
                  </span>
                  <h2 className="font-display text-2xl font-medium tracking-[-0.02em] mt-1">
                    {activeModule.title}
                  </h2>
                </div>
                <span
                  className="font-quran text-2xl sm:text-3xl leading-[2.35] text-[#B57C24]"
                  dir="rtl"
                  lang="ar"
                >
                  {activeModule.arabicTitle}
                </span>
              </div>
              <p className="text-sm text-[#635E56] dark:text-[#968E82] leading-relaxed">
                {activeModule.summary}
              </p>
            </div>

            {activeModule.lessons.map((lesson) => (
              <article key={lesson.id} className="p-6 sm:p-8 space-y-6">
                <div className="flex flex-wrap items-baseline justify-between gap-3 pb-3 border-b border-[#DCD6C8] dark:border-[#2B2824]">
                  <h3 className="font-display text-lg font-medium">{lesson.title}</h3>
                  <span
                    className="font-quran text-xl leading-[2.35] text-[#B57C24]"
                    dir="rtl"
                    lang="ar"
                  >
                    {lesson.arabicTitle}
                  </span>
                </div>

                <p className="text-sm leading-relaxed">{lesson.ruleExplanation}</p>

                <div className="p-4 bg-[#F6F3EC] dark:bg-[#121110] border-l-2 border-[#236B4E] border-y border-r border-y-[#DCD6C8] dark:border-y-[#2B2824] border-r-[#DCD6C8] dark:border-r-[#2B2824] space-y-1">
                  <div className="font-mono text-[10px] uppercase tracking-widest text-[#236B4E]">
                    Articulation &amp; Tongue Cue
                  </div>
                  <p className="text-xs leading-relaxed">{lesson.anatomicalCue}</p>
                </div>

                {lesson.tajweedFormerMapping && (
                  <div className="p-4 bg-[#F6F3EC] dark:bg-[#121110] border border-[#DCD6C8] dark:border-[#2B2824] space-y-1">
                    <div className="font-mono text-[10px] uppercase tracking-widest text-[#B57C24]">
                      Acoustic Calibration Mapping
                    </div>
                    <p className="text-xs text-[#635E56] dark:text-[#968E82] leading-relaxed">
                      {lesson.tajweedFormerMapping}
                    </p>
                  </div>
                )}

                {lesson.minimalPairs && lesson.minimalPairs.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
                      Minimal-Pair Contrasts
                    </div>
                    <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] divide-y divide-[#DCD6C8] dark:divide-[#2B2824]">
                      {lesson.minimalPairs.map((pair) => (
                        <div
                          key={`${pair.heavy}-${pair.light}`}
                          className="p-4 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center"
                        >
                          <div className="sm:col-span-4 flex items-center justify-around py-2 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816]">
                            <div className="text-center">
                              <div
                                className="font-quran text-3xl leading-[2.35] text-[#3B5278] dark:text-[#7A94BD]"
                                dir="rtl"
                                lang="ar"
                              >
                                {pair.heavy}
                              </div>
                              <div className="font-mono text-[10px] text-[#635E56] dark:text-[#968E82] -mt-2">
                                {pair.heavyName}
                              </div>
                            </div>
                            <span className="font-mono text-xs text-[#635E56] dark:text-[#968E82]">
                              /
                            </span>
                            <div className="text-center">
                              <div
                                className="font-quran text-3xl leading-[2.35] text-[#236B4E]"
                                dir="rtl"
                                lang="ar"
                              >
                                {pair.light}
                              </div>
                              <div className="font-mono text-[10px] text-[#635E56] dark:text-[#968E82] -mt-2">
                                {pair.lightName}
                              </div>
                            </div>
                          </div>
                          <p className="sm:col-span-8 text-xs text-[#635E56] dark:text-[#968E82] leading-relaxed">
                            {pair.contrastCue}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-2.5 pt-4 border-t border-[#DCD6C8] dark:border-[#2B2824]">
                  <div className="font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
                    Annotated Uthmani Examples
                  </div>
                  <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] divide-y divide-[#DCD6C8] dark:divide-[#2B2824]">
                    {lesson.examples.map((ex, idx) => (
                      <div key={`${ex.surah}-${ex.ayah}-${idx}`} className="p-5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <span className="font-mono text-xs tabular-nums text-[#B57C24]">
                            {ex.surahName} · {String(ex.surah).padStart(3, '0')}:
                            {String(ex.ayah).padStart(3, '0')}
                          </span>
                          <Link
                            href={`/surah/${ex.surah}?ayah=${ex.ayah}&studio=1`}
                            className="inline-flex items-center px-3 py-1.5 bg-[#236B4E] text-[#F6F3EC] text-xs font-medium rounded-[2px] hover:opacity-90"
                          >
                            Open in Studio →
                          </Link>
                        </div>
                        <p
                          className="font-quran text-2xl sm:text-3xl leading-[2.35] text-right py-1"
                          dir="rtl"
                          lang="ar"
                        >
                          {ex.arabic}
                        </p>
                        <p className="text-xs text-[#635E56] dark:text-[#968E82] leading-relaxed">
                          {ex.highlightNote}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </article>
            ))}
          </main>
        </div>
      </div>
    </div>
  );
}
