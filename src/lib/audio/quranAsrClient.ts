'use client';

// ============================================================================
// lib/audio/quranAsrClient.ts — Shared Opt-In Keys & Events for Neural Engine
// ============================================================================

export const ONNX_ASR_ENABLED_KEY = 'quranlab_onnx_asr_enabled_v1';
export const ONNX_ASR_READY_KEY = 'quranlab_onnx_asr_ready_v1';
export const ONNX_ASR_UPDATED_EVENT = 'quranlab-onnx-asr-updated';

export function isOnnxAsrEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(ONNX_ASR_ENABLED_KEY) === '1';
  } catch {
    return false;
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
