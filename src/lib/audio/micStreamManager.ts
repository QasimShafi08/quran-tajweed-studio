// ============================================================================
// lib/audio/micStreamManager.ts — Vocal-Optimized Microphone Capture &
// Web Audio API Filter Chain (85Hz Highpass -> +3dB @ 2800Hz -> Gain 1.0-2.5x)
// ============================================================================

import { getEngineSettingsSnapshot } from '../stores/engineSettingsStore';

export type MicNoiseMode = 'studio' | 'noisy-room';
export type MicSignalStatus = 'Too Quiet' | 'Optimal' | 'Clipping';

export const AUDIO_INPUT_DEVICE_KEY = 'quranlab_audio_input_device_id';
export const MIC_NOISE_MODE_KEY = 'quranlab_mic_noise_mode_v1';
export const MIC_INPUT_GAIN_KEY = 'quranlab_mic_input_gain_v1';
export const MIC_PREFS_UPDATED_EVENT = 'quranlab-mic-prefs-updated';

export interface MicPreferences {
  deviceId: string;
  noiseMode: MicNoiseMode;
  inputGain: number;
}

export function clampMicGain(gain: number): number {
  if (!Number.isFinite(gain)) return 1.35;
  return Math.max(1.0, Math.min(2.5, Math.round(gain * 100) / 100));
}

export function loadMicPreferences(): MicPreferences {
  if (typeof window === 'undefined') {
    return { deviceId: '', noiseMode: 'studio', inputGain: 1.35 };
  }
  const deviceId = window.localStorage.getItem(AUDIO_INPUT_DEVICE_KEY) ?? '';
  const rawMode = window.localStorage.getItem(MIC_NOISE_MODE_KEY);
  const noiseMode: MicNoiseMode = rawMode === 'noisy-room' ? 'noisy-room' : 'studio';
  const rawGain = parseFloat(window.localStorage.getItem(MIC_INPUT_GAIN_KEY) ?? '1.35');
  return {
    deviceId,
    noiseMode,
    inputGain: clampMicGain(rawGain),
  };
}

export function saveMicPreferences(partial: Partial<MicPreferences>): MicPreferences {
  const current = loadMicPreferences();
  const next: MicPreferences = {
    deviceId: partial.deviceId !== undefined ? partial.deviceId : current.deviceId,
    noiseMode: partial.noiseMode !== undefined ? partial.noiseMode : current.noiseMode,
    inputGain:
      partial.inputGain !== undefined ? clampMicGain(partial.inputGain) : current.inputGain,
  };
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(AUDIO_INPUT_DEVICE_KEY, next.deviceId);
    window.localStorage.setItem(MIC_NOISE_MODE_KEY, next.noiseMode);
    window.localStorage.setItem(MIC_INPUT_GAIN_KEY, String(next.inputGain));
    window.dispatchEvent(new CustomEvent(MIC_PREFS_UPDATED_EVENT, { detail: next }));
  }
  return next;
}

export async function enumerateAudioInputDevices(): Promise<MediaDeviceInfo[]> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
    return [];
  }
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.filter((d) => d.kind === 'audioinput');
  } catch {
    return [];
  }
}

/**
 * Acquires a vocal-focused MediaStream:
 *  - 'studio' (default): noiseSuppression=false, autoGainControl=false so WebRTC
 *    never cancels out sustained 2/4/6-beat Madd vowels or nasal Ghunnah.
 *  - 'noisy-room': noiseSuppression=true, autoGainControl=true for loud rooms.
 */
export async function getFocusedVocalStream(
  deviceId?: string,
  noiseMode?: MicNoiseMode,
  _qariPlaybackActive = false
): Promise<MediaStream> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('Microphone capture is not supported in this browser.');
  }

  const prefs = loadMicPreferences();
  const effectiveDeviceId = deviceId !== undefined ? deviceId : prefs.deviceId;
  const effectiveMode: MicNoiseMode = noiseMode ?? prefs.noiseMode ?? 'studio';
  const isNoisy = effectiveMode === 'noisy-room';

  const audioConstraints: MediaTrackConstraints = {
    echoCancellation: true,
    noiseSuppression: isNoisy,
    autoGainControl: isNoisy,
    channelCount: 1,
    sampleRate: 48000,
    ...(effectiveDeviceId ? { deviceId: { ideal: effectiveDeviceId } } : {}),
  };

  try {
    return await navigator.mediaDevices.getUserMedia({ audio: audioConstraints });
  } catch (err) {
    // If specific deviceId is disconnected/overconstrained, retry with system default
    const errName = (err as { name?: string })?.name ?? '';
    if (
      effectiveDeviceId &&
      (errName === 'OverconstrainedError' || errName === 'NotFoundError')
    ) {
      const fallbackConstraints: MediaTrackConstraints = {
        echoCancellation: true,
        noiseSuppression: isNoisy,
        autoGainControl: isNoisy,
        channelCount: 1,
        sampleRate: 48000,
      };
      return navigator.mediaDevices.getUserMedia({ audio: fallbackConstraints });
    }
    throw err;
  }
}

export interface SignalLevelReading {
  rms: number;
  peak: number;
  percent: number;
  status: MicSignalStatus;
}

export interface VocalFocusChain {
  source: MediaStreamAudioSourceNode;
  highpass: BiquadFilterNode;
  presence: BiquadFilterNode;
  gainNode: GainNode;
  analyser: AnalyserNode;
  /** Final processed node (gainNode -> analyser) ready for ScriptProcessor or MediaStreamDestination */
  outputNode: AudioNode;
  setGain: (gain: number) => void;
  readSignalLevel: () => SignalLevelReading;
  disconnect: () => void;
}

/**
 * Routes MediaStream through:
 *  1. Highpass 85Hz (Q=0.7) to strip desk rumble & AC hum
 *  2. Peaking +3dB @ 2800Hz (Q=1.2) to clarify voiceless Hams consonants
 *  3. GainNode (1.0x - 2.5x, default 1.4x) -> AnalyserNode
 */
export function createVocalFocusChain(
  ctx: AudioContext,
  stream: MediaStream,
  gainMultiplier?: number
): VocalFocusChain {
  const prefs = loadMicPreferences();
  const initialGain = clampMicGain(gainMultiplier ?? prefs.inputGain);

  const source = ctx.createMediaStreamSource(stream);

  const highpass = ctx.createBiquadFilter();
  highpass.type = 'highpass';
  highpass.frequency.value = 85;
  highpass.Q.value = 0.7;

  const presence = ctx.createBiquadFilter();
  presence.type = 'peaking';
  presence.frequency.value = 2800;
  presence.gain.value = 3;
  presence.Q.value = 1.2;

  const gainNode = ctx.createGain();
  gainNode.gain.value = initialGain;

  const softLimiter = ctx.createWaveShaper();
  const curve = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    const x = (i * 2) / 255 - 1;
    curve[i] = Math.tanh(x);
  }
  softLimiter.curve = curve;
  softLimiter.oversample = '2x';

  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.75;

  const preDspEnabled = getEngineSettingsSnapshot().preDspEnabled;
  if (preDspEnabled) {
    source.connect(highpass);
    highpass.connect(presence);
    presence.connect(gainNode);
  } else {
    source.connect(gainNode);
  }
  gainNode.connect(softLimiter);
  softLimiter.connect(analyser);

  const floatBuf = new Float32Array(analyser.fftSize);

  return {
    source,
    highpass,
    presence,
    gainNode,
    analyser,
    outputNode: analyser,
    setGain: (nextGain: number) => {
      gainNode.gain.value = clampMicGain(nextGain);
    },
    readSignalLevel: (): SignalLevelReading => {
      analyser.getFloatTimeDomainData(floatBuf);
      let sumSq = 0;
      let peak = 0;
      for (let i = 0; i < floatBuf.length; i++) {
        const s = Math.abs(floatBuf[i]);
        sumSq += s * s;
        if (s > peak) peak = s;
      }
      const rms = Math.sqrt(sumSq / floatBuf.length);
      const percent = Math.min(100, Math.round(rms * 380));
      let status: MicSignalStatus = 'Optimal';
      if (peak >= 0.96 || rms >= 0.36) {
        status = 'Clipping';
      } else if (rms < 0.012) {
        status = 'Too Quiet';
      }
      return { rms, peak, percent, status };
    },
    disconnect: () => {
      try {
        source.disconnect();
        highpass.disconnect();
        presence.disconnect();
        gainNode.disconnect();
        softLimiter.disconnect();
        analyser.disconnect();
      } catch {
        // ignore
      }
    },
  };
}

export interface AdaptiveRmsNormalizerOptions {
  targetRms?: number;
  maxGain?: number;
  noiseFloorRms?: number;
}

/**
 * Real-time adaptive RMS input normalizer for 16 kHz PCM frames.
 * Boosts quiet laptop/desk microphones up to `maxGain` (default 3.0x) toward
 * `targetRms` (default 0.18) while ignoring room noise below `noiseFloorRms`.
 */
export class AdaptiveRmsNormalizer {
  private readonly targetRms: number;
  private readonly maxGain: number;
  private readonly noiseFloorRms: number;
  private smoothedRms = 0;
  private currentGain = 1.0;

  constructor(options: AdaptiveRmsNormalizerOptions = {}) {
    this.targetRms = options.targetRms ?? 0.22;
    this.maxGain = options.maxGain ?? 3.0;
    this.noiseFloorRms = options.noiseFloorRms ?? 0.004;
  }

  process(frame: Float32Array): Float32Array {
    if (frame.length === 0) return frame;

    let sumSq = 0;
    for (let i = 0; i < frame.length; i++) {
      const s = frame[i];
      sumSq += s * s;
    }
    const rms = Math.sqrt(sumSq / frame.length);

    // Fast attack, slow release envelope
    const alpha = rms > this.smoothedRms ? 0.35 : 0.08;
    this.smoothedRms = this.smoothedRms === 0 ? rms : this.smoothedRms * (1 - alpha) + rms * alpha;

    const desiredGain =
      this.smoothedRms > this.noiseFloorRms
        ? Math.min(this.maxGain, Math.max(1.0, this.targetRms / this.smoothedRms))
        : 1.0;

    this.currentGain = this.currentGain * 0.8 + desiredGain * 0.2;

    if (this.currentGain <= 1.02) return frame;

    const out = new Float32Array(frame.length);
    for (let i = 0; i < frame.length; i++) {
      const amplified = frame[i] * this.currentGain;
      // Soft-knee limiting above 0.85 to preserve consonant transients without clipping
      out[i] =
        Math.abs(amplified) > 0.85
          ? Math.sign(amplified) * (0.85 + 0.13 * Math.tanh((Math.abs(amplified) - 0.85) / 0.15))
          : amplified;
    }
    return out;
  }

  reset(): void {
    this.smoothedRms = 0;
    this.currentGain = 1.0;
  }
}

/**
 * 300ms speech-hangover gate so quiet word-ending consonants (Hams / Sukun)
 * are preserved smoothly instead of hard-clipped between words.
 */
export class SpeechHangoverGate {
  private readonly hangoverMs: number;
  private readonly speechThresholdRms: number;
  private remainingHangoverMs = 0;

  constructor(hangoverMs = 300, speechThresholdRms = 0.008) {
    this.hangoverMs = hangoverMs;
    this.speechThresholdRms = speechThresholdRms;
  }

  shouldKeepFrame(frame: Float32Array, sampleRate = 16000): boolean {
    if (frame.length === 0) return false;
    let sumSq = 0;
    for (let i = 0; i < frame.length; i++) {
      sumSq += frame[i] * frame[i];
    }
    const rms = Math.sqrt(sumSq / frame.length);
    const frameMs = (frame.length / sampleRate) * 1000;
    if (rms >= this.speechThresholdRms) {
      this.remainingHangoverMs = this.hangoverMs;
      return true;
    }
    if (this.remainingHangoverMs > 0) {
      this.remainingHangoverMs = Math.max(0, this.remainingHangoverMs - frameMs);
      return true;
    }
    return false;
  }

  reset(): void {
    this.remainingHangoverMs = 0;
  }
}

/**
 * Applies clean digital gain (default 1.35x) with a soft `tanh` peak limiter
 * so initial plosives and fricatives on Word 1 are boosted without clipping.
 */
export function applySoftPeakLimiter(samples: Float32Array, gain = 1.35): Float32Array {
  const out = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    out[i] = Math.tanh(samples[i] * gain);
  }
  return out;
}

/**
 * Rolling 320ms (5,120-sample @ 16 kHz) pre-roll ring buffer so Word 1's first
 * syllable is never lost when Recite is pressed.
 */
export class PcmPreRollRingBuffer {
  private readonly capacity: number;
  private buffer: Float32Array;
  private writeIndex = 0;
  private count = 0;

  constructor(capacity = 5120) {
    this.capacity = Math.max(512, capacity);
    this.buffer = new Float32Array(this.capacity);
  }

  write(samples: Float32Array): void {
    for (let i = 0; i < samples.length; i++) {
      this.buffer[this.writeIndex] = samples[i];
      this.writeIndex = (this.writeIndex + 1) % this.capacity;
      if (this.count < this.capacity) {
        this.count += 1;
      }
    }
  }

  snapshot(): Float32Array {
    if (this.count === 0) return new Float32Array(0);
    const out = new Float32Array(this.count);
    const start = this.count < this.capacity ? 0 : this.writeIndex;
    for (let i = 0; i < this.count; i++) {
      out[i] = this.buffer[(start + i) % this.capacity];
    }
    return out;
  }

  /**
   * Prepends a 160ms (2,560-sample @ 16 kHz) silence anchor before the 320ms pre-roll
   * so Tilawa's streaming transducer has clean leading context for Word 1.
   */
  buildAnchorAndPreRoll(silenceAnchorSamples = 2560): Float32Array {
    const preRoll = this.snapshot();
    const out = new Float32Array(silenceAnchorSamples + preRoll.length);
    if (preRoll.length > 0) {
      out.set(preRoll, silenceAnchorSamples);
    }
    return out;
  }

  clear(): void {
    this.buffer.fill(0);
    this.writeIndex = 0;
    this.count = 0;
  }
}

/**
 * Prepends 160ms (2,560 samples @ 16 kHz) of silence anchor + up to 320ms (5,120 samples)
 * of warm mic pre-roll into `session.pushAudio()` immediately when Recite starts so
 * Tilawa never misses the first syllable of Word 1.
 */
export async function primeTilawaSessionWithPreRoll(
  session: { pushAudio: (samples: Float32Array, sampleRate: number) => Promise<unknown> },
  preRollPcm?: Float32Array | null,
  silenceAnchorSamples = 2560
): Promise<number> {
  const preRoll = preRollPcm ?? new Float32Array(0);
  const cappedPreRoll = preRoll.length > 5120 ? preRoll.subarray(preRoll.length - 5120) : preRoll;
  const payload = new Float32Array(silenceAnchorSamples + cappedPreRoll.length);
  if (cappedPreRoll.length > 0) {
    payload.set(cappedPreRoll, silenceAnchorSamples);
  }
  await session.pushAudio(payload, 16000);
  return payload.length;
}

/**
 * Adaptive 16 kHz PCM chunk batcher:
 *  - Flushes 64ms (1,024-sample) chunks during the first 1.5s (24,000 samples)
 *    for near-instant Word-1 acquisition.
 *  - Steps up to 128ms (2,048-sample) chunks for steady-state efficiency.
 */
export class TilawaPcmBatcher {
  private readonly initialChunkSize: number;
  private readonly steadyChunkSize: number;
  private readonly adaptiveInitialSamples: number;
  private buffer: number[] = [];
  private framesSent = 0;
  private samplesProcessed = 0;

  constructor(steadyChunkSize = 2048, initialChunkSize = 1024, adaptiveInitialSamples = 24000) {
    this.steadyChunkSize = Math.max(512, steadyChunkSize);
    this.initialChunkSize = Math.max(512, initialChunkSize);
    this.adaptiveInitialSamples = Math.max(0, adaptiveInitialSamples);
  }

  getActiveChunkSize(): number {
    return this.samplesProcessed < this.adaptiveInitialSamples
      ? this.initialChunkSize
      : this.steadyChunkSize;
  }

  push(samples: Float32Array, onChunk: (chunk: Float32Array) => void): void {
    for (let i = 0; i < samples.length; i++) {
      this.buffer.push(samples[i]);
    }
    while (this.buffer.length >= this.getActiveChunkSize()) {
      const size = this.getActiveChunkSize();
      const slice = new Float32Array(this.buffer.slice(0, size));
      this.buffer = this.buffer.slice(size);
      this.framesSent += 1;
      this.samplesProcessed += size;
      onChunk(slice);
    }
  }

  flush(onChunk: (chunk: Float32Array) => void): void {
    if (this.buffer.length === 0) return;
    const slice = new Float32Array(this.buffer);
    this.buffer = [];
    this.framesSent += 1;
    this.samplesProcessed += slice.length;
    onChunk(slice);
  }

  getFramesSent(): number {
    return this.framesSent;
  }

  reset(): void {
    this.buffer = [];
    this.framesSent = 0;
    this.samplesProcessed = 0;
  }
}

/** Maximum 3 minutes of mono 16 kHz PCM retained in memory per take. */
export const MAX_TAKE_PCM_16K_SAMPLES = 16000 * 180; // 2,880,000 samples

/**
 * Retains the current take's mono 16 kHz PCM buffer in memory (capped at 3 minutes /
 * 2,880,000 samples) for zero-network offline full-clip re-verification.
 */
export class TakePcm16kRetainer {
  private readonly maxSamples: number;
  private chunks: Float32Array[] = [];
  private totalSamples = 0;

  constructor(maxSamples = MAX_TAKE_PCM_16K_SAMPLES) {
    this.maxSamples = Math.max(16000, maxSamples);
  }

  push(samples: Float32Array): void {
    if (samples.length === 0 || this.totalSamples >= this.maxSamples) return;
    const remaining = this.maxSamples - this.totalSamples;
    const slice = samples.length <= remaining ? new Float32Array(samples) : samples.slice(0, remaining);
    this.chunks.push(slice);
    this.totalSamples += slice.length;
  }

  getTotalSamples(): number {
    return this.totalSamples;
  }

  merge(): Float32Array {
    const out = new Float32Array(this.totalSamples);
    let offset = 0;
    for (const chunk of this.chunks) {
      out.set(chunk, offset);
      offset += chunk.length;
    }
    return out;
  }

  clear(): void {
    this.chunks = [];
    this.totalSamples = 0;
  }
}
