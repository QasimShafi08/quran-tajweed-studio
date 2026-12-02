// ============================================================================
// lib/audio/studioDiagnostics.ts — Hardware, Runtime & Offline Pack Checks
// Pure browser/SSR-safe helpers (zero @/ imports for direct Node testability).
// ============================================================================

export const OPEN_MUSHAF_ON_LAUNCH_KEY = 'quran_studio_open_mushaf_on_launch_v1';
export const STUDIO_LAUNCHED_SESSION_KEY = 'quran_studio_launched_session_v1';

export interface HardwareRuntimeCapabilities {
  webGpuAvailable: boolean;
  crossOriginIsolated: boolean;
  sharedArrayBufferAvailable: boolean;
  audioWorkletAvailable: boolean;
  isStandalonePwa: boolean;
}

export function getOpenMushafOnLaunchPreference(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(OPEN_MUSHAF_ON_LAUNCH_KEY) === '1';
  } catch {
    return false;
  }
}

export function setOpenMushafOnLaunchPreference(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(OPEN_MUSHAF_ON_LAUNCH_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

export function detectHardwareRuntimeCapabilities(
  envOverride?: Partial<{
    hasGpu: boolean;
    crossOriginIsolated: boolean;
    hasSharedArrayBuffer: boolean;
    hasAudioWorklet: boolean;
    isStandalone: boolean;
  }>
): HardwareRuntimeCapabilities {
  if (envOverride) {
    return {
      webGpuAvailable: Boolean(envOverride.hasGpu),
      crossOriginIsolated: Boolean(envOverride.crossOriginIsolated),
      sharedArrayBufferAvailable: Boolean(envOverride.hasSharedArrayBuffer),
      audioWorkletAvailable: Boolean(envOverride.hasAudioWorklet),
      isStandalonePwa: Boolean(envOverride.isStandalone),
    };
  }

  if (typeof window === 'undefined') {
    return {
      webGpuAvailable: false,
      crossOriginIsolated: false,
      sharedArrayBufferAvailable: false,
      audioWorkletAvailable: false,
      isStandalonePwa: false,
    };
  }

  const nav = navigator as Navigator & { gpu?: unknown; standalone?: boolean };
  const isStandaloneDisplay =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;

  return {
    webGpuAvailable: Boolean(nav?.gpu),
    crossOriginIsolated: Boolean(
      (globalThis as { crossOriginIsolated?: boolean }).crossOriginIsolated
    ),
    sharedArrayBufferAvailable: typeof SharedArrayBuffer !== 'undefined',
    audioWorkletAvailable: typeof AudioWorkletNode !== 'undefined',
    isStandalonePwa: Boolean(isStandaloneDisplay || nav?.standalone),
  };
}

export interface OfflinePackVerificationResult {
  ortWasmReady: boolean;
  tilawaCacheReady: boolean;
  checkedAt: number;
}

export async function verifyOfflineRuntimeAndCorpus(): Promise<OfflinePackVerificationResult> {
  if (typeof window === 'undefined') {
    return { ortWasmReady: false, tilawaCacheReady: false, checkedAt: Date.now() };
  }

  let ortWasmReady = false;
  try {
    const res = await fetch('/ort/ort-wasm-simd-threaded.jsep.wasm', { method: 'HEAD' });
    ortWasmReady = res.ok;
  } catch {
    ortWasmReady = false;
  }

  let tilawaCacheReady = false;
  try {
    if ('caches' in window) {
      const names = await window.caches.keys();
      for (const name of names) {
        if (name.includes('tilawa')) {
          const cache = await window.caches.open(name);
          const keys = await cache.keys();
          if (keys.length > 0) {
            tilawaCacheReady = true;
            break;
          }
        }
      }
    }
  } catch {
    tilawaCacheReady = false;
  }

  return {
    ortWasmReady,
    tilawaCacheReady,
    checkedAt: Date.now(),
  };
}
