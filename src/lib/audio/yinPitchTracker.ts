import type { MaqamType } from '../../types/quran';
import {
  median,
  medianFilter3,
  resampleNullableSeries,
  trimOuterSilence,
} from './dspUtils';
import {
  computeMaqamMatchPct,
  identifyMaqam,
  type MaqamIdentificationResult,
} from './maqamIntervalAnalyzer';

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
