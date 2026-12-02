'use client';

// ============================================================================
// lib/audio/tilawaEngine.ts — Singleton @tilawa/core/web Wrapper
// Opt-in on-device word, phoneme-mistake & free-recitation engine (~68 MB full / ~25 MB lite)
// Shares a single mic stream via session.pushAudio(samples, sampleRate).
// ============================================================================

import type { Tilawa, LoadProgress } from '@tilawa/core/web';
import { useAudioStore } from '@/store/audioStore';

export type TilawaSessionHandle = ReturnType<Tilawa['startFreeRecitation']>;
export type TilawaPassage = Parameters<Tilawa['startMemorization']>[0];
export type TilawaEngineEvent = Parameters<Parameters<TilawaSessionHandle['subscribe']>[0]>[0];
import {
  ENGINE_NAMESPACE,
  evictLegacyAsrCaches,
  isOnnxAsrEnabled,
  isOnnxAsrCachedReady,
  setOnnxAsrEnabled,
  ONNX_ASR_READY_KEY,
  ONNX_ASR_UPDATED_EVENT,
} from './quranAsrClient';

export type TilawaLoadProgress = LoadProgress;

let tilawaPromise: Promise<Tilawa> | null = null;
const progressListeners = new Set<(p: LoadProgress) => void>();

export function isTilawaEnabled(): boolean {
  return isOnnxAsrEnabled();
}

export function isTilawaCachedReady(): boolean {
  return isOnnxAsrCachedReady();
}

export function setTilawaEnabled(enabled: boolean): void {
  setOnnxAsrEnabled(enabled);
}

export function subscribeTilawaProgress(cb: (p: LoadProgress) => void): () => void {
  progressListeners.add(cb);
  return () => {
    progressListeners.delete(cb);
  };
}

export async function getTilawaInstance(): Promise<Tilawa> {
  if (typeof window === 'undefined') {
    throw new Error('Tilawa Web runtime requires a browser environment.');
  }
  if (!tilawaPromise) {
    tilawaPromise = (async () => {
      evictLegacyAsrCaches();
      const ort = await import('onnxruntime-web');
      const canThread =
        typeof SharedArrayBuffer !== 'undefined' &&
        Boolean((globalThis as { crossOriginIsolated?: boolean }).crossOriginIsolated);
      ort.env.wasm.wasmPaths = '/ort/';
      if (!canThread) {
        ort.env.wasm.numThreads = 1;
      }

      const { cacheStorage, createTilawa } = await import('@tilawa/core/web');
      const instance = await createTilawa({
        tier: 'auto',
        wasmPaths: '/ort/',
        threads: canThread ? undefined : 1,
        storage:
          typeof caches !== 'undefined' ? cacheStorage(`${ENGINE_NAMESPACE}-tilawa`) : undefined,
        onProgress: (p) => {
          progressListeners.forEach((cb) => cb(p));
        },
      });
      try {
        window.localStorage.setItem(ONNX_ASR_READY_KEY, '1');
        window.dispatchEvent(new CustomEvent(ONNX_ASR_UPDATED_EVENT, { detail: { ready: true } }));
      } catch {
        // ignore
      }
      return instance;
    })();
  }
  try {
    return await tilawaPromise;
  } catch (err) {
    tilawaPromise = null;
    throw err;
  }
}

export async function preloadTilawaModel(
  onProgress?: (p: LoadProgress) => void
): Promise<Tilawa> {
  setTilawaEnabled(true);
  const unsub = onProgress ? subscribeTilawaProgress(onProgress) : null;
  try {
    return await getTilawaInstance();
  } finally {
    unsub?.();
  }
}

export async function startTilawaMemorization(
  passage: TilawaPassage
): Promise<TilawaSessionHandle> {
  const tilawa = await getTilawaInstance();
  return tilawa.startMemorization(passage, {
    confirm: { after: 'next-word' },
  });
}

export async function startTilawaFreeRecitation(): Promise<TilawaSessionHandle> {
  const tilawa = await getTilawaInstance();
  return tilawa.startFreeRecitation();
}

export async function closeTilawaSession(session: TilawaSessionHandle | null): Promise<void> {
  if (!session) return;
  try {
    if (session.state === 'active') {
      await session.end();
    }
  } catch {
    // ignore end errors
  } finally {
    try {
      session.dispose();
    } catch {
      // ignore dispose errors
    }
  }
}

/**
 * Forwards Tilawa `position` and `checker` events directly into `audioStore.setLiveRecitedWord`
 * with zero 400ms batching delay so Mushaf word highlights and ayah auto-scroll update immediately.
 */
export function forwardTilawaPositionToStore(
  ev: TilawaEngineEvent,
  flaggedErrorIndices: number[] = []
): void {
  if (ev.type !== 'position') return;
  const top = ev.observed?.[0];
  if (!top?.word) return;
  if (ev.state === 'acquiring' && top.confidence < 0.45) return;
  useAudioStore.getState().setLiveRecitedWord({
    surah: top.word.surah,
    ayah: top.word.ayah,
    wordIndex: Math.max(0, top.word.word - 1),
    confidence: top.confidence,
    flaggedErrorIndices,
  });
}
