import type { MaqamType } from '../../types/quran';

export interface PitchFrame {
  timeSec: number;
  f0Hz: number | null;
  semitone: number | null;
  centsFromTonic?: number | null;
  runningTonicHz?: number | null;
  confidence?: number;
}

export interface BreathPauseSpan {
  startNorm: number; // 0..1 across recording
  endNorm: number;
  durationSec: number;
}

export interface FormantFrame {
  timeSec: number;
  f1Hz: number | null;
  f2Hz: number | null;
}

export interface FormantAnalysisResult {
  frames: FormantFrame[];
  f1MeanHz: number | null;
  f2MeanHz: number | null;
  f2MinusF1Hz: number | null;
  minF2MinusF1Hz: number | null;
  tafkheemIndexPct: number | null;
  tafkheemLabel: string;
  f1Contour: (number | null)[];
  f2Contour: (number | null)[];
  source: 'local-lpc' | 'praat-dsp';
}

export interface PitchContourResult {
  frames: PitchFrame[];
  f0Hz: (number | null)[];
  semitones: (number | null)[];
  centsFromTonic?: (number | null)[];
  runningTonicHz?: (number | null)[];
  tonicHz: number;
  durationSec: number;
  voicedDurationSec: number;
  voicingRatio: number;
  stabilityPct: number;
  meanConfidence?: number;
  breathPauses: BreathPauseSpan[];
  hopMs: number;
}

export interface MaqamRunnerUp {
  id: MaqamType;
  maqam: string;
  arabicName: string;
  confidence: number;
}

export interface MaqamIdentificationResult {
  id: MaqamType;
  primaryMaqam: string;
  arabicName: string;
  confidence: number;
  runnerUp: MaqamRunnerUp;
  tonicHz: number;
  jinsDegreesCents: number[];
  characterNote: string;
  histogram24: number[];
  stabilityPct?: number;
  voicedFrameCount?: number;
}

export interface LocalPitchComparison {
  aligned_ref_semitones: (number | null)[];
  aligned_user_semitones: (number | null)[];
  mean_semitone_error: number;
  pacing_ratio: number;
  contourMatchPct: number;
  pitchStabilityPct: number;
  breathAlignmentPct: number;
  detectedMaqam: {
    id: MaqamType;
    label: string;
    descriptor: string;
  };
  refMaqam?: MaqamIdentificationResult;
  userMaqam?: MaqamIdentificationResult;
  maqamMatchPct?: number;
  userTonicHz: number;
  refTonicHz: number;
  source: 'local-yin' | 'praat-dsp';
  praatFormants?: {
    f1MeanHz?: number;
    f2MeanHz?: number;
  };
}

export interface MaqamJinsTemplate {
  id: MaqamType;
  primaryMaqam: string;
  arabicName: string;
  jinsDegreesCents: number[];
  characterNote: string;
  phrasingGuidance: string;
}

export const MAQAM_JINS_TEMPLATES: MaqamJinsTemplate[] = [
  {
    id: 'bayati',
    primaryMaqam: 'Bayati',
    arabicName: 'بياتي',
    jinsDegreesCents: [0, 150, 300, 500],
    characterNote: 'Balanced meditative step with tender half-flat 2nd cadence',
    phrasingGuidance:
      'Settle gently on the tonic (Qarar 0¢), step softly into the half-flat second (+150¢) on sustained vowels, and resolve phrases downward back to 0¢.',
  },
  {
    id: 'rast',
    primaryMaqam: 'Rast',
    arabicName: 'راست',
    jinsDegreesCents: [0, 200, 350, 500],
    characterNote: 'Measured upright poise anchored around neutral 3rd (+350¢) & 4th (+500¢)',
    phrasingGuidance:
      'Maintain a clear whole-step rise (+200¢), poise steadily on the neutral third (+350¢) without pulling flat to +300¢, and close Ayah endings calmly at the Qarar.',
  },
  {
    id: 'hijaz',
    primaryMaqam: 'Hijaz',
    arabicName: 'حجاز',
    jinsDegreesCents: [0, 100, 400, 500],
    characterNote: 'Expressive augmented-2nd phrasing (+100¢ to +400¢ leap) with solemn gravity',
    phrasingGuidance:
      'Hold the compressed minor second (+100¢) cleanly before stepping across the wide gap (+400¢) during emphatic Madd syllables, then descend smoothly through +100¢ to 0¢.',
  },
  {
    id: 'nahawand',
    primaryMaqam: 'Nahawand',
    arabicName: 'نهاوند',
    jinsDegreesCents: [0, 200, 300, 500],
    characterNote: 'Reflective minor-mode contour around +200¢ whole-step & +300¢ minor third',
    phrasingGuidance:
      'Establish the crisp +200¢ second above the Qarar before leaning expressively into +300¢ on contemplative phrases, keeping Waqf endings grounded on 0¢.',
  },
  {
    id: 'saba',
    primaryMaqam: 'Saba',
    arabicName: 'صبا',
    jinsDegreesCents: [0, 150, 300, 400],
    characterNote: 'Compressed plaintive span ending on diminished 4th (+400¢) with heart-rending poignancy',
    phrasingGuidance:
      'Keep upper excursions compact within +300¢ to +400¢ (avoiding a high +500¢ fourth), inflectionally returning through the tender +150¢ half-flat second.',
  },
  {
    id: 'sikah',
    primaryMaqam: 'Sikah',
    arabicName: 'سيكاه',
    jinsDegreesCents: [0, 150, 350, 500],
    characterNote: 'Elevated floating neutral-interval ascent (+150¢ & +350¢) with luminous clarity',
    phrasingGuidance:
      'Anchor phrases on an unhurried tonic, suspend lightly at +150¢ and +350¢ rather than locking to tempered semitones, and taper breath evenly toward phrase stops.',
  },
  {
    id: 'ajam',
    primaryMaqam: 'Ajam',
    arabicName: 'عجم',
    jinsDegreesCents: [0, 200, 400, 500],
    characterNote: 'Bright declamatory tetrachord (+200¢, +400¢, +500¢) with crisp vocal openness',
    phrasingGuidance:
      'Project the wide major third (+400¢) cleanly without sagging flat, rising clearly to +500¢ on emphasized syllables and landing decisively back on 0¢.',
  },
  {
    id: 'kurd',
    primaryMaqam: 'Kurd',
    arabicName: 'كرد',
    jinsDegreesCents: [0, 100, 300, 500],
    characterNote: 'Gentle descending stepwise phrasing anchored on minor 2nd (+100¢) & minor 3rd (+300¢)',
    phrasingGuidance:
      'Begin calmly around +300¢ or +500¢ and step downward through the soft +100¢ half-step into the Qarar without forced vibrato.',
  },
];

const MAQAM_DESCRIPTORS: Record<MaqamType, { label: string; descriptor: string }> = Object.fromEntries(
  MAQAM_JINS_TEMPLATES.map((t) => [t.id, { label: t.primaryMaqam, descriptor: t.characterNote }])
) as Record<MaqamType, { label: string; descriptor: string }>;

const refContourCache = new Map<string, PitchContourResult>();

function median(nums: number[]): number {
  if (nums.length === 0) return 0;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function medianFilter3(arr: (number | null)[]): (number | null)[] {
  const out: (number | null)[] = new Array(arr.length).fill(null);
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] === null) {
      out[i] = null;
      continue;
    }
    const win: number[] = [];
    for (let k = Math.max(0, i - 1); k <= Math.min(arr.length - 1, i + 1); k++) {
      const val = arr[k];
      if (val !== null) win.push(val);
    }
    out[i] = win.length > 0 ? median(win) : arr[i];
  }
  return out;
}

export const MIN_VOCAL_RMS_DBFS = -38;
export const MIN_VOCAL_RMS = Math.pow(10, MIN_VOCAL_RMS_DBFS / 20); // ~0.012589
export const MIN_YIN_CLARITY = 0.72; // cmndf <= 0.28
export const MAX_VOICED_ZCR = 0.35;
export const VOCAL_F0_MIN_HZ = 75;
export const VOCAL_F0_MAX_HZ = 480;
export const MIN_VOICED_FRAMES_FOR_MATCH = 12;

export function computeFrameZcr(samples: Float32Array, start: number, len: number): number {
  if (len <= 1) return 0;
  let crossings = 0;
  let prev = samples[start];
  for (let i = 1; i < len; i++) {
    const curr = samples[start + i];
    if ((prev >= 0 && curr < 0) || (prev < 0 && curr >= 0)) {
      crossings++;
    }
    prev = curr;
  }
  return crossings / (len - 1);
}

export function suppressOctaveOutliers(series: (number | null)[]): (number | null)[] {
  const out = series.slice();
  for (let i = 0; i < series.length; i++) {
    const hz = series[i];
    if (hz === null) continue;
    const neighbors: number[] = [];
    for (let k = Math.max(0, i - 2); k <= Math.min(series.length - 1, i + 2); k++) {
      if (k === i) continue;
      const v = series[k];
      if (v !== null) neighbors.push(v);
    }
    if (neighbors.length < 2) continue;
    const localMed = median(neighbors);
    if (localMed <= 0) continue;
    const ratio = hz / localMed;
    if (ratio > 1.82) {
      const halved = hz / 2;
      if (halved >= VOCAL_F0_MIN_HZ && Math.abs(halved / localMed - 1) <= 0.25) {
        out[i] = halved;
      } else {
        out[i] = null;
      }
    } else if (ratio < 0.55) {
      const doubled = hz * 2;
      if (doubled <= VOCAL_F0_MAX_HZ && Math.abs(doubled / localMed - 1) <= 0.25) {
        out[i] = doubled;
      } else {
        out[i] = null;
      }
    }
  }
  return out;
}

/**
 * Pure-TypeScript YIN fundamental frequency (F0) estimator operating on mono PCM samples.
 * Runs fully client-side without external DSP services or musical synthesis.
 */
export function extractPitchContourFromPCM(
  samples: Float32Array,
  sampleRate: number,
  hopMs = 20,
  windowMs = 45
): PitchContourResult {
  const durationSec = samples.length / Math.max(1, sampleRate);
  if (samples.length === 0 || sampleRate <= 0) {
    return {
      frames: [],
      f0Hz: [],
      semitones: [],
      centsFromTonic: [],
      runningTonicHz: [],
      tonicHz: 150,
      durationSec: 0,
      voicedDurationSec: 0,
      voicingRatio: 0,
      stabilityPct: 0,
      meanConfidence: 0,
      breathPauses: [],
      hopMs,
    };
  }

  const hopSamples = Math.max(64, Math.round((hopMs / 1000) * sampleRate));
  const winSamples = Math.max(256, Math.round((windowMs / 1000) * sampleRate));
  const tauMin = Math.max(4, Math.floor(sampleRate / VOCAL_F0_MAX_HZ)); // 480 Hz ceiling
  const tauMax = Math.min(Math.floor(winSamples / 2) - 1, Math.ceil(sampleRate / VOCAL_F0_MIN_HZ)); // 75 Hz floor
  const yinThreshold = 0.16;
  const maxFallbackCmndf = 1 - MIN_YIN_CLARITY; // 0.28 -> clarity >= 0.72

  const rawF0: (number | null)[] = [];
  const rawClarity: number[] = [];
  const diff = new Float32Array(tauMax + 2);
  const cmndf = new Float32Array(tauMax + 2);

  for (let start = 0; start + winSamples <= samples.length; start += hopSamples) {
    let energy = 0;
    for (let i = 0; i < winSamples; i++) {
      const s = samples[start + i];
      energy += s * s;
    }
    const rms = Math.sqrt(energy / winSamples);
    const zcr = computeFrameZcr(samples, start, winSamples);
    if (rms < MIN_VOCAL_RMS || zcr > MAX_VOICED_ZCR) {
      rawF0.push(null);
      rawClarity.push(0);
      continue;
    }

    diff[0] = 0;
    const halfLen = winSamples - tauMax - 1;
    for (let tau = 1; tau <= tauMax; tau++) {
      let sum = 0;
      for (let j = 0; j < halfLen; j++) {
        const d = samples[start + j] - samples[start + j + tau];
        sum += d * d;
      }
      diff[tau] = sum;
    }

    cmndf[0] = 1;
    let runningSum = 0;
    for (let tau = 1; tau <= tauMax; tau++) {
      runningSum += diff[tau];
      cmndf[tau] = runningSum > 0 ? (diff[tau] * tau) / runningSum : 1;
    }

    let bestTau = -1;
    for (let tau = tauMin; tau <= tauMax; tau++) {
      if (cmndf[tau] < yinThreshold) {
        while (tau + 1 <= tauMax && cmndf[tau + 1] < cmndf[tau]) {
          tau++;
        }
        bestTau = tau;
        break;
      }
    }

    // Fallback to global CMNDF minimum if moderately periodic voice
    if (bestTau === -1) {
      let minVal = 1;
      let minTau = -1;
      for (let tau = tauMin; tau <= tauMax; tau++) {
        if (cmndf[tau] < minVal) {
          minVal = cmndf[tau];
          minTau = tau;
        }
      }
      if (minVal <= maxFallbackCmndf) bestTau = minTau;
    }

    if (bestTau <= 0) {
      rawF0.push(null);
      rawClarity.push(0);
      continue;
    }

    // Parabolic interpolation around bestTau
    let refinedTau = bestTau;
    if (bestTau > 1 && bestTau < tauMax) {
      const s0 = cmndf[bestTau - 1];
      const s1 = cmndf[bestTau];
      const s2 = cmndf[bestTau + 1];
      const denom = 2 * (2 * s1 - s2 - s0);
      if (Math.abs(denom) > 1e-6) {
        refinedTau = bestTau + (s2 - s0) / denom;
      }
    }

    const freq = sampleRate / Math.max(tauMin, refinedTau);
    const isValid = freq >= VOCAL_F0_MIN_HZ && freq <= VOCAL_F0_MAX_HZ;
    rawF0.push(isValid ? freq : null);
    rawClarity.push(isValid ? Number(Math.max(0, Math.min(1, 1 - cmndf[bestTau])).toFixed(3)) : 0);
  }

  const smoothedF0 = suppressOctaveOutliers(medianFilter3(rawF0));
  const voicedHz = smoothedF0.filter((v): v is number => v !== null);
  const tonicHz = voicedHz.length > 0 ? median(voicedHz) : 150;

  let causalTonic = voicedHz.length > 0 ? voicedHz[0] : tonicHz;
  const runningTonicSeries: (number | null)[] = [];
  const centsFromTonic: (number | null)[] = [];
  for (let i = 0; i < smoothedF0.length; i++) {
    const hz = smoothedF0[i];
    if (hz === null || causalTonic <= 0) {
      runningTonicSeries.push(null);
      centsFromTonic.push(null);
      continue;
    }
    causalTonic = causalTonic * 0.92 + hz * 0.08;
    const roundedTonic = Number(causalTonic.toFixed(1));
    runningTonicSeries.push(roundedTonic);
    const cents = Math.round(Math.max(-1800, Math.min(1800, 1200 * Math.log2(hz / causalTonic))));
    centsFromTonic.push(cents);
  }

  const semitones: (number | null)[] = smoothedF0.map((hz) => {
    if (hz === null || tonicHz <= 0) return null;
    const st = 12 * Math.log2(hz / tonicHz);
    return Number(Math.max(-18, Math.min(18, st)).toFixed(2));
  });

  const frames: PitchFrame[] = smoothedF0.map((f0Hz, idx) => ({
    timeSec: Number(((idx * hopMs) / 1000).toFixed(3)),
    f0Hz: f0Hz !== null ? Number(f0Hz.toFixed(1)) : null,
    semitone: semitones[idx],
    centsFromTonic: centsFromTonic[idx],
    runningTonicHz: runningTonicSeries[idx],
    confidence: f0Hz !== null ? rawClarity[idx] ?? 0 : 0,
  }));

  const voicedConfidences = frames
    .filter((f) => f.f0Hz !== null && typeof f.confidence === 'number')
    .map((f) => f.confidence ?? 0);
  const meanConfidence =
    voicedConfidences.length > 0
      ? Number((voicedConfidences.reduce((a, b) => a + b, 0) / voicedConfidences.length).toFixed(3))
      : 0;

  // Compute consecutive semitone stability on voiced pairs
  const deltas: number[] = [];
  for (let i = 1; i < semitones.length; i++) {
    const a = semitones[i - 1];
    const b = semitones[i];
    if (a !== null && b !== null) {
      deltas.push(Math.abs(b - a));
    }
  }
  const meanDelta = deltas.length > 0 ? deltas.reduce((x, y) => x + y, 0) / deltas.length : 1;
  const stabilityPct =
    voicedHz.length > 0 ? Math.round(Math.max(25, Math.min(100, 100 - meanDelta * 22))) : 0;

  // Detect internal breath pauses (>= 260ms unvoiced between voiced regions)
  const breathPauses: BreathPauseSpan[] = [];
  const totalFrames = Math.max(1, smoothedF0.length);
  const firstVoiced = smoothedF0.findIndex((v) => v !== null);
  let lastVoiced = -1;
  for (let i = smoothedF0.length - 1; i >= 0; i--) {
    if (smoothedF0[i] !== null) {
      lastVoiced = i;
      break;
    }
  }
  if (firstVoiced >= 0 && lastVoiced > firstVoiced) {
    let gapStart = -1;
    for (let i = firstVoiced; i <= lastVoiced; i++) {
      if (smoothedF0[i] === null) {
        if (gapStart === -1) gapStart = i;
      } else if (gapStart !== -1) {
        const gapSec = ((i - gapStart) * hopMs) / 1000;
        if (gapSec >= 0.26) {
          breathPauses.push({
            startNorm: gapStart / totalFrames,
            endNorm: i / totalFrames,
            durationSec: Number(gapSec.toFixed(2)),
          });
        }
        gapStart = -1;
      }
    }
  }

  const voicedDurationSec = (voicedHz.length * hopMs) / 1000;
  const voicingRatio = smoothedF0.length > 0 ? voicedHz.length / smoothedF0.length : 0;

  return {
    frames,
    f0Hz: smoothedF0,
    semitones,
    centsFromTonic,
    runningTonicHz: runningTonicSeries,
    tonicHz: Number(tonicHz.toFixed(1)),
    durationSec: Number(durationSec.toFixed(2)),
    voicedDurationSec: Number(voicedDurationSec.toFixed(2)),
    voicingRatio: Number(voicingRatio.toFixed(2)),
    stabilityPct,
    meanConfidence,
    breathPauses,
    hopMs,
  };
}

function resampleNullableSeries(series: (number | null)[], targetLen: number): (number | null)[] {
  if (series.length === 0) return new Array(targetLen).fill(null);
  if (series.length === 1) return new Array(targetLen).fill(series[0]);
  const out: (number | null)[] = [];
  for (let i = 0; i < targetLen; i++) {
    const pos = (i / Math.max(1, targetLen - 1)) * (series.length - 1);
    const lo = Math.floor(pos);
    const hi = Math.min(series.length - 1, Math.ceil(pos));
    const a = series[lo];
    const b = series[hi];
    if (a === null || b === null) {
      out.push(a ?? b ?? null);
    } else {
      const frac = pos - lo;
      out.push(Number((a + (b - a) * frac).toFixed(2)));
    }
  }
  return out;
}

function trimOuterSilence(series: (number | null)[]): (number | null)[] {
  const first = series.findIndex((v) => v !== null);
  if (first === -1) return [];
  let last = first;
  for (let i = series.length - 1; i >= first; i--) {
    if (series[i] !== null) {
      last = i;
      break;
    }
  }
  return series.slice(first, last + 1);
}

/**
 * 24-bin quarter-tone pitch-class histogram (50-cent resolution) and lower-Jins
 * Arabic Maqam identifier over raw voiced F0 frames. Runs 100% browser-native.
 */
export function identifyMaqam(f0Frames: (number | null)[]): MaqamIdentificationResult {
  const voiced = f0Frames.filter(
    (f): f is number => typeof f === 'number' && Number.isFinite(f) && f >= 55 && f <= 620
  );

  if (voiced.length < 4) {
    const bayati = MAQAM_JINS_TEMPLATES[0];
    const rast = MAQAM_JINS_TEMPLATES[1];
    return {
      id: bayati.id,
      primaryMaqam: bayati.primaryMaqam,
      arabicName: bayati.arabicName,
      confidence: 0,
      runnerUp: {
        id: rast.id,
        maqam: rast.primaryMaqam,
        arabicName: rast.arabicName,
        confidence: 0,
      },
      tonicHz: voiced.length > 0 ? Number(median(voiced).toFixed(1)) : 150,
      jinsDegreesCents: bayati.jinsDegreesCents,
      characterNote: bayati.characterNote,
      histogram24: new Array<number>(24).fill(0),
      stabilityPct: 0,
      voicedFrameCount: voiced.length,
    };
  }

  const absCentsList = voiced.map((f) => (((1200 * Math.log2(f)) % 1200) + 1200) % 1200);
  const absBins = absCentsList.map((c) => Math.round(c / 50) % 24);

  // Build weighted duration histogram + final cadential resting histogram (Qarar cue)
  const durationHist = new Array<number>(24).fill(0);
  const cadenceHist = new Array<number>(24).fill(0);
  const tailStart = Math.max(0, voiced.length - Math.max(3, Math.round(voiced.length * 0.18)));

  let totalDurWeight = 0;
  let totalCadenceWeight = 0;

  for (let i = 0; i < voiced.length; i++) {
    const bin = absBins[i];
    // Slightly higher weight for steady held pitches vs fleeting pitch-glide transitions
    const isSteady =
      i > 0 && Math.abs(voiced[i] - voiced[i - 1]) / Math.max(1, voiced[i]) < 0.035;
    const durW = isSteady ? 1.15 : 0.85;
    durationHist[bin] += durW;
    totalDurWeight += durW;

    if (i >= tailStart) {
      const progress = (i - tailStart) / Math.max(1, voiced.length - 1 - tailStart);
      const cadW = 1.0 + progress * 1.4; // Final resting pitch receives highest Qarar weight
      cadenceHist[bin] += cadW;
      totalCadenceWeight += cadW;
    }
  }

  if (totalDurWeight > 0) {
    for (let b = 0; b < 24; b++) durationHist[b] /= totalDurWeight;
  }
  if (totalCadenceWeight > 0) {
    for (let b = 0; b < 24; b++) cadenceHist[b] /= totalCadenceWeight;
  }

  // Estimate Tonic (Qarar) combining overall weighted duration + final cadential resting pitch
  let bestTonicBin = 0;
  let bestQararScore = -1;
  for (let b = 0; b < 24; b++) {
    const qararScore = 0.44 * durationHist[b] + 0.56 * cadenceHist[b];
    if (qararScore > bestQararScore) {
      bestQararScore = qararScore;
      bestTonicBin = b;
    }
  }

  // Compute tonicHz cleanly from voiced frames matching the Qarar bin (in primary vocal register)
  const tonicFreqs = voiced.filter((_, idx) => absBins[idx] === bestTonicBin);
  const tonicHz = Number(median(tonicFreqs.length > 0 ? tonicFreqs : voiced).toFixed(1));

  // Rotate 24-bin histogram so bin 0 = Qarar (tonic) and bin k = k * 50 cents above Qarar
  const alignedHist = new Array<number>(24).fill(0);
  for (let k = 0; k < 24; k++) {
    alignedHist[k] = Number(durationHist[(bestTonicBin + k) % 24].toFixed(4));
  }

  // Focus lower-Jins comparison on [0..550¢] (bins 0..11) where all 8 canonical Ajnas live
  const jinsVec = alignedHist.slice(0, 12);
  let obsNormSq = 0;
  for (let k = 0; k < 12; k++) obsNormSq += jinsVec[k] * jinsVec[k];
  const obsNorm = Math.sqrt(Math.max(1e-12, obsNormSq));

  const scored = MAQAM_JINS_TEMPLATES.map((tpl) => {
    const templateBins = new Set(tpl.jinsDegreesCents.map((c) => Math.round(c / 50) % 24));
    const vec = new Array<number>(12).fill(0);

    for (const tb of templateBins) {
      if (tb < 12) {
        // Shared root tonic (0¢) carries slightly lower discriminant weight than unique upper Jins steps
        vec[tb] = tb === 0 ? 0.65 : 1.0;
      }
    }
    // Gentle ±50¢ halo for slight natural vibrato tolerances without collapsing quarter-tone distinctions
    for (const tb of templateBins) {
      for (const delta of [-1, 1]) {
        const nb = tb + delta;
        if (nb >= 1 && nb < 12 && vec[nb] === 0) {
          vec[nb] = 0.16;
        }
      }
    }

    let dot = 0;
    let tplNormSq = 0;
    for (let k = 0; k < 12; k++) {
      dot += jinsVec[k] * vec[k];
      tplNormSq += vec[k] * vec[k];
    }
    const cosine = dot / (obsNorm * Math.sqrt(Math.max(1e-12, tplNormSq)));

    let hitDegrees = 0;
    for (const tb of templateBins) {
      if (tb < 12 && jinsVec[tb] >= 0.025) hitDegrees++;
    }
    const coverage = hitDegrees / Math.max(1, templateBins.size);
    const rawScore = 0.82 * cosine + 0.18 * coverage;

    return { tpl, cosine, rawScore };
  });

  scored.sort((a, b) => b.rawScore - a.rawScore);

  const best = scored[0];
  const second = scored[1] ?? scored[0];

  // Calibrated softmax confidence scaled by absolute match quality
  const temp = 9.0;
  const maxRaw = best.rawScore;
  const exps = scored.map((s) => Math.exp((s.rawScore - maxRaw) * temp));
  const expSum = exps.reduce((a, b) => a + b, 0);
  const prob1 = exps[0] / Math.max(1e-9, expSum);
  const prob2 = (exps[1] ?? 0) / Math.max(1e-9, expSum);

  const primaryConf = Math.round(
    Math.max(25, Math.min(99, best.cosine * 68 + prob1 * 38))
  );
  const runnerConf = Math.round(
    Math.max(5, Math.min(primaryConf - 2, second.cosine * 58 + prob2 * 34))
  );

  const maqamDeltas: number[] = [];
  for (let i = 1; i < voiced.length; i++) {
    maqamDeltas.push(Math.abs(12 * Math.log2(voiced[i] / Math.max(1, voiced[i - 1]))));
  }
  const maqamMeanDelta =
    maqamDeltas.length > 0 ? maqamDeltas.reduce((a, b) => a + b, 0) / maqamDeltas.length : 1;
  const maqamStabilityPct = Math.round(Math.max(25, Math.min(100, 100 - maqamMeanDelta * 22)));

  return {
    id: best.tpl.id,
    primaryMaqam: best.tpl.primaryMaqam,
    arabicName: best.tpl.arabicName,
    confidence: primaryConf,
    runnerUp: {
      id: second.tpl.id,
      maqam: second.tpl.primaryMaqam,
      arabicName: second.tpl.arabicName,
      confidence: runnerConf,
    },
    tonicHz,
    jinsDegreesCents: best.tpl.jinsDegreesCents,
    characterNote: best.tpl.characterNote,
    histogram24: alignedHist,
    stabilityPct: maqamStabilityPct,
    voicedFrameCount: voiced.length,
  };
}

/**
 * Computes acoustic similarity (0-100%) between a Qari's Maqam profile and a learner's Maqam profile
 * using 24-bin quarter-tone histogram cosine similarity + primary Jins agreement.
 */
export function computeMaqamMatchPct(
  refMaqam: MaqamIdentificationResult,
  userMaqam: MaqamIdentificationResult
): number {
  const a = refMaqam.histogram24;
  const b = userMaqam.histogram24;
  if (a.length !== 24 || b.length !== 24) {
    return refMaqam.id === userMaqam.id ? Math.min(96, userMaqam.confidence) : 52;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < 12; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const cos = dot / Math.sqrt(Math.max(1e-12, normA * normB));
  const exactBonus = refMaqam.id === userMaqam.id ? 0.14 : 0;
  return Math.round(Math.max(15, Math.min(99, (cos * 0.86 + exactBonus) * 100)));
}

/**
 * Classifies predominant analytical Arabic Maqam character from normalized semitone intervals
 * relative to the reciter's own vocal tonic (0 st). Descriptive only; no musical synthesis.
 */
export function classifyMaqamFromSemitones(
  semitones: (number | null)[]
): { id: MaqamType; label: string; descriptor: string } {
  const voiced = semitones.filter((v): v is number => v !== null);
  if (voiced.length < 8) {
    return { id: 'bayati', ...MAQAM_DESCRIPTORS.bayati };
  }

  let hasHalfFlat2 = 0;
  let hasFlat2 = 0;
  let hasMajor3 = 0;
  let hasMinor3 = 0;
  let hasAug4Leap = 0;
  let hasNeutral3 = 0;

  for (const st of voiced) {
    if (st >= 0.7 && st <= 1.35) hasFlat2++;
    if (st > 1.35 && st <= 1.85) hasHalfFlat2++;
    if (st >= 2.6 && st <= 3.35) hasMinor3++;
    if (st > 3.35 && st <= 3.8) hasNeutral3++;
    if (st >= 3.8 && st <= 4.45) hasMajor3++;
  }

  // Check consecutive or local steps of 2.6..3.4 semitones typical of Hijaz (+1 -> +4)
  for (let i = 2; i < voiced.length; i++) {
    if (Math.abs(voiced[i] - voiced[i - 2]) >= 2.7 && Math.abs(voiced[i] - voiced[i - 2]) <= 3.4) {
      hasAug4Leap++;
    }
  }

  let detected: MaqamType = 'bayati';
  if (hasFlat2 >= voiced.length * 0.08 && hasMajor3 >= voiced.length * 0.06 && hasAug4Leap > 0) {
    detected = 'hijaz';
  } else if (hasHalfFlat2 >= voiced.length * 0.07 && hasMinor3 > hasMajor3) {
    detected = 'bayati';
  } else if (hasFlat2 >= voiced.length * 0.12 && hasMinor3 > hasMajor3) {
    detected = Math.max(...voiced) < 5.5 ? 'saba' : 'kurd';
  } else if (hasNeutral3 >= voiced.length * 0.08) {
    detected = hasHalfFlat2 > 0 ? 'rast' : 'sikah';
  } else if (hasMinor3 > hasMajor3 * 1.3) {
    detected = 'nahawand';
  } else if (hasMajor3 > hasMinor3 * 1.3) {
    detected = 'ajam';
  } else {
    detected = 'rast';
  }

  return { id: detected, ...MAQAM_DESCRIPTORS[detected] };
}

/**
 * Aligns user vs reference semitone contours using Dynamic Time Warping (DTW)
 * over normalized active segments so voices in different pitch registers compare fairly.
 */
export function computePitchComparison(
  userContour: PitchContourResult,
  refContour: PitchContourResult
): LocalPitchComparison {
  const N = 96;
  const voicedUserCount = userContour.frames.filter((f) => f.f0Hz !== null).length;
  const refTrimmed = trimOuterSilence(refContour.semitones);
  const rResampled = resampleNullableSeries(
    refTrimmed.length > 0 ? refTrimmed : refContour.semitones,
    N
  );

  // Require >= 12 valid voiced frames (>= ~0.4s) before scoring or plotting
  // so silence / room noise never produces a phantom 87% DTW match.
  if (voicedUserCount < MIN_VOICED_FRAMES_FOR_MATCH) {
    const refMaqam = identifyMaqam(refContour.f0Hz);
    return {
      aligned_ref_semitones: rResampled,
      aligned_user_semitones: new Array<number | null>(N).fill(null),
      mean_semitone_error: 0,
      pacing_ratio: 0,
      contourMatchPct: 0,
      pitchStabilityPct: 0,
      breathAlignmentPct: 0,
      detectedMaqam: {
        id: refMaqam.id,
        label: 'No vocal recitation detected',
        descriptor: 'Recite at least 0.4s of voiced audio to score.',
      },
      refMaqam,
      userMaqam: identifyMaqam([]),
      maqamMatchPct: 0,
      userTonicHz: 0,
      refTonicHz: refContour.tonicHz,
      source: 'local-yin',
    };
  }

  const userTrimmed = trimOuterSilence(userContour.semitones);

  const uResampled = resampleNullableSeries(
    userTrimmed.length > 0 ? userTrimmed : userContour.semitones,
    N
  );

  // Build DTW cost matrix over the N points using interpolated fallback on gaps
  const fillSeries = (arr: (number | null)[]) => {
    const filled = new Array<number>(arr.length).fill(0);
    let last = 0;
    for (let i = 0; i < arr.length; i++) {
      if (arr[i] !== null) last = arr[i] as number;
      filled[i] = last;
    }
    return filled;
  };
  const uFilled = fillSeries(uResampled);
  const rFilled = fillSeries(rResampled);

  const dp = Array.from({ length: N }, () => new Float64Array(N).fill(Infinity));
  dp[0][0] = Math.abs(rFilled[0] - uFilled[0]);
  for (let i = 1; i < N; i++) dp[i][0] = dp[i - 1][0] + Math.abs(rFilled[i] - uFilled[0]);
  for (let j = 1; j < N; j++) dp[0][j] = dp[0][j - 1] + Math.abs(rFilled[0] - uFilled[j]);

  for (let i = 1; i < N; i++) {
    for (let j = 1; j < N; j++) {
      const cost = Math.abs(rFilled[i] - uFilled[j]);
      dp[i][j] = cost + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }

  // Backtrack DTW warping path
  const path: Array<[number, number]> = [];
  let i = N - 1;
  let j = N - 1;
  while (i > 0 || j > 0) {
    path.push([i, j]);
    if (i === 0) j--;
    else if (j === 0) i--;
    else {
      const diag = dp[i - 1][j - 1];
      const up = dp[i - 1][j];
      const left = dp[i][j - 1];
      if (diag <= up && diag <= left) {
        i--;
        j--;
      } else if (up <= left) {
        i--;
      } else {
        j--;
      }
    }
  }
  path.push([0, 0]);
  path.reverse();

  // Sample 96 points evenly along warped path so chart remains crisp & readable
  const outLen = 96;
  const alignedRef: (number | null)[] = [];
  const alignedUser: (number | null)[] = [];
  let errSum = 0;
  let errCount = 0;

  for (let k = 0; k < outLen; k++) {
    const idx = Math.min(path.length - 1, Math.round((k / (outLen - 1)) * (path.length - 1)));
    const [ri, ui] = path[idx];
    const rv = rResampled[ri];
    const uv = uResampled[ui];
    alignedRef.push(rv);
    alignedUser.push(uv);
    if (rv !== null && uv !== null) {
      errSum += Math.abs(rv - uv);
      errCount++;
    }
  }

  const meanError = errCount > 0 ? Number((errSum / errCount).toFixed(2)) : 3.5;
  const contourMatchPct = Math.round(Math.max(10, Math.min(100, 100 - meanError * 14)));

  const userActiveDur = Math.max(0.4, userContour.voicedDurationSec || userContour.durationSec);
  const refActiveDur = Math.max(0.4, refContour.voicedDurationSec || refContour.durationSec);
  const pacingRatio = Number(Math.max(0.4, Math.min(2.4, refActiveDur / userActiveDur)).toFixed(2));

  // Breath & Waqf pause alignment
  let breathAlignmentPct = 88;
  const refPauses = refContour.breathPauses;
  const userPauses = userContour.breathPauses;
  if (refPauses.length > 0 && userPauses.length > 0) {
    let minDists = 0;
    for (const rp of refPauses) {
      const rpMid = (rp.startNorm + rp.endNorm) / 2;
      let best = 1;
      for (const up of userPauses) {
        best = Math.min(best, Math.abs(rpMid - (up.startNorm + up.endNorm) / 2));
      }
      minDists += best;
    }
    const avgDist = minDists / refPauses.length;
    breathAlignmentPct = Math.round(Math.max(35, Math.min(100, 100 - avgDist * 140)));
  } else if (refPauses.length > 0 && userPauses.length === 0) {
    breathAlignmentPct = 64;
  }

  const refMaqam = identifyMaqam(refContour.f0Hz);
  const userMaqam = identifyMaqam(userContour.f0Hz);
  const maqamMatchPct = computeMaqamMatchPct(refMaqam, userMaqam);
  const detectedMaqam = {
    id: refMaqam.id,
    label: refMaqam.primaryMaqam,
    descriptor: refMaqam.characterNote,
  };

  return {
    aligned_ref_semitones: alignedRef,
    aligned_user_semitones: alignedUser,
    mean_semitone_error: meanError,
    pacing_ratio: pacingRatio,
    contourMatchPct,
    pitchStabilityPct: userContour.stabilityPct,
    breathAlignmentPct,
    detectedMaqam,
    refMaqam,
    userMaqam,
    maqamMatchPct,
    userTonicHz: userContour.tonicHz,
    refTonicHz: refContour.tonicHz,
    source: 'local-yin',
  };
}

/**
 * Decodes an audio Blob (MP3/WebM/WAV/M4A) in the browser into 16kHz mono PCM samples.
 */
export async function decodeAudioBlobToMonoPCM(
  blob: Blob,
  targetSampleRate = 16000
): Promise<{ samples: Float32Array; sampleRate: number }> {
  const arrayBuffer = await blob.arrayBuffer();
  const AudioCtx =
    typeof window !== 'undefined'
      ? window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      : null;
  if (!AudioCtx) {
    throw new Error('Web Audio API is unavailable in this environment.');
  }

  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const offlineLen = Math.max(1, Math.ceil(decoded.duration * targetSampleRate));
    const offline = new OfflineAudioContext(1, offlineLen, targetSampleRate);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start(0);
    const rendered = await offline.startRendering();
    return {
      samples: rendered.getChannelData(0),
      sampleRate: targetSampleRate,
    };
  } finally {
    await ctx.close().catch(() => {});
  }
}

export async function extractPitchFromBlob(blob: Blob): Promise<PitchContourResult> {
  const { samples, sampleRate } = await decodeAudioBlobToMonoPCM(blob);
  return extractPitchContourFromPCM(samples, sampleRate, 20, 45);
}

export async function fetchAndExtractRefPitch(
  url: string,
  cacheKey: string
): Promise<{ contour: PitchContourResult; blob: Blob | null }> {
  const cached = refContourCache.get(cacheKey);
  if (cached) {
    return { contour: cached, blob: null };
  }
  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error(`Reference Qari audio unavailable (${resp.status})`);
  }
  const blob = await resp.blob();
  const contour = await extractPitchFromBlob(blob);
  refContourCache.set(cacheKey, contour);
  return { contour, blob };
}

/**
 * Optionally queries Praat DSP server when configured & reachable; returns null silently if offline.
 */
export async function fetchOptionalPraatComparison(
  userBlob: Blob,
  refBlob: Blob,
  dspUrl = process.env.NEXT_PUBLIC_DSP_URL || 'http://localhost:8000'
): Promise<Partial<LocalPitchComparison> | null> {
  if (!dspUrl) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const formData = new FormData();
    formData.append('user_audio', userBlob, 'user_recording.webm');
    formData.append('ref_audio', refBlob, 'ref_recording.mp3');
    const res = await fetch(`${dspUrl}/compare-pitch`, {
      method: 'POST',
      body: formData,
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const json = await res.json();
    if (!Array.isArray(json.aligned_ref_semitones) || !Array.isArray(json.aligned_user_semitones)) {
      return null;
    }
    const meanErr = Number(json.mean_semitone_error ?? 0);
    return {
      aligned_ref_semitones: json.aligned_ref_semitones,
      aligned_user_semitones: json.aligned_user_semitones,
      mean_semitone_error: meanErr,
      pacing_ratio: Number(json.pacing_ratio ?? 1),
      contourMatchPct: Math.round(Math.max(10, Math.min(100, 100 - meanErr * 14))),
      source: 'praat-dsp',
      praatFormants:
        json.f1_mean_hz || json.f2_mean_hz
          ? {
              f1MeanHz: json.f1_mean_hz,
              f2MeanHz: json.f2_mean_hz,
            }
          : undefined,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// ============================================================================
// 14th-Order Levinson-Durbin LPC Formant Extractor & Tafkheem Index
// ============================================================================

interface Complex {
  re: number;
  im: number;
}

function cAdd(a: Complex, b: Complex): Complex {
  return { re: a.re + b.re, im: a.im + b.im };
}

function cSub(a: Complex, b: Complex): Complex {
  return { re: a.re - b.re, im: a.im - b.im };
}

function cMul(a: Complex, b: Complex): Complex {
  return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re };
}

function cDiv(a: Complex, b: Complex): Complex {
  const denom = b.re * b.re + b.im * b.im;
  if (denom < 1e-18) return { re: 0, im: 0 };
  return {
    re: (a.re * b.re + a.im * b.im) / denom,
    im: (a.im * b.re - a.re * b.im) / denom,
  };
}

/**
 * Solves monic polynomial sum_{k=0}^n coeffs[k] * z^{n-k} = 0 (coeffs[0] = 1)
 * via Durand-Kerner complex root iteration.
 */
function durandKernerRoots(coeffs: number[], maxIter = 45): Complex[] {
  const degree = coeffs.length - 1;
  if (degree <= 0) return [];

  const roots: Complex[] = [];
  for (let k = 0; k < degree; k++) {
    const angle = (2 * Math.PI * k) / degree + 0.17;
    const rad = 0.72 + 0.05 * ((k % 3) - 1);
    roots.push({ re: rad * Math.cos(angle), im: rad * Math.sin(angle) });
  }

  for (let iter = 0; iter < maxIter; iter++) {
    let maxStep = 0;
    for (let k = 0; k < degree; k++) {
      const z = roots[k];
      // Evaluate P(z) via Horner's method
      let pVal: Complex = { re: coeffs[0], im: 0 };
      for (let m = 1; m <= degree; m++) {
        pVal = cAdd(cMul(pVal, z), { re: coeffs[m], im: 0 });
      }

      let denom: Complex = { re: 1, im: 0 };
      for (let j = 0; j < degree; j++) {
        if (j === k) continue;
        denom = cMul(denom, cSub(z, roots[j]));
      }

      const delta = cDiv(pVal, denom);
      roots[k] = cSub(z, delta);
      const stepMag = Math.hypot(delta.re, delta.im);
      if (stepMag > maxStep) maxStep = stepMag;
    }
    if (maxStep < 1e-6) break;
  }

  return roots;
}

/**
 * Computes Levinson-Durbin LPC inverse filter polynomial A(z) = [1, c_1, ..., c_order].
 */
function levinsonDurbinLpc(autocorr: Float64Array, order: number): number[] | null {
  if (autocorr[0] <= 1e-10) return null;

  let a = new Float64Array(order + 1);
  let aPrev = new Float64Array(order + 1);
  a[0] = 1;
  aPrev[0] = 1;
  let err = autocorr[0];

  for (let i = 1; i <= order; i++) {
    let acc = autocorr[i];
    for (let j = 1; j < i; j++) {
      acc -= aPrev[j] * autocorr[i - j];
    }
    const k = acc / Math.max(1e-12, err);
    if (!Number.isFinite(k) || Math.abs(k) >= 0.9995) break;

    a[i] = k;
    for (let j = 1; j < i; j++) {
      a[j] = aPrev[j] - k * aPrev[i - j];
    }
    err *= 1 - k * k;
    if (err <= 1e-12) break;

    aPrev.set(a);
  }

  // Monic polynomial coefficients for z^p - a[1]*z^{p-1} - ... - a[p] = 0
  const poly = new Array<number>(order + 1);
  poly[0] = 1;
  for (let i = 1; i <= order; i++) {
    poly[i] = -a[i];
  }
  return poly;
}

/**
 * Extracts F1 & F2 formant frequencies every 20ms using 14th-order Levinson-Durbin LPC
 * + Durand-Kerner pole extraction, computing Tafkheem Pharyngealization Index (F2 - F1 compression).
 */
export function extractLPCFormantsFromPCM(
  samples: Float32Array,
  sampleRate = 16000,
  hopMs = 20,
  order = 14
): FormantAnalysisResult {
  if (samples.length < 256 || sampleRate <= 0) {
    return {
      frames: [],
      f1MeanHz: null,
      f2MeanHz: null,
      f2MinusF1Hz: null,
      minF2MinusF1Hz: null,
      tafkheemIndexPct: null,
      tafkheemLabel: 'Insufficient vocal energy',
      f1Contour: [],
      f2Contour: [],
      source: 'local-lpc',
    };
  }

  // Pre-emphasis: y[n] = x[n] - 0.97 * x[n-1]
  const pre = new Float32Array(samples.length);
  pre[0] = samples[0];
  for (let n = 1; n < samples.length; n++) {
    pre[n] = samples[n] - 0.97 * samples[n - 1];
  }

  const hopSamples = Math.max(64, Math.round((hopMs / 1000) * sampleRate));
  const winSamples = Math.max(256, Math.round(0.028 * sampleRate)); // 28ms Hamming window
  const hamming = new Float32Array(winSamples);
  for (let i = 0; i < winSamples; i++) {
    hamming[i] = 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (winSamples - 1));
  }

  const rawF1: (number | null)[] = [];
  const rawF2: (number | null)[] = [];
  const autocorr = new Float64Array(order + 1);
  const windowed = new Float32Array(winSamples);

  for (let start = 0; start + winSamples <= samples.length; start += hopSamples) {
    // Check un-emphasized speech RMS so silence isn't fitted as noise formants
    let energy = 0;
    for (let i = 0; i < winSamples; i++) {
      const s = samples[start + i];
      energy += s * s;
    }
    if (Math.sqrt(energy / winSamples) < 0.012) {
      rawF1.push(null);
      rawF2.push(null);
      continue;
    }

    for (let i = 0; i < winSamples; i++) {
      windowed[i] = pre[start + i] * hamming[i];
    }

    for (let lag = 0; lag <= order; lag++) {
      let sum = 0;
      for (let i = 0; i < winSamples - lag; i++) {
        sum += windowed[i] * windowed[i + lag];
      }
      autocorr[lag] = sum;
    }

    const poly = levinsonDurbinLpc(autocorr, order);
    if (!poly) {
      rawF1.push(null);
      rawF2.push(null);
      continue;
    }

    const roots = durandKernerRoots(poly);
    const candidates: number[] = [];

    for (const root of roots) {
      if (root.im <= 0.002) continue;
      const mag = Math.hypot(root.re, root.im);
      if (mag <= 0.25 || mag >= 1.02) continue;
      const angle = Math.atan2(root.im, root.re);
      const freqHz = angle * (sampleRate / (2 * Math.PI));
      const bwHz = -(sampleRate / Math.PI) * Math.log(Math.min(0.9999, mag));
      if (freqHz >= 210 && freqHz <= 3600 && bwHz <= 560) {
        candidates.push(freqHz);
      }
    }

    candidates.sort((a, b) => a - b);
    const f1 = candidates.find((f) => f >= 210 && f <= 1080) ?? null;
    const f2 =
      f1 !== null
        ? candidates.find((f) => f >= Math.max(720, f1 + 180) && f <= 3200) ?? null
        : null;

    rawF1.push(f1);
    rawF2.push(f2);
  }

  const f1Contour = medianFilter3(rawF1).map((v) => (v !== null ? Math.round(v) : null));
  const f2Contour = medianFilter3(rawF2).map((v) => (v !== null ? Math.round(v) : null));

  const validF1 = f1Contour.filter((v): v is number => v !== null);
  const validF2 = f2Contour.filter((v): v is number => v !== null);

  const f1MeanHz =
    validF1.length > 0 ? Math.round(validF1.reduce((a, b) => a + b, 0) / validF1.length) : null;
  const f2MeanHz =
    validF2.length > 0 ? Math.round(validF2.reduce((a, b) => a + b, 0) / validF2.length) : null;

  const spacings: number[] = [];
  for (let i = 0; i < f1Contour.length; i++) {
    const a = f1Contour[i];
    const b = f2Contour[i];
    if (a !== null && b !== null && b > a) {
      spacings.push(b - a);
    }
  }
  spacings.sort((a, b) => a - b);

  const f2MinusF1Hz =
    f1MeanHz !== null && f2MeanHz !== null ? Math.round(f2MeanHz - f1MeanHz) : null;
  const minF2MinusF1Hz =
    spacings.length > 0
      ? Math.round(spacings[Math.max(0, Math.floor(spacings.length * 0.15))])
      : null;

  // Tafkheem compresses F2 - F1 down toward 550-950 Hz (vs 1300-1800 Hz for light letters)
  let tafkheemIndexPct: number | null = null;
  let tafkheemLabel = 'Neutral Resonance';
  if (minF2MinusF1Hz !== null) {
    const rawPct = ((1500 - minF2MinusF1Hz) / 900) * 100;
    tafkheemIndexPct = Math.round(Math.max(5, Math.min(100, rawPct)));
    tafkheemLabel =
      tafkheemIndexPct >= 65
        ? 'Deep Pharyngealized (Mufakham)'
        : tafkheemIndexPct >= 40
        ? 'Moderate Tafkheem Compression'
        : 'Light / Fronted (Tarqeeq)';
  }

  const frames: FormantFrame[] = f1Contour.map((f1Hz, idx) => ({
    timeSec: Number(((idx * hopMs) / 1000).toFixed(3)),
    f1Hz,
    f2Hz: f2Contour[idx] ?? null,
  }));

  return {
    frames,
    f1MeanHz,
    f2MeanHz,
    f2MinusF1Hz,
    minF2MinusF1Hz,
    tafkheemIndexPct,
    tafkheemLabel,
    f1Contour,
    f2Contour,
    source: 'local-lpc',
  };
}

export async function extractLPCFormantsFromBlob(blob: Blob): Promise<FormantAnalysisResult> {
  const { samples, sampleRate } = await decodeAudioBlobToMonoPCM(blob, 16000);
  return extractLPCFormantsFromPCM(samples, sampleRate, 20, 14);
}

/**
 * Encodes 16-bit mono PCM samples into a RIFF WAV Blob for reliable cross-browser DSP upload.
 */
export function encodePCMToWavBlob(samples: Float32Array, sampleRate = 16000): Blob {
  const dataBytes = samples.length * 2;
  const buf = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buf);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++, offset += 2) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }

  return new Blob([buf], { type: 'audio/wav' });
}

/**
 * Queries `${NEXT_PUBLIC_DSP_URL}/analyze` with a 2.5s timeout to upgrade LPC formants
 * with full Praat Parselmouth Burg contours when the DSP server is configured & reachable.
 */
export async function fetchOptionalPraatAnalyze(
  audioBlob: Blob,
  dspUrl = process.env.NEXT_PUBLIC_DSP_URL || ''
): Promise<Partial<FormantAnalysisResult> | null> {
  if (!dspUrl) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    let uploadBlob = audioBlob;
    try {
      const { samples, sampleRate } = await decodeAudioBlobToMonoPCM(audioBlob, 16000);
      uploadBlob = encodePCMToWavBlob(samples, sampleRate);
    } catch {
      // Fallback to original blob if already encoded/un-decodable
    }

    const formData = new FormData();
    formData.append('audio', uploadBlob, 'recording.wav');
    const res = await fetch(`${dspUrl.replace(/\/+$/, '')}/analyze`, {
      method: 'POST',
      body: formData,
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const json = await res.json();
    const f1Mean = typeof json.f1_mean_hz === 'number' ? Math.round(json.f1_mean_hz) : null;
    const f2Mean = typeof json.f2_mean_hz === 'number' ? Math.round(json.f2_mean_hz) : null;
    const f2MinusF1 =
      typeof json.f2_minus_f1_hz === 'number'
        ? Math.round(json.f2_minus_f1_hz)
        : f1Mean !== null && f2Mean !== null
        ? Math.round(f2Mean - f1Mean)
        : null;

    return {
      f1MeanHz: f1Mean,
      f2MeanHz: f2Mean,
      f2MinusF1Hz: f2MinusF1,
      minF2MinusF1Hz:
        typeof json.min_f2_minus_f1_hz === 'number' ? Math.round(json.min_f2_minus_f1_hz) : f2MinusF1,
      tafkheemIndexPct:
        typeof json.tafkheem_index_pct === 'number' ? Math.round(json.tafkheem_index_pct) : null,
      tafkheemLabel: typeof json.tafkheem_label === 'string' ? json.tafkheem_label : 'Praat Burg Formants',
      f1Contour: Array.isArray(json.f1_contour) ? json.f1_contour : undefined,
      f2Contour: Array.isArray(json.f2_contour) ? json.f2_contour : undefined,
      source: 'praat-dsp',
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// ============================================================================
// Rolling 4-Second PCM Ring Buffer (for 2-Second Mistake Audio Snippets)
// ============================================================================

export function downsampleMonoPCM(
  samples: Float32Array,
  fromRate: number,
  toRate = 16000
): Float32Array {
  if (fromRate <= 0 || fromRate === toRate) return samples;
  const ratio = fromRate / toRate;
  const outLen = Math.max(1, Math.floor(samples.length / ratio));
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const srcIdx = i * ratio;
    const lo = Math.floor(srcIdx);
    const hi = Math.min(samples.length - 1, lo + 1);
    const frac = srcIdx - lo;
    out[i] = samples[lo] + (samples[hi] - samples[lo]) * frac;
  }
  return out;
}

/**
 * Lightweight circular 4-second PCM buffer (16kHz mono by default) enabling zero-copy
 * slicing of the surrounding 2-second window around any flagged Tajweed timestamp.
 */
export class RollingPCMRingBuffer {
  readonly sampleRate: number;
  readonly capacitySamples: number;
  private readonly buffer: Float32Array;
  private writePtr = 0;
  private totalWritten = 0;

  constructor(durationSec = 4.0, sampleRate = 16000) {
    this.sampleRate = sampleRate;
    this.capacitySamples = Math.max(1, Math.round(durationSec * sampleRate));
    this.buffer = new Float32Array(this.capacitySamples);
  }

  get totalSamplesPushed(): number {
    return this.totalWritten;
  }

  get currentElapsedMs(): number {
    return (this.totalWritten / this.sampleRate) * 1000;
  }

  push(chunk: Float32Array): void {
    for (let i = 0; i < chunk.length; i++) {
      this.buffer[this.writePtr] = chunk[i];
      this.writePtr = (this.writePtr + 1) % this.capacitySamples;
    }
    this.totalWritten += chunk.length;
  }

  /** Reads chronologically ordered samples from [startGlobalSample, endGlobalSample). */
  private readRange(startGlobal: number, endGlobal: number): Float32Array {
    const oldestAvailable = Math.max(0, this.totalWritten - this.capacitySamples);
    const s = Math.max(oldestAvailable, startGlobal);
    const e = Math.min(this.totalWritten, endGlobal);
    if (e <= s) return new Float32Array(0);
    const len = e - s;
    const out = new Float32Array(len);
    const startOffset = s % this.capacitySamples;
    for (let i = 0; i < len; i++) {
      out[i] = this.buffer[(startOffset + i) % this.capacitySamples];
    }
    return out;
  }

  /** Slices up to `windowSec` (default 2.0s) centered around an elapsed millisecond offset. */
  sliceAroundMs(centerElapsedMs: number, windowSec = 2.0): Float32Array {
    const halfSamples = Math.round((windowSec * this.sampleRate) / 2);
    const centerSample = Math.round((centerElapsedMs / 1000) * this.sampleRate);
    let start = centerSample - halfSamples;
    let end = centerSample + halfSamples;
    if (end > this.totalWritten) {
      const shift = end - this.totalWritten;
      end = this.totalWritten;
      start -= shift;
    }
    const oldest = Math.max(0, this.totalWritten - this.capacitySamples);
    if (start < oldest) start = oldest;
    return this.readRange(start, end);
  }

  /** Slices the most recent `windowSec` (default 2.0s) currently in the ring buffer. */
  sliceLatest(windowSec = 2.0): Float32Array {
    const want = Math.round(windowSec * this.sampleRate);
    return this.readRange(this.totalWritten - want, this.totalWritten);
  }

  clear(): void {
    this.buffer.fill(0);
    this.writePtr = 0;
    this.totalWritten = 0;
  }
}

// ============================================================================
// "Who Do You Sound Like?" 10-Qari Calibrated Vocal Matcher
// ============================================================================

export interface QariVocalProfile {
  reciterId: string;
  name: string;
  arabicName: string;
  medianF0Hz: number;
  semitoneRange: number;
  f1MeanHz: number;
  f2MeanHz: number;
  harakahMsPerBeat: number;
  vocalStyleNote: string;
}

export interface QariVocalMatchInput {
  medianF0Hz: number;
  semitoneRange: number;
  f1MeanHz?: number | null;
  f2MeanHz?: number | null;
  harakahMsPerBeat?: number | null;
}

export interface QariVocalMatchResult {
  reciterId: string;
  name: string;
  arabicName: string;
  matchPct: number;
  vocalStyleNote: string;
  registerDeltaSt: number;
  tempoDeltaMs: number;
  matchingTraits: string[];
}

export const QARI_VOCAL_PROFILES: QariVocalProfile[] = [
  {
    reciterId: 'mahmoud_khalil_husary',
    name: 'Mahmoud Khalil Al-Husary',
    arabicName: 'محمود خليل الحصري',
    medianF0Hz: 122,
    semitoneRange: 6.5,
    f1MeanHz: 480,
    f2MeanHz: 1280,
    harakahMsPerBeat: 155,
    vocalStyleNote: 'Measured Classical Tahqiq · Dark, anchored baritone register',
  },
  {
    reciterId: 'muhammad_minshawi',
    name: 'Muhammad Siddiq Al-Minshawi',
    arabicName: 'محمد صديق المنشاوي',
    medianF0Hz: 138,
    semitoneRange: 9.2,
    f1MeanHz: 495,
    f2MeanHz: 1360,
    harakahMsPerBeat: 145,
    vocalStyleNote: 'Warm Contemplative Murattal · Deep emotional breath modulation',
  },
  {
    reciterId: 'mishary_rashid',
    name: 'Mishary Rashid Alafasy',
    arabicName: 'مشاري راشد العفاسي',
    medianF0Hz: 148,
    semitoneRange: 9.8,
    f1MeanHz: 455,
    f2MeanHz: 1520,
    harakahMsPerBeat: 125,
    vocalStyleNote: 'Agile Fluid Tenor · Expressive wide maqam transitions',
  },
  {
    reciterId: 'abdul_basit_murattal',
    name: 'Abdul Basit Abdul Samad',
    arabicName: 'عبد الباسط عبد الصمد',
    medianF0Hz: 168,
    semitoneRange: 10.5,
    f1MeanHz: 445,
    f2MeanHz: 1580,
    harakahMsPerBeat: 140,
    vocalStyleNote: 'Luminous High Tenor · Long breath stamina & crystalline clarity',
  },
  {
    reciterId: 'abdurrahman_alsudais',
    name: 'Abdul Rahman Al-Sudais',
    arabicName: 'عبد الرحمن السديس',
    medianF0Hz: 176,
    semitoneRange: 8.8,
    f1MeanHz: 440,
    f2MeanHz: 1600,
    harakahMsPerBeat: 112,
    vocalStyleNote: 'Lofty Haram Declamation · High radiant projection & brisk tempo',
  },
  {
    reciterId: 'maher_almuaiqly',
    name: 'Maher Al-Muaiqly',
    arabicName: 'ماهر المعيقلي',
    medianF0Hz: 142,
    semitoneRange: 7.2,
    f1MeanHz: 470,
    f2MeanHz: 1410,
    harakahMsPerBeat: 118,
    vocalStyleNote: 'Calm Serene Tarteel · Smooth melodic continuity with warm core',
  },
  {
    reciterId: 'yasser_aldossari',
    name: 'Yasser Al-Dossari',
    arabicName: 'ياسر الدوسري',
    medianF0Hz: 134,
    semitoneRange: 9.4,
    f1MeanHz: 510,
    f2MeanHz: 1330,
    harakahMsPerBeat: 122,
    vocalStyleNote: 'Poignant Baritone Resonance · Expressive Sikah & Saba phrasing',
  },
  {
    reciterId: 'ali_hudhaify',
    name: 'Ali Al-Hudhaify',
    arabicName: 'علي الحذيفي',
    medianF0Hz: 112,
    semitoneRange: 5.6,
    f1MeanHz: 515,
    f2MeanHz: 1230,
    harakahMsPerBeat: 160,
    vocalStyleNote: 'Stately Deep Madani Register · Tight disciplined Tarteel intervals',
  },
  {
    reciterId: 'muhammad_ayyub',
    name: 'Muhammad Ayyub',
    arabicName: 'محمد أيوب',
    medianF0Hz: 154,
    semitoneRange: 8.5,
    f1MeanHz: 465,
    f2MeanHz: 1450,
    harakahMsPerBeat: 136,
    vocalStyleNote: 'Warm Classical Tenor · Sweet balanced Hijazi articulation',
  },
  {
    reciterId: 'saud_shuraim',
    name: 'Saud Al-Shuraim',
    arabicName: 'سعود الشريم',
    medianF0Hz: 146,
    semitoneRange: 7.0,
    f1MeanHz: 460,
    f2MeanHz: 1490,
    harakahMsPerBeat: 105,
    vocalStyleNote: 'Crisp Upright Rast Pace · Brisk focused recitation flow',
  },
];

/**
 * Matches a learner's extracted vocal biometrics (Al-Fatihah 1-7 or sample recitation)
 * against 10 calibrated Qari vocal profiles across F0 register, dynamic range,
 * LPC F1/F2 vocal warmth (F2-F1), and harakah pace (ms/beat).
 */
export function matchVoiceToQaris(input: QariVocalMatchInput): QariVocalMatchResult[] {
  const userF0 = Math.max(65, Math.min(450, input.medianF0Hz || 140));
  const userRange = Math.max(1.5, Math.min(18, input.semitoneRange || 7.0));
  const userPace = Math.max(70, Math.min(240, input.harakahMsPerBeat ?? 125));
  const userFormantSpacing =
    input.f1MeanHz && input.f2MeanHz ? Math.max(300, input.f2MeanHz - input.f1MeanHz) : null;

  const ranked = QARI_VOCAL_PROFILES.map((qari) => {
    // 1. Register match (semitone distance between median F0)
    const regSt = 12 * Math.log2(userF0 / qari.medianF0Hz);
    const regScore = Math.exp(-Math.abs(regSt) / 5.5);

    // 2. Dynamic range match (melodic inflection span in semitones)
    const rangeDiff = Math.abs(userRange - qari.semitoneRange);
    const rangeScore = Math.exp(-rangeDiff / 4.0);

    // 3. Harakah tempo match (ms/beat)
    const tempoDiff = Math.abs(userPace - qari.harakahMsPerBeat);
    const tempoScore = Math.exp(-tempoDiff / 36);

    // 4. LPC F2 - F1 vocal warmth similarity (or neutral 0.8 when unavailable)
    const qariSpacing = qari.f2MeanHz - qari.f1MeanHz;
    const warmthScore =
      userFormantSpacing !== null
        ? Math.exp(-Math.abs(userFormantSpacing - qariSpacing) / 340)
        : 0.78;

    const total = 0.34 * regScore + 0.24 * rangeScore + 0.22 * tempoScore + 0.2 * warmthScore;
    const matchPct = Math.round(Math.max(25, Math.min(99, total * 100)));

    const matchingTraits: string[] = [];
    if (Math.abs(regSt) <= 2.2) matchingTraits.push('Vocal pitch register');
    if (rangeDiff <= 1.8) matchingTraits.push('Melodic inflection span');
    if (tempoDiff <= 18) matchingTraits.push('Harakah pace');
    if (userFormantSpacing !== null && Math.abs(userFormantSpacing - qariSpacing) <= 180) {
      matchingTraits.push('Timbre & vowel warmth');
    }
    if (matchingTraits.length === 0) {
      matchingTraits.push(regScore >= tempoScore ? 'Compatible tone center' : 'Compatible phrasing cadence');
    }

    return {
      reciterId: qari.reciterId,
      name: qari.name,
      arabicName: qari.arabicName,
      matchPct,
      vocalStyleNote: qari.vocalStyleNote,
      registerDeltaSt: Number(regSt.toFixed(1)),
      tempoDeltaMs: Math.round(userPace - qari.harakahMsPerBeat),
      matchingTraits,
    };
  });

  return ranked.sort((a, b) => b.matchPct - a.matchPct);
}
