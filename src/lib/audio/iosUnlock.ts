// Valid 44-byte silent mono 8kHz PCM WAV data URI for iOS/Chrome synchronous gesture priming
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

let sharedUnlockCtx: AudioContext | null = null;
let sharedAudioElement: HTMLAudioElement | null = null;
let sharedPreloadElement: HTMLAudioElement | null = null;
let audioGesturePrimed = false;
let globalUnlockInstalled = false;
let hasObservedUserGesture = false;
let currentActiveSessionId = 0;

function canUnlockAudioNow(): boolean {
  if (hasObservedUserGesture) return true;
  if (typeof navigator !== 'undefined' && 'userActivation' in navigator && navigator.userActivation) {
    return Boolean(navigator.userActivation.isActive || navigator.userActivation.hasBeenActive);
  }
  return !globalUnlockInstalled;
}

declare global {
  interface Window {
    __quranSingletonAudio?: HTMLAudioElement;
    __quranPreloadAudio?: HTMLAudioElement;
  }
}

/**
 * Returns the persistent global singleton HTMLAudioElement reused across playback actions
 * so browser gesture unlock persists on iOS Safari and Android Chrome.
 */
export function getSharedAudioElement(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  if (!sharedAudioElement) {
    if (window.__quranSingletonAudio) {
      sharedAudioElement = window.__quranSingletonAudio;
      return sharedAudioElement;
    }
    const audio = document.createElement('audio');
    audio.setAttribute('playsinline', 'true');
    audio.setAttribute('webkit-playsinline', 'true');
    audio.preload = 'auto';
    audio.crossOrigin = 'anonymous';
    audio.style.display = 'none';
    if (document.body) {
      document.body.appendChild(audio);
    }
    sharedAudioElement = audio;
    window.__quranSingletonAudio = audio;
  }
  return sharedAudioElement;
}

/**
 * Returns the dedicated singleton preload <audio> element (window.__quranPreloadAudio)
 * used to warm the next ayah cleanly without interrupting active playback.
 */
export function getPreloadAudioElement(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  if (!sharedPreloadElement) {
    if (window.__quranPreloadAudio) {
      sharedPreloadElement = window.__quranPreloadAudio;
      return sharedPreloadElement;
    }
    const audio = document.createElement('audio');
    audio.preload = 'auto';
    audio.crossOrigin = 'anonymous';
    audio.style.display = 'none';
    if (document.body) {
      document.body.appendChild(audio);
    }
    sharedPreloadElement = audio;
    window.__quranPreloadAudio = audio;
  }
  return sharedPreloadElement;
}

/**
 * Synchronously resumes shared AudioContext and primes the singleton HTMLAudioElement
 * inside the active user tap/click/keydown stack (never awaiting before .play()).
 */
export function unlockAudioSync(): void {
  if (typeof window === 'undefined') return;
  if (!canUnlockAudioNow()) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      if (!sharedUnlockCtx || sharedUnlockCtx.state === 'closed') {
        sharedUnlockCtx = new AudioCtx();
      }
      if (sharedUnlockCtx.state === 'suspended') {
        sharedUnlockCtx.resume().catch(() => {});
      }
    }
  } catch {
    // Ignore AudioContext availability issues cleanly
  }

  // Only prime with silent WAV if nothing has been unlocked yet and no real audio is loaded/playing
  const el = getSharedAudioElement();
  if (el && !audioGesturePrimed && !el.currentSrc && el.paused) {
    try {
      const prevMuted = el.muted;
      el.muted = true;
      el.src = SILENT_WAV_DATA_URI;
      const primePromise = el.play();
      if (primePromise && typeof primePromise.then === 'function') {
        primePromise
          .then(() => {
            audioGesturePrimed = true;
            if (el.src === SILENT_WAV_DATA_URI) {
              el.pause();
              el.removeAttribute('src');
              el.load();
            }
            el.muted = prevMuted;
          })
          .catch(() => {
            el.muted = prevMuted;
          });
      } else {
        audioGesturePrimed = true;
        el.muted = prevMuted;
      }
    } catch {
      // Ignore silent priming errors
    }
  }
}

/**
 * Installs global { once: true, passive: true } listeners on pointerdown, touchstart,
 * and keydown so the very first user gesture unlocks AudioContext + singleton <audio>.
 */
export function installGlobalAudioGestureUnlock(): () => void {
  if (typeof window === 'undefined' || globalUnlockInstalled) return () => {};
  globalUnlockInstalled = true;

  const onFirstGesture = () => {
    hasObservedUserGesture = true;
    unlockAudioSync();
  };

  window.addEventListener('pointerdown', onFirstGesture, { once: true, passive: true });
  window.addEventListener('touchstart', onFirstGesture, { once: true, passive: true });
  window.addEventListener('keydown', onFirstGesture, { once: true, passive: true });

  return () => {
    window.removeEventListener('pointerdown', onFirstGesture);
    window.removeEventListener('touchstart', onFirstGesture);
    window.removeEventListener('keydown', onFirstGesture);
    globalUnlockInstalled = false;
  };
}

export interface SyncPlayAudioOptions {
  playbackRate?: number;
  volume?: number;
  fallbackUrls?: string[];
  sliceRatio?: { startRatio: number; endRatio: number };
  onEnded?: () => void;
  onError?: () => void;
  onBlocked?: () => void;
  onPlaying?: () => void;
}

/**
 * Synchronously assigns src and calls .play() on the singleton HTMLAudioElement inside
 * a direct click/tap handler call stack, preventing NotAllowedError autoplay blocks.
 * Supports automatic multi-CDN fallbackUrls on `onerror`.
 */
export function playAudioUrlSync(
  url: string,
  options: SyncPlayAudioOptions = {}
): HTMLAudioElement | null {
  unlockAudioSync();
  const el = getSharedAudioElement();
  if (!el) {
    options.onError?.();
    return null;
  }

  const sessionId = ++currentActiveSessionId;
  const urlQueue = Array.from(new Set([url, ...(options.fallbackUrls ?? [])].filter(Boolean)));
  let candidateIdx = 0;

  try {
    el.pause();
  } catch {
    // ignore
  }
  el.muted = false;
  el.playbackRate = options.playbackRate ?? 1.0;
  el.volume = options.volume ?? 1.0;
  el.onloadedmetadata = () => {
    if (
      currentActiveSessionId === sessionId &&
      options.sliceRatio &&
      Number.isFinite(el.duration) &&
      el.duration > 0
    ) {
      el.currentTime = Math.max(0, options.sliceRatio.startRatio * el.duration);
    }
  };
  el.ontimeupdate = () => {
    if (
      currentActiveSessionId === sessionId &&
      options.sliceRatio &&
      Number.isFinite(el.duration) &&
      el.duration > 0 &&
      el.currentTime >= options.sliceRatio.endRatio * el.duration
    ) {
      el.pause();
      el.ontimeupdate = null;
      options.onEnded?.();
    }
  };
  el.onended = () => {
    el.ontimeupdate = null;
    if (currentActiveSessionId === sessionId) options.onEnded?.();
  };

  const tryFailoverOrError = () => {
    if (currentActiveSessionId !== sessionId) return;
    candidateIdx += 1;
    if (candidateIdx < urlQueue.length) {
      el.src = urlQueue[candidateIdx];
      el.currentTime = 0;
      el.play().catch(() => {
        tryFailoverOrError();
      });
      return;
    }
    options.onError?.();
  };

  el.onerror = () => {
    tryFailoverOrError();
  };
  el.src = urlQueue[0];
  el.currentTime = 0;

  try {
    const playPromise = el.play();
    audioGesturePrimed = true;
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          if (currentActiveSessionId === sessionId) {
            options.onPlaying?.();
          }
        })
        .catch((err: unknown) => {
          if (currentActiveSessionId !== sessionId) return;
          const name = (err as { name?: string })?.name ?? '';
          if (name === 'NotAllowedError') {
            options.onBlocked?.();
          } else {
            options.onError?.();
          }
        });
    } else {
      options.onPlaying?.();
    }
  } catch (err: unknown) {
    const name = (err as { name?: string })?.name ?? '';
    if (name === 'NotAllowedError') {
      options.onBlocked?.();
    } else {
      options.onError?.();
    }
  }

  return el;
}

export function stopSharedAudio(): void {
  currentActiveSessionId += 1;
  const el = getSharedAudioElement();
  if (!el) return;
  try {
    el.pause();
    el.onended = null;
    el.onerror = null;
  } catch {
    // ignore
  }
}

/**
 * Unlocks/resumes Web Audio inside user tap gestures for microphone & DSP pipelines.
 */
export async function unlockWebAudio(): Promise<number | null> {
  if (typeof window === 'undefined') return null;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedUnlockCtx || sharedUnlockCtx.state === 'closed') {
      sharedUnlockCtx = new AudioCtx();
    }
    if (sharedUnlockCtx.state === 'suspended') {
      await sharedUnlockCtx.resume();
    }
    return sharedUnlockCtx.sampleRate ?? null;
  } catch {
    return null;
  }
}

export function getDetectedAudioSampleRate(): number | null {
  if (typeof window === 'undefined') return null;
  if (sharedUnlockCtx && sharedUnlockCtx.state !== 'closed') {
    return sharedUnlockCtx.sampleRate;
  }
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    const tmp = new AudioCtx();
    const sr = tmp.sampleRate;
    tmp.close().catch(() => {});
    return sr;
  } catch {
    return null;
  }
}

/**
 * Maps browser/iOS media permission errors into clear actionable recovery steps.
 */
export function formatMicErrorMessage(err: unknown): string {
  const anyErr = err as { name?: string; message?: string; fix?: string };
  const name = anyErr?.name ?? '';
  const msg = anyErr?.message ?? '';

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || /denied|permission/i.test(msg)) {
    const isIOS =
      typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent);
    if (isIOS) {
      return "Microphone blocked in Safari — tap 'aA' (or the site icon) in the address bar → Website Settings → Microphone → Allow, then reload.";
    }
    return 'Microphone permission blocked — click the lock/site-settings icon beside the URL bar, set Microphone to Allow, and retry.';
  }

  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No microphone input device detected. Connect a microphone or headset and verify system input settings.';
  }

  if (name === 'OverconstrainedError' || name === 'ConstraintNotSatisfiedError') {
    return 'Browser microphone constraints could not be matched by this audio device. Switch your default audio input or disconnect external Bluetooth hands-free devices.';
  }

  if (anyErr?.fix) {
    return `${msg} (${anyErr.fix})`;
  }
  return msg || 'Could not initialize microphone or acoustic engine.';
}
