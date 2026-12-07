'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Languages, Mic, MicOff, Moon, Plus, X } from 'lucide-react';
import { MadaniMushafPageReader } from '../mushaf/MushafPage';
import { getJuzForMadaniPage } from '../../lib/study/khatmahPlanner';
import {
  stepTarawihAutoFollow,
  useTarawihStore,
  type TarawihRakaatTarget,
} from '../../lib/study/tarawihTracker';
import { getQuranIndex } from '../../lib/quran/quranIndex';
import { fetchAyahTafsirAndTranslation } from '../../lib/api/tafsirService';
import {
  createVocalFocusChain,
  getFocusedVocalStream,
  type VocalFocusChain,
} from '../../lib/audio/micStreamManager';
import { downsampleMonoPCM } from '../../lib/audio/pitchEngine';
import {
  getTilawaInstance,
  TilawaPcmBatcher,
  type TilawaSessionHandle,
} from '../../lib/audio/tilawaEngine';
import { unlockAudioSync, unlockWebAudio } from '../../lib/audio/iosUnlock';

export interface TarawihModeViewProps {
  onExit: () => void;
}

export function TarawihModeView({ onExit }: TarawihModeViewProps) {
  const {
    activeNight,
    rakaatTarget,
    currentRakaah,
    lastStoppedLocation,
    setActiveNight,
    setRakaatTarget,
    stepRakaat,
    recordNightProgress,
    setLastStoppedLocation,
  } = useTarawihStore();

  const [isListening, setIsListening] = useState(false);
  const [showTranslation, setShowTranslation] = useState(true);
  const [liveTranslation, setLiveTranslation] = useState<string>('');
  const [pageNumber, setPageNumber] = useState<number>(lastStoppedLocation.page || 1);
  const [currentSurah, setCurrentSurah] = useState<number>(lastStoppedLocation.surah || 1);
  const [currentAyah, setCurrentAyah] = useState<number>(lastStoppedLocation.ayah || 1);

  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const chainRef = useRef<VocalFocusChain | null>(null);
  const procRef = useRef<ScriptProcessorNode | null>(null);
  const sessionRef = useRef<TilawaSessionHandle | null>(null);
  const batcherRef = useRef<TilawaPcmBatcher>(new TilawaPcmBatcher(2048));
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);
  const locRef = useRef({ surah: currentSurah, ayah: currentAyah, page: pageNumber });
  locRef.current = { surah: currentSurah, ayah: currentAyah, page: pageNumber };

  useEffect(() => {
    void getQuranIndex().catch(() => {});
  }, []);

  useEffect(() => {
    if (!showTranslation) return;
    let cancelled = false;
    void fetchAyahTafsirAndTranslation(currentSurah, currentAyah).then((res) => {
      if (!cancelled) setLiveTranslation(res.translationText);
    });
    return () => {
      cancelled = true;
    };
  }, [currentSurah, currentAyah, showTranslation]);

  const releaseWakeLock = useCallback(() => {
    if (wakeLockRef.current) {
      void wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
    }
  }, []);

  const stopListening = useCallback(() => {
    setIsListening(false);
    releaseWakeLock();

    if (procRef.current) {
      try {
        procRef.current.onaudioprocess = null;
        procRef.current.disconnect();
      } catch {
        // ignore
      }
      procRef.current = null;
    }
    if (chainRef.current) {
      try {
        chainRef.current.outputNode.disconnect();
      } catch {
        // ignore
      }
      chainRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (ctxRef.current) {
      void ctxRef.current.close().catch(() => {});
      ctxRef.current = null;
    }
    if (sessionRef.current) {
      const sess = sessionRef.current;
      sessionRef.current = null;
      void sess
        .end()
        .catch(() => {})
        .finally(() => sess.dispose());
    }
  }, [releaseWakeLock]);

  useEffect(() => {
    return () => {
      stopListening();
    };
  }, [stopListening]);

  const handleToggleListening = async () => {
    if (isListening) {
      stopListening();
      return;
    }

    unlockAudioSync();
    batcherRef.current.reset();

    try {
      await unlockWebAudio();
      if (
        typeof navigator !== 'undefined' &&
        'wakeLock' in navigator &&
        typeof (navigator as unknown as { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request === 'function'
      ) {
        void (navigator as unknown as { wakeLock: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock
          .request('screen')
          .then((sentinel) => {
            wakeLockRef.current = sentinel;
          })
          .catch(() => {});
      }

      const [stream, tilawa] = await Promise.all([
        getFocusedVocalStream(),
        getTilawaInstance(),
      ]);

      const session = tilawa.startMemorization(
        { surah: currentSurah, fromAyah: currentAyah, toAyah: Math.min(286, currentAyah + 10) },
        { confirm: { after: 'next-word' }, minConfidence: 0.42 }
      );
      sessionRef.current = session;

      session.subscribe((ev: unknown) => {
        const eventObj = ev as { text?: string; transcript?: string };
        const transcript = eventObj.transcript || eventObj.text || '';
        if (!transcript) return;
        const follow = stepTarawihAutoFollow(
          transcript,
          locRef.current.surah,
          locRef.current.ayah
        );
        if (follow.matched) {
          setCurrentSurah(follow.surah);
          setCurrentAyah(follow.ayah);
          setPageNumber(follow.page);
          setLastStoppedLocation({
            surah: follow.surah,
            ayah: follow.ayah,
            page: follow.page,
          });
          recordNightProgress(
            activeNight,
            getJuzForMadaniPage(follow.page),
            follow.page
          );
        }
      });

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
      const chain = createVocalFocusChain(ctx, stream);
      const proc = ctx.createScriptProcessor(2048, 1, 1);

      proc.onaudioprocess = (ev) => {
        const input = ev.inputBuffer.getChannelData(0);
        const pcm16k = downsampleMonoPCM(input, ctx.sampleRate, 16000);
        batcherRef.current.push(pcm16k, (batch) => {
          if (sessionRef.current) {
            void sessionRef.current.pushAudio(batch, 16000).catch(() => {});
          }
        });
      };

      chain.outputNode.connect(proc);
      proc.connect(ctx.destination);

      streamRef.current = stream;
      ctxRef.current = ctx;
      chainRef.current = chain;
      procRef.current = proc;
      setIsListening(true);
    } catch {
      stopListening();
    }
  };

  const juz = getJuzForMadaniPage(pageNumber);

  return (
    <div
      dir="ltr"
      className="min-h-[calc(100dvh-2rem)] flex flex-col justify-between max-w-5xl mx-auto px-4 sm:px-8 py-4 space-y-4"
    >
      {/* Top Bar: Night 1-30, Raka'at Stepper, Juz Badge */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#236B4E]">
            <Moon className="w-4 h-4" />
            <span>Tarawih Mode</span>
          </span>

          <select
            aria-label="Select Ramadan Night"
            value={activeNight}
            onChange={(e) => setActiveNight(Number(e.target.value))}
            className="px-2 py-1 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)]"
          >
            {Array.from({ length: 30 }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                Night {n}
              </option>
            ))}
          </select>

          <select
            aria-label="Rakaat target"
            value={rakaatTarget}
            onChange={(e) => setRakaatTarget(Number(e.target.value) as TarawihRakaatTarget)}
            className="px-2 py-1 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]"
          >
            <option value={8}>8 Raka&apos;at</option>
            <option value={20}>20 Raka&apos;at</option>
          </select>

          <button
            type="button"
            onClick={() => stepRakaat(2)}
            className="px-2.5 py-1 rounded-full border border-[#B57C24]/50 bg-[#B57C24]/15 text-[#B57C24] inline-flex items-center gap-1 font-mono cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>2 Raka&apos;at ({currentRakaah}/{rakaatTarget})</span>
          </button>

          <span className="px-2.5 py-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] font-mono text-[var(--ink-secondary)]">
            Juz {juz}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowTranslation((p) => !p)}
            className="px-2.5 py-1.5 rounded-[4px] border border-[var(--border-hairline)] text-[var(--ink-secondary)] inline-flex items-center gap-1 cursor-pointer"
          >
            <Languages className="w-3.5 h-3.5" />
            <span>{showTranslation ? 'Hide Translation' : 'Toggle Translation'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleToggleListening()}
            className={`px-3 py-1.5 rounded-[4px] inline-flex items-center gap-1.5 font-medium cursor-pointer ${
              isListening
                ? 'bg-[#236B4E] text-[#FAF8F2]'
                : 'border border-[#236B4E] text-[#236B4E]'
            }`}
          >
            {isListening ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
            <span>{isListening ? 'Following Imam' : 'Follow Imam'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              stopListening();
              onExit();
            }}
            aria-label="Exit Tarawih mode"
            className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Center: Full-screen MushafPage (zero mistake alerts) */}
      <div className="flex-1">
        <MadaniMushafPageReader
          pageNumber={pageNumber}
          showTajweed={false}
          isReciting={false}
          onNavigatePageSilent={(pg) => {
            setPageNumber(pg);
            recordNightProgress(activeNight, getJuzForMadaniPage(pg), pg);
          }}
        />
      </div>

      {/* Bottom: Live Translation Ribbon */}
      {showTranslation && (
        <div className="p-3.5 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs space-y-1">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#B57C24]">
            Qiyam Live Meaning &middot; {currentSurah}:{currentAyah}
          </div>
          <p className="text-[var(--ink-primary)] leading-relaxed">
            {liveTranslation || 'Listening for Imam recitation to display live translation...'}
          </p>
        </div>
      )}
    </div>
  );
}
