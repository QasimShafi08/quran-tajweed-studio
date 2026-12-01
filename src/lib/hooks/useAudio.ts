'use client';
import { useEffect, useState, useCallback } from 'react';
import { useQuranStore } from '@/store/quranStore';
import { useAudioStore } from '@/store/audioStore';
import { getAyahAudioCandidateUrls } from '@/lib/audio/qariAudioResolver';
import { getSharedAudioElement, unlockAudioSync } from '@/lib/audio/iosUnlock';
import { RECITERS } from '@/types/quran';

export function useAudioPlayer() {
  const [isLoading, setIsLoading] = useState(false);
  const { playback, updatePlayback, currentSurah, setSelectedAyah } = useQuranStore();

  const reciter = RECITERS.find((r) => r.id === playback.reciterId) ?? RECITERS[0];

  const startTrackOnPersistentElement = useCallback(
    (surahNumber: number, ayahNumber: number, subfolder: string) => {
      unlockAudioSync();
      const audio = getSharedAudioElement();
      if (!audio) return;

      const store = useAudioStore.getState();
      store.setAutoplayBlocked(false);
      store.setCurrentTrack(surahNumber, ayahNumber);
      setSelectedAyah(ayahNumber);
      updatePlayback({
        currentSurah: surahNumber,
        currentAyah: ayahNumber,
        currentTime: 0,
      });

      const candidates = getAyahAudioCandidateUrls(subfolder, surahNumber, ayahNumber);
      let candidateIdx = 0;

      setIsLoading(true);
      audio.volume = playback.volume;
      audio.playbackRate = playback.playbackRate;

      const tryPlayCandidate = (url: string) => {
        audio.src = url;
        audio.currentTime = 0;
        const p = audio.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            setIsLoading(false);
            useAudioStore.getState().setAutoplayBlocked(false);
            useAudioStore.getState().play();
            updatePlayback({ isPlaying: true });
          }).catch((err: unknown) => {
            const name =
              err && typeof err === 'object' && 'name' in err
                ? String((err as { name?: string }).name)
                : '';
            if (name === 'NotAllowedError') {
              setIsLoading(false);
              useAudioStore.getState().pause();
              useAudioStore.getState().setAutoplayBlocked(true);
              updatePlayback({ isPlaying: false });
            } else {
              candidateIdx += 1;
              if (candidateIdx < candidates.length) {
                tryPlayCandidate(candidates[candidateIdx]);
              } else {
                setIsLoading(false);
                useAudioStore.getState().pause();
                updatePlayback({ isPlaying: false });
              }
            }
          });
        }
      };

      audio.onloadedmetadata = () => {
        const dur = Number.isFinite(audio.duration) ? audio.duration : 0;
        useAudioStore.getState().setTimeAndDuration(audio.currentTime || 0, dur);
        updatePlayback({ duration: dur });
      };

      audio.onerror = () => {
        candidateIdx += 1;
        if (candidateIdx < candidates.length) {
          tryPlayCandidate(candidates[candidateIdx]);
        } else {
          setIsLoading(false);
          useAudioStore.getState().pause();
          updatePlayback({ isPlaying: false });
        }
      };

      // Read latest store state inside onended to avoid stale closures and preserve iOS/Chrome activation
      audio.onended = () => {
        const st = useAudioStore.getState();
        const qStore = useQuranStore.getState();
        const maxAyahs = qStore.currentSurah?.numberOfAyahs || st.totalAyahsInSurah || 7;
        const activeSubfolder =
          RECITERS.find((r) => r.id === qStore.playback.reciterId)?.subfolder ||
          st.activeReciter.subfolder ||
          subfolder;

        if (st.repeatMode === 'ayah') {
          audio.currentTime = 0;
          audio.play().catch(() => {
            useAudioStore.getState().setAutoplayBlocked(true);
            useAudioStore.getState().pause();
            updatePlayback({ isPlaying: false });
          });
          return;
        }

        if (st.autoAdvance && st.currentAyah < maxAyahs) {
          const nextAyah = st.currentAyah + 1;
          st.setCurrentTrack(st.currentSurah, nextAyah);
          qStore.setSelectedAyah(nextAyah);
          qStore.updatePlayback({ currentAyah: nextAyah, currentSurah: st.currentSurah, currentTime: 0 });
          const nextCandidates = getAyahAudioCandidateUrls(activeSubfolder, st.currentSurah, nextAyah);
          candidateIdx = 0;
          candidates.splice(0, candidates.length, ...nextCandidates);
          audio.src = nextCandidates[0];
          audio.currentTime = 0;
          audio.play().catch(() => {
            useAudioStore.getState().setAutoplayBlocked(true);
            useAudioStore.getState().pause();
            updatePlayback({ isPlaying: false });
          });
          return;
        }

        if (st.currentAyah >= maxAyahs && st.repeatMode === 'surah') {
          st.setCurrentTrack(st.currentSurah, 1);
          qStore.setSelectedAyah(1);
          qStore.updatePlayback({ currentAyah: 1, currentSurah: st.currentSurah, currentTime: 0 });
          const wrapCandidates = getAyahAudioCandidateUrls(activeSubfolder, st.currentSurah, 1);
          candidateIdx = 0;
          candidates.splice(0, candidates.length, ...wrapCandidates);
          audio.src = wrapCandidates[0];
          audio.currentTime = 0;
          audio.play().catch(() => {
            useAudioStore.getState().setAutoplayBlocked(true);
            useAudioStore.getState().pause();
            updatePlayback({ isPlaying: false });
          });
          return;
        }

        useAudioStore.getState().pause();
        updatePlayback({ isPlaying: false });
      };

      tryPlayCandidate(candidates[0]);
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
    const audio = getSharedAudioElement();
    audio?.pause();
    useAudioStore.getState().pause();
    updatePlayback({ isPlaying: false });
  }, [updatePlayback]);

  const resume = useCallback(() => {
    unlockAudioSync();
    useAudioStore.getState().setAutoplayBlocked(false);
    const audio = getSharedAudioElement();
    if (!audio || !audio.src) {
      playAyah(playback.currentSurah, playback.currentAyah);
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
