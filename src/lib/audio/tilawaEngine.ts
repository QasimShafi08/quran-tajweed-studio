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
import {
  PcmPreRollRingBuffer,
  TilawaPcmBatcher,
  getFocusedVocalStream,
  primeTilawaSessionWithPreRoll as primeWithPreRollBase,
} from './micStreamManager';
import { downsampleMonoPCM } from './pitchEngine';
import {
  runReverifyReplaySession,
  type ReverifyFullTakeResult,
  type ReverifySessionLike,
} from './unifiedRecitationEvaluator';
export { TilawaPcmBatcher };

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

import {
  detectTilawaDeviceProfile,
  type TilawaDeviceProfile,
} from './tilawaDeviceProfile';
import {
  checkServerHealth,
  getServerProxyModelBaseUrl,
} from '@/lib/api/serverComputeClient';
export { detectTilawaDeviceProfile, type TilawaDeviceProfile };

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
      const profile = detectTilawaDeviceProfile(
        typeof navigator !== 'undefined' ? navigator : undefined
      );
      const ort = await import('onnxruntime-web');
      const canThread =
        !profile.isAppleMobileOrIPad &&
        typeof SharedArrayBuffer !== 'undefined' &&
        Boolean((globalThis as { crossOriginIsolated?: boolean }).crossOriginIsolated);

      ort.env.wasm.wasmPaths = profile.wasmPaths;
      ort.env.wasm.numThreads = canThread ? undefined : 1;
      if (profile.isAppleMobileOrIPad) {
        ort.env.wasm.proxy = false;
      }

      useDevConsoleStore.getState().pulseTilawaV2({ ortStatus: 'loading' });
      const { cacheStorage, createTilawa } = await import('@tilawa/core/web');

      const storage =
        typeof caches !== 'undefined' ? cacheStorage(`${ENGINE_NAMESPACE}-tilawa`) : undefined;
      const attemptLoad = async (assetBase?: string) => {
        return createTilawa({
          tier: profile.recommendedTier,
          ...(assetBase ? { assetBase } : {}),
          wasmPaths: profile.wasmPaths,
          threads: canThread ? undefined : 1,
          providers: profile.executionProviders,
          storage,
          onProgress: (p) => {
            progressListeners.forEach((cb) => cb(p));
          },
        });
      };

      let instance: Tilawa;
      let resolvedBase = profile.recommendedTier === 'lite' ? '/models/tilawa/' : 'https://tilawa.dev/v2/';
      try {
        instance = await attemptLoad(
          profile.recommendedTier === 'lite' ? '/models/tilawa/' : undefined
        );
      } catch (primaryErr) {
        const primaryMsg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
        useDevConsoleStore.getState().logEvent(
          'TILAWA',
          'tilawaV2',
          `Primary Tilawa load failed (${resolvedBase}, tier=${profile.recommendedTier})`,
          primaryMsg
        );
        if (profile.recommendedTier === 'lite') {
          resolvedBase = 'https://tilawa.dev/v2/';
          try {
            instance = await attemptLoad('https://tilawa.dev/v2/');
          } catch (fallbackErr) {
            const fbMsg = fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr);
            // On iPadOS/iOS Safari, if both /models/tilawa/ and CDN fail, try self-hosted /api/v1/proxy/models/
            const serverHealth = profile.isAppleMobileOrIPad ? await checkServerHealth() : null;
            if (serverHealth?.status === 'ok') {
              resolvedBase = getServerProxyModelBaseUrl();
              instance = await attemptLoad(resolvedBase);
            } else {
              const detailed = `Tilawa (${profile.recommendedTier}) failed on /models/tilawa/ (${primaryMsg}) and fallback https://tilawa.dev/v2/ (${fbMsg})`;
              useDevConsoleStore.getState().pulseTilawaV2({ ortStatus: 'error' });
              useDevConsoleStore.getState().logEvent('TILAWA', 'tilawaV2', 'Tilawa load failed', detailed);
              throw new Error(detailed);
            }
          }
        } else {
          const detailed = `Tilawa (${profile.recommendedTier}) failed on ${resolvedBase}: ${primaryMsg}`;
          useDevConsoleStore.getState().pulseTilawaV2({ ortStatus: 'error' });
          useDevConsoleStore.getState().logEvent('TILAWA', 'tilawaV2', 'Tilawa load failed', detailed);
          throw new Error(detailed);
        }
      }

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
        .logEvent(
          'TILAWA',
          'tilawaV2',
          `Tilawa V2 initialized (${backend}, tier=${profile.recommendedTier}, base=${resolvedBase})`,
          `wasmPaths=/ort/, threads=${canThread ? 'auto' : 1}, proxy=${String(ort.env.wasm.proxy ?? false)}`
        );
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
    sessionStartedAtMs: Date.now(),
    firstWordLockMs: null,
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
    sessionStartedAtMs: Date.now(),
    firstWordLockMs: null,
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

const warmPreRollBuffer = new PcmPreRollRingBuffer(5120);

export function recordWarmPreRoll16k(samples: Float32Array): void {
  warmPreRollBuffer.write(samples);
}

export function getWarmPreRollSnapshot(): Float32Array {
  return warmPreRollBuffer.snapshot();
}

export function clearWarmPreRoll(): void {
  warmPreRollBuffer.clear();
}

let warmMicStream: MediaStream | null = null;
let warmMicCtx: AudioContext | null = null;
let warmMicProc: ScriptProcessorNode | null = null;

/**
 * Keeps `micStreamManager` pre-warmed whenever Hifz or Mushaf studio mounts (when
 * microphone permission is already granted) so the 320ms pre-roll ring buffer
 * already holds real audio frames before the user presses RECITE.
 */
export async function warmUpMicPreRoll(): Promise<void> {
  if (typeof window === 'undefined' || warmMicStream) return;
  try {
    if (navigator.permissions?.query) {
      const status = await navigator.permissions.query({
        name: 'microphone' as PermissionName,
      });
      if (status.state !== 'granted') return;
    } else {
      return;
    }
    const stream = await getFocusedVocalStream();
    warmMicStream = stream;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    warmMicCtx = ctx;
    const src = ctx.createMediaStreamSource(stream);
    const proc = ctx.createScriptProcessor(2048, 1, 1);
    warmMicProc = proc;
    proc.onaudioprocess = (ev) => {
      const raw = ev.inputBuffer.getChannelData(0);
      const pcm16k = downsampleMonoPCM(raw, ctx.sampleRate, 16000);
      warmPreRollBuffer.write(pcm16k);
    };
    src.connect(proc);
    proc.connect(ctx.destination);
  } catch {
    stopWarmMicPreRoll();
  }
}

export function stopWarmMicPreRoll(): void {
  try {
    warmMicProc?.disconnect();
  } catch {
    // ignore
  }
  warmMicProc = null;
  if (warmMicCtx && warmMicCtx.state !== 'closed') {
    warmMicCtx.close().catch(() => {});
  }
  warmMicCtx = null;
  warmMicStream?.getTracks().forEach((t) => t.stop());
  warmMicStream = null;
}

export async function primeTilawaSessionWithPreRoll(
  session: Pick<TilawaSessionHandle, 'pushAudio'>,
  preRollPcm?: Float32Array | null,
  silenceAnchorSamples = 2560
): Promise<number> {
  return primeWithPreRollBase(
    session,
    preRollPcm ?? warmPreRollBuffer.snapshot(),
    silenceAnchorSamples
  );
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
    steppedWordIndex0?: number | null;
  }
): void {
  if (ev.type !== 'position') return;
  const top = ev.observed?.[0];
  const expected = (ev as { expected?: { surah: number; ayah: number; word: number } }).expected;
  const refWord = top?.word ?? expected;
  if (!refWord) return;
  const confidence = top?.confidence ?? 0.5;
  if (ev.state === 'acquiring' && confidence < 0.38) return;
  const rawWordIndex = Math.max(0, refWord.word - 1);
  const resolvedCursor =
    extra?.steppedWordIndex0 !== undefined && extra.steppedWordIndex0 !== null
      ? extra.steppedWordIndex0
      : rawWordIndex;
  const wordIndex =
    extra?.haltedWordIndex !== undefined && extra.haltedWordIndex !== null
      ? extra.haltedWordIndex
      : resolvedCursor;

  const devStore = useDevConsoleStore.getState();
  const prevTilawa = devStore.pipelinePulse.tilawaV2;
  let firstWordLockMs = prevTilawa.firstWordLockMs;
  if (
    firstWordLockMs === null &&
    prevTilawa.sessionStartedAtMs !== null &&
    refWord.word === 1 &&
    (ev.state === 'locked' || (ev.state === 'acquiring' && confidence >= 0.38))
  ) {
    firstWordLockMs = Math.max(0, Date.now() - prevTilawa.sessionStartedAtMs);
  }

  devStore.pulseTilawaV2({
    trackingState: ev.state,
    observedWord: `${refWord.surah}:${refWord.ayah}:${refWord.word}`,
    confidence,
    firstWordLockMs,
  });
  devStore.pulseUiCursor({
    surah: refWord.surah,
    ayah: refWord.ayah,
    wordIndex,
  });
  useAudioStore.getState().setLiveRecitedWord({
    surah: refWord.surah,
    ayah: refWord.ayah,
    wordIndex,
    confidence,
    flaggedErrorIndices,
    suspectedErrorIndices: extra?.suspectedErrorIndices,
    resolvedWordIndices: extra?.resolvedWordIndices,
    haltedWordIndex: extra?.haltedWordIndex,
  });
}

/**
 * Re-verifies a retained 16 kHz take buffer offline with zero network calls:
 * opens a fresh `tilawa.startMemorization({ surah, fromAyah, toAyah }, { confirm: { after: 'next-word' }, minConfidence: 0.42 })`
 * session, feeds 160ms silence + full PCM in 2,048-sample chunks + 480ms trailing silence,
 * drains with `end()`, runs `postTakePronunciationAnalyzer`, and logs the diff to `devConsoleStore`.
 */
export async function reverifyFullTakeAudio(params: {
  pcm16k: Float32Array;
  surah: number;
  fromAyah: number;
  toAyah: number;
  expectedWords: string[];
  maxAyahCount?: number;
  liveMistakesCount?: number;
  strictTajweed?: boolean;
}): Promise<ReverifyFullTakeResult> {
  const safePassage = validateTilawaPassageBounds(
    { surah: params.surah, fromAyah: params.fromAyah, toAyah: params.toAyah },
    params.maxAyahCount ?? 286
  );
  const tilawa = await getTilawaInstance();
  const replaySession = tilawa.startMemorization(safePassage, {
    confirm: { after: 'next-word' },
    minConfidence: 0.42,
  });

  const result = await runReverifyReplaySession({
    session: replaySession as unknown as ReverifySessionLike,
    pcm16k: params.pcm16k,
    expectedWords: params.expectedWords,
    surah: safePassage.surah,
    fromAyah: safePassage.fromAyah,
    liveMistakesCount: params.liveMistakesCount ?? 0,
    strictTajweed: params.strictTajweed ?? false,
  });

  useDevConsoleStore
    .getState()
    .logEvent(
      'TILAWA',
      'tilawaV2',
      `Full-Clip Re-Check ${safePassage.surah}:${safePassage.fromAyah}-${safePassage.toAyah}: liveMistakes=${result.liveMistakesCount} -> replayMistakes=${result.replayMistakesCount} (${result.durationMs}ms, conf=${Math.round(result.avgPhonemeConfidence * 100)}%)`
    );

  return result;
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
