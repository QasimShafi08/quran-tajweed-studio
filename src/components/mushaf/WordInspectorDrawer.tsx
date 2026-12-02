'use client';

// ============================================================================
// components/mushaf/WordInspectorDrawer.tsx — Slide-Over Word Inspector
// ============================================================================
// Bottom sheet on iPhone (<768px) and right archival drawer on desktop (>=768px)
// displaying Tab 1: Tajweed Mechanics & Audio and Tab 2: Root & Grammar.
// ============================================================================

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Play, Square, X } from 'lucide-react';
import { useQuranStore } from '@/store/quranStore';
import {
  detectWordTajweedRules,
  getExceptionsForAyah,
  matchWordTajweedException,
  TAJWEED_FAMILY_COLORS,
  type DetectedTajweedRule,
} from '@/lib/tajweedRules';
import {
  analyzeWordMorphologyOffline,
  lookupWordMorphology,
  type WordMorphologyAnalysis,
} from '@/lib/arabic/morphologyService';
import { classifyMuslimRnjEnding } from '@/data/quranicArabicCurriculum';
import { TAJWEED_SYLLABUS } from '@/data/tajweedSyllabus';
import { playAudioUrlSync, stopSharedAudio } from '@/lib/audio/iosUnlock';
import { getAyahAudioCandidateUrls } from '@/lib/audio/qariAudioResolver';
import { getRuleAudioExample } from '@/data/tajweedRuleAudioExamples';
import { cn } from '@/lib/utils';

function findWhyItHappensForRule(ruleKind?: string | null): string | null {
  if (!ruleKind) return null;
  for (const mod of TAJWEED_SYLLABUS) {
    for (const lesson of mod.lessons) {
      if (lesson.id.includes(ruleKind) || ruleKind.includes(lesson.id.split('-')[0])) {
        return lesson.whyItHappens ?? lesson.anatomicalCue;
      }
    }
  }
  return null;
}

export function WordInspectorDrawer() {
  const {
    wordInspectorPayload,
    closeWordInspector,
    currentAyahs,
    openMakhrajInspection,
  } = useQuranStore();

  const [activeTab, setActiveTab] = useState<'tajweed' | 'root'>('tajweed');
  const [selectedRule, setSelectedRule] = useState<DetectedTajweedRule | null>(null);
  const [morphology, setMorphology] = useState<WordMorphologyAnalysis | null>(null);
  const [isPlayingQari, setIsPlayingQari] = useState(false);
  const [playingRuleSample, setPlayingRuleSample] = useState<'rule' | 'contrast' | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const detectedRules = useMemo(() => {
    if (!wordInspectorPayload) return [];
    const ayahObj = currentAyahs.find(
      (a) => a.numberInSurah === wordInspectorPayload.ayahNumber
    );
    const words = ayahObj?.text?.trim().split(/\s+/) ?? [];
    const idx = wordInspectorPayload.wordIndex;
    return detectWordTajweedRules(
      wordInspectorPayload.arabicWord,
      idx,
      words[idx + 1],
      words[idx - 1],
      words.length > 0 ? idx === words.length - 1 : false,
      {
        surahNumber: wordInspectorPayload.surahNumber,
        ayahNumber: wordInspectorPayload.ayahNumber,
      }
    );
  }, [currentAyahs, wordInspectorPayload]);

  const hafsExceptions = useMemo(() => {
    if (!wordInspectorPayload) return [];
    const wordMatch = matchWordTajweedException(
      wordInspectorPayload.surahNumber,
      wordInspectorPayload.ayahNumber,
      wordInspectorPayload.arabicWord
    );
    if (wordMatch) return [wordMatch];
    return getExceptionsForAyah(
      wordInspectorPayload.surahNumber,
      wordInspectorPayload.ayahNumber
    );
  }, [wordInspectorPayload]);

  useEffect(() => {
    if (!wordInspectorPayload) return;
    const matchRule =
      detectedRules.find((r) => r.kind === wordInspectorPayload.initialRuleKind) ??
      detectedRules[0] ??
      null;
    setSelectedRule(matchRule);
    setActiveTab(detectedRules.length > 0 ? 'tajweed' : 'root');

    let active = true;
    setMorphology(analyzeWordMorphologyOffline(wordInspectorPayload.arabicWord));
    lookupWordMorphology(
      wordInspectorPayload.surahNumber,
      wordInspectorPayload.ayahNumber,
      wordInspectorPayload.wordIndex,
      wordInspectorPayload.arabicWord
    )
      .then((res) => {
        if (active) setMorphology(res);
      })
      .catch(() => {});

    return () => {
      active = false;
      audioRef.current?.pause();
      setIsPlayingQari(false);
    };
  }, [detectedRules, wordInspectorPayload]);

  if (!wordInspectorPayload) return null;

  const activeRule = selectedRule ?? detectedRules[0] ?? null;
  const accentColor = activeRule
    ? activeRule.colorHex ?? TAJWEED_FAMILY_COLORS[activeRule.family]
    : '#B57C24';
  const whyItHappens = findWhyItHappensForRule(activeRule?.kind);
  const rnjStatus = classifyMuslimRnjEnding(wordInspectorPayload.arabicWord);
  const displayMeaning =
    wordInspectorPayload.translation || morphology?.englishMeaning || 'Quranic word';

  const handleToggleQariAudio = () => {
    if (isPlayingQari) {
      stopSharedAudio();
      setIsPlayingQari(false);
      return;
    }
    const url = `https://everyayah.com/data/Husary_128kbps/${String(
      wordInspectorPayload.surahNumber
    ).padStart(3, '0')}${String(wordInspectorPayload.ayahNumber).padStart(3, '0')}.mp3`;
    setIsPlayingQari(true);
    audioRef.current = playAudioUrlSync(url, {
      onEnded: () => setIsPlayingQari(false),
      onError: () => setIsPlayingQari(false),
      onBlocked: () => setIsPlayingQari(false),
    });
  };

  return (
    <div
      dir="ltr"
      role="dialog"
      aria-modal="true"
      aria-label="Word Inspector Drawer"
      className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end"
    >
      <div
        className="fixed inset-0 bg-[#121110]/65"
        onClick={closeWordInspector}
        aria-hidden="true"
      />

      <aside className="relative z-10 w-full md:max-w-[360px] max-h-[84dvh] md:max-h-full md:h-full bg-[var(--bg-canvas)] border-t md:border-t-0 md:border-l border-[var(--border-hairline)] rounded-t-[6px] md:rounded-none flex flex-col text-[var(--ink-primary)] pb-[env(safe-area-inset-bottom)]">
        {/* Top Mobile Handle + Header */}
        <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] space-y-2.5">
          <div className="w-10 h-1 bg-[#DCD6C8] dark:bg-[#2B2824] mx-auto rounded-[1px] md:hidden" />
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span
                dir="rtl"
                lang="ar"
                className="font-quran text-3xl leading-normal text-[#181715] dark:text-[#EDE8DE]"
              >
                {wordInspectorPayload.arabicWord}
              </span>
              <div className="min-w-0">
                <div className="font-mono text-[10px] uppercase tracking-widest text-[#B57C24] tabular-nums">
                  Surah {wordInspectorPayload.surahNumber}:{wordInspectorPayload.ayahNumber} · Word{' '}
                  {wordInspectorPayload.wordIndex + 1}
                </div>
                <div className="text-xs font-medium truncate">{displayMeaning}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={closeWordInspector}
              aria-label="Close Word Inspector"
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px] cursor-pointer"
            >
              <X className="w-4 h-4 pointer-events-none" strokeWidth={1.5} />
            </button>
          </div>

          {/* Drawer Two-Tab Switch */}
          <div className="grid grid-cols-2 border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] overflow-hidden">
            <button
              type="button"
              onClick={() => setActiveTab('tajweed')}
              className={cn(
                'min-h-[40px] py-1.5 font-mono text-[11px] uppercase tracking-wider cursor-pointer transition-colors',
                activeTab === 'tajweed'
                  ? 'bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110]'
                  : 'bg-[#F6F3EC] dark:bg-[#121110] text-[#635E56] dark:text-[#968E82]'
              )}
            >
              Tajweed Mechanics ({detectedRules.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('root')}
              className={cn(
                'min-h-[40px] py-1.5 font-mono text-[11px] uppercase tracking-wider border-l border-[#DCD6C8] dark:border-[#2B2824] cursor-pointer transition-colors',
                activeTab === 'root'
                  ? 'bg-[#236B4E] text-[#F6F3EC]'
                  : 'bg-[#F6F3EC] dark:bg-[#121110] text-[#635E56] dark:text-[#968E82]'
              )}
            >
              Root &amp; Grammar
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {wordInspectorPayload.postTakeFinding && (
            <div className="p-3.5 bg-[#B57C24]/10 dark:bg-[#B57C24]/15 border border-[#B57C24]/60 rounded-[2px] space-y-1.5">
              <div className="font-mono text-[10px] uppercase tracking-widest text-[#B57C24]">
                Post-Take Harakah &amp; Makhraj Reading
              </div>
              <div className="text-xs font-medium text-[#A8382B] dark:text-[#F5B084]">
                {wordInspectorPayload.postTakeFinding.summaryLabel}
              </div>
              <div className="font-mono text-[10px] text-[#635E56] dark:text-[#968E82] tabular-nums">
                Expected: {wordInspectorPayload.postTakeFinding.expectedFeature} · Detected:{' '}
                {wordInspectorPayload.postTakeFinding.detectedFeature}
                {wordInspectorPayload.postTakeFinding.f1Hz !== null &&
                wordInspectorPayload.postTakeFinding.f2Hz !== null
                  ? ` · F1/F2 ${wordInspectorPayload.postTakeFinding.f1Hz}/${wordInspectorPayload.postTakeFinding.f2Hz} Hz`
                  : ''}
                {wordInspectorPayload.postTakeFinding.shaddahDurationMs !== null
                  ? ` · Shaddah ${wordInspectorPayload.postTakeFinding.shaddahDurationMs}ms`
                  : ''}
              </div>
              <p className="text-xs text-[#181715] dark:text-[#EDE8DE] leading-relaxed">
                {wordInspectorPayload.postTakeFinding.tip}
              </p>
            </div>
          )}

          {activeTab === 'tajweed' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleToggleQariAudio}
                  className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 border border-[#B57C24] bg-[#EFECE3] dark:bg-[#1A1816] font-mono text-xs uppercase tracking-wider rounded-[2px] cursor-pointer"
                >
                  {isPlayingQari ? (
                    <Square className="w-3.5 h-3.5 text-[#A8382B] fill-current" />
                  ) : (
                    <Play className="w-3.5 h-3.5 text-[#B57C24]" strokeWidth={1.5} />
                  )}
                  <span>{isPlayingQari ? 'Stop Al-Husary' : 'Hear Qari Recitation'}</span>
                </button>
                {wordInspectorPayload.wordObj && (
                  <button
                    type="button"
                    onClick={() => {
                      const w = wordInspectorPayload.wordObj;
                      closeWordInspector();
                      if (w) openMakhrajInspection(w);
                    }}
                    className="min-h-[44px] px-3 py-2 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] font-mono text-xs rounded-[2px] cursor-pointer hover:border-[#236B4E]"
                  >
                    Vocal Tract →
                  </button>
                )}
              </div>

              {activeRule ? (
                <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] p-4 rounded-[2px] space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#DCD6C8] dark:border-[#2B2824]">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 inline-block shrink-0"
                        style={{ backgroundColor: accentColor }}
                      />
                      <span className="text-sm font-semibold">{activeRule.nameEn}</span>
                    </div>
                    <span dir="rtl" lang="ar" className="font-quran text-lg text-[#B57C24]">
                      {activeRule.nameAr}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-[#635E56] dark:text-[#968E82] tabular-nums">
                    {activeRule.triggerLetter && (
                      <span>
                        Trigger Letter:{' '}
                        <span
                          dir="rtl"
                          lang="ar"
                          className="font-quran text-base text-[#181715] dark:text-[#EDE8DE]"
                        >
                          {activeRule.triggerLetter}
                        </span>
                      </span>
                    )}
                    <span>
                      Target:{' '}
                      <strong className="text-[#181715] dark:text-[#EDE8DE]">
                        {activeRule.beatsTarget ??
                          (activeRule.targetBeats
                            ? `${activeRule.targetBeats} beats`
                            : 'Clear release')}
                      </strong>
                    </span>
                  </div>

                  <p className="text-xs leading-relaxed text-[#181715] dark:text-[#EDE8DE]">
                    {activeRule.cue}
                  </p>

                  {whyItHappens && (
                    <div className="p-3 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px] space-y-1">
                      <span className="font-mono text-[10px] uppercase tracking-widest text-[#236B4E] block">
                        Anatomical Why It Happens
                      </span>
                      <p className="text-xs text-[#635E56] dark:text-[#968E82] leading-relaxed">
                        {whyItHappens}
                      </p>
                    </div>
                  )}

                  {detectedRules.length > 1 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {detectedRules.map((r) => (
                        <button
                          key={r.kind}
                          type="button"
                          onClick={() => setSelectedRule(r)}
                          className={cn(
                            'px-2 py-1 border font-mono text-[10px] uppercase rounded-[2px] cursor-pointer',
                            activeRule.kind === r.kind
                              ? 'border-[#181715] dark:border-[#EDE8DE] bg-[#F6F3EC] dark:bg-[#121110] font-semibold'
                              : 'border-[#DCD6C8] dark:border-[#2B2824] text-[#635E56] dark:text-[#968E82]'
                          )}
                        >
                          {r.nameEn}
                        </button>
                      ))}
                    </div>
                  )}

                  {activeRule && (() => {
                    const ex = getRuleAudioExample(
                      activeRule.kind,
                      wordInspectorPayload.surahNumber,
                      wordInspectorPayload.ayahNumber
                    );
                    const playExampleOrContrast = (mode: 'rule' | 'contrast') => {
                      if (playingRuleSample === mode) {
                        stopSharedAudio();
                        setPlayingRuleSample(null);
                        return;
                      }
                      setIsPlayingQari(false);
                      const target = mode === 'contrast' && ex.contrastAyah ? ex.contrastAyah : ex;
                      const urls = getAyahAudioCandidateUrls('Husary_128kbps', target.surah, target.ayah);
                      const total = Math.max(1, target.totalWordsInAyah);
                      setPlayingRuleSample(mode);
                      playAudioUrlSync(urls[0], {
                        fallbackUrls: urls.slice(1),
                        sliceRatio: {
                          startRatio: target.startWordIndex / total,
                          endRatio: Math.min(1, (target.endWordIndex + 1) / total),
                        },
                        onPlaying: () => setPlayingRuleSample(mode),
                        onEnded: () => setPlayingRuleSample(null),
                        onBlocked: () => setPlayingRuleSample(null),
                        onError: () => setPlayingRuleSample(null),
                      });
                    };

                    return (
                      <div className="pt-2 border-t border-[#DCD6C8] dark:border-[#2B2824] flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => playExampleOrContrast('rule')}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-[#236B4E] text-[#236B4E] font-mono text-[10px] uppercase tracking-wider rounded-[2px] hover:bg-[#236B4E]/10"
                        >
                          {playingRuleSample === 'rule' ? (
                            <Square className="w-3 h-3 fill-current" />
                          ) : (
                            <Play className="w-3 h-3 fill-current" />
                          )}
                          <span>Hear Rule Example ({ex.surah}:{ex.ayah})</span>
                        </button>

                        {ex.contrastAyah && (
                          <button
                            type="button"
                            onClick={() => playExampleOrContrast('contrast')}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-[#B57C24] text-[#B57C24] font-mono text-[10px] uppercase tracking-wider rounded-[2px] hover:bg-[#B57C24]/10"
                          >
                            {playingRuleSample === 'contrast' ? (
                              <Square className="w-3 h-3 fill-current" />
                            ) : (
                              <Play className="w-3 h-3 fill-current" />
                            )}
                            <span>{ex.contrastAyah.label}</span>
                          </button>
                        )}
                      </div>
                    );
                  })()}

                  <div className="pt-2 border-t border-[#DCD6C8] dark:border-[#2B2824] flex items-center justify-between">
                    <Link
                      href={`/tajweed-atlas#${activeRule.kind}`}
                      onClick={closeWordInspector}
                      className="font-mono text-xs text-[#236B4E] hover:underline"
                    >
                      Open in Tajweed Atlas →
                    </Link>
                    <Link
                      href={`/tajweed-test`}
                      onClick={closeWordInspector}
                      className="font-mono text-xs text-[#B57C24] hover:underline"
                    >
                      Test This Rule →
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="p-4 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] rounded-[2px] text-xs text-[#635E56] dark:text-[#968E82]">
                  No specialized Tajweed prolongation or nasal rule triggers on this word; maintain balanced light/heavy Makharij and exact short vowel timing.
                </div>
              )}

              {hafsExceptions.length > 0 && (
                <div className="space-y-2.5 pt-2">
                  <div className="font-mono text-[10px] uppercase tracking-widest text-[#B57C24]">
                    Hafs ’an ’Asim Exception
                  </div>
                  {hafsExceptions.map((exc) => (
                    <div
                      key={exc.id}
                      className="p-3.5 border border-[#B57C24]/50 bg-[#EFECE3] dark:bg-[#1A1816] rounded-[2px] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#181715] dark:text-[#EDE8DE]">
                          {exc.title}
                        </span>
                        <span dir="rtl" className="font-quran text-base text-[#B57C24]">
                          {exc.arabicTarget}
                        </span>
                      </div>
                      <div className="space-y-1 text-xs text-[#635E56] dark:text-[#968E82] leading-relaxed">
                        <p>
                          <strong className="text-[#181715] dark:text-[#EDE8DE]">Wasl (Joining):</strong>{' '}
                          {exc.waslBehavior}
                        </p>
                        <p>
                          <strong className="text-[#181715] dark:text-[#EDE8DE]">Waqf (Stopping):</strong>{' '}
                          {exc.waqfBehavior}
                        </p>
                      </div>
                      <p className="text-xs text-[#236B4E] leading-relaxed">
                        {exc.scholarlyExplanation}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {activeTab === 'root' && morphology && (
            <div className="space-y-4">
              {/* Meaning, Transliteration & Grammatical Status */}
              <div className="p-4 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] rounded-[2px] space-y-1.5">
                {wordInspectorPayload.transliteration && (
                  <div className="font-mono text-[11px] italic text-[#635E56] dark:text-[#968E82]">
                    {wordInspectorPayload.transliteration}
                  </div>
                )}
                <div className="text-base font-semibold">{displayMeaning}</div>
                <div className="font-mono text-[11px] text-[#236B4E]">
                  {morphology.grammarLabel} · Ending Cue: {rnjStatus.status} ({rnjStatus.number} · {rnjStatus.gender})
                </div>
              </div>

              {/* Clitic Segments */}
              {morphology.segments.length > 0 && (
                <div className="space-y-1.5">
                  <span className="font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82] block">
                    Prefix · Stem · Pronoun Segments
                  </span>
                  <div className="flex flex-wrap gap-2" dir="rtl">
                    {morphology.segments.map((seg, i) => (
                      <div
                        key={i}
                        className={cn(
                          'px-2.5 py-1.5 border rounded-[2px] text-center',
                          seg.role === 'stem'
                            ? 'border-[#236B4E] bg-[#236B4E]/10'
                            : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816]'
                        )}
                      >
                        <div lang="ar" className="font-quran text-lg leading-tight">
                          {seg.arabic}
                        </div>
                        <div dir="ltr" className="font-mono text-[10px] text-[#635E56] dark:text-[#968E82]">
                          {seg.gloss || seg.role}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Root Pill & Frequency */}
              {morphology.rootSpaced && (
                <div className="p-3.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] rounded-[2px] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-[10px] uppercase text-[#B57C24]">3-Letter Root</span>
                    <span dir="rtl" lang="ar" className="font-quran text-xl font-medium">
                      {morphology.rootSpaced}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {morphology.rootFrequency !== null && (
                      <span className="font-mono text-xs tabular-nums text-[#236B4E]">
                        {morphology.rootFrequency}× in Qur&apos;an
                      </span>
                    )}
                    {morphology.compactRoot && (
                      <Link
                        href={`/learn?tab=arabic&stage=3&roots=${encodeURIComponent(
                          morphology.compactRoot
                        )}`}
                        onClick={closeWordInspector}
                        className="px-2.5 py-1 bg-[#236B4E] text-[#F6F3EC] font-mono text-[10px] uppercase rounded-[2px]"
                      >
                        Drill Root →
                      </Link>
                    )}
                  </div>
                </div>
              )}

              {/* Sibling Ayah Examples */}
              {morphology.siblings.length > 0 && (
                <div className="space-y-1.5">
                  <span className="font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82] block">
                    Sibling Words From Same Root ({morphology.siblings.length})
                  </span>
                  <div className="divide-y divide-[#DCD6C8] dark:divide-[#2B2824] border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] rounded-[2px]">
                    {morphology.siblings.map((sib, idx) => (
                      <Link
                        key={idx}
                        href={`/surah/${sib.surah}?ayah=${sib.ayah}`}
                        onClick={closeWordInspector}
                        className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-[#F6F3EC] dark:hover:bg-[#121110]"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium truncate">{sib.meaning}</div>
                          <div className="font-mono text-[10px] text-[#635E56] dark:text-[#968E82] tabular-nums">
                            {sib.pattern} · Surah {sib.surah}:{sib.ayah}
                          </div>
                        </div>
                        <span dir="rtl" lang="ar" className="font-quran text-lg shrink-0 text-[#B57C24]">
                          {sib.arabic}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
