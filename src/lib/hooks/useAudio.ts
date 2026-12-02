'use client';
import { useEffect, useState, useCallback } from 'react';
import { useQuranStore } from '@/store/quranStore';
import { useAudioStore } from '@/store/audioStore';
import { getSharedAudioElement, unlockAudioSync } from '@/lib/audio/iosUnlock';
import { playQariAyahSync, preloadQariAyah, stopQariPlayback } from '@/lib/audio/qariPlaybackController';
import { RECITERS } from '@/types/quran';

export function useAudioPlayer() {
  const [isLoading, setIsLoading] = useState(false);
  const { playback, updatePlayback, currentSurah, setSelectedAyah } = useQuranStore();

  const reciter = RECITERS.find((r) => r.id === playback.reciterId) ?? RECITERS[0];

  const startTrackOnPersistentElement = useCallback(
    (surahNumber: number, ayahNumber: number, subfolder: string) => {
      const store = useAudioStore.getState();
      store.setAutoplayBlocked(false);
      store.setCurrentTrack(surahNumber, ayahNumber);
      setSelectedAyah(ayahNumber);
      updatePlayback({
        currentSurah: surahNumber,
        currentAyah: ayahNumber,
        currentTime: 0,
      });

      const handleAyahEnded = () => {
        const st = useAudioStore.getState();
        if (st.userPaused) {
          updatePlayback({ isPlaying: false });
          return;
        }
        const qStore = useQuranStore.getState();
        const maxAyahs = qStore.currentSurah?.numberOfAyahs || st.totalAyahsInSurah || 7;
        const activeSubfolder =
          RECITERS.find((r) => r.id === qStore.playback.reciterId)?.subfolder ||
          st.activeReciter.subfolder ||
          subfolder;

        if (st.consumeAyahRepeat()) {
          startTrackOnPersistentElement(st.currentSurah, st.currentAyah, activeSubfolder);
          return;
        }

        if (st.autoAdvance && st.currentAyah < maxAyahs) {
          const nextAyah = st.currentAyah + 1;
          startTrackOnPersistentElement(st.currentSurah, nextAyah, activeSubfolder);
          return;
        }

        if (st.currentAyah >= maxAyahs && st.repeatMode === 'surah') {
          startTrackOnPersistentElement(st.currentSurah, 1, activeSubfolder);
          return;
        }

        useAudioStore.getState().pause();
        updatePlayback({ isPlaying: false });
      };

      playQariAyahSync({
        reciterIdOrSlug: subfolder,
        surah: surahNumber,
        ayah: ayahNumber,
        volume: playback.volume,
        playbackRate: playback.playbackRate,
        showOfflineToast: true,
        mediaTitle: `${currentSurah?.englishName ?? `Surah ${surahNumber}`} · Ayah ${ayahNumber}`,
        mediaArtist: reciter.name,
        onMediaPrevious: () => {
          const prev = Math.max(1, useAudioStore.getState().currentAyah - 1);
          startTrackOnPersistentElement(surahNumber, prev, subfolder);
        },
        onMediaNext: () => {
          const st = useAudioStore.getState();
          const maxA = currentSurah?.numberOfAyahs || st.totalAyahsInSurah || 7;
          if (st.currentAyah < maxA) {
            startTrackOnPersistentElement(surahNumber, st.currentAyah + 1, subfolder);
          }
        },
        onLoading: setIsLoading,
        onPlaying: () => {
          useAudioStore.getState().setAutoplayBlocked(false);
          useAudioStore.getState().play();
          updatePlayback({ isPlaying: true });
          const st = useAudioStore.getState();
          const maxA = currentSurah?.numberOfAyahs || st.totalAyahsInSurah || 7;
          if (st.autoAdvance && ayahNumber < maxA) {
            preloadQariAyah(subfolder, surahNumber, ayahNumber + 1);
          }
        },
        onMetadata: (dur) => {
          useAudioStore.getState().setTimeAndDuration(0, dur);
          updatePlayback({ duration: dur });
        },
        onTimeUpdate: (time, dur) => {
          useAudioStore.getState().setTimeAndDuration(time, dur);
          updatePlayback({ currentTime: time, duration: dur });
        },
        onBlocked: () => {
          useAudioStore.getState().pause();
          useAudioStore.getState().setAutoplayBlocked(true);
          updatePlayback({ isPlaying: false });
        },
        onError: () => {
          useAudioStore.getState().pause();
          updatePlayback({ isPlaying: false });
        },
        onEnded: handleAyahEnded,
      });
    },
    [playback.playbackRate, playback.volume, setSelectedAyah, updatePlayback]
  );

  const playAyah = useCallback(
    (surahNumber: number, ayahNumber: number) => {
      startTrackOnPersistentElement(surahNumber, ayahNumber, reciter.subfolder);
    },
    [reciter.subfolder, startTrackOnPersistentElement]
  );

  const playNextAyah = useCallback(
    (surahNumber: number, currentAyahNum: number) => {
      const maxAyahs =
        currentSurah?.numberOfAyahs || useAudioStore.getState().totalAyahsInSurah || 7;
      const nextAyah = currentAyahNum + 1;
      if (nextAyah <= maxAyahs) {
        playAyah(surahNumber, nextAyah);
      } else if (useAudioStore.getState().repeatMode === 'surah') {
        playAyah(surahNumber, 1);
      }
    },
    [currentSurah, playAyah]
  );

  const pause = useCallback(() => {
    useAudioStore.getState().pause();
    stopQariPlayback();
    updatePlayback({ isPlaying: false });
  }, [updatePlayback]);

  const resume = useCallback(() => {
    unlockAudioSync();
    useAudioStore.getState().setAutoplayBlocked(false);
    const audio = getSharedAudioElement();
    const targetSurah = currentSurah?.number ?? playback.currentSurah;
    const expectedSurahPrefix = String(Math.max(1, targetSurah)).padStart(3, '0');
    const hasLoadedSurahTrack = Boolean(
      audio &&
        audio.src &&
        !audio.src.startsWith('data:') &&
        audio.src.includes(`/${expectedSurahPrefix}`)
    );
    if (!audio || !hasLoadedSurahTrack) {
      playAyah(targetSurah, currentSurah?.number === playback.currentSurah ? playback.currentAyah : 1);
      return;
    }
    audio
      .play()
      .then(() => {
        useAudioStore.getState().play();
        updatePlayback({ isPlaying: true });
      })
      .catch(() => {
        useAudioStore.getState().setAutoplayBlocked(true);
        useAudioStore.getState().pause();
        updatePlayback({ isPlaying: false });
      });
  }, [playAyah, playback.currentAyah, playback.currentSurah, updatePlayback]);

  const togglePlay = useCallback(() => {
    if (playback.isPlaying) {
      pause();
    } else {
      resume();
    }
  }, [pause, playback.isPlaying, resume]);

  const seek = useCallback(
    (time: number) => {
      const audio = getSharedAudioElement();
      if (audio && Number.isFinite(time)) {
        audio.currentTime = time;
        updatePlayback({ currentTime: time });
      }
    },
    [updatePlayback]
  );

  const setVolume = useCallback(
    (vol: number) => {
      const audio = getSharedAudioElement();
      if (audio) audio.volume = vol;
      useAudioStore.getState().setVolume(vol);
      updatePlayback({ volume: vol });
    },
    [updatePlayback]
  );

  const setRate = useCallback(
    (rate: number) => {
      const audio = getSharedAudioElement();
      if (audio) audio.playbackRate = rate;
      useAudioStore.getState().setPlaybackSpeed(rate);
      updatePlayback({ playbackRate: rate });
    },
    [updatePlayback]
  );

  useEffect(() => {
    const interval = setInterval(() => {
      const audio = getSharedAudioElement();
      if (audio && !audio.paused) {
        const dur = Number.isFinite(audio.duration) ? audio.duration : playback.duration;
        updatePlayback({ currentTime: audio.currentTime || 0, duration: dur });
      }
    }, 350);
    return () => clearInterval(interval);
  }, [playback.duration, updatePlayback]);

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
