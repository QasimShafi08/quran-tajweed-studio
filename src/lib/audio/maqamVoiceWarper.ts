// ============================================================================
// lib/audio/maqamVoiceWarper.ts — Real-Time Web Audio Maqam Pitch-Warper
// Routes the Qari <audio> element through an AudioWorkletNode (YIN f0 + 35ms
// portamento + dual-tap Hann-windowed granular pitch-shifter) to warp the
// Qari's vocal melody into the selected 24-TET Maqam & Qarar tonic in real time.
// ============================================================================

import type { MaqamType } from '../../types/quran';

export const MAQAM_24TET_CENTS: Record<MaqamType, number[]> = {
  bayati: [0, 150, 300, 500, 700, 800, 1000, 1200],
  hijaz: [0, 100, 400, 500, 700, 800, 1000, 1200],
  rast: [0, 200, 350, 500, 700, 900, 1050, 1200],
  saba: [0, 150, 300, 400, 700, 800, 1000, 1200],
  nahawand: [0, 200, 300, 500, 700, 800, 1100, 1200],
  ajam: [0, 200, 400, 500, 700, 900, 1100, 1200],
  kurd: [0, 100, 300, 500, 700, 800, 1000, 1200],
  sikah: [0, 150, 350, 500, 650, 850, 1050, 1200],
};

export interface WarpedPitchResult {
  targetF0Hz: number;
  shiftRatio: number;
  shiftCents: number;
  snappedDegreeCents: number;
}

/**
 * Maps an instantaneous Qari fundamental frequency (f0Hz) relative to `sourceTonicHz`
 * onto the nearest 24-TET scale degree of `targetMaqamId` anchored at `targetTonicHz`,
 * preserving 30% of residual vibrato so vocal inflection remains natural.
 */
export function computeWarpedPitchRatio(params: {
  detectedF0Hz: number;
  sourceTonicHz: number;
  targetMaqamId: MaqamType;
  targetTonicHz: number;
}): WarpedPitchResult {
  const { detectedF0Hz, sourceTonicHz, targetMaqamId, targetTonicHz } = params;
  if (
    !Number.isFinite(detectedF0Hz) ||
    detectedF0Hz <= 40 ||
    !Number.isFinite(sourceTonicHz) ||
    sourceTonicHz <= 40 ||
    !Number.isFinite(targetTonicHz) ||
    targetTonicHz <= 40
  ) {
    return {
      targetF0Hz: detectedF0Hz || 146.83,
      shiftRatio: 1,
      shiftCents: 0,
      snappedDegreeCents: 0,
    };
  }

  const rawCents = 1200 * Math.log2(detectedF0Hz / sourceTonicHz);
  const octave = Math.floor(rawCents / 1200);
  const modCents = ((rawCents % 1200) + 1200) % 1200;

  const scale = MAQAM_24TET_CENTS[targetMaqamId] ?? MAQAM_24TET_CENTS.bayati;
  let nearestDeg = 0;
  let bestSignedDiff = 1200;

  for (const deg of scale) {
    const d = modCents - deg;
    if (Math.abs(d) < Math.abs(bestSignedDiff)) {
      bestSignedDiff = d;
      nearestDeg = deg;
    }
  }

  // Preserve 30% of residual micro-vibrato around the quantized 24-TET degree
  const targetCents = octave * 1200 + nearestDeg + bestSignedDiff * 0.3;
  const targetF0Hz = Math.round(targetTonicHz * Math.pow(2, targetCents / 1200) * 100) / 100;
  const rawRatio = targetF0Hz / detectedF0Hz;
  const shiftRatio = Math.max(0.5, Math.min(2.0, Math.round(rawRatio * 10000) / 10000));
  const shiftCents = Math.round(1200 * Math.log2(shiftRatio));

  return {
    targetF0Hz,
    shiftRatio,
    shiftCents,
    snappedDegreeCents: nearestDeg === 1200 ? 0 : nearestDeg,
  };
}

/**
 * Batch-maps a source Qari cent contour (0..1200) onto a target 24-TET Maqam scale.
 */
export function mapContourToTargetMaqam(
  sourceCentsContour: number[],
  targetMaqamId: MaqamType,
  sourceTonicHz = 146.83,
  targetTonicHz = 146.83
): WarpedPitchResult[] {
  return sourceCentsContour.map((cents) => {
    const f0 = sourceTonicHz * Math.pow(2, cents / 1200);
    return computeWarpedPitchRatio({
      detectedF0Hz: f0,
      sourceTonicHz,
      targetMaqamId,
      targetTonicHz,
    });
  });
}

export interface MaqamWarpConfig {
  enabled: boolean;
  targetMaqamId: MaqamType;
  targetTonicHz: number;
  sourceTonicHz?: number;
}

const WORKLET_PROCESSOR_SOURCE = `
class MaqamPitchWarperProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.warpEnabled = false;
    this.targetScaleCents = [0, 150, 300, 500, 700, 800, 1000, 1200];
    this.sourceTonicHz = 146.83;
    this.targetTonicHz = 146.83;
    this.smoothedRatio = 1.0;

    // 4096-sample circular buffer for granular pitch-shifting & YIN f0
    this.bufSize = 4096;
    this.ring = new Float32Array(this.bufSize);
    this.writeIdx = 0;
    this.grainSize = 2048;
    this.phaseA = 0.0;
    this.phaseB = 0.5;
    this.yinFrameCount = 0;

    this.port.onmessage = (e) => {
      const d = e.data;
      if (d && d.type === 'config') {
        this.warpEnabled = Boolean(d.warpEnabled);
        if (Array.isArray(d.targetScaleCents)) this.targetScaleCents = d.targetScaleCents;
        if (typeof d.sourceTonicHz === 'number' && d.sourceTonicHz > 40) this.sourceTonicHz = d.sourceTonicHz;
        if (typeof d.targetTonicHz === 'number' && d.targetTonicHz > 40) this.targetTonicHz = d.targetTonicHz;
      }
    };
  }

  detectF0Yin() {
    const minLag = Math.max(16, Math.floor(sampleRate / 520));
    const maxLag = Math.min(600, Math.floor(sampleRate / 75));
    const win = 512;
    let bestLag = 0;
    let bestNorm = 1.0;
    let runningSum = 0.0;

    for (let tau = 1; tau <= maxLag; tau++) {
      let diff = 0.0;
      for (let j = 0; j < win; j++) {
        const idx1 = (this.writeIdx - 1 - j + this.bufSize) % this.bufSize;
        const idx2 = (this.writeIdx - 1 - j - tau + this.bufSize) % this.bufSize;
        const delta = this.ring[idx1] - this.ring[idx2];
        diff += delta * delta;
      }
      runningSum += diff;
      const cmndf = runningSum > 1e-9 ? (diff * tau) / runningSum : 1.0;
      if (tau >= minLag && cmndf < 0.22 && cmndf < bestNorm) {
        bestNorm = cmndf;
        bestLag = tau;
        if (cmndf < 0.08) break;
      }
    }
    return bestLag > 0 ? sampleRate / bestLag : 0;
  }

  computeTargetRatio(f0) {
    if (f0 <= 40) return 1.0;
    const rawCents = 1200 * Math.log2(f0 / this.sourceTonicHz);
    const octave = Math.floor(rawCents / 1200);
    const modCents = ((rawCents % 1200) + 1200) % 1200;
    let nearestDeg = 0;
    let bestDiff = 1200;
    for (let i = 0; i < this.targetScaleCents.length; i++) {
      const d = modCents - this.targetScaleCents[i];
      if (Math.abs(d) < Math.abs(bestDiff)) {
        bestDiff = d;
        nearestDeg = this.targetScaleCents[i];
      }
    }
    const targetCents = octave * 1200 + nearestDeg + bestDiff * 0.3;
    const targetF0 = this.targetTonicHz * Math.pow(2, targetCents / 1200);
    const ratio = targetF0 / f0;
    return Math.max(0.5, Math.min(2.0, ratio));
  }

  readInterpolated(delaySamples) {
    let pos = this.writeIdx - delaySamples;
    while (pos < 0) pos += this.bufSize;
    while (pos >= this.bufSize) pos -= this.bufSize;
    const i0 = Math.floor(pos);
    const i1 = (i0 + 1) % this.bufSize;
    const frac = pos - i0;
    return this.ring[i0] * (1 - frac) + this.ring[i1] * frac;
  }

  process(inputs, outputs) {
    const input = inputs[0];
    const output = outputs[0];
    if (!input || !input[0] || !output || !output[0]) return true;

    const inCh = input[0];
    const outL = output[0];
    const outR = output[1] || null;
    const blockLen = inCh.length;

    // 35ms portamento smoothing
    const alpha = 1 - Math.exp(-blockLen / (sampleRate * 0.035));
    let targetRatio = 1.0;

    for (let i = 0; i < blockLen; i++) {
      this.ring[this.writeIdx] = inCh[i];
      this.writeIdx = (this.writeIdx + 1) % this.bufSize;
    }

    if (!this.warpEnabled) {
      this.smoothedRatio += (1.0 - this.smoothedRatio) * alpha;
      for (let i = 0; i < blockLen; i++) {
        outL[i] = inCh[i];
        if (outR) outR[i] = inCh[i];
      }
      return true;
    }

    this.yinFrameCount++;
    if (this.yinFrameCount % 4 === 0) {
      const f0 = this.detectF0Yin();
      if (f0 > 40) {
        targetRatio = this.computeTargetRatio(f0);
      } else {
        targetRatio = this.smoothedRatio;
      }
      this.smoothedRatio += (targetRatio - this.smoothedRatio) * alpha;
    }

    const phaseStep = (1.0 - this.smoothedRatio) / this.grainSize;
    for (let i = 0; i < blockLen; i++) {
      this.phaseA = (this.phaseA + phaseStep + 1.0) % 1.0;
      this.phaseB = (this.phaseA + 0.5) % 1.0;

      const winA = 0.5 * (1 - Math.cos(2 * Math.PI * this.phaseA));
      const winB = 0.5 * (1 - Math.cos(2 * Math.PI * this.phaseB));
      const sA = this.readInterpolated(this.phaseA * this.grainSize + 64);
      const sB = this.readInterpolated(this.phaseB * this.grainSize + 64);
      const sample = sA * winA + sB * winB;

      outL[i] = sample;
      if (outR) outR[i] = sample;
    }
    return true;
  }
}
registerProcessor('maqam-pitch-warper-processor', MaqamPitchWarperProcessor);
`;

interface MediaElementGraph {
  ctx: AudioContext;
  source: MediaElementAudioSourceNode;
  workletNode: AudioWorkletNode | null;
  initPromise: Promise<void>;
}

const elementGraphCache = new WeakMap<HTMLAudioElement, MediaElementGraph>();

/**
 * Attaches or updates the real-time Web Audio Maqam Pitch-Warper on a shared
 * `HTMLAudioElement` (using WeakMap caching so `createMediaElementSource` is
 * never called twice on the same element).
 */
export async function attachMaqamVoiceWarper(
  audioEl: HTMLAudioElement,
  config: MaqamWarpConfig
): Promise<void> {
  if (typeof window === 'undefined') return;
  let graph = elementGraphCache.get(audioEl);

  if (!graph) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const source = ctx.createMediaElementSource(audioEl);
    const createdGraph: MediaElementGraph = {
      ctx,
      source,
      workletNode: null,
      initPromise: Promise.resolve(),
    };

    createdGraph.initPromise = (async () => {
      if (ctx.audioWorklet && typeof Blob !== 'undefined') {
        try {
          const blob = new Blob([WORKLET_PROCESSOR_SOURCE], { type: 'application/javascript' });
          const url = URL.createObjectURL(blob);
          await ctx.audioWorklet.addModule(url);
          URL.revokeObjectURL(url);
          const node = new AudioWorkletNode(ctx, 'maqam-pitch-warper-processor', {
            numberOfInputs: 1,
            numberOfOutputs: 1,
            outputChannelCount: [2],
          });
          source.connect(node);
          node.connect(ctx.destination);
          createdGraph.workletNode = node;
          return;
        } catch {
          // Fallback cleanly to direct pass-through if AudioWorklet fails
        }
      }
      source.connect(ctx.destination);
    })();

    elementGraphCache.set(audioEl, createdGraph);
    graph = createdGraph;
  }

  if (graph.ctx.state === 'suspended') {
    await graph.ctx.resume().catch(() => {});
  }
  await graph.initPromise;

  if (graph.workletNode) {
    graph.workletNode.port.postMessage({
      type: 'config',
      warpEnabled: config.enabled,
      targetScaleCents: MAQAM_24TET_CENTS[config.targetMaqamId] ?? MAQAM_24TET_CENTS.bayati,
      sourceTonicHz: config.sourceTonicHz ?? 146.83,
      targetTonicHz: config.targetTonicHz,
    });
  }
}

export function updateMaqamVoiceWarperConfig(
  audioEl: HTMLAudioElement | null,
  config: MaqamWarpConfig
): void {
  if (!audioEl) return;
  const graph = elementGraphCache.get(audioEl);
  if (!graph?.workletNode) return;
  graph.workletNode.port.postMessage({
    type: 'config',
    warpEnabled: config.enabled,
    targetScaleCents: MAQAM_24TET_CENTS[config.targetMaqamId] ?? MAQAM_24TET_CENTS.bayati,
    sourceTonicHz: config.sourceTonicHz ?? 146.83,
    targetTonicHz: config.targetTonicHz,
  });
}
