'use client';

import React, { useCallback, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Mic, Play, Radio, Square } from 'lucide-react';
import { MaqamTeacherStudio } from '@/components/voice/MaqamTeacherStudio';
import {
  analyzeLiveMaqamFrame,
  detectMaqamFromCentsContour,
  type MaqamDetectionFrame,
} from '@/lib/audio/maqamDetector';
import { getFocusedVocalStream, createVocalFocusChain } from '@/lib/audio/micStreamManager';
import { downsampleMonoPCM, fetchAndExtractRefPitch } from '@/lib/audio/pitchEngine';
import { getAyahAudioCandidateUrls } from '@/lib/audio/qariAudioResolver';
import { useAudioStore } from '@/store/audioStore';
import { cn } from '@/lib/utils';

export default function MaqamPage() {
  const activeReciter = useAudioStore((s) => s.activeReciter);
  const [liveFrame, setLiveFrame] = useState<MaqamDetectionFrame | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [isDetectingRef, setIsDetectingRef] = useState(false);
  const [refSurah, setRefSurah] = useState(1);
  const [refAyah, setRefAyah] = useState(1);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const procRef = useRef<ScriptProcessorNode | null>(null);
  const pcmBufferRef = useRef<number[]>([]);

  const stopLiveDetector = useCallback(() => {
    procRef.current?.disconnect();
    procRef.current = null;
    if (ctxRef.current && ctxRef.current.state !== 'closed') {
      ctxRef.current.close().catch(() => {});
      ctxRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setIsListening(false);
  }, []);

  const toggleLiveDetector = async () => {
    setErrorMsg(null);
    if (isListening) {
      stopLiveDetector();
      return;
    }
    try {
      const stream = await getFocusedVocalStream();
      streamRef.current = stream;
      const ctx = new AudioContext();
      if (ctx.state === 'suspended') await ctx.resume();
      ctxRef.current = ctx;
      const chain = createVocalFocusChain(ctx, stream);
      pcmBufferRef.current = [];

      const proc = ctx.createScriptProcessor(2048, 1, 1);
      proc.onaudioprocess = (ev) => {
        const raw = ev.inputBuffer.getChannelData(0);
        const pcm16k = downsampleMonoPCM(raw, ctx.sampleRate, 16000);
        for (let i = 0; i < pcm16k.length; i++) pcmBufferRef.current.push(pcm16k[i]);
        if (pcmBufferRef.current.length > 16000 * 3) {
          pcmBufferRef.current = pcmBufferRef.current.slice(-16000 * 3);
        }
        if (pcmBufferRef.current.length >= 6400) {
          const frame = analyzeLiveMaqamFrame(new Float32Array(pcmBufferRef.current), 16000);
          if (frame.confidence > 0) setLiveFrame(frame);
        }
      };
      chain.outputNode.connect(proc);
      proc.connect(ctx.destination);
      procRef.current = proc;
      setIsListening(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start Maqam mic detector');
    }
  };

  const handleDetectFromQari = async () => {
    setErrorMsg(null);
    setIsDetectingRef(true);
    try {
      const urls = getAyahAudioCandidateUrls(activeReciter.id, refSurah, refAyah);
      const { contour } = await fetchAndExtractRefPitch(urls[0], urls[1]);
      const tonic = contour.tonicHz > 0 ? contour.tonicHz : 146.83;
      const cents = contour.frames
        .map((f) => f.f0Hz)
        .filter((hz): hz is number => hz !== null && hz > 55 && hz < 700)
        .map((hz) => 1200 * Math.log2(hz / tonic));
      setLiveFrame(detectMaqamFromCentsContour(cents, tonic));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to analyze Qari Maqam');
    } finally {
      setIsDetectingRef(false);
    }
  };

  return (
    <div dir="ltr" className="min-h-screen bg-[var(--bg-canvas)] text-[var(--ink-primary)] pb-24">
      <div className="max-w-5xl mx-auto px-4 sm:px-8 pt-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-widest text-[var(--accent-brass)]">
              24-TET Quarter-Tone Pitch &amp; Jins Classifier
            </div>
            <h1 className="font-serif text-2xl font-semibold">Live Maqam Detector &amp; Studio</h1>
          </div>
          <Link
            href="/training-ground?tab=maqam-teacher"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] font-mono text-[11px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Open in Training Ground</span>
          </Link>
        </div>

        {/* Live Maqam Identification Card & 24-TET Ribbon */}
        <section className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[6px] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="font-mono text-[10px] uppercase tracking-widest text-[#236B4E] flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5" />
                <span>Real-Time YIN Maqam Identification</span>
              </div>
              <div className="text-lg font-semibold">
                {liveFrame
                  ? `Detected: ${liveFrame.primaryMaqam} · ${liveFrame.confidence}% Confidence · Tonic: ${liveFrame.tonicNoteName} (${liveFrame.detectedTonicHz} Hz)`
                  : 'Press Live Mic or Detect From Qari Reference'}
              </div>
              {liveFrame && (
                <div className="font-mono text-[11px] text-[var(--ink-secondary)]">
                  {liveFrame.activeJins} · Runner-Up: {liveFrame.runnerUpMaqam}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={toggleLiveDetector}
                className={cn(
                  'px-4 py-2 min-h-[40px] rounded-[4px] font-mono text-xs inline-flex items-center gap-1.5 cursor-pointer',
                  isListening
                    ? 'bg-[#A8382B] text-[#FAF8F2]'
                    : 'bg-[#236B4E] text-[#FAF8F2]'
                )}
              >
                {isListening ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                <span>{isListening ? 'Stop Mic' : 'Live Mic Detector'}</span>
              </button>

              <div className="flex items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] px-2 py-1 font-mono text-xs">
                <input
                  type="number"
                  min={1}
                  max={114}
                  value={refSurah}
                  onChange={(e) => setRefSurah(Math.max(1, Math.min(114, Number(e.target.value) || 1)))}
                  className="w-12 bg-transparent text-center"
                  aria-label="Surah number"
                />
                <span>:</span>
                <input
                  type="number"
                  min={1}
                  max={286}
                  value={refAyah}
                  onChange={(e) => setRefAyah(Math.max(1, Number(e.target.value) || 1))}
                  className="w-12 bg-transparent text-center"
                  aria-label="Ayah number"
                />
                <button
                  type="button"
                  onClick={handleDetectFromQari}
                  disabled={isDetectingRef}
                  className="px-2.5 py-1 bg-[#B57C24] text-[#FAF8F2] rounded-[2px] text-[10px] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Play className="w-3 h-3" />
                  <span>{isDetectingRef ? 'Analyzing...' : 'Detect From Qari Reference'}</span>
                </button>
              </div>
            </div>
          </div>

          {errorMsg && <p className="font-mono text-xs text-[#A8382B]">{errorMsg}</p>}

          {/* 24-TET Quarter-Tone Scale Ribbon */}
          <div className="space-y-1.5">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
              24-TET Quarter-Tone Scale Bins (0¢ – 1150¢)
            </div>
            <div className="grid grid-cols-12 sm:grid-cols-24 gap-1">
              {Array.from({ length: 24 }, (_, bin) => {
                const active = liveFrame?.active24TetBins.includes(bin) ?? false;
                return (
                  <div
                    key={bin}
                    title={`${bin * 50}¢`}
                    className={cn(
                      'h-8 border rounded-[2px] flex items-center justify-center font-mono text-[9px] tabular-nums transition-colors',
                      active
                        ? 'border-[#236B4E] bg-[#236B4E] text-[#FAF8F2] font-semibold'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-muted)]'
                    )}
                  >
                    {bin * 50}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <MaqamTeacherStudio />
      </div>
    </div>
  );
}
