export interface VoicedFrame {
  tMs: number;
  durationMs?: number;
  voiced: boolean;
}

export type PaceStatus = 'fast' | 'balanced' | 'slow';

export interface PaceMetrics {
  userSpeakingSec: number;
  reciterSpeakingSec: number;
  ratio: number;
  score: number;
  status: PaceStatus;
}

export interface AdaptiveVadTelemetry {
  currentRms: number;
  noiseFloor: number;
  netVoicedSec: number;
  elapsedWallSec: number;
  voicedFrameCount: number;
}

const reciterNetSecondsCache = new Map<string, Promise<number>>();

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.floor((sorted.length - 1) * p))
  );
  return sorted[idx];
}

/**
 * Merges voiced intervals separated by gaps <= maxGapMs (default 250ms)
 * and returns active speaking duration in milliseconds.
 */
export function mergeVoicedDurationMs(
  frames: VoicedFrame[],
  maxGapMs = 250
): number {
  const voicedIntervals: Array<[number, number]> = [];
  for (const frame of frames) {
    if (!frame.voiced) continue;
    const dur = frame.durationMs ?? 20;
    const start = frame.tMs;
    const end = start + Math.max(1, dur);
    voicedIntervals.push([start, end]);
  }

  if (voicedIntervals.length === 0) return 0;
  voicedIntervals.sort((a, b) => a[0] - b[0]);

  const merged: Array<[number, number]> = [voicedIntervals[0]];
  for (let i = 1; i < voicedIntervals.length; i += 1) {
    const [curStart, curEnd] = voicedIntervals[i];
    const last = merged[merged.length - 1];
    if (curStart - last[1] <= maxGapMs) {
      last[1] = Math.max(last[1], curEnd);
    } else {
      merged.push([curStart, curEnd]);
    }
  }

  let totalMs = 0;
  for (const [s, e] of merged) {
    totalMs += Math.max(0, e - s);
  }
  return totalMs;
}

/**
 * Splits decoded PCM into 20ms RMS windows, computes threshold = max(0.002, 0.08 * p95),
 * and returns pause-free speaking duration in seconds.
 */
export function computeBufferNetSeconds(
  channelData: Float32Array,
  sampleRate: number,
  maxGapMs = 250
): number {
  if (channelData.length === 0 || sampleRate <= 0) return 0;
  const windowSamples = Math.max(1, Math.round((sampleRate * 20) / 1000));
  const windowMs = (windowSamples / sampleRate) * 1000;

  const rmsValues: number[] = [];
  for (let offset = 0; offset < channelData.length; offset += windowSamples) {
    const end = Math.min(channelData.length, offset + windowSamples);
    let sumSq = 0;
    for (let i = offset; i < end; i += 1) {
      const s = channelData[i];
      sumSq += s * s;
    }
    rmsValues.push(Math.sqrt(sumSq / (end - offset)));
  }

  if (rmsValues.length === 0) return 0;
  const p95 = percentile(rmsValues, 0.95);
  const threshold = Math.max(0.002, 0.08 * p95);

  const frames: VoicedFrame[] = rmsValues.map((rms, idx) => ({
    tMs: idx * windowMs,
    durationMs: windowMs,
    voiced: rms >= threshold,
  }));

  return Number((mergeVoicedDurationMs(frames, maxGapMs) / 1000).toFixed(3));
}

/**
 * Fetches, decodes via AudioContext.decodeAudioData, caches in Map<string, Promise<number>>,
 * and returns pause-free reference seconds (8s AbortController timeout).
 */
export function getReciterNetSeconds(
  audioUrl: string,
  sharedCtx?: AudioContext
): Promise<number> {
  if (!audioUrl) return Promise.resolve(0);
  const existing = reciterNetSecondsCache.get(audioUrl);
  if (existing) return existing;

  const promise = (async (): Promise<number> => {
    if (typeof window === 'undefined' || typeof fetch === 'undefined') {
      return 0;
    }
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);
    let localCtx: AudioContext | null = null;
    try {
      const res = await fetch(audioUrl, { signal: controller.signal });
      if (!res.ok) return 0;
      const buf = await res.arrayBuffer();

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      const ctx = sharedCtx ?? (AudioCtx ? new AudioCtx() : null);
      if (!ctx) return 0;
      if (!sharedCtx) localCtx = ctx;

      const decoded = await ctx.decodeAudioData(buf);
      const ch0 = decoded.getChannelData(0);
      return computeBufferNetSeconds(ch0, decoded.sampleRate);
    } catch {
      return 0;
    } finally {
      clearTimeout(timeoutId);
      if (localCtx && localCtx.state !== 'closed') {
        localCtx.close().catch(() => {});
      }
    }
  })();

  reciterNetSecondsCache.set(audioUrl, promise);
  return promise;
}

/**
 * Pre-warms pause-free Qari reference durations in parallel via Promise.allSettled.
 */
export async function prefetchReciterNetSeconds(
  audioUrls: string[],
  sharedCtx?: AudioContext
): Promise<PromiseSettledResult<number>[]> {
  const unique = Array.from(new Set(audioUrls.filter(Boolean)));
  if (unique.length === 0) return [];
  return Promise.allSettled(unique.map((url) => getReciterNetSeconds(url, sharedCtx)));
}

export class AdaptiveVAD {
  private ctx: AudioContext | null = null;
  private ownsCtx = false;
  private source: MediaStreamAudioSourceNode | null = null;
  private highpass: BiquadFilterNode | null = null;
  private lowpass: BiquadFilterNode | null = null;
  private analyser: AnalyserNode | null = null;
  private intervalId: ReturnType<typeof setInterval> | null = null;

  private startedAtMs = 0;
  private rmsHistory: number[] = [];
  private frames: VoicedFrame[] = [];
  private currentRms = 0;
  private currentNoiseFloor = 0.003;

  start(stream: MediaStream, existingCtx?: AudioContext): void {
    if (typeof window === 'undefined') return;
    this.stop();

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!existingCtx && !AudioCtx) return;

    this.ctx = existingCtx ?? new AudioCtx!();
    this.ownsCtx = !existingCtx;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    this.source = this.ctx.createMediaStreamSource(stream);
    this.highpass = this.ctx.createBiquadFilter();
    this.highpass.type = 'highpass';
    this.highpass.frequency.value = 80;

    this.lowpass = this.ctx.createBiquadFilter();
    this.lowpass.type = 'lowpass';
    this.lowpass.frequency.value = 3500;

    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 1024;

    this.source.connect(this.highpass);
    this.highpass.connect(this.lowpass);
    this.lowpass.connect(this.analyser);

    this.startedAtMs = Date.now();
    this.rmsHistory = [];
    this.frames = [];
    this.currentRms = 0;
    this.currentNoiseFloor = 0.003;

    const sampleBuf = new Float32Array(this.analyser.fftSize);

    this.intervalId = setInterval(() => {
      if (!this.analyser) return;
      this.analyser.getFloatTimeDomainData(sampleBuf);
      let sumSq = 0;
      for (let i = 0; i < sampleBuf.length; i += 1) {
        const s = sampleBuf[i];
        sumSq += s * s;
      }
      const rms = Math.sqrt(sumSq / sampleBuf.length);
      this.currentRms = rms;

      this.rmsHistory.push(rms);
      if (this.rmsHistory.length > 200) {
        this.rmsHistory.shift();
      }
      this.currentNoiseFloor = percentile(this.rmsHistory, 0.2);

      const voiced = rms > Math.max(0.008, this.currentNoiseFloor * 2.8);
      this.frames.push({
        tMs: Date.now() - this.startedAtMs,
        durationMs: 20,
        voiced,
      });
    }, 20);
  }

  getNetSeconds(windows?: Array<[number, number]>): number {
    if (this.frames.length === 0) return 0;
    let selected = this.frames;

    if (windows && windows.length > 0) {
      selected = this.frames.filter((f) =>
        windows.some(([t0, t1]) => f.tMs >= t0 - 1200 && f.tMs <= t1 + 400)
      );
    }

    return Number((mergeVoicedDurationMs(selected, 250) / 1000).toFixed(3));
  }

  getTelemetry(): AdaptiveVadTelemetry {
    const elapsedWallSec = this.startedAtMs
      ? Number(((Date.now() - this.startedAtMs) / 1000).toFixed(2))
      : 0;
    const voicedFrameCount = this.frames.filter((f) => f.voiced).length;
    return {
      currentRms: Number(this.currentRms.toFixed(5)),
      noiseFloor: Number(this.currentNoiseFloor.toFixed(5)),
      netVoicedSec: this.getNetSeconds(),
      elapsedWallSec,
      voicedFrameCount,
    };
  }

  stop(): void {
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.analyser?.disconnect();
    this.lowpass?.disconnect();
    this.highpass?.disconnect();
    this.source?.disconnect();
    this.analyser = null;
    this.lowpass = null;
    this.highpass = null;
    this.source = null;

    if (this.ownsCtx && this.ctx && this.ctx.state !== 'closed') {
      this.ctx.close().catch(() => {});
    }
    this.ctx = null;
    this.ownsCtx = false;
  }
}

export function calculatePaceMetrics(
  userSpeakingSec: number,
  reciterSpeakingSec: number
): PaceMetrics {
  const safeUser = Math.max(0, userSpeakingSec);
  const safeReciter = Math.max(0.1, reciterSpeakingSec);
  const ratio = Number((safeUser / safeReciter).toFixed(3));
  const score = Math.max(0, Math.round(100 - Math.abs(ratio - 1) * 100));
  const status: PaceStatus = ratio < 0.8 ? 'fast' : ratio > 1.3 ? 'slow' : 'balanced';

  return {
    userSpeakingSec: Number(safeUser.toFixed(2)),
    reciterSpeakingSec: Number(safeReciter.toFixed(2)),
    ratio,
    score,
    status,
  };
}
