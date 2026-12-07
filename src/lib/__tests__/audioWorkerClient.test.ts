import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AudioWorkerClient,
  type WorkerLike,
} from '../audio/audioWorkerClient';
import {
  AudioAnalysisProcessor,
  type AudioWorkerRequest,
  type AudioWorkerResponse,
} from '../audio/audioAnalysisProcessor';
import { useDevConsoleStore } from '../stores/devConsoleStore';
import {
  acquireOrReuseMicStream,
  teardownCaptureResources,
  type CaptureResourceBag,
} from '../audio/voiceCaptureLifecycle';

function makeSineFrame(hz: number, sampleRate = 16000, len = 1024, amp = 0.25): Float32Array {
  const buf = new Float32Array(len);
  for (let i = 0; i < len; i += 1) {
    buf[i] = amp * Math.sin((2 * Math.PI * hz * i) / sampleRate);
  }
  return buf;
}

test('AudioWorkerClient falls back to synchronous main-thread in Node/SSR with exact DSP parity', async () => {
  const telemetryEvents: Array<{ mode: string; workerRttMs: number }> = [];
  const client = new AudioWorkerClient({
    onTelemetry: (t) => telemetryEvents.push(t),
  });

  assert.equal(client.getMode(), 'main-thread');
  assert.equal(client.getLastWorkerRttMs(), 0);

  const silence = new Float32Array(1024);
  for (let i = 0; i < 4; i += 1) {
    const vadSilent = await client.processVadFrame(silence, 16000, i * 20);
    assert.equal(vadSilent.voiced, false);
    await client.processMaqamFrame(new Float32Array(2048), 16000, i * 20);
  }

  const tone = makeSineFrame(220, 16000, 1024, 0.25);
  const vadVoiced = await client.processVadFrame(tone, 16000, 100);
  assert.equal(vadVoiced.voiced, true);
  assert.ok(vadVoiced.rms > 0.1);

  const maqam = await client.processMaqamFrame(makeSineFrame(220, 16000, 2048, 0.25), 16000, 50);
  assert.ok(maqam.hz !== null && Math.abs(maqam.hz - 220) < 5);
  assert.equal(maqam.noteLabel, 'A3');
  assert.equal(maqam.voicedFrames, 1);

  const summary = await client.finalizeMaqam();
  assert.equal(summary.status, 'insufficient_data');
  assert.equal(telemetryEvents[0].mode, 'main-thread');
  client.dispose();
});

test('AudioWorkerClient transfers Float32Array buffer zero-copy in worker mode and matches fallback', async () => {
  const processor = new AudioAnalysisProcessor();
  const capturedTransfers: Transferable[][] = [];
  let terminated = false;

  const mockWorker: WorkerLike = {
    onmessage: null,
    onerror: null,
    postMessage(message: unknown, transfer?: Transferable[]) {
      if (transfer) capturedTransfers.push(transfer);
      const req = message as AudioWorkerRequest;
      const res: AudioWorkerResponse = processor.handleMessage(req);
      queueMicrotask(() => {
        mockWorker.onmessage?.({ data: res } as MessageEvent<AudioWorkerResponse>);
      });
    },
    terminate() {
      terminated = true;
    },
  };

  const client = new AudioWorkerClient({
    offloadAudioWorker: true,
    createWorker: () => mockWorker,
  });

  assert.equal(client.getMode(), 'worker');

  for (let i = 0; i < 4; i += 1) {
    await client.processVadFrame(new Float32Array(1024), 16000, i * 20);
    await client.processMaqamFrame(new Float32Array(2048), 16000, i * 20);
  }

  const vadBuf = makeSineFrame(220, 16000, 1024, 0.25);
  const expectedArrayBuffer = vadBuf.buffer;
  const workerVad = await client.processVadFrame(vadBuf, 16000, 100);

  assert.equal(capturedTransfers.length, 9);
  assert.equal(capturedTransfers[8][0], expectedArrayBuffer);
  assert.equal(workerVad.voiced, true);
  assert.ok(client.getLastWorkerRttMs() >= 0);

  const maqamBuf = makeSineFrame(220, 16000, 2048, 0.25);
  const workerMaqam = await client.processMaqamFrame(maqamBuf, 16000, 80);
  assert.ok(workerMaqam.hz !== null && Math.abs(workerMaqam.hz - 220) < 5);

  client.dispose();
  assert.equal(terminated, true);
});

test('AudioWorkerClient respects offloadAudioWorker=false and devConsoleStore exposes toggle', async () => {
  const client = new AudioWorkerClient({
    offloadAudioWorker: false,
    createWorker: () => {
      throw new Error('should not be called when disabled');
    },
  });
  assert.equal(client.getMode(), 'main-thread');

  const st = useDevConsoleStore.getState();
  assert.equal(st.abDebugToggles.offloadAudioWorker, true);
  st.pulseAudioWorkerTelemetry({ mode: 'worker', workerRttMs: 1.4 });
  assert.equal(useDevConsoleStore.getState().audioWorkerTelemetry.mode, 'worker');
  assert.equal(useDevConsoleStore.getState().audioWorkerTelemetry.workerRttMs, 1.4);
});

test('AudioWorkerClient falls back on worker constructor error and disposes cleanly across repeated takes', async () => {
  // Constructor throws -> automatic main-thread fallback
  const fallbackClient = new AudioWorkerClient({
    offloadAudioWorker: true,
    createWorker: () => {
      throw new Error('Worker blocked in restricted WebView');
    },
  });
  assert.equal(fallbackClient.getMode(), 'main-thread');
  const vad = await fallbackClient.processVadFrame(new Float32Array(1024), 16000, 20);
  assert.equal(vad.voiced, false);
  fallbackClient.dispose();

  // Repeated session creation + disposal terminates every worker
  let activeWorkers = 0;
  for (let session = 0; session < 3; session += 1) {
    const proc = new AudioAnalysisProcessor();
    activeWorkers += 1;
    const w: WorkerLike = {
      onmessage: null,
      onerror: null,
      postMessage(msg) {
        const res = proc.handleMessage(msg as AudioWorkerRequest);
        queueMicrotask(() => w.onmessage?.({ data: res } as MessageEvent<AudioWorkerResponse>));
      },
      terminate() {
        activeWorkers -= 1;
      },
    };
    const c = new AudioWorkerClient({ offloadAudioWorker: true, createWorker: () => w });
    assert.equal(c.getMode(), 'worker');
    await c.processVadFrame(new Float32Array(1024), 16000, 20);
    c.dispose();
  }
  assert.equal(activeWorkers, 0);
});

test('useVoiceCaptureSession helpers enforce single-MediaStream reuse and deterministic teardown', async () => {
  let acquireCalls = 0;
  let resumed = false;
  const activeStream = { active: true };
  const suspendedCtx = {
    state: 'suspended',
    resume: async () => {
      resumed = true;
    },
  };

  // Reuses existing active stream without calling acquireFn again
  const reused = await acquireOrReuseMicStream(activeStream, suspendedCtx, async () => {
    acquireCalls += 1;
    return { active: true };
  });
  assert.equal(reused.reused, true);
  assert.equal(reused.stream, activeStream);
  assert.equal(acquireCalls, 0);
  assert.equal(resumed, true);

  // Acquires once when current stream is null or inactive
  const fresh = await acquireOrReuseMicStream(null, null, async () => {
    acquireCalls += 1;
    return { active: true };
  });
  assert.equal(fresh.reused, false);
  assert.equal(acquireCalls, 1);

  // Teardown releases every resource and nulls all fields
  let chainDisconnected = false;
  let procDisconnected = false;
  let workerDisposed = false;
  let ctxClosed = false;
  let trackStopped = false;

  const bag: CaptureResourceBag = {
    vocalChain: {
      disconnect: () => {
        chainDisconnected = true;
      },
    },
    processor: {
      onaudioprocess: () => {},
      disconnect: () => {
        procDisconnected = true;
      },
    },
    audioWorker: {
      dispose: () => {
        workerDisposed = true;
      },
    },
    audioContext: {
      state: 'running',
      close: async () => {
        ctxClosed = true;
      },
    },
    mediaStream: {
      active: true,
      getTracks: () => [
        {
          stop: () => {
            trackStopped = true;
          },
        },
      ],
    },
  };

  teardownCaptureResources(bag);
  assert.equal(chainDisconnected, true);
  assert.equal(procDisconnected, true);
  assert.equal(workerDisposed, true);
  assert.equal(ctxClosed, true);
  assert.equal(trackStopped, true);
  assert.equal(bag.vocalChain, null);
  assert.equal(bag.processor, null);
  assert.equal(bag.audioWorker, null);
  assert.equal(bag.audioContext, null);
  assert.equal(bag.mediaStream, null);
});
