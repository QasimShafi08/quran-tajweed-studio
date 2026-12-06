'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, Play, Square, Target } from 'lucide-react';
import {
  MAKHRAJ_MINIMAL_PAIR_DRILLS,
  publishLpcFrameTelemetryToDevConsole,
  type MakhrajLetterGroup,
  type MakhrajMinimalPairDrill,
} from '@/lib/tajweedRules';
import { getFocusedVocalStream, createVocalFocusChain, type VocalFocusChain } from '@/lib/audio/micStreamManager';
import { downsampleMonoPCM, extractLPCFormantsFromPCM } from '@/lib/audio/pitchEngine';
import { playQariAyahSync, stopQariPlayback } from '@/lib/audio/qariPlaybackController';
import { cn } from '@/lib/utils';

const ZONE_COORDS: Record<MakhrajLetterGroup, { cx: number; cy: number; label: string }> = {
  isti_la: { cx: 146, cy: 84, label: 'Back Tongue & Soft Palate (Isti‘la)' },
  halq: { cx: 174, cy: 132, label: 'Pharynx / Mid-Throat (Halq)' },
  lathawiyyah: { cx: 68, cy: 102, label: 'Interdental Tongue Tip (Lathawiyyah)' },
  alveolar_tap: { cx: 88, cy: 82, label: 'Alveolar Gum Ridge (Taraf al-Lisan)' },
  labial: { cx: 46, cy: 106, label: 'Lips & Nasal Passage (Shafawiyyah)' },
};

export const MakhrajTrainerPanel: React.FC = () => {
  const [selectedId, setSelectedId] = useState<string>(MAKHRAJ_MINIMAL_PAIR_DRILLS[0].id);
  const [isListening, setIsListening] = useState(false);
  const [bullseyePos, setBullseyePos] = useState<{ x: number; y: number }>({ x: 50, y: 50 });
  const [liveBarkReadout, setLiveBarkReadout] = useState<{
    z2MinusZ1: number;
    z3MinusZ2: number;
    classification: string;
  } | null>(null);
  const [micError, setMicError] = useState<string | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const chainRef = useRef<VocalFocusChain | null>(null);
  const procRef = useRef<ScriptProcessorNode | null>(null);

  const drill: MakhrajMinimalPairDrill =
    MAKHRAJ_MINIMAL_PAIR_DRILLS.find((d) => d.id === selectedId) ?? MAKHRAJ_MINIMAL_PAIR_DRILLS[0];
  const zone = ZONE_COORDS[drill.group];

  const stopBullseyeMic = useCallback(() => {
    procRef.current?.disconnect();
    procRef.current = null;
    chainRef.current?.disconnect();
    chainRef.current = null;
    if (ctxRef.current && ctxRef.current.state !== 'closed') {
      ctxRef.current.close().catch(() => {});
    }
    ctxRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setIsListening(false);
  }, []);

  useEffect(() => () => stopBullseyeMic(), [stopBullseyeMic]);

  useEffect(() => {
    stopQariPlayback();
  }, [selectedId]);

  const startBullseyeMic = async () => {
    setMicError(null);
    try {
      const stream = await getFocusedVocalStream();
      streamRef.current = stream;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') await ctx.resume();
      ctxRef.current = ctx;
      const chain = createVocalFocusChain(ctx, stream);
      chainRef.current = chain;
      const proc = ctx.createScriptProcessor(2048, 1, 1);
      procRef.current = proc;

      proc.onaudioprocess = (ev) => {
        const raw = ev.inputBuffer.getChannelData(0);
        const sig = chain.readSignalLevel();
        if (sig.rms < 0.01) return;
        const pcm16k = downsampleMonoPCM(raw, ctx.sampleRate, 16000);
        const formants = extractLPCFormantsFromPCM(pcm16k, 16000);
        if (!formants.f1MeanHz || !formants.f2MeanHz) return;

        const bark = publishLpcFrameTelemetryToDevConsole({
          f1Hz: formants.f1MeanHz,
          f2Hz: formants.f2MeanHz,
          arabicWord: drill.targetWord,
        });
        if (!bark) return;
        setLiveBarkReadout({
          z2MinusZ1: bark.z2MinusZ1,
          z3MinusZ2: bark.z3MinusZ2,
          classification: bark.classification,
        });

        // Map Bark Z2 - Z1 & Z3 - Z2 toward bullseye center (50, 50) when on_target
        const dx = Math.max(-42, Math.min(42, (bark.z2MinusZ1 - 3.9) * 18));
        const dy = Math.max(-42, Math.min(42, (bark.z3MinusZ2 - 2.6) * 18));
        setBullseyePos({ x: 50 + dx, y: 50 + dy });
      };

      chain.outputNode.connect(proc);
      proc.connect(ctx.destination);
      setIsListening(true);
    } catch (err) {
      setMicError(err instanceof Error ? err.message : 'Unable to start microphone');
      stopBullseyeMic();
    }
  };

  return (
    <section
      dir="ltr"
      className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] p-5 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-3">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-widest text-[#236B4E] block">
            Interactive Makhraj &amp; Minimal-Pair Trainer
          </span>
          <h2 className="text-lg font-semibold">
            Vocal-Tract Articulation &amp; Bark Formant Bullseye
          </h2>
        </div>

        <button
          type="button"
          onClick={isListening ? stopBullseyeMic : startBullseyeMic}
          className={cn(
            'min-h-[40px] px-3.5 py-2 rounded-[4px] font-mono text-xs inline-flex items-center gap-1.5 border cursor-pointer',
            isListening
              ? 'border-[#A8382B] bg-[#A8382B] text-[#FAF8F2]'
              : 'border-[#236B4E] bg-[#236B4E] text-[#FAF8F2]'
          )}
        >
          {isListening ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
          <span>{isListening ? 'Stop Bullseye Mic' : 'Start Live Bullseye Mic'}</span>
        </button>
      </div>

      {/* 9 Minimal-Pair Contrast Drills */}
      <div className="flex flex-wrap gap-1.5">
        {MAKHRAJ_MINIMAL_PAIR_DRILLS.map((d) => (
          <button
            key={d.id}
            type="button"
            onClick={() => setSelectedId(d.id)}
            className={cn(
              'px-2.5 py-1.5 rounded-[3px] border font-quran text-sm transition-colors cursor-pointer',
              selectedId === d.id
                ? 'border-[#236B4E] bg-[#236B4E]/15 text-[#236B4E] font-semibold'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]'
            )}
          >
            {d.title}
          </button>
        ))}
      </div>

      {micError && (
        <div className="p-2.5 border border-[#A8382B] bg-[#A8382B]/10 text-[#A8382B] font-mono text-xs rounded-[3px]">
          {micError}
        </div>
      )}

      {/* Contrast Pair Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="p-3.5 border border-[#236B4E]/50 bg-[#236B4E]/5 rounded-[3px] flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-[#236B4E]">
              <span>Target Letter ({drill.targetChar})</span>
              <span className="px-1.5 py-0.5 border border-[#236B4E]/40 bg-[#236B4E]/10 rounded-[2px]">
                Surah {drill.surah}:{drill.ayah}
              </span>
            </div>
            <div dir="rtl" lang="ar" className="font-quran text-2xl text-[var(--ink-primary)]">
              {drill.targetWord}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopQariPlayback();
              void playQariAyahSync({
                reciterIdOrSlug: 'Husary_128kbps',
                surah: drill.surah,
                ayah: drill.ayah,
              });
            }}
            className="px-2.5 py-1.5 border border-[#236B4E] text-[#236B4E] rounded-[3px] font-mono text-[11px] inline-flex items-center gap-1 cursor-pointer"
          >
            <Play className="w-3 h-3" />
            <span>Hear {drill.targetChar}</span>
          </button>
        </div>

        <div className="p-3.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[3px] flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-[var(--ink-secondary)]">
              <span>Contrast Letter ({drill.contrastChar})</span>
              <span className="px-1.5 py-0.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[2px]">
                Surah {drill.contrastSurah}:{drill.contrastAyah}
              </span>
            </div>
            <div dir="rtl" lang="ar" className="font-quran text-2xl text-[var(--ink-primary)]">
              {drill.contrastWord}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopQariPlayback();
              void playQariAyahSync({
                reciterIdOrSlug: 'Husary_128kbps',
                surah: drill.contrastSurah,
                ayah: drill.contrastAyah,
              });
            }}
            className="px-2.5 py-1.5 border border-[#B57C24] text-[#B57C24] rounded-[3px] font-mono text-[11px] inline-flex items-center gap-1 cursor-pointer"
          >
            <Play className="w-3 h-3" />
            <span>Hear {drill.contrastChar}</span>
          </button>
        </div>
      </div>

      {/* Sagittal Vocal-Tract SVG + Live Bullseye Meter */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[3px] space-y-2">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-secondary)]">
            Sagittal Vocal-Tract Map · {zone.label}
          </div>
          <svg
            viewBox="0 0 240 190"
            className="w-full h-44 stroke-[#635E56] dark:stroke-[#968E82] fill-none"
            aria-label="Sagittal vocal tract diagram"
          >
            {/* Outer profile: nose, lips, chin, throat */}
            <path
              d="M 48 45 Q 32 72 44 96 Q 36 108 46 118 Q 52 142 96 154 L 154 154 L 166 182"
              strokeWidth="2"
            />
            {/* Hard & soft palate + uvula */}
            <path d="M 52 92 Q 98 62 152 78 Q 164 84 166 100" strokeWidth="2" />
            {/* Pharyngeal back wall */}
            <path d="M 192 52 L 190 182" strokeWidth="2" strokeDasharray="3 3" />
            {/* Tongue body */}
            <path d="M 64 114 Q 108 92 148 106 Q 162 122 158 150" strokeWidth="2" />
            {/* Target Makhraj highlight */}
            <circle
              cx={zone.cx}
              cy={zone.cy}
              r="14"
              className="fill-[#236B4E]/20 stroke-[#236B4E]"
              strokeWidth="2"
            />
            <circle cx={zone.cx} cy={zone.cy} r="4" className="fill-[#236B4E] stroke-none" />
          </svg>
          <p className="text-xs text-[var(--ink-secondary)]">{drill.tip}</p>
        </div>

        <div className="p-4 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[3px] space-y-3 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-secondary)] flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5 text-[#236B4E]" />
              <span>Bark Formant Bullseye (Z₂−Z₁ vs Z₃−Z₂)</span>
            </span>
            {liveBarkReadout && (
              <span
                className={cn(
                  'px-2 py-0.5 rounded-[2px] font-mono text-[10px] uppercase',
                  liveBarkReadout.classification === 'on_target'
                    ? 'bg-[#236B4E]/15 text-[#236B4E]'
                    : 'bg-[#D97706]/15 text-[#B45309]'
                )}
              >
                {liveBarkReadout.classification.replace('_', ' ')}
              </span>
            )}
          </div>

          <div className="relative mx-auto w-44 h-44 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-elevated)] flex items-center justify-center">
            <div className="w-28 h-28 rounded-full border border-dashed border-[#B57C24]/50 flex items-center justify-center">
              <div className="w-12 h-12 rounded-full border-2 border-[#236B4E] bg-[#236B4E]/10" />
            </div>
            <div
              className="absolute w-3.5 h-3.5 rounded-full bg-[#A8382B] border-2 border-[#FAF8F2] transition-all duration-100 -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${bullseyePos.x}%`, top: `${bullseyePos.y}%` }}
            />
          </div>

          <div className="font-mono text-[10px] text-[var(--ink-muted)] flex items-center justify-between">
            <span>
              Z₂−Z₁: {liveBarkReadout ? `${liveBarkReadout.z2MinusZ1} Bark` : '—'}
            </span>
            <span>
              Z₃−Z₂: {liveBarkReadout ? `${liveBarkReadout.z3MinusZ2} Bark` : '—'}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
