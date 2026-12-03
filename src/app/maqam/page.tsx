'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Mic, Play, Radio, Square, Volume2 } from 'lucide-react';
import { MaqamTeacherStudio } from '@/components/voice/MaqamTeacherStudio';
import { MAQAM_CURRICULUM } from '@/data/maqamCurriculum';
import { fetchSurah } from '@/lib/api/quran';
import {
  analyzeLiveMaqamFrame,
  BISMILLAH_KEY_TEXT,
  detectMaqamFromCentsContour,
  MAQAM_TONIC_PRESETS,
  playBismillahMaqamKey,
  playMaqamAyahGuide,
  playMaqamJinsPreview,
  selectMaqamKeyPreservingAyah,
  type MaqamDetectionFrame,
  type MaqamAyahWordNote,
} from '@/lib/audio/maqamDetector';
import { getFocusedVocalStream, createVocalFocusChain } from '@/lib/audio/micStreamManager';
import { downsampleMonoPCM, fetchAndExtractRefPitch } from '@/lib/audio/pitchEngine';
import { getAyahAudioCandidateUrls } from '@/lib/audio/qariAudioResolver';
import {
  playQariAyahSync,
  stopQariPlayback,
  updateActiveQariMaqamWarp,
} from '@/lib/audio/qariPlaybackController';
import { useAudioStore } from '@/store/audioStore';
import type { MaqamType } from '@/types/quran';
import { cn } from '@/lib/utils';

export default function MaqamPage() {
  const activeReciter = useAudioStore((s) => s.activeReciter);
  const [selectedMaqamId, setSelectedMaqamId] = useState<MaqamType>('bayati');
  const [selectedSurah, setSelectedSurah] = useState(1);
  const [selectedAyah, setSelectedAyah] = useState(1);
  const [lockedAyahText, setLockedAyahText] = useState('بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ');
  const [tonicHz, setTonicHz] = useState<number>(146.83);
  const [liveFrame, setLiveFrame] = useState<MaqamDetectionFrame | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [isPlayingGuide, setIsPlayingGuide] = useState(false);
  const [autoPreviewJins, setAutoPreviewJins] = useState(true);
  const [warpQariEnabled, setWarpQariEnabled] = useState(true);
  const [bismillahKeyMode, setBismillahKeyMode] = useState(false);
  const [selectionMode, setSelectionMode] = useState<'locked' | 'showcase'>('locked');
  const [activeGuideStep, setActiveGuideStep] = useState<MaqamAyahWordNote | null>(null);
  const [isPlayingQariAyah, setIsPlayingQariAyah] = useState(false);
  const [isDetectingRef, setIsDetectingRef] = useState(false);
  const [refDetection, setRefDetection] = useState<MaqamDetectionFrame | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const procRef = useRef<ScriptProcessorNode | null>(null);
  const pcmBufferRef = useRef<number[]>([]);
  const guideHandleRef = useRef<{ stop: () => void } | null>(null);
  const previewHandleRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    let active = true;
    fetchSurah(selectedSurah)
      .then((res) => {
        if (!active) return;
        const found = res.ayahs.find((a) => a.numberInSurah === selectedAyah);
        if (found?.text) setLockedAyahText(found.text);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [selectedSurah, selectedAyah]);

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

  useEffect(() => {
    return () => {
      stopLiveDetector();
      guideHandleRef.current?.stop();
      previewHandleRef.current?.stop();
      stopQariPlayback();
    };
  }, [stopLiveDetector]);

  useEffect(() => {
    updateActiveQariMaqamWarp({
      enabled: warpQariEnabled,
      targetMaqamId: selectedMaqamId,
      targetTonicHz: tonicHz,
      sourceTonicHz: refDetection?.detectedTonicHz ?? 146.83,
    });
  }, [warpQariEnabled, selectedMaqamId, tonicHz, refDetection?.detectedTonicHz]);

  const handleSetSelectionMode = (mode: 'locked' | 'showcase') => {
    setSelectionMode(mode);
    if (mode === 'showcase') {
      const curriculum = MAQAM_CURRICULUM.find((m) => m.id === selectedMaqamId);
      if (curriculum) {
        setSelectedSurah(curriculum.anchorSurah);
        setSelectedAyah(curriculum.anchorAyah);
      }
    }
  };

  const startBismillahKeyGuide = useCallback(
    (maqamId: MaqamType) => {
      guideHandleRef.current?.stop();
      previewHandleRef.current?.stop();
      setIsPlayingGuide(true);
      setActiveGuideStep(null);
      guideHandleRef.current = playBismillahMaqamKey({
        maqamId,
        tonicHz,
        onWordStep: (step) => setActiveGuideStep(step),
        onEnded: () => {
          setIsPlayingGuide(false);
          setActiveGuideStep(null);
          guideHandleRef.current = null;
        },
      });
    },
    [tonicHz]
  );

  const handleToggleBismillahKey = () => {
    const next = !bismillahKeyMode;
    setBismillahKeyMode(next);
    if (next) {
      setSelectedSurah(1);
      setSelectedAyah(1);
      setLockedAyahText(BISMILLAH_KEY_TEXT);
      startBismillahKeyGuide(selectedMaqamId);
    }
  };

  const handleSelectMaqamKey = (nextId: MaqamType) => {
    if (bismillahKeyMode) {
      setSelectedMaqamId(nextId);
      setSelectedSurah(1);
      setSelectedAyah(1);
      setLockedAyahText(BISMILLAH_KEY_TEXT);
      startBismillahKeyGuide(nextId);
      return;
    }
    if (selectionMode === 'showcase') {
      setSelectedMaqamId(nextId);
      const curriculum = MAQAM_CURRICULUM.find((m) => m.id === nextId);
      if (curriculum) {
        setSelectedSurah(curriculum.anchorSurah);
        setSelectedAyah(curriculum.anchorAyah);
      }
    } else {
      // Keep selectedSurah & selectedAyah locked across all 8 Maqamat
      const next = selectMaqamKeyPreservingAyah(nextId, { selectedSurah, selectedAyah });
      setSelectedMaqamId(next.maqamId);
      setSelectedSurah(next.selectedSurah);
      setSelectedAyah(next.selectedAyah);
    }
    if (autoPreviewJins && !isPlayingGuide) {
      previewHandleRef.current?.stop();
      previewHandleRef.current = playMaqamJinsPreview(nextId, tonicHz, () => {
        previewHandleRef.current = null;
      });
    }
  };

  const handlePlayGuide = () => {
    if (isPlayingGuide) {
      guideHandleRef.current?.stop();
      guideHandleRef.current = null;
      setIsPlayingGuide(false);
      setActiveGuideStep(null);
      return;
    }
    if (bismillahKeyMode) {
      startBismillahKeyGuide(selectedMaqamId);
      return;
    }
    previewHandleRef.current?.stop();
    const wordCount = lockedAyahText.trim().split(/\s+/).filter(Boolean).length || 4;
    setIsPlayingGuide(true);
    setActiveGuideStep(null);
    guideHandleRef.current = playMaqamAyahGuide({
      maqamId: selectedMaqamId,
      tonicHz,
      wordCount,
      onWordStep: (step) => setActiveGuideStep(step),
      onEnded: () => {
        setIsPlayingGuide(false);
        setActiveGuideStep(null);
        guideHandleRef.current = null;
      },
    });
  };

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

  const handlePlayAndDetectQariAyah = async () => {
    setErrorMsg(null);
    if (isPlayingQariAyah) {
      stopQariPlayback();
      setIsPlayingQariAyah(false);
      return;
    }
    setIsPlayingQariAyah(true);
    playQariAyahSync({
      reciterIdOrSlug: activeReciter.id,
      surah: selectedSurah,
      ayah: selectedAyah,
      maqamWarp: {
        enabled: warpQariEnabled,
        targetMaqamId: selectedMaqamId,
        targetTonicHz: tonicHz,
        sourceTonicHz: refDetection?.detectedTonicHz ?? 146.83,
      },
      onEnded: () => setIsPlayingQariAyah(false),
      onError: (msg) => {
        setIsPlayingQariAyah(false);
        setErrorMsg(msg);
      },
      onBlocked: () => setIsPlayingQariAyah(false),
    });

    setIsDetectingRef(true);
    try {
      const urls = getAyahAudioCandidateUrls(activeReciter.id, selectedSurah, selectedAyah);
      const { contour } = await fetchAndExtractRefPitch(urls[0], urls[1]);
      const tonic = contour.tonicHz > 0 ? contour.tonicHz : tonicHz;
      const cents = contour.frames
        .map((f) => f.f0Hz)
        .filter((hz): hz is number => hz !== null && hz > 55 && hz < 700)
        .map((hz) => 1200 * Math.log2(hz / tonic));
      const detected = detectMaqamFromCentsContour(cents, tonic);
      setLiveFrame(detected);
      setRefDetection(detected);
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
              Locked Ayah Side-by-Side Practice &middot; 24-TET Jins Guide
            </div>
            <h1 className="font-serif text-2xl font-semibold">Live Maqam Detector &amp; Studio</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Maqam Ayah Selection Mode"
              className="inline-flex items-center p-0.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] font-mono text-[10px]"
            >
              <button
                type="button"
                onClick={() => handleSetSelectionMode('locked')}
                className={cn(
                  'px-2.5 py-1 rounded-[3px] transition-colors cursor-pointer',
                  selectionMode === 'locked'
                    ? 'bg-[#236B4E] text-[#FAF8F2] font-semibold'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                )}
              >
                Locked Ayah Mode
              </button>
              <button
                type="button"
                onClick={() => handleSetSelectionMode('showcase')}
                className={cn(
                  'px-2.5 py-1 rounded-[3px] transition-colors cursor-pointer',
                  selectionMode === 'showcase'
                    ? 'bg-[#B57C24] text-[#FAF8F2] font-semibold'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                )}
              >
                Qari Showcase Mode
              </button>
            </div>
            <Link
              href="/training-ground?tab=maqam-teacher"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] font-mono text-[11px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Open in Training Ground</span>
            </Link>
          </div>
        </div>

        {/* Locked Ayah + 8 Maqam Key Selector */}
        <section className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[6px] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
              <span className="text-[10px] uppercase tracking-wider text-[#236B4E] font-semibold">
                Locked Ayah:
              </span>
              <input
                type="number"
                min={1}
                max={114}
                disabled={bismillahKeyMode}
                value={selectedSurah}
                onChange={(e) =>
                  setSelectedSurah(Math.max(1, Math.min(114, Number(e.target.value) || 1)))
                }
                className="w-14 px-2 py-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[3px] text-center disabled:opacity-60"
                aria-label="Locked Surah"
              />
              <span>:</span>
              <input
                type="number"
                min={1}
                max={286}
                disabled={bismillahKeyMode}
                value={selectedAyah}
                onChange={(e) =>
                  setSelectedAyah(Math.max(1, Math.min(286, Number(e.target.value) || 1)))
                }
                className="w-14 px-2 py-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[3px] text-center disabled:opacity-60"
                aria-label="Locked Ayah"
              />
              <button
                type="button"
                onClick={handleToggleBismillahKey}
                className={cn(
                  'ml-1 px-2.5 py-1 border rounded-[3px] font-mono text-[10px] inline-flex items-center gap-1.5 transition-colors cursor-pointer',
                  bismillahKeyMode
                    ? 'border-[#B57C24] bg-[#B57C24] text-[#FAF8F2] font-semibold'
                    : 'border-[#B57C24]/50 bg-[#B57C24]/10 text-[#B57C24] hover:bg-[#B57C24]/20'
                )}
                title="Lock 1:1 Bismillah and play each of the 8 Maqamat over the exact same 4 words"
              >
                <span>Bismillah Key</span>
                <span dir="rtl" className="font-arabic text-xs">
                  (بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ)
                </span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
              <span className="text-[var(--ink-muted)] mr-1">Tonic (Qarar):</span>
              {MAQAM_TONIC_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setTonicHz(p.hz)}
                  className={cn(
                    'px-2 py-1 border rounded-[2px] cursor-pointer',
                    Math.abs(tonicHz - p.hz) < 1
                      ? 'border-[#236B4E] bg-[#236B4E] text-[#FAF8F2]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
                  )}
                >
                  {p.label}
                </button>
              ))}
              {liveFrame && (
                <button
                  type="button"
                  onClick={() => setTonicHz(liveFrame.detectedTonicHz)}
                  className="px-2 py-1 border border-[#B57C24] text-[#B57C24] rounded-[2px] cursor-pointer"
                >
                  Auto ({liveFrame.tonicNoteName})
                </button>
              )}
            </div>
          </div>

          <div dir="rtl" lang="ar" className="flex flex-wrap justify-end gap-x-3 gap-y-2">
            {lockedAyahText
              .trim()
              .split(/\s+/)
              .filter(Boolean)
              .map((w, idx) => {
                const isWordActive = activeGuideStep?.wordIndex === idx;
                return (
                  <span
                    key={idx}
                    className={cn(
                      'inline-flex flex-col items-center px-1.5 py-0.5 rounded-[3px] transition-colors',
                      isWordActive
                        ? 'bg-[#B57C24]/20 border-b-2 border-[#B57C24] text-[#B57C24]'
                        : ''
                    )}
                  >
                    <span className="font-quran text-2xl sm:text-3xl leading-[2]">{w}</span>
                    {isWordActive && activeGuideStep && (
                      <span dir="ltr" className="font-mono text-[9px] text-[#B57C24] font-semibold">
                        {activeGuideStep.degreeLabel} ({activeGuideStep.cents}¢)
                      </span>
                    )}
                  </span>
                );
              })}
          </div>

          {/* 8 Maqam Keys (Switching Keys Keeps Surah & Ayah Locked) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {MAQAM_CURRICULUM.map((m) => {
              const active = selectedMaqamId === m.id;
              return (
                <div
                  key={m.id}
                  className={cn(
                    'p-2.5 border rounded-[4px] space-y-1.5 transition-colors',
                    active
                      ? 'border-[#236B4E] bg-[#236B4E]/10'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
                  )}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectMaqamKey(m.id)}
                    className="w-full text-left cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold">{m.name}</span>
                      <span dir="rtl" className="font-arabic text-sm text-[var(--accent-brass)]">
                        {m.arabicName}
                      </span>
                    </div>
                    <div className="font-mono text-[10px] text-[var(--ink-muted)] truncate">
                      {m.jinsName}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMaqamId(m.id);
                      setSelectedSurah(m.anchorSurah);
                      setSelectedAyah(m.anchorAyah);
                    }}
                    className="font-mono text-[9px] text-[#B57C24] hover:underline cursor-pointer"
                  >
                    Jump to Showcase {m.anchorSurah}:{m.anchorAyah} &rarr;
                  </button>
                </div>
              );
            })}
          </div>

          {/* Cadence Guide + Qari Playback + Live Mic Controls */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={handlePlayGuide}
              className={cn(
                'px-3.5 py-2 min-h-[40px] rounded-[4px] font-mono text-xs inline-flex items-center gap-1.5 cursor-pointer',
                isPlayingGuide
                  ? 'bg-[#B57C24] text-[#FAF8F2]'
                  : 'border border-[#B57C24] bg-[#B57C24]/15 text-[#B57C24] font-semibold'
              )}
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>
                {isPlayingGuide
                  ? 'Stop Maqam Guide'
                  : `Hear ${MAQAM_CURRICULUM.find((m) => m.id === selectedMaqamId)?.name ?? 'Maqam'} Guide on This Ayah`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setAutoPreviewJins((v) => !v)}
              className={cn(
                'px-2.5 py-2 min-h-[40px] rounded-[4px] border font-mono text-[10px] uppercase tracking-wider cursor-pointer',
                autoPreviewJins
                  ? 'border-[#B57C24]/60 bg-[#B57C24]/10 text-[#B57C24]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-muted)]'
              )}
            >
              Auto-Preview Jins on Maqam Click: {autoPreviewJins ? 'ON' : 'OFF'}
            </button>

            <button
              type="button"
              onClick={handlePlayAndDetectQariAyah}
              disabled={isDetectingRef}
              className={cn(
                'px-3.5 py-2 min-h-[40px] rounded-[4px] font-mono text-xs inline-flex items-center gap-1.5 cursor-pointer',
                isPlayingQariAyah
                  ? 'bg-[#A8382B] text-[#FAF8F2]'
                  : 'border border-[#236B4E] text-[#236B4E] bg-[var(--bg-canvas)]'
              )}
            >
              <Play className="w-3.5 h-3.5" />
              <span>
                {isPlayingQariAyah
                  ? 'Stop Qari MP3'
                  : isDetectingRef
                  ? 'Detecting Qari Maqam...'
                  : 'Play Qari MP3'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setWarpQariEnabled((v) => !v)}
              className={cn(
                'px-3 py-2 min-h-[40px] rounded-[4px] border font-mono text-[10px] uppercase tracking-wider cursor-pointer',
                warpQariEnabled
                  ? 'border-[#236B4E] bg-[#236B4E]/15 text-[#236B4E] font-semibold'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]'
              )}
              title="Real-time Web Audio AudioWorklet pitch-warper shifting Qari MP3 into the selected 24-TET Maqam"
            >
              {warpQariEnabled
                ? `Warp Qari to ${MAQAM_CURRICULUM.find((m) => m.id === selectedMaqamId)?.name ?? 'Maqam'}: ON`
                : 'Original Recording'}
            </button>

            {refDetection && (
              <span className="px-2 py-1 border border-[#236B4E]/40 bg-[#236B4E]/10 text-[#236B4E] rounded-[3px] font-mono text-[10px]">
                Qari Track: {refDetection.primaryMaqam} ({refDetection.confidence}%)
              </span>
            )}

            <button
              type="button"
              onClick={toggleLiveDetector}
              className={cn(
                'px-3.5 py-2 min-h-[40px] rounded-[4px] font-mono text-xs inline-flex items-center gap-1.5 cursor-pointer',
                isListening ? 'bg-[#A8382B] text-[#FAF8F2]' : 'bg-[#236B4E] text-[#FAF8F2]'
              )}
            >
              {isListening ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              <span>{isListening ? 'Stop Mic' : 'Live Mic Detector'}</span>
            </button>
          </div>
        </section>

        {/* Live Maqam Identification Card & 24-TET Ribbon */}
        <section className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[6px] p-5 space-y-4">
          <div className="space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-widest text-[#236B4E] flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5" />
              <span>Real-Time YIN Maqam Identification</span>
            </div>
            <div className="text-lg font-semibold">
              {liveFrame
                ? `Detected: ${liveFrame.primaryMaqam} · ${liveFrame.confidence}% Confidence · Tonic: ${liveFrame.tonicNoteName} (${liveFrame.detectedTonicHz} Hz)`
                : 'Press Live Mic Detector or Play Qari Recording of This Ayah'}
            </div>
            {liveFrame && (
              <div className="font-mono text-[11px] text-[var(--ink-secondary)]">
                {liveFrame.activeJins} · Runner-Up: {liveFrame.runnerUpMaqam}
              </div>
            )}
          </div>

          {errorMsg && <p className="font-mono text-xs text-[#A8382B]">{errorMsg}</p>}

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

        <MaqamTeacherStudio
          selectedMaqamId={selectedMaqamId}
          onSelectMaqamId={handleSelectMaqamKey}
          hideMaqamSelector
        />
      </div>
    </div>
  );
}
