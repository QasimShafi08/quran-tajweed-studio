'use client';

// ============================================================================
// components/learn/RecitationMechanicsStudio.tsx — 5 Foundational Mechanics
// Pedagogy: UNDERSTAND -> HEAR QARI -> SPEAK & VERIFY -> TEACH-BACK CHECK
// ============================================================================

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Play, Square, CheckCircle2, ArrowRight } from 'lucide-react';
import {
  RECITATION_MECHANICS_PILLARS,
  type RecitationMechanicPillar,
} from '@/data/recitationMechanicsCurriculum';
import { getAyahAudioCandidateUrls } from '@/lib/audio/qariAudioResolver';
import { playAudioUrlSync, stopSharedAudio } from '@/lib/audio/iosUnlock';
import { cn } from '@/lib/utils';

const MECHANICS_STORAGE_KEY = 'quranlab_recitation_mechanics_v1';

export function RecitationMechanicsStudio() {
  const [selectedId, setSelectedId] = useState<string>(RECITATION_MECHANICS_PILLARS[0].id);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [selectedChoiceById, setSelectedChoiceById] = useState<Record<string, number>>({});
  const [masteredIds, setMasteredIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(MECHANICS_STORAGE_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) setMasteredIds(new Set(arr));
      }
    } catch {
      // ignore
    }
    return () => {
      stopSharedAudio();
    };
  }, []);

  const pillar: RecitationMechanicPillar =
    RECITATION_MECHANICS_PILLARS.find((p) => p.id === selectedId) ??
    RECITATION_MECHANICS_PILLARS[0];

  const handleToggleQariAudio = (p: RecitationMechanicPillar) => {
    setAudioError(null);
    if (playingId === p.id) {
      stopSharedAudio();
      setPlayingId(null);
      return;
    }
    const urls = getAyahAudioCandidateUrls(
      p.hearQari.qariSlug,
      p.hearQari.surah,
      p.hearQari.ayah
    );
    setPlayingId(p.id);
    playAudioUrlSync(urls[0], {
      fallbackUrls: urls.slice(1),
      onPlaying: () => setPlayingId(p.id),
      onEnded: () => setPlayingId(null),
      onBlocked: () => {
        setPlayingId(null);
        setAudioError('Playback blocked by browser autoplay policy—tap Hear Qari again.');
      },
      onError: () => {
        setPlayingId(null);
        setAudioError('Qari audio stream unavailable for this ayah.');
      },
    });
  };

  const handleSelectTeachBack = (p: RecitationMechanicPillar, choiceIdx: number) => {
    setSelectedChoiceById((prev) => ({ ...prev, [p.id]: choiceIdx }));
    if (choiceIdx === p.teachBackCheck.correctIndex) {
      setMasteredIds((prev) => {
        const next = new Set(prev);
        next.add(p.id);
        try {
          window.localStorage.setItem(MECHANICS_STORAGE_KEY, JSON.stringify(Array.from(next)));
        } catch {
          // ignore
        }
        return next;
      });
    }
  };

  const selectedChoice = selectedChoiceById[pillar.id];
  const isCorrect = selectedChoice === pillar.teachBackCheck.correctIndex;

  return (
    <div className="space-y-6" dir="ltr">
      {/* 5-Pillar Selector Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
        {RECITATION_MECHANICS_PILLARS.map((p) => {
          const active = p.id === pillar.id;
          const done = masteredIds.has(p.id);
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                stopSharedAudio();
                setPlayingId(null);
                setAudioError(null);
                setSelectedId(p.id);
              }}
              className={cn(
                'p-3 text-left border rounded-[4px] transition-colors space-y-1',
                active
                  ? 'border-[#236B4E] bg-[#236B4E]/10'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--accent-brass)]'
              )}
            >
              <div className="flex items-center justify-between gap-1 font-mono text-[10px] text-[var(--ink-secondary)]">
                <span>0{p.order}</span>
                {done && <CheckCircle2 className="w-3.5 h-3.5 text-[#236B4E]" />}
              </div>
              <div className="text-xs font-semibold leading-snug">{p.title}</div>
            </button>
          );
        })}
      </div>

      {/* 4-Stage Learning Card: UNDERSTAND -> HEAR QARI -> SPEAK & VERIFY -> TEACH-BACK CHECK */}
      <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] divide-y divide-[var(--border-hairline)]">
        <div className="p-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-widest text-[var(--accent-brass)]">
              Pillar 0{pillar.order} · Core Recitation Mechanics
            </div>
            <h2 className="font-serif text-xl font-semibold mt-0.5">{pillar.title}</h2>
            <p className="text-xs text-[var(--ink-secondary)] mt-1">{pillar.summary}</p>
          </div>
          <span dir="rtl" className="font-arabic text-lg text-[#236B4E]">
            {pillar.arabicTitle}
          </span>
        </div>

        {/* 1. UNDERSTAND */}
        <div className="p-5 space-y-2">
          <div className="font-mono text-[10px] uppercase tracking-widest text-[#236B4E]">
            01 · Understand
          </div>
          <p className="text-xs text-[var(--ink-primary)] leading-relaxed">
            {pillar.understand.principle}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            <div className="p-3 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px]">
              <div className="font-mono text-[10px] uppercase text-[#B57C24] mb-1">
                Common Pitfall
              </div>
              <p className="text-xs text-[var(--ink-secondary)]">{pillar.understand.commonPitfall}</p>
            </div>
            <div className="p-3 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px]">
              <div className="font-mono text-[10px] uppercase text-[#236B4E] mb-1">
                Articulatory Cue
              </div>
              <p className="text-xs text-[var(--ink-secondary)]">{pillar.understand.anatomicalCue}</p>
            </div>
          </div>
        </div>

        {/* 2. HEAR QARI */}
        <div className="p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-mono text-[10px] uppercase tracking-widest text-[#236B4E]">
              02 · Hear Qari ({pillar.hearQari.qariName} · {pillar.hearQari.surah}:{pillar.hearQari.ayah})
            </div>
            <button
              type="button"
              onClick={() => handleToggleQariAudio(pillar)}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] border rounded-[4px] font-mono text-[11px] font-medium',
                playingId === pillar.id
                  ? 'border-[#A8382B] bg-[#A8382B]/10 text-[#A8382B]'
                  : 'border-[#236B4E] bg-[#236B4E] text-[#FAF8F2]'
              )}
            >
              {playingId === pillar.id ? (
                <>
                  <Square className="w-3 h-3 fill-current" />
                  <span>Stop Audio</span>
                </>
              ) : (
                <>
                  <Play className="w-3 h-3 fill-current" />
                  <span>Hear Qari</span>
                </>
              )}
            </button>
          </div>

          <div className="p-4 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] space-y-1.5">
            <p dir="rtl" lang="ar" className="font-quran text-2xl leading-[2] text-right">
              {pillar.hearQari.arabicSnippet}
            </p>
            <p className="text-xs text-[var(--ink-secondary)]">{pillar.hearQari.translation}</p>
            <p className="text-xs text-[#236B4E]">{pillar.hearQari.listeningFocus}</p>
          </div>
          {audioError && <p className="text-xs text-[#A8382B]">{audioError}</p>}
        </div>

        {/* 3. SPEAK & VERIFY */}
        <div className="p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1 max-w-2xl">
            <div className="font-mono text-[10px] uppercase tracking-widest text-[#236B4E]">
              03 · Speak &amp; Verify
            </div>
            <p className="text-xs text-[var(--ink-primary)]">{pillar.speakAndVerify.prompt}</p>
            <p className="font-mono text-[11px] text-[var(--ink-secondary)]">
              Target: {pillar.speakAndVerify.targetCheck}
            </p>
          </div>
          <Link
            href={`/surah/${pillar.hearQari.surah}?ayah=${pillar.hearQari.ayah}&mode=recite`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[#236B4E] rounded-[4px] font-mono text-xs shrink-0"
          >
            <span>Open in Recitation Studio</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* 4. TEACH-BACK CHECK */}
        <div className="p-5 space-y-3">
          <div className="font-mono text-[10px] uppercase tracking-widest text-[#B57C24]">
            04 · Teach-Back Check
          </div>
          <p className="text-sm font-medium">{pillar.teachBackCheck.question}</p>
          <div className="space-y-2">
            {pillar.teachBackCheck.options.map((opt, idx) => {
              const picked = selectedChoice === idx;
              const right = idx === pillar.teachBackCheck.correctIndex;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSelectTeachBack(pillar, idx)}
                  className={cn(
                    'w-full text-left p-3 border rounded-[4px] text-xs transition-colors',
                    picked
                      ? right
                        ? 'border-[#236B4E] bg-[#236B4E]/10 text-[#181715] dark:text-[#EDE8DE]'
                        : 'border-[#A8382B] bg-[#A8382B]/10 text-[#A8382B]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-brass)]'
                  )}
                >
                  {opt}
                </button>
              );
            })}
          </div>
          {selectedChoice !== undefined && (
            <p className={cn('text-xs', isCorrect ? 'text-[#236B4E]' : 'text-[#A8382B]')}>
              {isCorrect
                ? `Verified: ${pillar.teachBackCheck.explanation}`
                : 'Not quite — review Step 01 above and select the accurate articulation rule.'}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
