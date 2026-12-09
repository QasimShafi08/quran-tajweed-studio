import { getAyahAudioCandidateUrls } from './qariAudioResolver';
import type { MushafPageData } from '../quran/mushafLoader';

export const LISTEN_PREFS_STORAGE_KEY = 'itqan_listen_prefs';

export const SURAH_AYAH_COUNTS = [
  7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98, 135,
  112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45, 83, 182, 88, 75, 85,
  54, 53, 89, 59, 37, 35, 38, 29, 18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13,
  14, 11, 11, 18, 12, 12, 30, 52, 52, 44, 28, 28, 20, 56, 40, 31, 50, 40, 46, 42,
  29, 19, 36, 25, 22, 17, 19, 26, 30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11,
  11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6,
] as const;

export interface AyahRef {
  surah: number;
  ayah: number;
}

export type RepeatCountOption = 1 | 2 | 3;
export type PlaybackRateOption = 0.5 | 0.75 | 1 | 1.25 | 1.5;
export type ShadowPauseMultiplier = 0 | 1 | 1.5;
export type RangePlayerStatus = 'idle' | 'playing' | 'paused' | 'shadow_pause';

export const SHADOW_PAUSE_MIN_MS = 1500;
export const SHADOW_PAUSE_MAX_MS = 25000;

export interface RangePlayerConfig {
  repeatCount: RepeatCountOption;
  playbackRate: PlaybackRateOption;
  shadowPauseMultiplier: ShadowPauseMultiplier;
}

export interface ListenPrefs {
  repeatCount: RepeatCountOption;
  playbackRate: PlaybackRateOption;
  shadowPauseMultiplier?: ShadowPauseMultiplier;
}

export function computeShadowPauseDurationMs(
  ayahDurationMs: number,
  multiplier: ShadowPauseMultiplier
): number {
  if (multiplier <= 0) return 0;
  const safeDuration = Number.isFinite(ayahDurationMs) && ayahDurationMs > 0 ? ayahDurationMs : 0;
  const scaled = Math.round(safeDuration * multiplier);
  return Math.max(SHADOW_PAUSE_MIN_MS, Math.min(SHADOW_PAUSE_MAX_MS, scaled));
}

export function clampAyahRef(ref: AyahRef): AyahRef {
  const surah = Math.max(1, Math.min(114, Math.floor(ref.surah || 1)));
  const maxAyah = SURAH_AYAH_COUNTS[surah - 1] ?? 7;
  const ayah = Math.max(1, Math.min(maxAyah, Math.floor(ref.ayah || 1)));
  return { surah, ayah };
}

export function isAyahLessOrEqual(a: AyahRef, b: AyahRef): boolean {
  if (a.surah !== b.surah) return a.surah < b.surah;
  return a.ayah <= b.ayah;
}

export function nextAyahRef(cur: AyahRef): AyahRef | null {
  const clamped = clampAyahRef(cur);
  const maxAyah = SURAH_AYAH_COUNTS[clamped.surah - 1];
  if (clamped.ayah < maxAyah) {
    return { surah: clamped.surah, ayah: clamped.ayah + 1 };
  }
  if (clamped.surah < 114) {
    return { surah: clamped.surah + 1, ayah: 1 };
  }
  return null;
}

export function getGlobalAyahOrdinal(ref: AyahRef): number {
  const clamped = clampAyahRef(ref);
  let offset = 0;
  for (let i = 0; i < clamped.surah - 1; i += 1) {
    offset += SURAH_AYAH_COUNTS[i];
  }
  return offset + clamped.ayah;
}

export function countAyahsInRange(from: AyahRef, to: AyahRef): number {
  const a = clampAyahRef(from);
  const b = clampAyahRef(to);
  if (!isAyahLessOrEqual(a, b)) return 0;
  return getGlobalAyahOrdinal(b) - getGlobalAyahOrdinal(a) + 1;
}

export function clampRangeToValid(
  from: AyahRef,
  to: AyahRef
): { from: AyahRef; to: AyahRef } {
  const safeFrom = clampAyahRef(from);
  const safeTo = clampAyahRef(to);
  if (isAyahLessOrEqual(safeFrom, safeTo)) {
    return { from: safeFrom, to: safeTo };
  }
  return { from: safeFrom, to: safeFrom };
}

export function advanceRepeatOrAyah(params: {
  current: AyahRef;
  currentRepeat: number;
  repeatCount: RepeatCountOption;
  to: AyahRef;
}):
  | { done: false; current: AyahRef; currentRepeat: number; ayahChanged: boolean }
  | { done: true } {
  if (params.currentRepeat < params.repeatCount) {
    return {
      done: false,
      current: params.current,
      currentRepeat: params.currentRepeat + 1,
      ayahChanged: false,
    };
  }
  const next = nextAyahRef(params.current);
  if (next && isAyahLessOrEqual(next, params.to)) {
    return {
      done: false,
      current: next,
      currentRepeat: 1,
      ayahChanged: true,
    };
  }
  return { done: true };
}

export interface AyahEndedDecision {
  action: 'stop' | 'repeat_ayah' | 'advance';
  next?: AyahRef;
}

/**
 * Pure decision helper for single-track / Mushaf / Surah audio playback when
 * an ayah track finishes playing.
 */
export function resolveNextAyahOnEnded(params: {
  current: AyahRef;
  userPaused: boolean;
  shouldRepeatAyah: boolean;
  repeatMode: 'off' | 'ayah' | 'surah';
  autoAdvance: boolean;
}): AyahEndedDecision {
  if (params.userPaused) {
    return { action: 'stop' };
  }
  if (params.shouldRepeatAyah || params.repeatMode === 'ayah') {
    return { action: 'repeat_ayah', next: clampAyahRef(params.current) };
  }
  const clamped = clampAyahRef(params.current);
  const maxAyahs = SURAH_AYAH_COUNTS[clamped.surah - 1] ?? 286;
  if (clamped.ayah >= maxAyahs && params.repeatMode === 'surah') {
    return { action: 'advance', next: { surah: clamped.surah, ayah: 1 } };
  }
  if (params.autoAdvance) {
    const next = nextAyahRef(clamped);
    if (next) {
      return { action: 'advance', next };
    }
  }
  return { action: 'stop' };
}

export function loadListenPrefs(): ListenPrefs {
  if (typeof window === 'undefined') {
    return { repeatCount: 1, playbackRate: 1, shadowPauseMultiplier: 0 };
  }
  try {
    const raw = window.localStorage.getItem(LISTEN_PREFS_STORAGE_KEY);
    if (!raw) return { repeatCount: 1, playbackRate: 1, shadowPauseMultiplier: 0 };
    const parsed = JSON.parse(raw) as Partial<ListenPrefs>;
    const repeatCount: RepeatCountOption =
      parsed.repeatCount === 1 || parsed.repeatCount === 2 || parsed.repeatCount === 3
        ? parsed.repeatCount
        : 1;
    const playbackRate: PlaybackRateOption =
      parsed.playbackRate === 0.5 ||
      parsed.playbackRate === 0.75 ||
      parsed.playbackRate === 1 ||
      parsed.playbackRate === 1.25 ||
      parsed.playbackRate === 1.5
        ? parsed.playbackRate
        : 1;
    const shadowPauseMultiplier: ShadowPauseMultiplier =
      parsed.shadowPauseMultiplier === 1 || parsed.shadowPauseMultiplier === 1.5
        ? parsed.shadowPauseMultiplier
        : 0;
    return { repeatCount, playbackRate, shadowPauseMultiplier };
  } catch {
    return { repeatCount: 1, playbackRate: 1, shadowPauseMultiplier: 0 };
  }
}

export function saveListenPrefs(prefs: ListenPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LISTEN_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

const surahPagesCache = new Map<number, number[]>();
const surahAudioCache = new Map<string, string[]>();

export interface ResolvedAyahPlaybackInfo {
  audioUrl: string;
  candidateUrls: string[];
  pageNumber: number;
}

export async function resolveAyahPlaybackInfo(
  ref: AyahRef,
  reciterIdOrSlug: string,
  activePageData?: MushafPageData | null
): Promise<ResolvedAyahPlaybackInfo> {
  const safe = clampAyahRef(ref);
  const candidateUrls = getAyahAudioCandidateUrls(reciterIdOrSlug, safe.surah, safe.ayah);
  const audioCacheKey = `${reciterIdOrSlug}:${safe.surah}`;
  const cachedAudio = surahAudioCache.get(audioCacheKey);
  const audioUrl = cachedAudio?.[safe.ayah - 1] ?? candidateUrls[0] ?? '';

  // Fast path 1: check active MushafPageData
  if (
    activePageData &&
    activePageData.ayahs.some(
      (a) => a.surahNumber === safe.surah && a.ayahNumber === safe.ayah
    )
  ) {
    return {
      audioUrl,
      candidateUrls,
      pageNumber: activePageData.pageNumber,
    };
  }

  // Fast path 2: in-memory surahPagesCache
  const cachedPages = surahPagesCache.get(safe.surah);
  if (cachedPages && cachedPages[safe.ayah - 1]) {
    return {
      audioUrl,
      candidateUrls,
      pageNumber: cachedPages[safe.ayah - 1],
    };
  }

  // Network path: fetch surah ayah page metadata
  let pageNumber = activePageData?.pageNumber ?? 1;
  if (typeof fetch !== 'undefined') {
    try {
      const res = await fetch(
        `https://api.alquran.cloud/v1/surah/${safe.surah}/quran-uthmani`
      );
      if (res.ok) {
        const json = (await res.json()) as {
          data?: { ayahs?: Array<{ numberInSurah: number; page?: number }> };
        };
        const ayahs = json.data?.ayahs ?? [];
        const pages = ayahs.map((a) => a.page ?? 1);
        if (pages.length > 0) {
          surahPagesCache.set(safe.surah, pages);
          pageNumber = pages[safe.ayah - 1] ?? pageNumber;
        }
      }
    } catch {
      // fall back to activePageData pageNumber
    }
  }

  if (candidateUrls.length > 0) {
    const existingList = surahAudioCache.get(audioCacheKey) ?? [];
    existingList[safe.ayah - 1] = audioUrl;
    surahAudioCache.set(audioCacheKey, existingList);
  }

  return { audioUrl, candidateUrls, pageNumber };
}
