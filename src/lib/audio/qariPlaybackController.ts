'use client';

// ============================================================================
// lib/audio/qariPlaybackController.ts — Centralized Singleton Qari Playback
// Handles synchronous click-stack unlock, 2.5s timeout + onerror failover,
// loadedmetadata phrase seeking, and continuous Mushaf auto-advance.
// ============================================================================

import toast from 'react-hot-toast';
import {
  getSharedAudioElement,
  getPreloadAudioElement,
  unlockAudioSync,
  stopSharedAudio,
} from './iosUnlock';
import { getAyahAudioCandidateUrls } from './qariAudioResolver';
import { getEngineSettingsSnapshot } from '../stores/engineSettingsStore';
import {
  attachMaqamVoiceWarper,
  updateMaqamVoiceWarperConfig,
  type MaqamWarpConfig,
} from './maqamVoiceWarper';

const FAILOVER_TIMEOUT_MS = 2500;

export interface PlayQariAyahOptions {
  reciterIdOrSlug?: string;
  surah: number;
  ayah: number;
  playbackRate?: number;
  volume?: number;
  sliceRatio?: { startRatio: number; endRatio: number };
  maqamWarp?: MaqamWarpConfig;
  showOfflineToast?: boolean;
  onLoading?: (loading: boolean) => void;
  onPlaying?: () => void;
  onEnded?: () => void;
  onBlocked?: () => void;
  onError?: (message: string) => void;
  onMetadata?: (duration: number) => void;
  onTimeUpdate?: (currentTime: number, duration: number) => void;
  mediaTitle?: string;
  mediaArtist?: string;
  onMediaPlay?: () => void;
  onMediaPause?: () => void;
  onMediaPrevious?: () => void;
  onMediaNext?: () => void;
}

let activeControllerSessionId = 0;
let activeFailoverTimer: ReturnType<typeof setTimeout> | null = null;

function clearFailoverTimer() {
  if (activeFailoverTimer) {
    clearTimeout(activeFailoverTimer);
    activeFailoverTimer = null;
  }
}

export function preloadQariAyah(
  reciterIdOrSlug: string,
  surah: number,
  ayah: number
): void {
  if (!getEngineSettingsSnapshot().qariPaceGhostEnabled) return;
  const el = getPreloadAudioElement();
  if (!el) return;
  const candidates = getAyahAudioCandidateUrls(reciterIdOrSlug, surah, ayah);
  if (candidates.length === 0) return;
  if (el.src !== candidates[0]) {
    el.src = candidates[0];
    try {
      el.load();
    } catch {
      // ignore preload errors
    }
  }
}

export function stopQariPlayback(): void {
  activeControllerSessionId += 1;
  clearFailoverTimer();
  stopSharedAudio();
}

export function updateActiveQariMaqamWarp(config: MaqamWarpConfig): void {
  updateMaqamVoiceWarperConfig(getSharedAudioElement(), config);
}

/**
 * Synchronously starts Qari ayah playback on the singleton HTMLAudioElement
 * inside the user's click handler, with 2.5s timeout + onerror failover across
 * verified EveryAyah, Islamic Network, and QuranCDN sources.
 */
export function playQariAyahSync(options: PlayQariAyahOptions): HTMLAudioElement | null {
  unlockAudioSync();
  const el = getSharedAudioElement();
  if (!el) {
    const msg = 'Audio playback is unavailable in this environment.';
    options.onError?.(msg);
    return null;
  }

  const sessionId = ++activeControllerSessionId;
  clearFailoverTimer();

  const candidates = getAyahAudioCandidateUrls(
    options.reciterIdOrSlug ?? 'Husary_128kbps',
    options.surah,
    options.ayah
  );
  let candidateIdx = 0;
  let hasStartedPlaying = false;

  try {
    el.pause();
  } catch {
    // ignore
  }

  el.muted = false;
  el.playbackRate = options.playbackRate ?? 1.0;
  el.volume = options.volume ?? 1.0;
  if (options.maqamWarp) {
    void attachMaqamVoiceWarper(el, options.maqamWarp).catch(() => {});
  } else {
    updateMaqamVoiceWarperConfig(el, {
      enabled: false,
      targetMaqamId: 'bayati',
      targetTonicHz: 146.83,
    });
  }
  options.onLoading?.(true);

  const offlineMsg =
    typeof navigator !== 'undefined' && !navigator.onLine
      ? 'Offline & ayah audio not cached yet. Connect briefly or cache Surahs for offline playback.'
      : 'Qari audio stream timed out across all CDNs. Tap to retry.';

  const advanceFailover = () => {
    if (activeControllerSessionId !== sessionId) return;
    clearFailoverTimer();
    candidateIdx += 1;
    if (candidateIdx < candidates.length) {
      startCandidate(candidates[candidateIdx]);
      return;
    }
    options.onLoading?.(false);
    if (options.showOfflineToast) {
      toast.error(offlineMsg, { id: 'qari-audio-offline' });
    }
    options.onError?.(offlineMsg);
  };

  const startCandidate = (url: string) => {
    if (activeControllerSessionId !== sessionId) return;
    hasStartedPlaying = false;
    clearFailoverTimer();

    // 2.5s automatic failover if a CDN stalls before audio starts playing
    activeFailoverTimer = setTimeout(() => {
      if (activeControllerSessionId === sessionId && !hasStartedPlaying) {
        advanceFailover();
      }
    }, FAILOVER_TIMEOUT_MS);

    el.src = url;
    try {
      el.currentTime = 0;
    } catch {
      // ignore if not seekable yet
    }

    try {
      const playPromise = el.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            if (activeControllerSessionId !== sessionId) return;
            hasStartedPlaying = true;
            clearFailoverTimer();
            options.onLoading?.(false);
            options.onPlaying?.();
          })
          .catch((err: unknown) => {
            if (activeControllerSessionId !== sessionId) return;
            const name = (err as { name?: string })?.name ?? '';
            if (name === 'NotAllowedError') {
              clearFailoverTimer();
              options.onLoading?.(false);
              options.onBlocked?.();
            } else {
              advanceFailover();
            }
          });
      } else {
        hasStartedPlaying = true;
        clearFailoverTimer();
        options.onLoading?.(false);
        options.onPlaying?.();
      }
    } catch (err: unknown) {
      const name = (err as { name?: string })?.name ?? '';
      if (name === 'NotAllowedError') {
        clearFailoverTimer();
        options.onLoading?.(false);
        options.onBlocked?.();
      } else {
        advanceFailover();
      }
    }
  };

  let seekCompleted = !options.sliceRatio;
  let seekFallbackToFull = false;
  let seekTimeoutTimer: ReturnType<typeof setTimeout> | null = null;

  const clearSeekTimer = () => {
    if (seekTimeoutTimer) {
      clearTimeout(seekTimeoutTimer);
      seekTimeoutTimer = null;
    }
  };

  if (options.sliceRatio) {
    seekTimeoutTimer = setTimeout(() => {
      if (activeControllerSessionId === sessionId && !seekCompleted) {
        // Seeking timed out after 300ms: fall back cleanly to 0:00 full-ayah playback
        seekFallbackToFull = true;
        try {
          el.currentTime = 0;
        } catch {
          // ignore
        }
      }
    }, 300);
  }

  el.onloadedmetadata = () => {
    if (activeControllerSessionId !== sessionId) return;
    const dur = Number.isFinite(el.duration) ? el.duration : 0;
    options.onMetadata?.(dur);
    if (options.sliceRatio && !seekFallbackToFull && dur > 0) {
      try {
        el.currentTime = Math.max(0, options.sliceRatio.startRatio * dur);
        seekCompleted = true;
        clearSeekTimer();
      } catch {
        seekFallbackToFull = true;
        clearSeekTimer();
      }
    } else {
      seekCompleted = true;
      clearSeekTimer();
    }
  };

  el.onplaying = () => {
    if (activeControllerSessionId !== sessionId) return;
    hasStartedPlaying = true;
    clearFailoverTimer();
    options.onLoading?.(false);
    options.onPlaying?.();

    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      try {
        const ms = navigator.mediaSession;
        if (typeof MediaMetadata !== 'undefined') {
          ms.metadata = new MediaMetadata({
            title: options.mediaTitle ?? `Surah ${options.surah} · Ayah ${options.ayah}`,
            artist: options.mediaArtist ?? 'Quranic Recitation',
            album: 'Tajweed & Quranic Arabic Learning Institute',
          });
        }
        ms.playbackState = 'playing';
        ms.setActionHandler('play', options.onMediaPlay ?? (() => el.play().catch(() => {})));
        ms.setActionHandler('pause', options.onMediaPause ?? (() => el.pause()));
        ms.setActionHandler('previoustrack', options.onMediaPrevious ?? null);
        ms.setActionHandler('nexttrack', options.onMediaNext ?? null);
      } catch {
        // Ignore MediaSession errors on unsupported browsers
      }
    }
  };

  el.ontimeupdate = () => {
    if (activeControllerSessionId !== sessionId) return;
    const dur = Number.isFinite(el.duration) ? el.duration : 0;
    options.onTimeUpdate?.(el.currentTime || 0, dur);
    if (
      options.sliceRatio &&
      !seekFallbackToFull &&
      dur > 0 &&
      el.currentTime >= options.sliceRatio.endRatio * dur
    ) {
      el.pause();
      el.ontimeupdate = null;
      clearFailoverTimer();
      clearSeekTimer();
      options.onEnded?.();
    }
  };

  el.onended = () => {
    if (activeControllerSessionId !== sessionId) return;
    el.ontimeupdate = null;
    clearFailoverTimer();
    clearSeekTimer();
    options.onEnded?.();
  };

  el.onerror = () => {
    advanceFailover();
  };

  startCandidate(candidates[0]);
  return el;
}
