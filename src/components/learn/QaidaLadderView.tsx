'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Mic,
  Square,
  Volume2,
} from 'lucide-react';
import {
  getNextQaidaStage,
  getQaidaStageIndex,
  QAIDA_ALPHABET_29,
  QAIDA_BRIDGE_AYAHS,
  QAIDA_HARAKAT_CARDS,
  QAIDA_MINIMAL_PAIRS,
  QAIDA_STAGES,
  type MakhrajZone,
  type QaidaStageId,
} from '@/lib/learn/qaidaLadder';
import { playQariAyahSync, stopQariPlayback } from '@/lib/audio/qariPlaybackController';
import { getFocusedVocalStream } from '@/lib/audio/micStreamManager';
import { unlockAudioSync, formatMicErrorMessage } from '@/lib/audio/iosUnlock';
import { computeFrameRms, evaluateAdaptiveSilenceGate } from '@/lib/ui/mushafUxPolish';
import { ApplePencilCanvas } from '@/components/ipad/ApplePencilCanvas';
import { useAudioStore } from '@/store/audioStore';
import { cn } from '@/lib/utils';

const ZONE_LABELS: Record<MakhrajZone, string> = {
  throat: 'Throat',
  tongue: 'Tongue',
  lips: 'Lips',
  open: 'Open Tract',
};

function speakArabicPrompt(text: string): void {
  unlockAudioSync();
  if (typeof window === 'undefined') return;
  try {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'ar-SA';
      utter.rate = 0.78;
      window.speechSynthesis.speak(utter);
    }
  } catch {
    // ignore speech synthesis availability
  }
}

export function QaidaLadderView() {
  const activeReciter = useAudioStore((s) => s.activeReciter);
  const [stage, setStage] = useState<QaidaStageId>('alphabet');
  const [zoneFilter, setZoneFilter] = useState<'all' | MakhrajZone>('all');
  const [selectedId, setSelectedId] = useState<string>(QAIDA_ALPHABET_29[0].id);

  const [practicingMic, setPracticingMic] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [voiceDetected, setVoiceDetected] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const noiseFloorRef = useRef(0.003);

  const stopMicPractice = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (ctxRef.current && ctxRef.current.state !== 'closed') {
      ctxRef.current.close().catch(() => {});
    }
    ctxRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setPracticingMic(false);
    setMicLevel(0);
  }, []);

  useEffect(() => {
    return () => {
      stopMicPractice();
      stopQariPlayback();
    };
  }, [stopMicPractice]);

  const handleToggleMicPractice = async () => {
    setMicError(null);
    if (practicingMic) {
      stopMicPractice();
      return;
    }
    unlockAudioSync();
    setVoiceDetected(false);

    try {
      const stream = await getFocusedVocalStream();
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);

      const data = new Float32Array(analyser.fftSize);
      const loop = () => {
        analyser.getFloatTimeDomainData(data);
        const rms = computeFrameRms(data);
        const gate = evaluateAdaptiveSilenceGate(rms, noiseFloorRef.current);
        noiseFloorRef.current = gate.nextNoiseFloor;
        setMicLevel(gate.normalizedLevel);
        if (gate.isSpeech) {
          setVoiceDetected(true);
        }
        rafRef.current = requestAnimationFrame(loop);
      };

      streamRef.current = stream;
      ctxRef.current = ctx;
      setPracticingMic(true);
      rafRef.current = requestAnimationFrame(loop);
    } catch (err) {
      stopMicPractice();
      setMicError(formatMicErrorMessage(err));
    }
  };

  const stageMeta = QAIDA_STAGES[getQaidaStageIndex(stage)];
  const filteredAlphabet =
    zoneFilter === 'all'
      ? QAIDA_ALPHABET_29
      : QAIDA_ALPHABET_29.filter((l) => l.zone === zoneFilter);

  return (
    <div
      dir="ltr"
      className="min-h-[calc(100dvh-3rem)] max-w-4xl mx-auto px-4 sm:px-8 py-6 space-y-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
    >
      {/* Header */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[var(--ink-primary)]">
            Qaida &amp; Makharij Ladder
          </h1>
          <Link
            href="/"
            className="text-xs font-medium text-[#236B4E] hover:underline inline-flex items-center gap-1"
          >
            <span>Back to Mushaf</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <p className="text-xs sm:text-sm text-[var(--ink-secondary)]">
          Tap any letter or drill to hear it, practice aloud with your mic, and move forward at
          your own pace.
        </p>
      </div>

      {/* 4-Step Qaida Ladder Stepper */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {QAIDA_STAGES.map((s) => {
          const active = s.id === stage;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setStage(s.id);
                setVoiceDetected(false);
              }}
              className={cn(
                'p-3 rounded-[6px] border text-left transition-colors cursor-pointer space-y-1',
                active
                  ? 'border-[#236B4E] bg-[#236B4E]/10 text-[var(--ink-primary)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              )}
            >
              <div className="font-mono text-[10px] uppercase text-[#236B4E]">Step {s.step}</div>
              <div className="text-xs font-semibold leading-snug">{s.title}</div>
            </button>
          );
        })}
      </div>

      {/* Non-blocking Mic Practice Bar */}
      <div className="p-4 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[8px] flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="text-xs font-semibold text-[var(--ink-primary)]">{stageMeta.title}</div>
          <div className="text-xs text-[var(--ink-secondary)]">{stageMeta.subtitle}</div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleMicPractice}
            className={cn(
              'px-3.5 py-2 rounded-full text-xs font-medium inline-flex items-center gap-2 cursor-pointer transition-all',
              practicingMic
                ? 'bg-[#A8382B] text-[#FAF8F2]'
                : 'bg-[#236B4E] text-[#FAF8F2]'
            )}
          >
            {practicingMic ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            <span>{practicingMic ? 'Stop Mic' : 'Practice with Mic'}</span>
            {practicingMic && (
              <span
                aria-hidden="true"
                style={{ opacity: Math.max(0.25, micLevel) }}
                className="w-2 h-2 rounded-full bg-[#FAF8F2]"
              />
            )}
          </button>

          {voiceDetected && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#236B4E]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Voice heard</span>
            </span>
          )}
        </div>
      </div>

      {micError && <p className="text-xs text-[#A8382B]">{micError}</p>}

      {/* Stage 1: 29 Arabic Letters & Makharij */}
      {stage === 'alphabet' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'throat', 'tongue', 'lips', 'open'] as const).map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => setZoneFilter(z)}
                className={cn(
                  'px-3 py-1 rounded-full text-xs border cursor-pointer',
                  zoneFilter === z
                    ? 'border-[#236B4E] bg-[#236B4E]/15 text-[#236B4E] font-medium'
                    : 'border-[var(--border-hairline)] text-[var(--ink-secondary)]'
                )}
              >
                {z === 'all' ? 'All 29 Letters' : ZONE_LABELS[z]}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
            {filteredAlphabet.map((letter) => {
              const selected = selectedId === letter.id;
              return (
                <button
                  key={letter.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(letter.id);
                    speakArabicPrompt(letter.arabic);
                  }}
                  className={cn(
                    'p-4 rounded-[8px] border text-center space-y-2 transition-colors cursor-pointer',
                    selected
                      ? 'border-[#236B4E] bg-[#236B4E]/10'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[#236B4E]/60'
                  )}
                >
                  <div className="flex items-center justify-between text-[10px] text-[var(--ink-muted)]">
                    <span>{ZONE_LABELS[letter.zone]}</span>
                    <Volume2 className="w-3 h-3 text-[#236B4E]" />
                  </div>
                  <div className="font-quran text-4xl text-[var(--ink-primary)] py-1">
                    {letter.arabic}
                  </div>
                  <div className="text-xs font-semibold text-[var(--ink-primary)]">
                    {letter.name}
                  </div>
                  <div className="text-[11px] text-[var(--ink-secondary)] leading-snug">
                    {letter.articulationCue}
                  </div>
                  <div className="text-[10px] text-[var(--accent-brass)]">
                    {letter.mouthVisualCue}
                  </div>
                </button>
              );
            })}
          </div>

          <ApplePencilCanvas
            guideText={
              QAIDA_ALPHABET_29.find((l) => l.id === selectedId)?.arabic ?? 'أ'
            }
            height={190}
            title={`Arabic Letter Tracing Pad — ${
              QAIDA_ALPHABET_29.find((l) => l.id === selectedId)?.name ?? 'Alif'
            }`}
          />
        </div>
      )}

      {/* Stage 2: Harakat & Tanween */}
      {stage === 'harakat' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {QAIDA_HARAKAT_CARDS.map((card) => (
            <div
              key={card.id}
              className="p-5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[8px] space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[var(--ink-primary)]">{card.title}</h3>
                <button
                  type="button"
                  onClick={() => speakArabicPrompt(card.quranicCombo)}
                  className="px-2.5 py-1 rounded-full border border-[#236B4E]/40 text-xs text-[#236B4E] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Hear</span>
                </button>
              </div>
              <div
                dir="rtl"
                lang="ar"
                className="flex items-center justify-between p-3 rounded-[6px] bg-[var(--bg-canvas)]"
              >
                <span className="font-quran text-3xl text-[var(--ink-primary)]">
                  {card.exampleArabic}
                </span>
                <span className="font-quran text-3xl text-[#236B4E]">{card.quranicCombo}</span>
              </div>
              <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                {card.explanation} ({card.quranRef})
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Stage 3: Minimal-Pair Drills */}
      {stage === 'minimal-pairs' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {QAIDA_MINIMAL_PAIRS.map((pair) => (
            <div
              key={pair.id}
              className="p-5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[8px] space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="font-quran text-2xl font-semibold text-[var(--ink-primary)]">
                  {pair.pairLabel}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => speakArabicPrompt(pair.quranicExampleLight)}
                    className="px-2.5 py-1 rounded-full border border-[var(--border-hairline)] text-xs inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Volume2 className="w-3 h-3" />
                    <span>{pair.lightOrSoft}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => speakArabicPrompt(pair.quranicExampleHeavy)}
                    className="px-2.5 py-1 rounded-full border border-[#236B4E] text-xs text-[#236B4E] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Volume2 className="w-3 h-3" />
                    <span>{pair.heavyOrDeep}</span>
                  </button>
                </div>
              </div>

              <div
                dir="rtl"
                lang="ar"
                className="flex items-center justify-around p-3 rounded-[6px] bg-[var(--bg-canvas)] font-quran text-3xl"
              >
                <span>{pair.quranicExampleLight}</span>
                <span className="text-[var(--ink-muted)] text-lg">vs</span>
                <span className="text-[#236B4E]">{pair.quranicExampleHeavy}</span>
              </div>

              <p className="text-xs text-[var(--ink-secondary)]">{pair.earCue}</p>
              <p className="text-[11px] text-[var(--accent-brass)]">{pair.tongueCue}</p>
            </div>
          ))}
        </div>
      )}

      {/* Stage 4: First Quranic Words & Short Ayahs */}
      {stage === 'first-ayahs' && (
        <div className="space-y-4">
          {QAIDA_BRIDGE_AYAHS.map((item) => (
            <div
              key={item.id}
              className="p-5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[8px] space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[var(--ink-primary)]">{item.title}</h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      unlockAudioSync();
                      stopQariPlayback();
                      playQariAyahSync({
                        reciterIdOrSlug: activeReciter.id,
                        surah: item.surah,
                        ayah: item.ayah,
                      });
                    }}
                    className="px-3 py-1.5 rounded-full border border-[#236B4E] text-xs font-medium text-[#236B4E] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Listen to Qari</span>
                  </button>
                  <Link
                    href={`/?surah=${item.surah}&ayah=${item.ayah}`}
                    className="px-3 py-1.5 rounded-full bg-[#236B4E] text-[#FAF8F2] text-xs font-medium inline-flex items-center gap-1"
                  >
                    <span>Practice in Simple Mode</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
              <div
                dir="rtl"
                lang="ar"
                className="font-quran text-3xl text-right text-[var(--ink-primary)] py-2"
              >
                {item.arabic}
              </div>
              <p className="text-xs text-[var(--ink-secondary)]">{item.note}</p>
            </div>
          ))}
        </div>
      )}

      {/* Always-Unlocked Step Navigation (Next / Skip) */}
      <div className="flex items-center justify-between pt-2 border-t border-[var(--border-hairline)]">
        <button
          type="button"
          onClick={() => setStage(getNextQaidaStage(stage, -1))}
          disabled={stage === 'alphabet'}
          className="px-4 py-2 rounded-full border border-[var(--border-hairline)] text-xs font-medium text-[var(--ink-secondary)] inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>Previous Step</span>
        </button>

        {stage !== 'first-ayahs' ? (
          <button
            type="button"
            onClick={() => setStage(getNextQaidaStage(stage, 1))}
            className="px-5 py-2 rounded-full bg-[#236B4E] text-[#FAF8F2] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>Next / Skip Step</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <Link
            href="/"
            className="px-5 py-2 rounded-full bg-[#236B4E] text-[#FAF8F2] text-xs font-medium inline-flex items-center gap-1.5"
          >
            <span>Start Reciting in Simple Mode</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        )}
      </div>
    </div>
  );
}
