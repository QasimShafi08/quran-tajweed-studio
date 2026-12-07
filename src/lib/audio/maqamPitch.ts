export type MaqamName =
  | 'Bayati'
  | 'Hijaz'
  | 'Rast'
  | 'Sikah'
  | 'Nahawand'
  | 'Saba'
  | 'Ajam'
  | 'Kurd';

export const MAQAM_TEMPLATES: Record<MaqamName, readonly number[]> = {
  Bayati: [0, 1.5, 3, 5, 7, 8, 10],
  Hijaz: [0, 1, 4, 5, 7, 8, 10],
  Rast: [0, 2, 3.5, 5, 7, 9, 10.5],
  Sikah: [0, 1.5, 3.5, 5, 7, 8.5, 10.5],
  Nahawand: [0, 2, 3, 5, 7, 8, 10],
  Saba: [0, 1.5, 3, 4, 7, 8, 10],
  Ajam: [0, 2, 4, 5, 7, 9, 11],
  Kurd: [0, 1, 3, 5, 7, 8, 10],
};

export interface PitchFrame {
  elapsedMs: number;
  midi: number;
  clarity: number;
  hz: number;
}

export interface MaqamScore {
  maqam: MaqamName;
  accuracyPct: number;
  avgDeviationCents: number;
  tonicMidiOffset: number;
  tonicLabel: string;
  cost: number;
}

export type MaqamAnalysisResult =
  | {
      status: 'insufficient_data';
      voicedFrames: number;
      heldNotes: number;
    }
  | {
      status: 'ok';
      voicedSeconds: number;
      heldNotes: number;
      best: MaqamScore;
      selected: MaqamScore | null;
      allScores: Record<MaqamName, MaqamScore>;
    };

export interface MaqamLiveTelemetry {
  hz: number | null;
  noteLabel: string;
  clarity: number;
  rms: number;
  noiseFloor: number;
  voicedFrames: number;
}

const NOTE_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];

function median(arr: number[]): number {
  if (arr.length === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function percentile(arr: number[], p: number): number {
  if (arr.length === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * p)));
  return sorted[idx];
}

export function formatTonicLabel(tonicMidiOffset: number): string {
  const norm = ((tonicMidiOffset % 12) + 12) % 12;
  const nearestSemi = Math.round(norm) % 12;
  let cents = Math.round((norm - Math.round(norm)) * 100);
  if (cents === 0) return NOTE_NAMES[nearestSemi];
  return `${NOTE_NAMES[nearestSemi]}${cents > 0 ? `+${cents}¢` : `${cents}¢`}`;
}

export function hzToNoteLabel(hz: number): string {
  const midi = 69 + 12 * Math.log2(hz / 440);
  const rounded = Math.round(midi);
  const name = NOTE_NAMES[((rounded % 12) + 12) % 12];
  const octave = Math.floor(rounded / 12) - 1;
  return `${name}${octave}`;
}

/**
 * Single-frame NSDF (McLeod autocorrelation) pitch extractor with D=4 decimation
 * and 3-point parabolic interpolation.
 */
export function extractFramePitch(
  buffer: Float32Array,
  sampleRate: number
): { hz: number; clarity: number } | null {
  if (buffer.length < 256 || sampleRate <= 0) return null;

  const D = 4;
  const n = Math.floor(buffer.length / D);
  if (n < 32) return null;
  const rate = sampleRate / D;

  const x = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const b = i * D;
    x[i] = (buffer[b] + buffer[b + 1] + buffer[b + 2] + buffer[b + 3]) * 0.25;
  }

  const lo = Math.max(2, Math.floor(rate / 800));
  const hi = Math.min(Math.floor(rate / 70), (n >> 1) - 2);
  if (hi <= lo) return null;

  const W = n - hi - 2;
  if (W <= 8) return null;

  const ns = new Float32Array(hi + 2);
  for (let t = lo; t <= hi + 1; t += 1) {
    let ac = 0;
    let m = 0;
    for (let i = 0; i < W; i += 1) {
      const a = x[i];
      const b = x[i + t];
      ac += a * b;
      m += a * a + b * b;
    }
    ns[t] = m > 0 ? (2 * ac) / m : 0;
  }

  // Skip past initial positive lobe if present
  let t = lo;
  while (t < hi && ns[t] > 0) {
    t += 1;
  }

  const maxima: Array<[number, number]> = [];
  let maxPeak = -Infinity;
  for (let k = Math.max(lo + 1, t); k < hi; k += 1) {
    if (ns[k] > 0 && ns[k] >= ns[k - 1] && ns[k] > ns[k + 1]) {
      maxima.push([k, ns[k]]);
      if (ns[k] > maxPeak) maxPeak = ns[k];
    }
  }

  // Also scan from lo+1 if skipping positive lobe skipped the fundamental
  if (maxima.length === 0) {
    for (let k = lo + 1; k < hi; k += 1) {
      if (ns[k] > 0 && ns[k] >= ns[k - 1] && ns[k] > ns[k + 1]) {
        maxima.push([k, ns[k]]);
        if (ns[k] > maxPeak) maxPeak = ns[k];
      }
    }
  }

  if (maxima.length === 0 || maxPeak < 0.6) {
    return null;
  }

  const threshold = 0.9 * maxPeak;
  const chosen = maxima.find(([, peak]) => peak >= threshold) ?? maxima[0];
  const T = chosen[0];

  const den = ns[T - 1] - 2 * ns[T] + ns[T + 1];
  const shift = den !== 0 ? (0.5 * (ns[T - 1] - ns[T + 1])) / den : 0;
  const period = T + shift;
  if (period <= 0) return null;

  const hz = rate / period;
  if (hz < 70 || hz > 520) return null;

  return { hz, clarity: Math.min(1, chosen[1]) };
}

function circularPitchClassDistance(a: number, b: number): number {
  const diff = Math.abs((((a - b) % 12) + 12) % 12);
  return Math.min(diff, 12 - diff);
}

/**
 * Segments voiced PitchFrames into held notes and classifies against all 8 Maqamat
 * across 120 microtonal tonic transpositions (10-cent steps).
 */
export function analyzeMaqamFrames(
  frames: PitchFrame[],
  targetMaqam: MaqamName | 'auto' = 'auto'
): MaqamAnalysisResult {
  const voiced = frames.filter((f) => f.clarity >= 0.75);
  if (voiced.length < 40) {
    return {
      status: 'insufficient_data',
      voicedFrames: voiced.length,
      heldNotes: 0,
    };
  }

  // 5-point sliding median filter over midi
  const smoothedMidi = voiced.map((_, i) => {
    const win: number[] = [];
    for (let j = Math.max(0, i - 2); j <= Math.min(voiced.length - 1, i + 2); j += 1) {
      win.push(voiced[j].midi);
    }
    return median(win);
  });

  // Segment into held notes
  const segments: Array<{ midis: number[] }> = [];
  let curSeg: number[] = [smoothedMidi[0]];
  for (let i = 1; i < voiced.length; i += 1) {
    const dt = voiced[i].elapsedMs - voiced[i - 1].elapsedMs;
    const segMed = median(curSeg);
    if (dt <= 150 && Math.abs(smoothedMidi[i] - segMed) <= 0.6) {
      curSeg.push(smoothedMidi[i]);
    } else {
      if (curSeg.length >= 3) {
        segments.push({ midis: curSeg });
      }
      curSeg = [smoothedMidi[i]];
    }
  }
  if (curSeg.length >= 3) {
    segments.push({ midis: curSeg });
  }

  if (segments.length < 6) {
    return {
      status: 'insufficient_data',
      voicedFrames: voiced.length,
      heldNotes: segments.length,
    };
  }

  const collapsed = segments.map((seg) => {
    const m = median(seg.midis);
    return {
      pitchClass: ((m % 12) + 12) % 12,
      weight: seg.midis.length,
    };
  });
  const totalWeight = collapsed.reduce((acc, c) => acc + c.weight, 0);

  const allScores = {} as Record<MaqamName, MaqamScore>;
  let bestScore: MaqamScore | null = null;

  for (const maqam of Object.keys(MAQAM_TEMPLATES) as MaqamName[]) {
    const degrees = MAQAM_TEMPLATES[maqam];
    let minCost = Infinity;
    let bestTonic = 0;
    let bestOkWeight = 0;
    let bestDevSum = 0;

    for (let step = 0; step < 120; step += 1) {
      const t = step * 0.1;
      let cost = 0;
      let okWeight = 0;
      let devSum = 0;

      for (const note of collapsed) {
        let minDist = Infinity;
        for (const deg of degrees) {
          const targetPc = (t + deg) % 12;
          const d = circularPitchClassDistance(note.pitchClass, targetPc);
          if (d < minDist) minDist = d;
        }
        const capped = Math.min(minDist, 0.5);
        cost += note.weight * (capped * capped);
        if (minDist <= 0.3) {
          okWeight += note.weight;
        }
        devSum += note.weight * minDist;
      }

      if (cost < minCost) {
        minCost = cost;
        bestTonic = t;
        bestOkWeight = okWeight;
        bestDevSum = devSum;
      }
    }

    const scoreObj: MaqamScore = {
      maqam,
      accuracyPct: Math.round((100 * bestOkWeight) / Math.max(1, totalWeight)),
      avgDeviationCents: Math.round((100 * bestDevSum) / Math.max(1, totalWeight)),
      tonicMidiOffset: Number(bestTonic.toFixed(1)),
      tonicLabel: formatTonicLabel(bestTonic),
      cost: Number(minCost.toFixed(4)),
    };

    allScores[maqam] = scoreObj;

    if (
      !bestScore ||
      scoreObj.accuracyPct > bestScore.accuracyPct ||
      (scoreObj.accuracyPct === bestScore.accuracyPct && scoreObj.cost < bestScore.cost)
    ) {
      bestScore = scoreObj;
    }
  }

  return {
    status: 'ok',
    voicedSeconds: Number((voiced.length * 0.05).toFixed(1)),
    heldNotes: segments.length,
    best: bestScore!,
    selected: targetMaqam !== 'auto' ? allScores[targetMaqam] : null,
    allScores,
  };
}

export class MaqamPitchTracker {
  private ctx: AudioContext | null = null;
  private ownsCtx = false;
  private source: MediaStreamAudioSourceNode | null = null;
  private highpass: BiquadFilterNode | null = null;
  private lowpass: BiquadFilterNode | null = null;
  private analyser: AnalyserNode | null = null;
  private timerId: ReturnType<typeof setInterval> | null = null;

  private startedAtMs = 0;
  private rmsHistory: number[] = [];
  private frames: PitchFrame[] = [];
  private noiseFloor = 0.003;

  start(
    stream: MediaStream,
    existingCtx?: AudioContext,
    onLiveTelemetry?: (telemetry: MaqamLiveTelemetry) => void
  ): void {
    if (typeof window === 'undefined') return;
    this.stop(false);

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
    this.highpass.frequency.value = 70;

    this.lowpass = this.ctx.createBiquadFilter();
    this.lowpass.type = 'lowpass';
    this.lowpass.frequency.value = 1500;

    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 4096;

    this.source.connect(this.highpass);
    this.highpass.connect(this.lowpass);
    this.lowpass.connect(this.analyser);

    this.startedAtMs = Date.now();
    this.rmsHistory = [];
    this.frames = [];
    this.noiseFloor = 0.003;

    const buf = new Float32Array(this.analyser.fftSize);
    const sampleRate = this.ctx.sampleRate;

    this.timerId = setInterval(() => {
      if (!this.analyser) return;
      this.analyser.getFloatTimeDomainData(buf);
      let sumSq = 0;
      for (let i = 0; i < buf.length; i += 1) {
        const s = buf[i];
        sumSq += s * s;
      }
      const rms = Math.sqrt(sumSq / buf.length);

      this.rmsHistory.push(rms);
      if (this.rmsHistory.length > 80) {
        this.rmsHistory.shift();
      }
      this.noiseFloor = percentile(this.rmsHistory, 0.2);

      if (rms < Math.max(0.01, this.noiseFloor * 3)) {
        onLiveTelemetry?.({
          hz: null,
          noteLabel: '—',
          clarity: 0,
          rms,
          noiseFloor: this.noiseFloor,
          voicedFrames: this.frames.length,
        });
        return;
      }

      const pitch = extractFramePitch(buf, sampleRate);
      if (!pitch) {
        onLiveTelemetry?.({
          hz: null,
          noteLabel: '—',
          clarity: 0,
          rms,
          noiseFloor: this.noiseFloor,
          voicedFrames: this.frames.length,
        });
        return;
      }

      const midi = 69 + 12 * Math.log2(pitch.hz / 440);
      if (this.frames.length < 20_000) {
        this.frames.push({
          elapsedMs: Date.now() - this.startedAtMs,
          midi,
          clarity: pitch.clarity,
          hz: pitch.hz,
        });
      }

      onLiveTelemetry?.({
        hz: Math.round(pitch.hz),
        noteLabel: hzToNoteLabel(pitch.hz),
        clarity: Number(pitch.clarity.toFixed(2)),
        rms,
        noiseFloor: this.noiseFloor,
        voicedFrames: this.frames.length,
      });
    }, 50);
  }

  getVoicedFrameCount(): number {
    return this.frames.length;
  }

  stop(runAnalysis: boolean, targetMaqam: MaqamName | 'auto' = 'auto'): MaqamAnalysisResult | null {
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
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

    if (!runAnalysis) return null;
    return analyzeMaqamFrames(this.frames, targetMaqam);
  }
}
