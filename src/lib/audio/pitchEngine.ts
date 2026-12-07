import {
  extractPitchContourFromPCM,
  type LocalPitchComparison,
  type PitchContourResult,
} from './yinPitchTracker';
import {
  extractLPCFormantsFromPCM,
  type FormantAnalysisResult,
} from './lpcFormantAnalyzer';

export {
  MIN_VOCAL_RMS_DBFS,
  MIN_VOCAL_RMS,
  MIN_YIN_CLARITY,
  MAX_VOICED_ZCR,
  VOCAL_F0_MIN_HZ,
  VOCAL_F0_MAX_HZ,
  MIN_VOICED_FRAMES_FOR_MATCH,
  computeFrameZcr,
  suppressOctaveOutliers,
  extractPitchContourFromPCM,
  computePitchComparison,
  type PitchFrame,
  type BreathPauseSpan,
  type PitchContourResult,
  type LocalPitchComparison,
} from './yinPitchTracker';

export {
  MAQAM_JINS_TEMPLATES,
  QARI_VOCAL_PROFILES,
  identifyMaqam,
  computeMaqamMatchPct,
  classifyMaqamFromSemitones,
  matchVoiceToQaris,
  type MaqamRunnerUp,
  type MaqamIdentificationResult,
  type MaqamJinsTemplate,
  type QariVocalProfile,
  type QariVocalMatchInput,
  type QariVocalMatchResult,
} from './maqamIntervalAnalyzer';

export {
  extractLPCFormantsFromPCM,
  type FormantFrame,
  type FormantAnalysisResult,
} from './lpcFormantAnalyzer';

const refContourCache = new Map<string, PitchContourResult>();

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
      ? window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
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
    if (
      !Array.isArray(json.aligned_ref_semitones) ||
      !Array.isArray(json.aligned_user_semitones)
    ) {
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
