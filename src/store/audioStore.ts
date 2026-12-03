// ============================================================================
// store/audioStore.ts — Sacred Audio Player & Maqam Acoustics State
// ============================================================================

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Reciter, MaqamMetadata, QiraatType } from '@/types/quran';
import type { MaqamIdentificationResult } from '@/lib/audio/pitchEngine';
import type {
  LahnJaliLetterDiff,
  ReverifyFullTakeResult,
} from '@/lib/audio/unifiedRecitationEvaluator';
import { RECITERS, MAQAM_METADATA } from '@/types/quran';
import { isOnnxAsrEnabled, setOnnxAsrEnabled } from '@/lib/audio/quranAsrClient';

export type LoopMode = 'none' | 'ayah' | 'surah';
export type RepeatMode = 'off' | 'ayah' | 'surah';
export type AyahRepeatTarget = 1 | 3 | 'infinite';

export interface LiveRecitedWord {
  surah: number;
  ayah: number;
  wordIndex: number; // 0-based within ayah
  confidence: number;
  flaggedErrorIndices?: number[];
  suspectedErrorIndices?: number[];
  resolvedWordIndices?: number[];
  haltedWordIndex?: number | null;
  flaggedCharIndicesByWord?: Record<number, number>;
}

export interface SessionMistakeEntry {
  id: string;
  surah: number;
  ayah: number;
  wordIndex0: number;
  expectedWord: string;
  observedWord?: string;
  errorClass: string;
  state: 'suspected' | 'confirmed' | 'resolved' | 'uncertain';
  letterDiff?: LahnJaliLetterDiff | null;
}

export type MushafWordHighlightState = 'active' | 'recited' | 'suspected' | 'error' | 'resolved' | 'idle';

export function getMushafWordHighlightState(
  liveRecitedWord: LiveRecitedWord | null,
  surahNumber: number,
  ayahNumber: number,
  wordIndex: number
): MushafWordHighlightState {
  if (!liveRecitedWord || liveRecitedWord.surah !== surahNumber) return 'idle';
  if (liveRecitedWord.ayah === ayahNumber) {
    if (liveRecitedWord.flaggedErrorIndices?.includes(wordIndex)) return 'error';
    if (liveRecitedWord.suspectedErrorIndices?.includes(wordIndex)) return 'suspected';
    if (wordIndex === liveRecitedWord.wordIndex) return 'active';
    if (liveRecitedWord.resolvedWordIndices?.includes(wordIndex)) return 'resolved';
    if (wordIndex < liveRecitedWord.wordIndex) return 'recited';
    return 'idle';
  }
  if (ayahNumber < liveRecitedWord.ayah) return 'recited';
  return 'idle';
}

export interface AudioState {
  // Playback Status
  isPlaying: boolean;
  userPaused: boolean;
  isBuffering: boolean;
  autoplayBlocked: boolean;
  autoAdvance: boolean;
  neuralAsrEnabled: boolean;
  deepPronunciationCheckEnabled: boolean;
  repeatMode: RepeatMode;
  ayahRepeatTarget: AyahRepeatTarget;
  ayahRepeatRemaining: number;
  totalAyahsInSurah: number;
  currentSurah: number;
  currentAyah: number;
  currentTime: number;
  duration: number;
  volume: number; // 0.0 - 1.0
  playbackSpeed: number; // 0.75, 1.0, 1.25, 1.5
  loopMode: LoopMode;

  // Reciter & Sacred Acoustics
  activeReciter: Reciter;
  activeMaqam: MaqamMetadata;
  activeQiraat: QiraatType;
  detectedRefMaqam: MaqamIdentificationResult | null;
  detectedUserMaqam: MaqamIdentificationResult | null;
  maqamMatchPct: number | null;
  liveRecitedWord: LiveRecitedWord | null;
  livePreambleState: 'none' | 'istiadhah' | 'bismillah';
  sessionMistakes: SessionMistakeEntry[];
  dismissedMistakeIds: string[];
  lastTakePcm16k: Float32Array | null;
  lastTakeAudioUrl: string | null;
  lastTakeBounds: { surah: number; ayah: number; expectedWords: string[] } | null;
  reverifyResult: ReverifyFullTakeResult | null;

  // Actions
  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  seek: (seconds: number) => void;
  setVolume: (volume: number) => void;
  setPlaybackSpeed: (speed: number) => void;
  setLoopMode: (mode: LoopMode) => void;
  setAutoAdvance: (autoAdvance: boolean) => void;
  setNeuralAsrEnabled: (enabled: boolean) => void;
  setDeepPronunciationCheckEnabled: (enabled: boolean) => void;
  setRepeatMode: (mode: RepeatMode) => void;
  setAyahRepeatTarget: (target: AyahRepeatTarget) => void;
  consumeAyahRepeat: () => boolean;
  setTotalAyahsInSurah: (total: number) => void;
  setReciter: (reciterId: string) => void;
  setCurrentTrack: (surah: number, ayah: number) => void;
  setTimeAndDuration: (time: number, duration: number) => void;
  setBuffering: (buffering: boolean) => void;
  setAutoplayBlocked: (blocked: boolean) => void;
  setLiveRecitedWord: (word: LiveRecitedWord | null) => void;
  setLivePreambleState: (state: 'none' | 'istiadhah' | 'bismillah') => void;
  setSessionMistakes: (mistakes: SessionMistakeEntry[]) => void;
  dismissSessionMistake: (id: string) => void;
  clearSessionMistakes: () => void;
  setLastTakeBuffer: (payload: {
    pcm16k: Float32Array;
    audioUrl: string | null;
    surah: number;
    ayah: number;
    expectedWords: string[];
  }) => void;
  setReverifyResult: (result: ReverifyFullTakeResult | null) => void;
  clearLastTakeBuffer: () => void;
  setLiveMaqamTelemetry: (payload: {
    refMaqam?: MaqamIdentificationResult | null;
    userMaqam?: MaqamIdentificationResult | null;
    matchPct?: number | null;
  }) => void;
}

const DEFAULT_RECITER = RECITERS[0]; // Mishary Rashid Alafasy
const DEFAULT_MAQAM = MAQAM_METADATA[DEFAULT_RECITER.maqam];

export const useAudioStore = create<AudioState>()(
  persist(
    (set, get) => ({
      isPlaying: false,
      userPaused: false,
      isBuffering: false,
      autoplayBlocked: false,
      autoAdvance: true,
      neuralAsrEnabled: typeof window !== 'undefined' ? isOnnxAsrEnabled() : false,
      deepPronunciationCheckEnabled: true,
      repeatMode: 'off',
      ayahRepeatTarget: 1,
      ayahRepeatRemaining: 0,
      totalAyahsInSurah: 7,
      currentSurah: 1,
      currentAyah: 1,
      currentTime: 0,
      duration: 0,
      volume: 0.85,
      playbackSpeed: 1.0,
      loopMode: 'none',

      activeReciter: DEFAULT_RECITER,
      activeMaqam: DEFAULT_MAQAM,
      activeQiraat: DEFAULT_RECITER.qiraat,
      detectedRefMaqam: null,
      detectedUserMaqam: null,
      maqamMatchPct: null,
      liveRecitedWord: null,
      livePreambleState: 'none',
      sessionMistakes: [],
      dismissedMistakeIds: [],
      lastTakePcm16k: null,
      lastTakeAudioUrl: null,
      lastTakeBounds: null,
      reverifyResult: null,

      play: () => set({ isPlaying: true, userPaused: false, autoplayBlocked: false }),
      pause: () => set({ isPlaying: false, userPaused: true }),
      togglePlay: () =>
        set((state) => ({
          isPlaying: !state.isPlaying,
          userPaused: state.isPlaying,
          autoplayBlocked: false,
        })),

      seek: (seconds) => set({ currentTime: seconds }),

      setVolume: (volume) => set({ volume: Math.max(0, Math.min(1, volume)) }),

      setPlaybackSpeed: (speed) => set({ playbackSpeed: speed }),

      setLoopMode: (mode) =>
        set({
          loopMode: mode,
          repeatMode: mode === 'none' ? 'off' : mode,
        }),
      setAutoAdvance: (autoAdvance) => set({ autoAdvance }),
      setNeuralAsrEnabled: (enabled) => {
        setOnnxAsrEnabled(enabled);
        set({ neuralAsrEnabled: enabled });
      },
      setDeepPronunciationCheckEnabled: (enabled) =>
        set({ deepPronunciationCheckEnabled: enabled }),
      setRepeatMode: (repeatMode) =>
        set({
          repeatMode,
          loopMode: repeatMode === 'off' ? 'none' : repeatMode,
        }),
      setAyahRepeatTarget: (target) =>
        set({
          ayahRepeatTarget: target,
          ayahRepeatRemaining: target === 'infinite' ? 999999 : target - 1,
          repeatMode: target === 'infinite' ? 'ayah' : 'off',
          loopMode: target === 'infinite' ? 'ayah' : 'none',
        }),
      consumeAyahRepeat: () => {
        const st = get();
        if (st.ayahRepeatTarget === 'infinite' || st.repeatMode === 'ayah') {
          return true;
        }
        if (st.ayahRepeatRemaining > 0) {
          set({ ayahRepeatRemaining: st.ayahRepeatRemaining - 1 });
          return true;
        }
        // Reset remaining for next ayah
        set({ ayahRepeatRemaining: st.ayahRepeatTarget === 3 ? 2 : 0 });
        return false;
      },
      setTotalAyahsInSurah: (total) =>
        set({ totalAyahsInSurah: Math.max(1, total) }),

      setReciter: (reciterId) => {
        const found = RECITERS.find((r) => r.id === reciterId);
        if (found) {
          const maqam = MAQAM_METADATA[found.maqam] || DEFAULT_MAQAM;
          set({
            activeReciter: found,
            activeMaqam: maqam,
            activeQiraat: found.qiraat,
          });
        }
      },

      setCurrentTrack: (surah, ayah) =>
        set({
          currentSurah: surah,
          currentAyah: ayah,
          currentTime: 0,
        }),

      setTimeAndDuration: (time, duration) =>
        set({
          currentTime: time,
          duration: duration || 0,
        }),

      setBuffering: (buffering) => set({ isBuffering: buffering }),
      setAutoplayBlocked: (blocked) => set({ autoplayBlocked: blocked }),
      setLiveRecitedWord: (liveRecitedWord) => set({ liveRecitedWord }),
      setLivePreambleState: (livePreambleState) => set({ livePreambleState }),
      setSessionMistakes: (sessionMistakes) => set({ sessionMistakes }),
      dismissSessionMistake: (id) =>
        set((state) => {
          const target = state.sessionMistakes.find((m) => m.id === id);
          const nextMistakes = state.sessionMistakes.filter((m) => m.id !== id);
          const nextDismissed = state.dismissedMistakeIds.includes(id)
            ? state.dismissedMistakeIds
            : [...state.dismissedMistakeIds, id];
          let nextLive = state.liveRecitedWord;
          if (nextLive && target && nextLive.ayah === target.ayah) {
            const remainingForAyah = nextMistakes.filter((m) => m.ayah === target.ayah);
            nextLive = {
              ...nextLive,
              flaggedErrorIndices: remainingForAyah
                .filter((m) => m.state === 'confirmed')
                .map((m) => m.wordIndex0),
              suspectedErrorIndices: remainingForAyah
                .filter((m) => m.state === 'suspected')
                .map((m) => m.wordIndex0),
              haltedWordIndex:
                nextLive.haltedWordIndex === target.wordIndex0
                  ? remainingForAyah[0]?.wordIndex0 ?? null
                  : nextLive.haltedWordIndex,
            };
          }
          return {
            sessionMistakes: nextMistakes,
            dismissedMistakeIds: nextDismissed,
            liveRecitedWord: nextLive,
          };
        }),
      clearSessionMistakes: () =>
        set({ sessionMistakes: [], dismissedMistakeIds: [], livePreambleState: 'none' }),
      setLastTakeBuffer: (payload) =>
        set({
          lastTakePcm16k: payload.pcm16k,
          lastTakeAudioUrl: payload.audioUrl,
          lastTakeBounds: {
            surah: payload.surah,
            ayah: payload.ayah,
            expectedWords: payload.expectedWords,
          },
          reverifyResult: null,
        }),
      setReverifyResult: (reverifyResult) => set({ reverifyResult }),
      clearLastTakeBuffer: () =>
        set({
          lastTakePcm16k: null,
          lastTakeAudioUrl: null,
          lastTakeBounds: null,
          reverifyResult: null,
        }),

      setLiveMaqamTelemetry: (payload) =>
        set((state) => ({
          detectedRefMaqam:
            payload.refMaqam !== undefined ? payload.refMaqam : state.detectedRefMaqam,
          detectedUserMaqam:
            payload.userMaqam !== undefined ? payload.userMaqam : state.detectedUserMaqam,
          maqamMatchPct:
            payload.matchPct !== undefined ? payload.matchPct : state.maqamMatchPct,
        })),
    }),
    {
      name: 'antigravity-audio-storage',
      storage: createJSONStorage(() => (typeof window !== 'undefined' ? localStorage : sessionStorage)),
      partialize: (state) => ({
        volume: state.volume,
        playbackSpeed: state.playbackSpeed,
        loopMode: state.loopMode,
        repeatMode: state.repeatMode,
        autoAdvance: state.autoAdvance,
        activeReciter: state.activeReciter,
      }),
    }
  )
);
