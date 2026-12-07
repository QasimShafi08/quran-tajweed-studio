import { create } from 'zustand';
import { normalizeArabicSkeleton } from '../asr/reshape';
import {
  findAnywhereInQuran,
  getLoadedQuranIndex,
  type FlattenedQuranIndex,
} from '../quran/quranIndex';

export const TARAWIH_STORAGE_KEY = 'qts_tarawih_tracker';

export type TarawihRakaatTarget = 8 | 20;

export interface TarawihLocation {
  surah: number;
  ayah: number;
  page: number;
}

export interface TarawihNightProgress {
  completedJuz: number[];
  completedPages: number[];
  rakaatCompleted: number;
}

export interface TarawihPersistedState {
  activeNight: number; // 1..30
  rakaatTarget: TarawihRakaatTarget; // 8 | 20
  currentRakaah: number; // 0..20
  nights: Record<number, TarawihNightProgress>;
  lastStoppedLocation: TarawihLocation;
}

export interface TarawihAutoFollowResult {
  matched: boolean;
  surah: number;
  ayah: number;
  page: number;
  wordIndex: number;
  score: number;
  jumpedSurah: boolean;
}

const DEFAULT_PERSISTED: TarawihPersistedState = {
  activeNight: 1,
  rakaatTarget: 8,
  currentRakaah: 0,
  nights: {},
  lastStoppedLocation: { surah: 1, ayah: 1, page: 1 },
};

function clampNight(n: number): number {
  if (!Number.isFinite(n)) return 1;
  return Math.max(1, Math.min(30, Math.floor(n)));
}

function loadTarawihState(): TarawihPersistedState {
  if (typeof window === 'undefined') return { ...DEFAULT_PERSISTED, nights: {} };
  try {
    const raw = window.localStorage.getItem(TARAWIH_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PERSISTED, nights: {} };
    const parsed = JSON.parse(raw) as Partial<TarawihPersistedState>;
    const activeNight = clampNight(parsed.activeNight ?? 1);
    const rakaatTarget: TarawihRakaatTarget = parsed.rakaatTarget === 20 ? 20 : 8;
    const currentRakaah = Math.max(
      0,
      Math.min(rakaatTarget, Math.floor(parsed.currentRakaah ?? 0))
    );
    const lastStoppedLocation: TarawihLocation =
      parsed.lastStoppedLocation &&
      typeof parsed.lastStoppedLocation.surah === 'number' &&
      typeof parsed.lastStoppedLocation.ayah === 'number' &&
      typeof parsed.lastStoppedLocation.page === 'number'
        ? parsed.lastStoppedLocation
        : { surah: 1, ayah: 1, page: 1 };

    return {
      activeNight,
      rakaatTarget,
      currentRakaah,
      nights: parsed.nights && typeof parsed.nights === 'object' ? parsed.nights : {},
      lastStoppedLocation,
    };
  } catch {
    return { ...DEFAULT_PERSISTED, nights: {} };
  }
}

function saveTarawihState(state: TarawihPersistedState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TARAWIH_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export interface TarawihTrackerStore extends TarawihPersistedState {
  setActiveNight: (night: number) => void;
  setRakaatTarget: (target: TarawihRakaatTarget) => void;
  stepRakaat: (delta?: number) => void;
  recordNightProgress: (night: number, juz: number, page: number) => void;
  setLastStoppedLocation: (loc: TarawihLocation) => void;
}

const initialTarawih = loadTarawihState();

export const useTarawihStore = create<TarawihTrackerStore>((set) => ({
  ...initialTarawih,

  setActiveNight: (night) =>
    set((s) => {
      const clamped = clampNight(night);
      const existing = s.nights[clamped];
      const next: TarawihPersistedState = {
        activeNight: clamped,
        rakaatTarget: s.rakaatTarget,
        currentRakaah: existing
          ? Math.min(s.rakaatTarget, existing.rakaatCompleted)
          : 0,
        nights: s.nights,
        lastStoppedLocation: s.lastStoppedLocation,
      };
      saveTarawihState(next);
      return next;
    }),

  setRakaatTarget: (target) =>
    set((s) => {
      const safeTarget: TarawihRakaatTarget = target === 20 ? 20 : 8;
      const next: TarawihPersistedState = {
        activeNight: s.activeNight,
        rakaatTarget: safeTarget,
        currentRakaah: Math.min(safeTarget, s.currentRakaah),
        nights: s.nights,
        lastStoppedLocation: s.lastStoppedLocation,
      };
      saveTarawihState(next);
      return next;
    }),

  stepRakaat: (delta = 2) =>
    set((s) => {
      const rawNext = s.currentRakaah + delta;
      const rolled =
        rawNext > s.rakaatTarget ? 0 : Math.max(0, rawNext);
      const prevNight = s.nights[s.activeNight] ?? {
        completedJuz: [],
        completedPages: [],
        rakaatCompleted: 0,
      };
      const nextNights: Record<number, TarawihNightProgress> = {
        ...s.nights,
        [s.activeNight]: {
          ...prevNight,
          rakaatCompleted: rolled,
        },
      };
      const next: TarawihPersistedState = {
        activeNight: s.activeNight,
        rakaatTarget: s.rakaatTarget,
        currentRakaah: rolled,
        nights: nextNights,
        lastStoppedLocation: s.lastStoppedLocation,
      };
      saveTarawihState(next);
      return next;
    }),

  recordNightProgress: (night, juz, page) =>
    set((s) => {
      const n = clampNight(night);
      const prev = s.nights[n] ?? {
        completedJuz: [],
        completedPages: [],
        rakaatCompleted: s.currentRakaah,
      };
      const juzSet = new Set(prev.completedJuz);
      if (juz >= 1 && juz <= 30) juzSet.add(juz);
      const pageSet = new Set(prev.completedPages);
      if (page >= 1 && page <= 604) pageSet.add(page);

      const nextNights: Record<number, TarawihNightProgress> = {
        ...s.nights,
        [n]: {
          ...prev,
          completedJuz: Array.from(juzSet).sort((a, b) => a - b),
          completedPages: Array.from(pageSet).sort((a, b) => a - b),
        },
      };
      const next: TarawihPersistedState = {
        activeNight: s.activeNight,
        rakaatTarget: s.rakaatTarget,
        currentRakaah: s.currentRakaah,
        nights: nextNights,
        lastStoppedLocation: s.lastStoppedLocation,
      };
      saveTarawihState(next);
      return next;
    }),

  setLastStoppedLocation: (loc) =>
    set((s) => {
      const next: TarawihPersistedState = {
        activeNight: s.activeNight,
        rakaatTarget: s.rakaatTarget,
        currentRakaah: s.currentRakaah,
        nights: s.nights,
        lastStoppedLocation: loc,
      };
      saveTarawihState(next);
      return next;
    }),
}));

/**
 * Hands-free Imam live follower: locates the Imam anywhere in the Quran
 * via findAnywhereInQuran() and returns the new (surah, ayah, page) with
 * zero mistake alerts.
 */
export function stepTarawihAutoFollow(
  transcript: string,
  currentSurah: number,
  currentAyah: number,
  index: FlattenedQuranIndex | null = getLoadedQuranIndex()
): TarawihAutoFollowResult {
  const tokens = normalizeArabicSkeleton(transcript);
  if (!index || tokens.length < 3) {
    return {
      matched: false,
      surah: currentSurah,
      ayah: currentAyah,
      page: 1,
      wordIndex: 0,
      score: 0,
      jumpedSurah: false,
    };
  }

  const query = tokens.slice(-4);
  const match = findAnywhereInQuran(query, 0.78, index);
  if (!match) {
    return {
      matched: false,
      surah: currentSurah,
      ayah: currentAyah,
      page: 1,
      wordIndex: 0,
      score: 0,
      jumpedSurah: false,
    };
  }

  return {
    matched: true,
    surah: match.ref.surah,
    ayah: match.ref.ayah,
    page: match.ref.page,
    wordIndex: match.wordIndex,
    score: match.score,
    jumpedSurah: match.ref.surah !== currentSurah,
  };
}
