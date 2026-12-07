'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import {
  advanceRepeatOrAyah,
  clampRangeToValid,
  countAyahsInRange,
  isAyahLessOrEqual,
  loadListenPrefs,
  nextAyahRef,
  resolveAyahPlaybackInfo,
  saveListenPrefs,
  type AyahRef,
  type PlaybackRateOption,
  type RepeatCountOption,
} from '@/lib/audio/rangePlayer';
import type { MushafPageData } from '@/lib/quran/mushafLoader';
import { useAudioStore } from '@/store/audioStore';
import { useDevConsoleStore } from '@/lib/stores/devConsoleStore';
import { unlockAudioSync } from '@/lib/audio/iosUnlock';

export interface UseQuranRangePlayerOptions {
  activePageData?: MushafPageData | null;
  activePageNumber?: number;
  isReciting?: boolean;
  onNavigatePageSilent?: (pageNumber: number) => void;
}

export function useQuranRangePlayer({
  activePageData,
  activePageNumber,
  isReciting = false,
  onNavigatePageSilent,
}: UseQuranRangePlayerOptions = {}) {
  const activeReciter = useAudioStore((s) => s.activeReciter);

  const [isOpen, setIsOpen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [from, setFrom] = useState<AyahRef>({ surah: 1, ayah: 1 });
  const [to, setTo] = useState<AyahRef>({ surah: 1, ayah: 7 });
  const [current, setCurrent] = useState<AyahRef>({ surah: 1, ayah: 1 });
  const [currentRepeat, setCurrentRepeat] = useState(1);
  const [repeatCount, setRepeatCountState] = useState<RepeatCountOption>(1);
  const [playbackRate, setPlaybackRateState] = useState<PlaybackRateOption>(1);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const preloadAudioRef = useRef<HTMLAudioElement | null>(null);
  const preloadedNextReadyRef = useRef(false);
  const failoverStatusRef = useRef('primary');
  const sessionRef = useRef(0);

  // Refs for latest state inside audio event listeners
  const stateRef = useRef({ from, to, current, currentRepeat, repeatCount, playbackRate });
  stateRef.current = { from, to, current, currentRepeat, repeatCount, playbackRate };

  useEffect(() => {
    const prefs = loadListenPrefs();
    setRepeatCountState(prefs.repeatCount);
    setPlaybackRateState(prefs.playbackRate);
  }, []);

  const setRepeatCount = useCallback(
    (val: RepeatCountOption) => {
      setRepeatCountState(val);
      saveListenPrefs({ repeatCount: val, playbackRate: stateRef.current.playbackRate });
    },
    []
  );

  const setPlaybackRate = useCallback(
    (val: PlaybackRateOption) => {
      setPlaybackRateState(val);
      saveListenPrefs({ repeatCount: stateRef.current.repeatCount, playbackRate: val });
      if (audioRef.current) {
        audioRef.current.defaultPlaybackRate = val;
        audioRef.current.playbackRate = val;
      }
    },
    []
  );

  const publishTelemetry = useCallback(
    (active: boolean, cur: AyahRef, curRepeat: number) => {
      useDevConsoleStore.getState().pulseRangePlayerTelemetry({
        active,
        from: active ? stateRef.current.from : null,
        to: active ? stateRef.current.to : null,
        current: active ? cur : null,
        currentRepeat: curRepeat,
        repeatCount: stateRef.current.repeatCount,
        playbackRate: stateRef.current.playbackRate,
        preloadedNextReady: preloadedNextReadyRef.current,
        failoverStatus: failoverStatusRef.current,
      });
    },
    []
  );

  const stop = useCallback(() => {
    sessionRef.current += 1;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.onplaying = null;
    }
    preloadedNextReadyRef.current = false;
    setIsPlaying(false);
    setIsPaused(false);
    publishTelemetry(false, stateRef.current.current, 1);
  }, [publishTelemetry]);

  // Mutual exclusion: stop range playback if mic recitation starts
  useEffect(() => {
    if (isReciting && (isPlaying || isPaused)) {
      stop();
    }
    if (isReciting && isOpen) {
      setIsOpen(false);
    }
  }, [isReciting, isPlaying, isPaused, isOpen, stop]);

  const playAyahAt = useCallback(
    async (target: AyahRef, repeatIdx: number, activeSession: number) => {
      if (typeof window === 'undefined') return;
      if (sessionRef.current !== activeSession) return;

      if (!audioRef.current) {
        audioRef.current = new Audio();
      }
      if (!preloadAudioRef.current) {
        preloadAudioRef.current = new Audio();
        preloadAudioRef.current.preload = 'auto';
      }

      const audio = audioRef.current;
      const info = await resolveAyahPlaybackInfo(target, activeReciter.id, activePageData);
      if (sessionRef.current !== activeSession) return;

      if (
        typeof activePageNumber === 'number' &&
        info.pageNumber !== activePageNumber &&
        onNavigatePageSilent
      ) {
        onNavigatePageSilent(info.pageNumber);
      }

      const rate = stateRef.current.playbackRate;
      let candidateIdx = 0;
      failoverStatusRef.current = 'primary';

      const loadAndPlayCandidate = () => {
        const url = info.candidateUrls[candidateIdx] || info.audioUrl;
        audio.src = url;
        audio.defaultPlaybackRate = rate;
        audio.playbackRate = rate;

        audio.onplaying = () => {
          audio.playbackRate = stateRef.current.playbackRate;
        };

        audio.onerror = () => {
          if (sessionRef.current !== activeSession) return;
          if (candidateIdx + 1 < info.candidateUrls.length) {
            candidateIdx += 1;
            failoverStatusRef.current = `failover-${candidateIdx}`;
            loadAndPlayCandidate();
          } else {
            failoverStatusRef.current = 'error';
            setIsPaused(true);
            toast.error('Unable to stream Qari audio for this Ayah.');
          }
        };

        audio.onended = () => {
          if (sessionRef.current !== activeSession) return;
          const step = advanceRepeatOrAyah({
            current: target,
            currentRepeat: repeatIdx,
            repeatCount: stateRef.current.repeatCount,
            to: stateRef.current.to,
          });
          if (step.done) {
            stop();
            toast.success('Finished listening to selected range');
            return;
          }
          setCurrent(step.current);
          setCurrentRepeat(step.currentRepeat);
          void playAyahAt(step.current, step.currentRepeat, activeSession);
        };

        audio
          .play()
          .then(() => {
            if (sessionRef.current !== activeSession) return;
            setIsPlaying(true);
            setIsPaused(false);
            publishTelemetry(true, target, repeatIdx);
          })
          .catch(() => {
            if (sessionRef.current !== activeSession) return;
            setIsPlaying(true);
            setIsPaused(true);
            publishTelemetry(true, target, repeatIdx);
          });
      };

      loadAndPlayCandidate();

      // Next-ayah preloading on repeat 1
      if (repeatIdx === 1) {
        const next = nextAyahRef(target);
        if (next && isAyahLessOrEqual(next, stateRef.current.to)) {
          void resolveAyahPlaybackInfo(next, activeReciter.id, activePageData)
            .then((nextInfo) => {
              if (sessionRef.current !== activeSession || !preloadAudioRef.current) return;
              if (nextInfo.audioUrl) {
                preloadAudioRef.current.src = nextInfo.audioUrl;
                preloadedNextReadyRef.current = true;
                publishTelemetry(true, target, repeatIdx);
              }
            })
            .catch(() => {
              preloadedNextReadyRef.current = false;
            });
        } else {
          preloadedNextReadyRef.current = false;
        }
      }
    },
    [activeReciter.id, activePageData, activePageNumber, onNavigatePageSilent, publishTelemetry, stop]
  );

  const startRange = useCallback(
    (rangeFrom: AyahRef, rangeTo: AyahRef) => {
      if (isReciting) {
        toast.error('Stop recording before starting Qari playback.');
        return;
      }
      unlockAudioSync();
      const clamped = clampRangeToValid(rangeFrom, rangeTo);
      setFrom(clamped.from);
      setTo(clamped.to);
      setCurrent(clamped.from);
      setCurrentRepeat(1);
      setIsOpen(false);
      setIsPlaying(true);
      setIsPaused(false);

      const session = ++sessionRef.current;
      void playAyahAt(clamped.from, 1, session);
    },
    [isReciting, playAyahAt]
  );

  const pause = useCallback(() => {
    audioRef.current?.pause();
    setIsPaused(true);
  }, []);

  const resume = useCallback(() => {
    unlockAudioSync();
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = stateRef.current.playbackRate;
    audio
      .play()
      .then(() => setIsPaused(false))
      .catch(() => setIsPaused(true));
  }, []);

  const openModal = useCallback(
    (prefillFrom?: AyahRef, prefillTo?: AyahRef) => {
      if (isReciting) {
        toast.error('Stop recording before opening Listen options.');
        return;
      }
      if (prefillFrom) {
        const clamped = clampRangeToValid(prefillFrom, prefillTo ?? prefillFrom);
        setFrom(clamped.from);
        setTo(clamped.to);
      }
      setIsOpen(true);
    },
    [isReciting]
  );

  const closeModal = useCallback(() => setIsOpen(false), []);

  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  const totalAyahs = useMemo(() => countAyahsInRange(from, to), [from, to]);
  const progressIndex = useMemo(() => {
    const idx = countAyahsInRange(from, current);
    return Math.max(1, Math.min(Math.max(1, totalAyahs), idx));
  }, [from, current, totalAyahs]);

  return {
    isOpen,
    isPlaying,
    isPaused,
    from,
    to,
    current,
    currentRepeat,
    repeatCount,
    playbackRate,
    progressIndex,
    totalAyahs,
    setFrom,
    setTo,
    setRepeatCount,
    setPlaybackRate,
    openModal,
    closeModal,
    startRange,
    pause,
    resume,
    stop,
  };
}
