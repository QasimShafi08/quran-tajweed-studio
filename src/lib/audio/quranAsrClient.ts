'use client';

// ============================================================================
// lib/audio/quranAsrClient.ts — Opt-In Client Bridge for Quran ONNX ASR Worker
// ============================================================================

export const ONNX_ASR_ENABLED_KEY = 'quranlab_onnx_asr_enabled_v1';
export const ONNX_ASR_READY_KEY = 'quranlab_onnx_asr_ready_v1';
export const ONNX_ASR_UPDATED_EVENT = 'quranlab-onnx-asr-updated';

export interface OnnxAsrProgress {
  status: string;
  file?: string;
  progress?: number;
  loaded?: number;
  total?: number;
}

let workerInstance: Worker | null = null;
let readyFlag = false;
const pendingRequests = new Map<
  string,
  { resolve: (text: string) => void; reject: (err: Error) => void }
>();
const progressListeners = new Set<(p: OnnxAsrProgress) => void>();
let preloadResolve: (() => void) | null = null;
let preloadReject: ((err: Error) => void) | null = null;

export function isOnnxAsrEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(ONNX_ASR_ENABLED_KEY) === '1';
  } catch {
    return false;
  }
}

export function isOnnxAsrCachedReady(): boolean {
  if (readyFlag) return true;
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

function getOrCreateWorker(): Worker {
  if (workerInstance) return workerInstance;
  const worker = new Worker(new URL('../../workers/quranAsr.worker.ts', import.meta.url), {
    type: 'module',
  });

  worker.addEventListener('message', (event: MessageEvent) => {
    const msg = event.data as
      | { type: 'progress'; status: string; file?: string; progress?: number; loaded?: number; total?: number }
      | { type: 'ready' }
      | { type: 'result'; id: string; text: string }
      | { type: 'error'; id?: string; message: string };

    if (!msg) return;

    if (msg.type === 'progress') {
      progressListeners.forEach((cb) => cb(msg));
      return;
    }

    if (msg.type === 'ready') {
      readyFlag = true;
      try {
        window.localStorage.setItem(ONNX_ASR_READY_KEY, '1');
        window.dispatchEvent(new CustomEvent(ONNX_ASR_UPDATED_EVENT, { detail: { ready: true } }));
      } catch {
        // ignore
      }
      preloadResolve?.();
      preloadResolve = null;
      preloadReject = null;
      return;
    }

    if (msg.type === 'result' && msg.id) {
      const pending = pendingRequests.get(msg.id);
      if (pending) {
        pendingRequests.delete(msg.id);
        pending.resolve(msg.text);
      }
      return;
    }

    if (msg.type === 'error') {
      const err = new Error(msg.message || 'Quran ONNX ASR error');
      if (msg.id) {
        const pending = pendingRequests.get(msg.id);
        if (pending) {
          pendingRequests.delete(msg.id);
          pending.reject(err);
        }
      } else {
        preloadReject?.(err);
        preloadResolve = null;
        preloadReject = null;
      }
    }
  });

  workerInstance = worker;
  return worker;
}

export function subscribeOnnxAsrProgress(cb: (p: OnnxAsrProgress) => void): () => void {
  progressListeners.add(cb);
  return () => {
    progressListeners.delete(cb);
  };
}

export async function preloadQuranAsrModel(
  onProgress?: (p: OnnxAsrProgress) => void
): Promise<void> {
  if (typeof window === 'undefined') return;
  setOnnxAsrEnabled(true);
  const unsub = onProgress ? subscribeOnnxAsrProgress(onProgress) : null;
  const worker = getOrCreateWorker();

  try {
    await new Promise<void>((resolve, reject) => {
      preloadResolve = resolve;
      preloadReject = reject;
      worker.postMessage({ type: 'preload' });
    });
  } finally {
    unsub?.();
  }
}

export async function transcribeQuranPcm16k(
  pcm16k: Float32Array,
  options?: { cursorWordIndex?: number; maxNewTokens?: number }
): Promise<string> {
  if (typeof window === 'undefined') return '';
  const worker = getOrCreateWorker();
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  // Copy into a transferable buffer so audio data moves zero-copy
  const copy = new Float32Array(pcm16k);
  return new Promise<string>((resolve, reject) => {
    pendingRequests.set(id, { resolve, reject });
    worker.postMessage(
      {
        type: 'transcribe',
        id,
        audio: copy,
        cursorWordIndex: options?.cursorWordIndex,
        maxNewTokens: options?.maxNewTokens ?? 20,
      },
      [copy.buffer]
    );
  });
}
