// ============================================================================
// lib/audio/audioEngine.ts — Howler.js Recitation Engine with Sacred Synchronization
// ============================================================================

import { Howl, Howler } from 'howler';
import { useAudioStore, type LoopMode } from '@/store/audioStore';
import { useQuranStore } from '@/store/quranStore';
import { getAyahAudioCandidateUrls } from '@/lib/api/quran';
import { unlockAudioSync } from '@/lib/audio/iosUnlock';

export class SacredAudioEngine {
  private static instance: SacredAudioEngine | null = null;
  private sound: Howl | null = null;
  private progressInterval: ReturnType<typeof setInterval> | null = null;
  private isAdvancingTrack = false;

  private constructor() {
    // Private constructor for singleton
  }

  public static getInstance(): SacredAudioEngine {
    if (!SacredAudioEngine.instance) {
      SacredAudioEngine.instance = new SacredAudioEngine();
    }
    return SacredAudioEngine.instance;
  }

  public async loadAndPlay(
    surahNumber: number,
    ayahNumber: number,
    reciterSubfolder: string,
    autoPlay = true
  ): Promise<void> {
    if (typeof window === 'undefined') return;

    unlockAudioSync();
    this.stopAndUnload();

    const audioUrls = getAyahAudioCandidateUrls(reciterSubfolder, surahNumber, ayahNumber);
    const audioStore = useAudioStore.getState();
    audioStore.setAutoplayBlocked(false);
    audioStore.setBuffering(true);
    audioStore.setCurrentTrack(surahNumber, ayahNumber);

    // Sync selected Ayah in Quran reader
    useQuranStore.getState().setSelectedAyah(ayahNumber);

    const sound = new Howl({
      src: audioUrls,
      html5: true, // Use HTML5 Audio for streaming long reciting tracks without CORS blockage
      format: ['mp3'],
      volume: audioStore.volume,
      rate: audioStore.playbackSpeed,
      onload: () => {
        audioStore.setBuffering(false);
        const duration = sound.duration() || 0;
        audioStore.setTimeAndDuration(0, duration);
      },
      onplay: () => {
        audioStore.play();
        audioStore.setBuffering(false);
        this.startProgressTracking();
      },
      onpause: () => {
        audioStore.pause();
        this.stopProgressTracking();
      },
      onstop: () => {
        audioStore.pause();
        this.stopProgressTracking();
        audioStore.setTimeAndDuration(0, sound.duration() || 0);
      },
      onend: () => {
        this.handleTrackEnded();
      },
      onloaderror: (_id, err) => {
        audioStore.setBuffering(false);
        audioStore.pause();
        this.stopProgressTracking();
        console.error('Recitation audio stream error:', err);
      },
      onplayerror: (_id, err) => {
        audioStore.setBuffering(false);
        audioStore.pause();
        audioStore.setAutoplayBlocked(true);
        this.stopProgressTracking();
        sound.once('unlock', () => {
          audioStore.setAutoplayBlocked(false);
          sound.play();
        });
        console.warn('Audio playback blocked by browser policy:', err);
      },
    });
    this.sound = sound;
    // Trigger play() synchronously inside the tap gesture stack instead of async onload
    if (autoPlay) {
      sound.play();
    }
  }

  public play(): void {
    unlockAudioSync();
    useAudioStore.getState().setAutoplayBlocked(false);
    if (!this.sound) {
      const audioStore = useAudioStore.getState();
      this.loadAndPlay(
        audioStore.currentSurah,
        audioStore.currentAyah,
        audioStore.activeReciter.subfolder,
        true
      );
      return;
    }
    this.sound.play();
  }

  public pause(): void {
    if (this.sound) {
      this.sound.pause();
    }
  }

  public togglePlay(): void {
    const isPlaying = useAudioStore.getState().isPlaying;
    if (isPlaying) {
      this.pause();
    } else {
      this.play();
    }
  }

  public seek(seconds: number): void {
    if (this.sound) {
      this.sound.seek(seconds);
      useAudioStore.getState().setTimeAndDuration(seconds, this.sound.duration());
    }
  }

  public setVolume(volume: number): void {
    const normalized = Math.max(0, Math.min(1, volume));
    if (this.sound) {
      this.sound.volume(normalized);
    }
    useAudioStore.getState().setVolume(normalized);
  }

  public setPlaybackRate(rate: number): void {
    if (this.sound) {
      this.sound.rate(rate);
    }
    useAudioStore.getState().setPlaybackSpeed(rate);
  }

  public setLoopMode(mode: LoopMode): void {
    useAudioStore.getState().setLoopMode(mode);
  }

  public nextAyah(): void {
    if (this.isAdvancingTrack) return;
    this.isAdvancingTrack = true;

    const audioStore = useAudioStore.getState();
    const quranStore = useQuranStore.getState();
    const currentSurahObj = quranStore.currentSurah;
    const maxAyahs = currentSurahObj?.numberOfAyahs || 286;

    let targetAyah = audioStore.currentAyah + 1;
    let targetSurah = audioStore.currentSurah;

    if (targetAyah > maxAyahs) {
      if (audioStore.loopMode === 'surah') {
        targetAyah = 1;
      } else if (targetSurah < 114) {
        targetSurah += 1;
        targetAyah = 1;
      } else {
        // End of the entire Holy Quran
        this.stopAndUnload();
        this.isAdvancingTrack = false;
        return;
      }
    }

    this.loadAndPlay(targetSurah, targetAyah, audioStore.activeReciter.subfolder, true).finally(() => {
      this.isAdvancingTrack = false;
    });
  }

  public previousAyah(): void {
    if (this.isAdvancingTrack) return;
    this.isAdvancingTrack = true;

    const audioStore = useAudioStore.getState();
    let targetAyah = audioStore.currentAyah - 1;
    let targetSurah = audioStore.currentSurah;

    if (targetAyah < 1) {
      if (targetSurah > 1) {
        targetSurah -= 1;
        targetAyah = 1; // Start of previous surah
      } else {
        targetAyah = 1;
      }
    }

    this.loadAndPlay(targetSurah, targetAyah, audioStore.activeReciter.subfolder, true).finally(() => {
      this.isAdvancingTrack = false;
    });
  }

  private handleTrackEnded(): void {
    const audioStore = useAudioStore.getState();
    const maxAyahs =
      useQuranStore.getState().currentSurah?.numberOfAyahs ||
      audioStore.totalAyahsInSurah ||
      286;

    if (audioStore.repeatMode === 'ayah' || audioStore.loopMode === 'ayah') {
      this.seek(0);
      this.play();
      return;
    }

    if (audioStore.autoAdvance && audioStore.currentAyah < maxAyahs) {
      this.nextAyah();
      return;
    }

    if (
      audioStore.currentAyah >= maxAyahs &&
      (audioStore.repeatMode === 'surah' || audioStore.loopMode === 'surah')
    ) {
      this.loadAndPlay(
        audioStore.currentSurah,
        1,
        audioStore.activeReciter.subfolder,
        true
      );
      return;
    }

    this.stopAndUnload();
  }

  private startProgressTracking(): void {
    this.stopProgressTracking();
    this.progressInterval = setInterval(() => {
      if (this.sound && this.sound.playing()) {
        const currentSeconds = (this.sound.seek() as number) || 0;
        const totalDuration = this.sound.duration() || 0;
        useAudioStore.getState().setTimeAndDuration(currentSeconds, totalDuration);
      }
    }, 250);
  }

  private stopProgressTracking(): void {
    if (this.progressInterval) {
      clearInterval(this.progressInterval);
      this.progressInterval = null;
    }
  }

  public stopAndUnload(): void {
    this.stopProgressTracking();
    if (this.sound) {
      this.sound.stop();
      this.sound.unload();
      this.sound = null;
    }
    useAudioStore.getState().pause();
  }
}

// Global accessor singleton
export const audioEngine = typeof window !== 'undefined' ? SacredAudioEngine.getInstance() : null!;
