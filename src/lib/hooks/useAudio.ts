'use client';
import { useEffect, useRef, useState, useCallback } from 'react';
import { Howl } from 'howler';
import { useQuranStore } from '@/store/quranStore';
import { useAudioStore } from '@/store/audioStore';
import { buildAyahAudioUrl } from '@/lib/api/quran';
import { unlockAudioSync } from '@/lib/audio/iosUnlock';
import { RECITERS } from '@/types/quran';

export function useAudioPlayer() {
  const howlRef = useRef<Howl | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { playback, updatePlayback, currentAyahs, currentSurah } = useQuranStore();

  const reciter = RECITERS.find((r) => r.id === playback.reciterId) ?? RECITERS[0];

  const buildUrl = useCallback(
    (surah: number, ayah: number) => buildAyahAudioUrl(surah, ayah, reciter.subfolder),
    [reciter]
  );

  const destroyHowl = useCallback(() => {
    if (howlRef.current) {
      howlRef.current.stop();
      howlRef.current.unload();
      howlRef.current = null;
    }
  }, []);

  const playAyah = useCallback(
    (surahNumber: number, ayahNumber: number) => {
      unlockAudioSync();
      useAudioStore.getState().setAutoplayBlocked(false);
      destroyHowl();
      setIsLoading(true);
      const url = buildUrl(surahNumber, ayahNumber);
      const howl = new Howl({
        src: [url],
        html5: true,
        volume: playback.volume,
        rate: playback.playbackRate,
        onload: () => {
          setIsLoading(false);
          updatePlayback({ duration: howl.duration(), isPlaying: true, currentAyah: ayahNumber, currentSurah: surahNumber });
        },
        onloaderror: (_, err) => {
          setIsLoading(false);
          updatePlayback({ isPlaying: false });
          console.error('Audio load error:', err);
        },
        onplayerror: () => {
          setIsLoading(false);
          updatePlayback({ isPlaying: false });
          useAudioStore.getState().setAutoplayBlocked(true);
          howl.once('unlock', () => {
            useAudioStore.getState().setAutoplayBlocked(false);
            howl.play();
          });
        },
        onplay: () => {
          setIsLoading(false);
          useAudioStore.getState().setAutoplayBlocked(false);
          updatePlayback({ isPlaying: true });
        },
        onpause: () => updatePlayback({ isPlaying: false }),
        onstop: () => updatePlayback({ isPlaying: false }),
        onend: () => {
          updatePlayback({ isPlaying: false });
          if (playback.loopMode === 'ayah') {
            playAyah(surahNumber, ayahNumber);
          } else {
            playNextAyah(surahNumber, ayahNumber);
          }
        },
        onseek: () => {
          updatePlayback({ currentTime: howl.seek() as number });
        },
      });
      howl.play();
      howlRef.current = howl;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [buildUrl, destroyHowl, playback.volume, playback.playbackRate, playback.loopMode]
  );

  const playNextAyah = useCallback(
    (surahNumber: number, currentAyahNum: number) => {
      if (!currentSurah) return;
      const nextAyah = currentAyahNum + 1;
      if (nextAyah <= currentSurah.numberOfAyahs) {
        if (playback.loopMode !== 'surah' || nextAyah <= currentSurah.numberOfAyahs) {
          playAyah(surahNumber, nextAyah);
        }
      }
    },
    [currentSurah, playAyah, playback.loopMode]
  );

  const pause = useCallback(() => {
    howlRef.current?.pause();
  }, []);

  const resume = useCallback(() => {
    unlockAudioSync();
    useAudioStore.getState().setAutoplayBlocked(false);
    howlRef.current?.play();
  }, []);

  const togglePlay = useCallback(() => {
    if (!howlRef.current) {
      if (currentSurah) playAyah(playback.currentSurah, playback.currentAyah);
      return;
    }
    if (playback.isPlaying) pause();
    else resume();
  }, [playback.isPlaying, playback.currentSurah, playback.currentAyah, currentSurah, playAyah, pause, resume]);

  const seek = useCallback((time: number) => {
    if (howlRef.current) {
      howlRef.current.seek(time);
      updatePlayback({ currentTime: time });
    }
  }, [updatePlayback]);

  const setVolume = useCallback((vol: number) => {
    if (howlRef.current) howlRef.current.volume(vol);
    updatePlayback({ volume: vol });
  }, [updatePlayback]);

  const setRate = useCallback((rate: number) => {
    if (howlRef.current) howlRef.current.rate(rate);
    updatePlayback({ playbackRate: rate });
  }, [updatePlayback]);

  // Tick current time
  useEffect(() => {
    const interval = setInterval(() => {
      if (howlRef.current && playback.isPlaying) {
        updatePlayback({ currentTime: howlRef.current.seek() as number });
      }
    }, 500);
    return () => clearInterval(interval);
  }, [playback.isPlaying, updatePlayback]);

  useEffect(() => () => destroyHowl(), [destroyHowl]);

  return {
    isLoading,
    playAyah,
    pause,
    resume,
    togglePlay,
    seek,
    setVolume,
    setRate,
    playNextAyah,
    reciter,
  };
}
