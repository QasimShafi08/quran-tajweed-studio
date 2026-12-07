import { medianFilter3 } from './dspUtils';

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

  const a = new Float64Array(order + 1);
  const aPrev = new Float64Array(order + 1);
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
