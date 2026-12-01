// ============================================================================
// lib/audio/micStreamManager.ts — Vocal-Optimized Microphone Capture &
// Web Audio API Filter Chain (85Hz Highpass -> +3dB @ 2800Hz -> Gain 1.0-2.5x)
// ============================================================================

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
  if (!Number.isFinite(gain)) return 1.4;
  return Math.max(1.0, Math.min(2.5, Math.round(gain * 10) / 10));
}

export function loadMicPreferences(): MicPreferences {
  if (typeof window === 'undefined') {
    return { deviceId: '', noiseMode: 'studio', inputGain: 1.4 };
  }
  const deviceId = window.localStorage.getItem(AUDIO_INPUT_DEVICE_KEY) ?? '';
  const rawMode = window.localStorage.getItem(MIC_NOISE_MODE_KEY);
  const noiseMode: MicNoiseMode = rawMode === 'noisy-room' ? 'noisy-room' : 'studio';
  const rawGain = parseFloat(window.localStorage.getItem(MIC_INPUT_GAIN_KEY) ?? '1.4');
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
  noiseMode?: MicNoiseMode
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

  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.75;

  source.connect(highpass);
  highpass.connect(presence);
  presence.connect(gainNode);
  gainNode.connect(analyser);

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
        analyser.disconnect();
      } catch {
        // ignore
      }
    },
  };
}
