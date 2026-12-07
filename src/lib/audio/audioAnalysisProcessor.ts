import {
  analyzeMaqamFrames,
  extractFramePitch,
  hzToNoteLabel,
  type MaqamAnalysisResult,
  type MaqamName,
  type PitchFrame,
} from './maqamPitch';
import { mergeVoicedDurationMs, type VoicedFrame } from './pace';

export type AudioWorkerRequest =
  | {
      id: number;
      type: 'vad_frame';
      pcm: Float32Array;
      sampleRate: number;
      elapsedMs: number;
    }
  | {
      id: number;
      type: 'maqam_frame';
      pcm: Float32Array;
      sampleRate: number;
      elapsedMs: number;
    }
  | {
      id: number;
      type: 'finalize_maqam';
      targetMaqam?: MaqamName;
    }
  | {
      id: number;
      type: 'reset';
    };

export type AudioWorkerResponse =
  | {
      id: number;
      type: 'vad_result';
      rms: number;
      noiseFloor: number;
      voiced: boolean;
      netVoicedSec: number;
    }
  | {
      id: number;
      type: 'maqam_result';
      hz: number | null;
      noteLabel: string;
      clarity: number;
      rms: number;
      noiseFloor: number;
      voicedFrames: number;
    }
  | {
      id: number;
      type: 'maqam_summary';
      result: MaqamAnalysisResult;
    }
  | {
      id: number;
      type: 'ack';
    };

function percentile(arr: number[], p: number): number {
  if (arr.length === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * p)));
  return sorted[idx];
}

function computeRms(pcm: Float32Array): number {
  if (pcm.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < pcm.length; i += 1) {
    const s = pcm[i];
    sumSq += s * s;
  }
  return Math.sqrt(sumSq / pcm.length);
}

/**
 * Pure, DOM-free DSP processor shared by both audioAnalysis.worker.ts
 * and the synchronous main-thread fallback in audioWorkerClient.ts.
 */
export class AudioAnalysisProcessor {
  private vadRmsHistory: number[] = [];
  private vadFrames: VoicedFrame[] = [];
  private maqamRmsHistory: number[] = [];
  private pitchFrames: PitchFrame[] = [];

  reset(): void {
    this.vadRmsHistory = [];
    this.vadFrames = [];
    this.maqamRmsHistory = [];
    this.pitchFrames = [];
  }

  processVadFrame(
    id: number,
    pcm: Float32Array,
    elapsedMs: number
  ): Extract<AudioWorkerResponse, { type: 'vad_result' }> {
    const rms = computeRms(pcm);
    this.vadRmsHistory.push(rms);
    if (this.vadRmsHistory.length > 200) {
      this.vadRmsHistory.shift();
    }
    const noiseFloor = percentile(this.vadRmsHistory, 0.2);
    const voiced = rms > Math.max(0.008, noiseFloor * 2.8);

    this.vadFrames.push({
      tMs: elapsedMs,
      durationMs: 20,
      voiced,
    });

    const netVoicedSec = Number((mergeVoicedDurationMs(this.vadFrames) / 1000).toFixed(2));
    return {
      id,
      type: 'vad_result',
      rms,
      noiseFloor,
      voiced,
      netVoicedSec,
    };
  }

  processMaqamFrame(
    id: number,
    pcm: Float32Array,
    sampleRate: number,
    elapsedMs: number
  ): Extract<AudioWorkerResponse, { type: 'maqam_result' }> {
    const rms = computeRms(pcm);
    this.maqamRmsHistory.push(rms);
    if (this.maqamRmsHistory.length > 100) {
      this.maqamRmsHistory.shift();
    }
    const noiseFloor = percentile(this.maqamRmsHistory, 0.2);
    const voiced = rms > Math.max(0.008, noiseFloor * 2.5);

    const pitch = voiced ? extractFramePitch(pcm, sampleRate) : null;
    if (pitch && pitch.clarity >= 0.45 && pitch.hz >= 75 && pitch.hz <= 600) {
      const midi = 69 + 12 * Math.log2(pitch.hz / 440);
      this.pitchFrames.push({
        elapsedMs,
        midi,
        clarity: pitch.clarity,
        hz: pitch.hz,
      });
    }

    return {
      id,
      type: 'maqam_result',
      hz: pitch ? Math.round(pitch.hz * 10) / 10 : null,
      noteLabel: pitch ? hzToNoteLabel(pitch.hz) : '—',
      clarity: pitch ? Math.round(pitch.clarity * 100) / 100 : 0,
      rms,
      noiseFloor,
      voicedFrames: this.pitchFrames.length,
    };
  }

  finalizeMaqam(
    id: number,
    targetMaqam?: MaqamName
  ): Extract<AudioWorkerResponse, { type: 'maqam_summary' }> {
    return {
      id,
      type: 'maqam_summary',
      result: analyzeMaqamFrames(this.pitchFrames, targetMaqam),
    };
  }

  handleMessage(msg: AudioWorkerRequest): AudioWorkerResponse {
    switch (msg.type) {
      case 'vad_frame':
        return this.processVadFrame(msg.id, msg.pcm, msg.elapsedMs);
      case 'maqam_frame':
        return this.processMaqamFrame(msg.id, msg.pcm, msg.sampleRate, msg.elapsedMs);
      case 'finalize_maqam':
        return this.finalizeMaqam(msg.id, msg.targetMaqam);
      case 'reset':
        this.reset();
        return { id: msg.id, type: 'ack' };
    }
  }
}
