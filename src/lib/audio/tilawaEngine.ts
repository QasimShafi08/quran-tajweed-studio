'use client';

// ============================================================================
// lib/audio/tilawaEngine.ts — Singleton @tilawa/core/web Wrapper
// Opt-in on-device word, phoneme-mistake & free-recitation engine (~68 MB full / ~25 MB lite)
// Shares a single mic stream via session.pushAudio(samples, sampleRate).
// ============================================================================

import type { Tilawa, LoadProgress } from '@tilawa/core/web';
import { useAudioStore } from '@/store/audioStore';
import { useDevConsoleStore } from '@/lib/stores/devConsoleStore';
import { getEngineSettingsSnapshot, useEngineSettingsStore } from '@/lib/stores/engineSettingsStore';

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
  return getEngineSettingsSnapshot().tilawaNeuralEnabled && isOnnxAsrEnabled();
}

export function isTilawaCachedReady(): boolean {
  return isOnnxAsrCachedReady();
}

export function setTilawaEnabled(enabled: boolean): void {
  setOnnxAsrEnabled(enabled);
  useEngineSettingsStore.getState().setEngineSetting('tilawaNeuralEnabled', enabled);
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

      useDevConsoleStore.getState().pulseTilawaV2({ ortStatus: 'loading' });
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
      const backend = instance.model?.backend ?? 'wasm';
      const executionProvider = backend.includes('webgpu')
        ? 'webgpu'
        : backend.includes('wasm')
        ? 'wasm'
        : 'fallback';
      useDevConsoleStore.getState().pulseTilawaV2({
        ortStatus: 'ready',
        executionProvider,
      });
      useDevConsoleStore
        .getState()
        .logEvent('TILAWA', 'tilawaV2', `Tilawa V2 initialized (${backend})`, `wasmPaths=/ort/`);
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

export function validateTilawaPassageBounds(
  passage: TilawaPassage,
  maxAyahCount = 286
): TilawaPassage {
  const surah = Math.max(1, Math.min(114, Math.floor(passage.surah || 1)));
  const safeMax = Math.max(1, Math.floor(maxAyahCount || 286));
  const fromAyah = Math.max(1, Math.min(safeMax, Math.floor(passage.fromAyah || 1)));
  const toAyah = Math.max(fromAyah, Math.min(safeMax, Math.floor(passage.toAyah || fromAyah)));
  return { surah, fromAyah, toAyah };
}

export async function startTilawaMemorization(
  passage: TilawaPassage,
  maxAyahCount = 286
): Promise<TilawaSessionHandle> {
  const safePassage = validateTilawaPassageBounds(passage, maxAyahCount);
  const tilawa = await getTilawaInstance();
  const instantMistake = getEngineSettingsSnapshot().instantMistakeMode;
  const session = tilawa.startMemorization(safePassage, {
    confirm: instantMistake ? { after: 'delay', ms: 180 } : { after: 'next-word' },
    minConfidence: 0.45,
  });
  useDevConsoleStore.getState().pulseTilawaV2({
    sessionMode: 'memorization',
    bounds: safePassage,
    trackingState: 'acquiring',
  });
  useDevConsoleStore
    .getState()
    .logEvent(
      'TILAWA',
      'tilawaV2',
      `Started memorization ${safePassage.surah}:${safePassage.fromAyah}-${safePassage.toAyah}`
    );
  return session;
}

export async function startTilawaFreeRecitation(): Promise<TilawaSessionHandle> {
  const tilawa = await getTilawaInstance();
  const session = tilawa.startFreeRecitation();
  useDevConsoleStore.getState().pulseTilawaV2({
    sessionMode: 'free',
    bounds: null,
    trackingState: 'acquiring',
  });
  useDevConsoleStore.getState().logEvent('TILAWA', 'tilawaV2', 'Started free recitation session');
  return session;
}

export async function closeTilawaSession(session: TilawaSessionHandle | null): Promise<void> {
  if (!session) return;
  try {
    if (session.state === 'active') {
      await session.end();
    }
  } catch (err) {
    useDevConsoleStore
      .getState()
      .logEvent(
        'ERRORS',
        'tilawaV2',
        'Tilawa session.end() error',
        err instanceof Error ? err.message : String(err)
      );
  } finally {
    useDevConsoleStore.getState().pulseTilawaV2({ sessionMode: 'none' });
    try {
      session.dispose();
    } catch {
      // ignore dispose errors
    }
  }
}

/**
 * Plays a subtle Web Audio soft tap and triggers a 40ms mobile haptic pulse on
 * suspected/confirmed mistakes in Instant Mistake Mode.
 */
export function triggerMistakeCue(): void {
  if (typeof window === 'undefined') return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(40);
    }
  } catch {
    // ignore vibration errors
  }
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, ctx.currentTime);
    gain.gain.setValueAtTime(0.04, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.05);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.055);
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 120);
  } catch {
    // ignore audio cue errors
  }
}

/**
 * Forwards Tilawa `position` and `checker` events directly into `audioStore.setLiveRecitedWord`
 * with zero 400ms batching delay so Mushaf word highlights and ayah auto-scroll update immediately.
 */
export function forwardTilawaPositionToStore(
  ev: TilawaEngineEvent,
  flaggedErrorIndices: number[] = [],
  extra?: {
    suspectedErrorIndices?: number[];
    resolvedWordIndices?: number[];
    haltedWordIndex?: number | null;
  }
): void {
  if (ev.type !== 'position') return;
  const top = ev.observed?.[0];
  if (!top?.word) return;
  if (ev.state === 'acquiring' && top.confidence < 0.45) return;
  const rawWordIndex = Math.max(0, top.word.word - 1);
  const wordIndex =
    extra?.haltedWordIndex !== undefined && extra.haltedWordIndex !== null
      ? extra.haltedWordIndex
      : rawWordIndex;
  useDevConsoleStore.getState().pulseTilawaV2({
    trackingState: ev.state,
    observedWord: `${top.word.surah}:${top.word.ayah}:${top.word.word}`,
    confidence: top.confidence,
  });
  useDevConsoleStore.getState().pulseUiCursor({
    surah: top.word.surah,
    ayah: top.word.ayah,
    wordIndex,
  });
  useAudioStore.getState().setLiveRecitedWord({
    surah: top.word.surah,
    ayah: top.word.ayah,
    wordIndex,
    confidence: top.confidence,
    flaggedErrorIndices,
    suspectedErrorIndices: extra?.suspectedErrorIndices,
    resolvedWordIndices: extra?.resolvedWordIndices,
    haltedWordIndex: extra?.haltedWordIndex,
  });
}

/**
 * Accumulates variable-size resampled 16 kHz PCM callbacks into exact 2,048-sample
 * (128ms) chunks so `tilawaSession.pushAudio` never experiences backpressure or
 * tiny hardware callback flooding. Continuous low-RMS frames are preserved.
 */
export class TilawaPcmBatcher {
  private readonly chunkSize: number;
  private buffer: number[] = [];
  private framesSent = 0;

  constructor(chunkSize = 2048) {
    this.chunkSize = Math.max(512, chunkSize);
  }

  push(samples: Float32Array, onChunk: (chunk: Float32Array) => void): void {
    for (let i = 0; i < samples.length; i++) {
      this.buffer.push(samples[i]);
    }
    while (this.buffer.length >= this.chunkSize) {
      const slice = new Float32Array(this.buffer.slice(0, this.chunkSize));
      this.buffer = this.buffer.slice(this.chunkSize);
      this.framesSent += 1;
      onChunk(slice);
    }
  }

  flush(onChunk: (chunk: Float32Array) => void): void {
    if (this.buffer.length === 0) return;
    const slice = new Float32Array(this.buffer);
    this.buffer = [];
    this.framesSent += 1;
    onChunk(slice);
  }

  getFramesSent(): number {
    return this.framesSent;
  }

  reset(): void {
    this.buffer = [];
    this.framesSent = 0;
  }
}

/**
 * Detects when Tilawa remains in `"lost"` for >2.5s while the user is actively
 * speaking (`rms > 0.015`) and triggers a one-shot re-anchor recovery callback.
 */
export class LostStateRecoveryTracker {
  private lostSinceMs: number | null = null;
  private lastRecoveryAtMs = 0;
  private readonly lostThresholdMs: number;
  private readonly cooldownMs: number;

  constructor(lostThresholdMs = 2500, cooldownMs = 5000) {
    this.lostThresholdMs = lostThresholdMs;
    this.cooldownMs = cooldownMs;
  }

  observeState(state: string): void {
    if (state === 'lost') {
      if (this.lostSinceMs === null) {
        this.lostSinceMs = Date.now();
      }
    } else {
      this.lostSinceMs = null;
    }
  }

  shouldRecover(rms: number, nowMs = Date.now()): boolean {
    if (this.lostSinceMs === null || rms <= 0.015) return false;
    if (nowMs - this.lostSinceMs < this.lostThresholdMs) return false;
    if (nowMs - this.lastRecoveryAtMs < this.cooldownMs) return false;
    this.lastRecoveryAtMs = nowMs;
    this.lostSinceMs = null;
    return true;
  }

  reset(): void {
    this.lostSinceMs = null;
    this.lastRecoveryAtMs = 0;
  }
}
