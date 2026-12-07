// ============================================================================
// lib/audio/audioWorkerClient.ts — Off-Thread DSP Worker Client + Fallback
// Transfers Float32Array PCM buffers zero-copy to audioAnalysis.worker.ts,
// falling back transparently to synchronous main-thread execution in SSR,
// Node unit tests, or restricted WebViews where Worker is unavailable.
// ============================================================================

import {
  AudioAnalysisProcessor,
  type AudioWorkerRequest,
  type AudioWorkerResponse,
} from './audioAnalysisProcessor';
import type { MaqamAnalysisResult, MaqamName } from './maqamPitch';

export type AudioWorkerExecutionMode = 'worker' | 'main-thread';

export interface WorkerLike {
  postMessage: (message: unknown, transfer?: Transferable[]) => void;
  terminate: () => void;
  onmessage: ((ev: MessageEvent<AudioWorkerResponse>) => void) | null;
  onerror: ((ev: Event) => void) | null;
}

export interface AudioWorkerClientOptions {
  offloadAudioWorker?: boolean;
  createWorker?: () => WorkerLike;
  onTelemetry?: (info: { mode: AudioWorkerExecutionMode; workerRttMs: number }) => void;
}

export function isWebWorkerAvailable(): boolean {
  return typeof window !== 'undefined' && typeof Worker !== 'undefined';
}

let defaultWorkerFactory: (() => WorkerLike) | null = null;

export function registerDefaultAudioWorkerFactory(factory: () => WorkerLike): void {
  defaultWorkerFactory = factory;
}

export class AudioWorkerClient {
  private worker: WorkerLike | null = null;
  private readonly fallback = new AudioAnalysisProcessor();
  private mode: AudioWorkerExecutionMode = 'main-thread';
  private nextId = 1;
  private pending = new Map<
    number,
    { sentAtMs: number; resolve: (res: AudioWorkerResponse) => void }
  >();
  private lastRttMs = 0;
  private readonly onTelemetry?: AudioWorkerClientOptions['onTelemetry'];

  constructor(options: AudioWorkerClientOptions = {}) {
    this.onTelemetry = options.onTelemetry;
    const shouldOffload = options.offloadAudioWorker !== false;
    const factory = options.createWorker ?? defaultWorkerFactory;

    if (shouldOffload && factory && (options.createWorker || isWebWorkerAvailable())) {
      try {
        const w: WorkerLike = factory();

        w.onmessage = (ev: MessageEvent<AudioWorkerResponse>) => {
          const data = ev.data;
          const entry = this.pending.get(data.id);
          if (!entry) return;
          this.pending.delete(data.id);
          const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
          this.lastRttMs = Math.max(0, Math.round((now - entry.sentAtMs) * 100) / 100);
          this.onTelemetry?.({ mode: this.mode, workerRttMs: this.lastRttMs });
          entry.resolve(data);
        };

        w.onerror = () => {
          // Degrade gracefully to main-thread fallback if worker crashes
          this.fallbackToMainThread();
        };

        this.worker = w;
        this.mode = 'worker';
      } catch {
        this.worker = null;
        this.mode = 'main-thread';
      }
    }

    this.onTelemetry?.({ mode: this.mode, workerRttMs: 0 });
  }

  getMode(): AudioWorkerExecutionMode {
    return this.mode;
  }

  getLastWorkerRttMs(): number {
    return this.lastRttMs;
  }

  private fallbackToMainThread(): void {
    if (this.worker) {
      try {
        this.worker.terminate();
      } catch {
        // ignore
      }
      this.worker = null;
    }
    this.mode = 'main-thread';
    this.pending.clear();
    this.onTelemetry?.({ mode: 'main-thread', workerRttMs: 0 });
  }

  private dispatch(
    reqWithoutId:
      | Omit<Extract<AudioWorkerRequest, { type: 'vad_frame' }>, 'id'>
      | Omit<Extract<AudioWorkerRequest, { type: 'maqam_frame' }>, 'id'>
      | Omit<Extract<AudioWorkerRequest, { type: 'finalize_maqam' }>, 'id'>
      | Omit<Extract<AudioWorkerRequest, { type: 'reset' }>, 'id'>,
    transfer?: Transferable[]
  ): Promise<AudioWorkerResponse> {
    const id = this.nextId++;
    const req = { ...reqWithoutId, id } as AudioWorkerRequest;

    if (!this.worker || this.mode !== 'worker') {
      const res = this.fallback.handleMessage(req);
      this.lastRttMs = 0;
      this.onTelemetry?.({ mode: 'main-thread', workerRttMs: 0 });
      return Promise.resolve(res);
    }

    const sentAtMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return new Promise<AudioWorkerResponse>((resolve) => {
      this.pending.set(id, { sentAtMs, resolve });
      try {
        if (transfer && transfer.length > 0) {
          this.worker!.postMessage(req, transfer);
        } else {
          this.worker!.postMessage(req);
        }
      } catch {
        this.pending.delete(id);
        this.fallbackToMainThread();
        resolve(this.fallback.handleMessage(req));
      }
    });
  }

  async processVadFrame(
    pcm: Float32Array,
    sampleRate = 16000,
    elapsedMs = Date.now()
  ): Promise<Extract<AudioWorkerResponse, { type: 'vad_result' }>> {
    const res = await this.dispatch(
      { type: 'vad_frame', pcm, sampleRate, elapsedMs },
      [pcm.buffer]
    );
    return res as Extract<AudioWorkerResponse, { type: 'vad_result' }>;
  }

  async processMaqamFrame(
    pcm: Float32Array,
    sampleRate = 16000,
    elapsedMs = Date.now()
  ): Promise<Extract<AudioWorkerResponse, { type: 'maqam_result' }>> {
    const res = await this.dispatch(
      { type: 'maqam_frame', pcm, sampleRate, elapsedMs },
      [pcm.buffer]
    );
    return res as Extract<AudioWorkerResponse, { type: 'maqam_result' }>;
  }

  async finalizeMaqam(targetMaqam?: MaqamName): Promise<MaqamAnalysisResult> {
    const res = (await this.dispatch({
      type: 'finalize_maqam',
      targetMaqam,
    })) as Extract<AudioWorkerResponse, { type: 'maqam_summary' }>;
    return res.result;
  }

  async reset(): Promise<void> {
    await this.dispatch({ type: 'reset' });
  }

  dispose(): void {
    if (this.worker) {
      try {
        this.worker.terminate();
      } catch {
        // ignore
      }
      this.worker = null;
    }
    this.pending.clear();
  }
}
