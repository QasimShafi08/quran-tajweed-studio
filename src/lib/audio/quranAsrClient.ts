'use client';

// ============================================================================
// lib/audio/quranAsrClient.ts — Shared Opt-In Keys & Events for Neural Engine
// ============================================================================

export const ENGINE_NAMESPACE = 'quran-studio-v2';
export const ENGINE_SCHEMA_KEY = 'quran_studio_schema_v2';
export const ONNX_ASR_ENABLED_KEY = 'quranlab_onnx_asr_enabled_v2';
export const ONNX_ASR_READY_KEY = 'quranlab_onnx_asr_ready_v2';
export const ONNX_ASR_UPDATED_EVENT = 'quranlab-onnx-asr-updated';

const LEGACY_STORAGE_KEYS = [
  'quranlab_onnx_asr_enabled_v1',
  'quranlab_onnx_asr_ready_v1',
  'quranlab_onnx_asr_model_v1',
  'quranlab_whisper_ready_v1',
];

let legacyEvicted = false;

/**
 * Evicts stale pre-migration Whisper/ONNX localStorage keys and CacheStorage
 * buckets once per session when upgrading to `quran-studio-v2`.
 */
export function evictLegacyAsrCaches(): void {
  if (typeof window === 'undefined' || legacyEvicted) return;
  legacyEvicted = true;
  try {
    if (window.localStorage.getItem(ENGINE_SCHEMA_KEY) !== ENGINE_NAMESPACE) {
      for (const k of LEGACY_STORAGE_KEYS) {
        window.localStorage.removeItem(k);
      }
      window.localStorage.setItem(ENGINE_SCHEMA_KEY, ENGINE_NAMESPACE);
    }
    if ('caches' in window) {
      void window.caches
        .keys()
        .then((names) =>
          Promise.all(
            names
              .filter(
                (n) =>
                  n.includes('transformers') ||
                  n.includes('whisper') ||
                  n === 'quranlab-asr-cache'
              )
              .map((n) => window.caches.delete(n))
          )
        )
        .catch(() => {});
    }
  } catch {
    // ignore storage/cache errors
  }
}

export function isOnnxAsrEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(ONNX_ASR_ENABLED_KEY);
    // Default ON when self-hosted /ort/ runtime is available; only explicit '0' disables.
    return raw !== '0';
  } catch {
    return true;
  }
}

export function isOnnxAsrCachedReady(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(ONNX_ASR_READY_KEY) === '1';
  } catch {
    return false;
  }
}

export function setOnnxAsrEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ONNX_ASR_ENABLED_KEY, enabled ? '1' : '0');
    window.dispatchEvent(new CustomEvent(ONNX_ASR_UPDATED_EVENT, { detail: { enabled } }));
  } catch {
    // ignore
  }
}
