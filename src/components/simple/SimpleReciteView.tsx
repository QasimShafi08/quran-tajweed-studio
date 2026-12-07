'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Mic, Square, Volume2, ArrowRight, Sparkles, CheckCircle2, Eye, EyeOff, Flag } from 'lucide-react';
import { useUiMode } from '@/context/UiModeContext';
import { translateTechnicalTipToPlainEnglish } from '@/lib/ui/uiMode';
import { getSimpleWordBlurClass, isSimpleWordBlurred } from '@/lib/ui/simpleHideWords';
import { type SimpleReadinessSnapshot } from '@/lib/ui/simpleDiagnostics';
import { SimpleReadyCheck } from '@/components/simple/SimpleReadyCheck';
import { SimpleBugReportModal } from '@/components/simple/SimpleBugReportModal';
import { SimpleWelcomeCard } from '@/components/simple/SimpleWelcomeCard';
import { fetchSurah } from '@/lib/api/quran';
import { HIFZ_SURAH_CATALOG, resolveSurahMeta } from '@/lib/hifz/hifzReviewEngine';
import { playQariAyahSync, stopQariPlayback } from '@/lib/audio/qariPlaybackController';
import {
  getFocusedVocalStream,
  createVocalFocusChain,
  type VocalFocusChain,
} from '@/lib/audio/micStreamManager';
import { downsampleMonoPCM } from '@/lib/audio/pitchEngine';
import {
  getTilawaInstance,
  reverifyFullTakeAudio,
  TilawaPcmBatcher,
  type TilawaSessionHandle,
} from '@/lib/audio/tilawaEngine';
import {
  applyTilawaEvent,
  createInitialTilawaTrackingState,
  splitUthmaniAyahWords,
  type TilawaEventLike,
  type TilawaSessionTrackingState,
  type TilawaTrackedMistake,
} from '@/lib/audio/unifiedRecitationEvaluator';
import { unlockWebAudio, formatMicErrorMessage } from '@/lib/audio/iosUnlock';
import { useAudioStore } from '@/store/audioStore';
import { cn } from '@/lib/utils';

interface AyahItem {
  numberInSurah: number;
  text: string;
}

export function SimpleReciteView({
  initialSurah = 1,
  initialAyah = 1,
}: {
  initialSurah?: number;
  initialAyah?: number;
}) {
  const { uiMode, setUiMode } = useUiMode();
  const activeReciter = useAudioStore((s) => s.activeReciter);
  const currentSurah = useAudioStore((s) => s.currentSurah);
  const currentAyah = useAudioStore((s) => s.currentAyah);
  const setCurrentTrack = useAudioStore((s) => s.setCurrentTrack);

  const [surah, setSurah] = useState<number>(initialSurah || currentSurah || 1);
  const [fromAyah, setFromAyah] = useState<number>(initialAyah || currentAyah || 1);
  const [toAyah, setToAyah] = useState<number>(Math.min(7, (initialAyah || 1) + 2));
  const [ayahs, setAyahs] = useState<AyahItem[]>([]);
  const [loadingSurah, setLoadingSurah] = useState(false);

  const [isPlayingQari, setIsPlayingQari] = useState(false);
  const [isReciting, setIsReciting] = useState(false);
  const [isCheckingClip, setIsCheckingClip] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [trackingState, setTrackingState] = useState<TilawaSessionTrackingState>(
    createInitialTilawaTrackingState
  );
  const [activeMistake, setActiveMistake] = useState<TilawaTrackedMistake | null>(null);
  const [takeCompleteSuccess, setTakeCompleteSuccess] = useState(false);
  const [hideWords, setHideWords] = useState(false);
  const [peekedWordIndex, setPeekedWordIndex] = useState<number | null>(null);
  const [bugModalOpen, setBugModalOpen] = useState(false);
  const [readinessSnapshot, setReadinessSnapshot] = useState<SimpleReadinessSnapshot>({
    mic: 'ready',
    micDetail: 'Checking microphone...',
    tajweed: 'loading',
    tajweedDetail: 'Loading Tajweed AI...',
    wordTracker: 'loading',
    wordTrackerDetail: 'Loading word tracker...',
    cloudBoost: 'checking',
    cloudBoostDetail: 'Checking Cloud AI Boost...',
  });

  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const chainRef = useRef<VocalFocusChain | null>(null);
  const procRef = useRef<ScriptProcessorNode | null>(null);
  const tilawaSessionRef = useRef<TilawaSessionHandle | null>(null);
  const batcherRef = useRef<TilawaPcmBatcher>(new TilawaPcmBatcher(2048));
  const pcmChunksRef = useRef<Float32Array[]>([]);
  const trackingRef = useRef<TilawaSessionTrackingState>(createInitialTilawaTrackingState());
  const peekTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const surahMeta = useMemo(() => resolveSurahMeta(surah), [surah]);

  useEffect(() => {
    let active = true;
    setLoadingSurah(true);
    fetchSurah(surah)
      .then((res) => {
        if (!active) return;
        setAyahs(res.ayahs.map((a) => ({ numberInSurah: a.numberInSurah, text: a.text })));
      })
      .catch(() => {
        if (active) setAyahs([]);
      })
      .finally(() => {
        if (active) setLoadingSurah(false);
      });
    return () => {
      active = false;
    };
  }, [surah]);

  const visibleAyahs = useMemo(() => {
    const start = Math.max(1, Math.min(surahMeta.numberOfAyahs, fromAyah));
    const end = Math.max(start, Math.min(surahMeta.numberOfAyahs, toAyah));
    return ayahs.filter((a) => a.numberInSurah >= start && a.numberInSurah <= end);
  }, [ayahs, fromAyah, toAyah, surahMeta.numberOfAyahs]);

  const flattenedWords = useMemo(() => {
    const out: Array<{ ayah: number; wordIndexInAyah: number; globalIdx: number; text: string }> =
      [];
    let globalIdx = 0;
    for (const a of visibleAyahs) {
      const words = splitUthmaniAyahWords(surah, a.numberInSurah, a.text);
      words.forEach((w, idx) => {
        out.push({ ayah: a.numberInSurah, wordIndexInAyah: idx, globalIdx, text: w });
        globalIdx += 1;
      });
    }
    return out;
  }, [visibleAyahs, surah]);

  const stopAudioCleanup = useCallback(() => {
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
  }, []);

  const clearPeekTimer = useCallback(() => {
    if (peekTimerRef.current) {
      clearTimeout(peekTimerRef.current);
      peekTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearPeekTimer();
      stopAudioCleanup();
      stopQariPlayback();
    };
  }, [clearPeekTimer, stopAudioCleanup]);

  const handleToggleHideWords = () => {
    clearPeekTimer();
    setPeekedWordIndex(null);
    setHideWords((prev) => !prev);
  };

  const handlePeekStart = (wordIdx: number) => {
    clearPeekTimer();
    setPeekedWordIndex(wordIdx);
  };

  const handlePeekEnd = (wordIdx: number) => {
    clearPeekTimer();
    peekTimerRef.current = setTimeout(() => {
      setPeekedWordIndex((prev) => (prev === wordIdx ? null : prev));
      peekTimerRef.current = null;
    }, 1400);
  };

  const handleToggleQari = () => {
    if (isPlayingQari) {
      stopQariPlayback();
      setIsPlayingQari(false);
      return;
    }
    setCurrentTrack(surah, fromAyah);
    setIsPlayingQari(true);
    playQariAyahSync({
      reciterIdOrSlug: activeReciter.id,
      surah,
      ayah: fromAyah,
      showOfflineToast: true,
      onEnded: () => setIsPlayingQari(false),
      onError: () => setIsPlayingQari(false),
      onBlocked: () => setIsPlayingQari(false),
    });
  };

  const handleToggleRecite = async () => {
    setMicError(null);
    if (isReciting) {
      setIsReciting(false);
      setHideWords(false);
      clearPeekTimer();
      setPeekedWordIndex(null);
      stopAudioCleanup();

      const session = tilawaSessionRef.current;
      tilawaSessionRef.current = null;
      if (session) {
        try {
          batcherRef.current.flush((tail) => {
            if (tail.length > 0) {
              void session.pushAudio(tail, 16000).catch(() => {});
            }
          });
          await session.end();
        } catch {
          // ignore
        } finally {
          session.dispose();
        }
      }

      const chunks = pcmChunksRef.current;
      const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
      if (totalLen > 4800) {
        setIsCheckingClip(true);
        const merged = new Float32Array(totalLen);
        let offset = 0;
        for (const c of chunks) {
          merged.set(c, offset);
          offset += c.length;
        }
        try {
          const res = await reverifyFullTakeAudio({
            pcm16k: merged,
            surah,
            fromAyah,
            toAyah: Math.max(fromAyah, toAyah),
            expectedWords: flattenedWords.map((w) => w.text),
            liveMistakesCount: trackingRef.current.confirmedMistakes.length,
          });
          trackingRef.current = res.trackingState;
          setTrackingState(res.trackingState);
          setActiveMistake(res.replayMistakes[0] ?? null);
          setTakeCompleteSuccess(res.replayMistakes.length === 0);
        } catch {
          // keep live tracking state
        } finally {
          setIsCheckingClip(false);
        }
      }
      return;
    }

    stopQariPlayback();
    setIsPlayingQari(false);
    setTakeCompleteSuccess(false);
    setActiveMistake(null);
    const fresh = createInitialTilawaTrackingState();
    trackingRef.current = fresh;
    setTrackingState(fresh);
    pcmChunksRef.current = [];
    batcherRef.current.reset();

    try {
      await unlockWebAudio();
      const [stream, tilawa] = await Promise.all([
        getFocusedVocalStream(),
        getTilawaInstance(),
      ]);

      const session = tilawa.startMemorization(
        { surah, fromAyah, toAyah: Math.max(fromAyah, toAyah) },
        { confirm: { after: 'next-word' }, minConfidence: 0.42 }
      );
      tilawaSessionRef.current = session;
      const expectedStrings = flattenedWords.map((w) => w.text);

      session.subscribe((ev) => {
        const next = applyTilawaEvent(
          trackingRef.current,
          ev as unknown as TilawaEventLike,
          expectedStrings,
          { surah, fromAyah }
        );
        trackingRef.current = next;
        setTrackingState(next);
        setActiveMistake(next.confirmedMistakes[0] ?? null);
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
        pcmChunksRef.current.push(pcm16k);
        batcherRef.current.push(pcm16k, (readyBatch) => {
          if (tilawaSessionRef.current) {
            void tilawaSessionRef.current.pushAudio(readyBatch, 16000).catch(() => {});
          }
        });
      };

      chain.outputNode.connect(proc);
      proc.connect(ctx.destination);
      streamRef.current = stream;
      ctxRef.current = ctx;
      chainRef.current = chain;
      procRef.current = proc;
      setIsReciting(true);
    } catch (err) {
      stopAudioCleanup();
      setMicError(formatMicErrorMessage(err));
    }
  };

  const coachingTip = useMemo(() => {
    if (!activeMistake) return null;
    return translateTechnicalTipToPlainEnglish({
      errorClass: activeMistake.errorClass,
      expectedWord: activeMistake.expectedWord,
      observedWord: activeMistake.observed,
      makhrajTip: activeMistake.letterDiff?.makhrajTip,
    });
  }, [activeMistake]);

  const unlockedSet = useMemo(
    () => new Set(trackingState.unlockedWordIndices),
    [trackingState.unlockedWordIndices]
  );
  const errorSet = useMemo(
    () => new Set(trackingState.confirmedMistakes.map((m) => m.wordIndex0)),
    [trackingState.confirmedMistakes]
  );

  return (
    <div className="min-h-[calc(100dvh-3rem)] flex flex-col justify-between max-w-4xl mx-auto px-4 sm:px-8 py-6 space-y-6">
      {/* Minimal Top Bar */}
      <div
        dir="ltr"
        className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4"
      >
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select Surah"
            value={surah}
            onChange={(e) => {
              const nextSurah = Number(e.target.value) || 1;
              const meta = resolveSurahMeta(nextSurah);
              setSurah(nextSurah);
              setFromAyah(1);
              setToAyah(Math.min(meta.numberOfAyahs, 3));
              setCurrentTrack(nextSurah, 1);
            }}
            className="px-3 py-2 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] text-sm font-medium text-[var(--ink-primary)]"
          >
            {HIFZ_SURAH_CATALOG.map((s) => (
              <option key={s.number} value={s.number}>
                {s.number}. {s.englishName}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5 text-xs font-mono text-[var(--ink-secondary)]">
            <span>Ayah</span>
            <input
              type="number"
              min={1}
              max={surahMeta.numberOfAyahs}
              value={fromAyah}
              onChange={(e) => {
                const v = Math.max(1, Math.min(surahMeta.numberOfAyahs, Number(e.target.value) || 1));
                setFromAyah(v);
                if (toAyah < v) setToAyah(v);
              }}
              className="w-14 px-2 py-1.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] text-center"
              aria-label="From Ayah"
            />
            <span>–</span>
            <input
              type="number"
              min={fromAyah}
              max={surahMeta.numberOfAyahs}
              value={toAyah}
              onChange={(e) =>
                setToAyah(
                  Math.max(fromAyah, Math.min(surahMeta.numberOfAyahs, Number(e.target.value) || fromAyah))
                )
              }
              className="w-14 px-2 py-1.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] text-center"
              aria-label="To Ayah"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SimpleReadyCheck onSnapshotChange={setReadinessSnapshot} />

          <button
            type="button"
            aria-pressed={hideWords}
            onClick={handleToggleHideWords}
            className={cn(
              'px-3.5 py-2 rounded-full text-xs font-medium inline-flex items-center gap-1.5 border transition-colors cursor-pointer',
              hideWords
                ? 'border-[#236B4E] bg-[#236B4E]/15 text-[#236B4E]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            )}
          >
            {hideWords ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>{hideWords ? 'Show Words' : 'Hide Words'}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleQari}
            className={cn(
              'px-4 py-2 rounded-[4px] text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer',
              isPlayingQari
                ? 'bg-[#A8382B] text-[#FAF8F2]'
                : 'border border-[#236B4E] text-[#236B4E] bg-[var(--bg-elevated)] hover:bg-[#236B4E]/10'
            )}
          >
            <Volume2 className="w-4 h-4" />
            <span>{isPlayingQari ? 'Stop Qari' : 'Listen to Qari'}</span>
          </button>
        </div>
      </div>

      {/* Center-Stage Uthmani Mushaf */}
      <div className="flex-1 flex flex-col justify-center space-y-6 py-4">
        <SimpleWelcomeCard />

        {loadingSurah ? (
          <div className="text-center text-sm text-[var(--ink-muted)] py-16">
            Loading Surah {surahMeta.englishName}...
          </div>
        ) : (
          <div className="p-6 sm:p-10 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[8px] space-y-6">
            {visibleAyahs.map((a) => {
              const ayahWords = flattenedWords.filter((w) => w.ayah === a.numberInSurah);
              return (
                <div key={a.numberInSurah} dir="rtl" lang="ar" className="text-right leading-[2.5]">
                  {ayahWords.map((w) => {
                    const hasError = errorSet.has(w.globalIdx);
                    const isUnlocked = unlockedSet.has(w.globalIdx);
                    const isActive = trackingState.activeWordIndex0 === w.globalIdx;
                    const isBlurred = isSimpleWordBlurred({
                      wordIndex: w.globalIdx,
                      hideWords,
                      unlockedWordIndices: unlockedSet,
                      activeWordIndex0: trackingState.activeWordIndex0,
                      peekedWordIndex,
                    });
                    return (
                      <span
                        key={w.globalIdx}
                        title={isBlurred ? 'Tap or hold to peek' : undefined}
                        onPointerDown={() => {
                          if (isBlurred) {
                            handlePeekStart(w.globalIdx);
                          }
                        }}
                        onPointerUp={() => {
                          if (peekedWordIndex === w.globalIdx) {
                            handlePeekEnd(w.globalIdx);
                          }
                        }}
                        onPointerCancel={() => {
                          if (peekedWordIndex === w.globalIdx) {
                            handlePeekEnd(w.globalIdx);
                          }
                        }}
                        onPointerLeave={() => {
                          if (peekedWordIndex === w.globalIdx) {
                            handlePeekEnd(w.globalIdx);
                          }
                        }}
                        className={cn(
                          'inline-block font-quran text-3xl sm:text-4xl px-1.5 mx-0.5 rounded-[4px] transition-colors',
                          getSimpleWordBlurClass(isBlurred),
                          hasError
                            ? 'border-b-2 border-[#D97706] bg-[#D97706]/10 text-[var(--ink-primary)]'
                            : isActive
                              ? 'bg-[#236B4E]/20 text-[#236B4E]'
                              : isUnlocked
                                ? 'text-[#236B4E]'
                                : 'text-[var(--ink-primary)]'
                        )}
                      >
                        {w.text}
                      </span>
                    );
                  })}
                  <span className="inline-block font-arabic text-xl text-[var(--accent-brass)] mx-2">
                    ﴿{a.numberInSurah}﴾
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Plain-English Coaching Card */}
        {coachingTip && (
          <div
            dir="ltr"
            className="p-4 border border-[#D97706]/50 bg-[#D97706]/10 rounded-[6px] flex flex-wrap items-center justify-between gap-4"
          >
            <div className="space-y-1 max-w-xl">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#B45309] dark:text-[#FBBF24]">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>{coachingTip.headline}</span>
              </div>
              <p className="text-xs text-[var(--ink-secondary)]">{coachingTip.detail}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const targetAyah = activeMistake?.location?.ayah ?? fromAyah;
                  stopQariPlayback();
                  setIsPlayingQari(true);
                  playQariAyahSync({
                    reciterIdOrSlug: activeReciter.id,
                    surah,
                    ayah: targetAyah,
                    onEnded: () => setIsPlayingQari(false),
                  });
                }}
                className="px-3 py-1.5 border border-[#236B4E] bg-[#236B4E] text-[#FAF8F2] rounded-[4px] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Hear Correct Pronunciation</span>
              </button>
              <button
                type="button"
                onClick={() => setUiMode('studio')}
                className="px-3 py-1.5 text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] inline-flex items-center gap-1 cursor-pointer"
              >
                <span>See detailed breakdown in Studio mode</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {takeCompleteSuccess && !coachingTip && (
          <div
            dir="ltr"
            className="p-4 border border-[#236B4E]/40 bg-[#236B4E]/10 rounded-[6px] flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2 text-sm font-medium text-[#236B4E]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Mashallah — clean recitation with zero slips detected!</span>
            </div>
            <button
              type="button"
              onClick={() => setUiMode('studio')}
              className="text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] inline-flex items-center gap-1 cursor-pointer"
            >
              <span>See detailed breakdown in Studio mode</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {micError && (
          <p dir="ltr" className="text-xs text-[#A8382B] text-center">
            {micError}
          </p>
        )}
      </div>

      {/* Single Bottom Action Dock */}
      <div dir="ltr" className="flex flex-col items-center gap-3 pt-2">
        <button
          type="button"
          onClick={handleToggleRecite}
          disabled={isCheckingClip}
          className={cn(
            'px-8 py-4 rounded-full font-medium text-base inline-flex items-center gap-3 shadow-sm transition-all cursor-pointer disabled:opacity-60',
            isReciting
              ? 'bg-[#A8382B] text-[#FAF8F2]'
              : 'bg-[#236B4E] text-[#FAF8F2] hover:opacity-95'
          )}
        >
          {isReciting ? <Square className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          <span>
            {isCheckingClip
              ? 'Checking your recitation...'
              : isReciting
                ? 'Stop Reciting'
                : 'Start Reciting'}
          </span>
        </button>

        <div className="flex items-center gap-4 text-xs text-[var(--ink-muted)]">
          <Link
            href="/about"
            className="hover:text-[var(--ink-primary)] py-1 transition-colors"
          >
            About
          </Link>
          <span>·</span>
          <button
            type="button"
            onClick={() => setBugModalOpen(true)}
            className="hover:text-[var(--ink-primary)] inline-flex items-center gap-1.5 py-1 transition-colors cursor-pointer"
          >
            <Flag className="w-3 h-3" />
            <span>Report a problem</span>
          </button>
        </div>
      </div>

      <SimpleBugReportModal
        open={bugModalOpen}
        onClose={() => setBugModalOpen(false)}
        surah={surah}
        ayah={fromAyah}
        uiMode={uiMode}
        readiness={readinessSnapshot}
      />
    </div>
  );
}
