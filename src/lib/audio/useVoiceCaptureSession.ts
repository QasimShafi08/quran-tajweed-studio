'use client';

import { useCallback, useEffect, useRef } from 'react';
import {
  AudioWorkerClient,
  registerDefaultAudioWorkerFactory,
} from './audioWorkerClient';
import { createDefaultAudioWorker } from './createAudioWorker';
import {
  AdaptiveRmsNormalizer,
  getFocusedVocalStream,
  createVocalFocusChain,
  type MicSignalStatus,
  type VocalFocusChain,
} from './micStreamManager';
import { downsampleMonoPCM } from './pitchEngine';
import { useDevConsoleStore } from '../stores/devConsoleStore';
import {
  acquireOrReuseMicStream,
  teardownCaptureResources,
  type CaptureResourceBag,
} from './voiceCaptureLifecycle';

export interface VoiceCaptureFrame {
  pcm16k: Float32Array;
  sampleRate: number;
  signalPercent: number;
  signalStatus: MicSignalStatus;
  signalRms: number;
}

export interface UseVoiceCaptureSessionOptions {
  onBeforeStreamInit?: () => void;
  onFrame: (frame: VoiceCaptureFrame) => void;
  onError?: (err: unknown) => void;
}

export function useVoiceCaptureSession(options: UseVoiceCaptureSessionOptions) {
  const bagRef = useRef<CaptureResourceBag>({
    vocalChain: null,
    processor: null,
    audioWorker: null,
    audioContext: null,
    mediaStream: null,
  });
  const startedAtMsRef = useRef<number>(0);

  const onFrameRef = useRef(options.onFrame);
  onFrameRef.current = options.onFrame;
  const onBeforeInitRef = useRef(options.onBeforeStreamInit);
  onBeforeInitRef.current = options.onBeforeStreamInit;
  const onErrorRef = useRef(options.onError);
  onErrorRef.current = options.onError;

  const releaseCapture = useCallback(() => {
    teardownCaptureResources(bagRef.current);
  }, []);

  useEffect(() => {
    registerDefaultAudioWorkerFactory(createDefaultAudioWorker);
    return () => {
      teardownCaptureResources(bagRef.current);
    };
  }, []);

  const ensureCapture = useCallback(async (): Promise<MediaStream | null> => {
    const bag = bagRef.current;
    const existing = bag.mediaStream as MediaStream | null;
    const existingCtx = bag.audioContext as AudioContext | null;
    if (existing && existing.active) {
      await acquireOrReuseMicStream(existing, existingCtx, getFocusedVocalStream);
      return existing;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return null;
    }

    try {
      const { stream } = await acquireOrReuseMicStream(
        null,
        null,
        getFocusedVocalStream
      );
      bag.mediaStream = stream;
      onBeforeInitRef.current?.();

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }
      bag.audioContext = ctx;

      const chain: VocalFocusChain = createVocalFocusChain(ctx, stream);
      bag.vocalChain = chain;

      const offloadAudioWorker =
        useDevConsoleStore.getState().abDebugToggles.offloadAudioWorker;
      const workerClient = new AudioWorkerClient({
        offloadAudioWorker,
        onTelemetry: (tele) => useDevConsoleStore.getState().pulseAudioWorkerTelemetry(tele),
      });
      bag.audioWorker = workerClient;
      startedAtMsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();

      const rmsNormalizer = new AdaptiveRmsNormalizer({ targetRms: 0.22, maxGain: 3.0 });
      const proc = ctx.createScriptProcessor(2048, 1, 1);
      proc.onaudioprocess = (ev) => {
        const raw = ev.inputBuffer.getChannelData(0);
        const pcm16k = rmsNormalizer.process(downsampleMonoPCM(raw, ctx.sampleRate, 16000));
        const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
        const elapsedMs = Math.max(0, now - startedAtMsRef.current);
        void workerClient
          .processVadFrame(new Float32Array(pcm16k), 16000, elapsedMs)
          .then((vadRes) => {
            useDevConsoleStore.getState().pulseVadTelemetry({
              currentRms: vadRes.rms,
              noiseFloor: vadRes.noiseFloor,
              netVoicedSec: vadRes.netVoicedSec,
              elapsedWallSec: Number((elapsedMs / 1000).toFixed(2)),
            });
          })
          .catch(() => {});

        const level = chain.readSignalLevel();
        onFrameRef.current({
          pcm16k,
          sampleRate: ctx.sampleRate,
          signalPercent: level.percent,
          signalStatus: level.status,
          signalRms: level.rms,
        });
      };

      chain.outputNode.connect(proc);
      proc.connect(ctx.destination);
      bag.processor = proc;
      return stream;
    } catch (err) {
      releaseCapture();
      onErrorRef.current?.(err);
      return null;
    }
  }, [releaseCapture]);

  const getActiveStream = useCallback((): MediaStream | null => {
    const s = bagRef.current.mediaStream as MediaStream | null;
    return s && s.active ? s : null;
  }, []);

  return {
    ensureCapture,
    releaseCapture,
    getActiveStream,
  };
}
