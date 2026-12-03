// ============================================================================
// lib/audio/maqamDetector.ts — Real-Time YIN & 24-TET Maqam Detector Engine
// Zero-latency 40ms pitch & Jins tetrachord classifier for Bayati, Hijaz, Rast,
// Saba, Nahawand, Ajam, Kurd, and Sikah.
// ============================================================================

import type { MaqamType } from '../../types/quran';
import {
  extractPitchContourFromPCM,
  MAQAM_JINS_TEMPLATES,
} from './pitchEngine';

export interface MaqamDetectionFrame {
  primaryMaqam: string;
  primaryId: MaqamType;
  confidence: number;
  runnerUpMaqam: string;
  detectedTonicHz: number;
  tonicNoteName: string;
  activeJins: string;
  pitchCentsHistory: number[];
  active24TetBins: number[];
  stabilityScore: number;
}

const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

const EXTENDED_MAQAM_SCALES: Array<{
  id: MaqamType;
  name: string;
  jinsLabel: string;
  degreesCents: number[];
}> = [
  { id: 'bayati', name: 'Maqam Bayati', jinsLabel: 'Jins Bayati (150¢ / 300¢ / 500¢)', degreesCents: [0, 150, 300, 500, 700, 800, 1000, 1200] },
  { id: 'hijaz', name: 'Maqam Hijaz', jinsLabel: 'Jins Hijaz (100¢ / 400¢ / 500¢)', degreesCents: [0, 100, 400, 500, 700, 800, 1000, 1200] },
  { id: 'rast', name: 'Maqam Rast', jinsLabel: 'Jins Rast (200¢ / 350¢ / 500¢)', degreesCents: [0, 200, 350, 500, 700, 900, 1050, 1200] },
  { id: 'saba', name: 'Maqam Saba', jinsLabel: 'Jins Saba (150¢ / 300¢ / 400¢)', degreesCents: [0, 150, 300, 400, 700, 800, 1000, 1200] },
  { id: 'nahawand', name: 'Maqam Nahawand', jinsLabel: 'Jins Nahawand (200¢ / 300¢ / 500¢)', degreesCents: [0, 200, 300, 500, 700, 800, 1100, 1200] },
  { id: 'ajam', name: 'Maqam Ajam', jinsLabel: 'Jins Ajam (200¢ / 400¢ / 500¢)', degreesCents: [0, 200, 400, 500, 700, 900, 1100, 1200] },
  { id: 'kurd', name: 'Maqam Kurd', jinsLabel: 'Jins Kurd (100¢ / 300¢ / 500¢)', degreesCents: [0, 100, 300, 500, 700, 800, 1000, 1200] },
  { id: 'sikah', name: 'Maqam Sikah', jinsLabel: 'Jins Sikah (150¢ / 350¢ / 500¢)', degreesCents: [0, 150, 350, 500, 650, 850, 1050, 1200] },
];

export function hzToNoteName(hz: number): string {
  if (!Number.isFinite(hz) || hz <= 0) return '—';
  const midi = Math.round(69 + 12 * Math.log2(hz / 440));
  const note = NOTE_NAMES[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  return `${note}${octave}`;
}

/**
 * Classifies a sequence of pitch intervals in cents (0..1200) against the
 * 8 classical 24-TET Arabic Maqamat and Jins tetrachords.
 */
export function detectMaqamFromCentsContour(
  centsContour: number[],
  detectedTonicHz = 146.83
): MaqamDetectionFrame {
  const cleanCents = centsContour
    .filter((c) => Number.isFinite(c))
    .map((c) => ((c % 1200) + 1200) % 1200);

  if (cleanCents.length === 0) {
    return {
      primaryMaqam: 'Maqam Bayati',
      primaryId: 'bayati',
      confidence: 0,
      runnerUpMaqam: 'Maqam Rast',
      detectedTonicHz,
      tonicNoteName: hzToNoteName(detectedTonicHz),
      activeJins: MAQAM_JINS_TEMPLATES[0].primaryMaqam,
      pitchCentsHistory: [],
      active24TetBins: [],
      stabilityScore: 0,
    };
  }

  const active24TetBins = Array.from(
    new Set(cleanCents.map((c) => Math.round(c / 50) % 24))
  ).sort((a, b) => a - b);

  // Score each Maqam by mean nearest-degree cent distance + Jins match bonus
  const scored = EXTENDED_MAQAM_SCALES.map((scale) => {
    let totalErr = 0;
    for (const c of cleanCents) {
      let minDist = 1200;
      for (const deg of scale.degreesCents) {
        const rawDist = Math.abs(c - deg);
        const wrappedDist = Math.min(rawDist, 1200 - rawDist);
        if (wrappedDist < minDist) minDist = wrappedDist;
      }
      totalErr += minDist;
    }
    const meanErr = totalErr / cleanCents.length;
    const rawScore = Math.max(0, 100 - meanErr * 1.15);
    return { scale, score: Math.round(rawScore) };
  }).sort((a, b) => b.score - a.score);

  const top = scored[0];
  const runner = scored[1] ?? top;
  const stabilityScore = Math.max(
    0,
    Math.min(100, Math.round(100 - Math.min(80, Math.abs(top.score - 100))))
  );

  return {
    primaryMaqam: top.scale.name,
    primaryId: top.scale.id,
    confidence: Math.max(35, Math.min(99, top.score)),
    runnerUpMaqam: runner.scale.name,
    detectedTonicHz: Math.round(detectedTonicHz * 10) / 10,
    tonicNoteName: hzToNoteName(detectedTonicHz),
    activeJins: top.scale.jinsLabel,
    pitchCentsHistory: cleanCents.slice(-64),
    active24TetBins,
    stabilityScore,
  };
}

/**
 * Extracts f0 from a 16 kHz PCM window using YIN, normalizes to the Qarar
 * resting tonic, converts to 0–1200 cents, and returns a live MaqamDetectionFrame.
 */
export function analyzeLiveMaqamFrame(
  pcm16k: Float32Array,
  sampleRate = 16000
): MaqamDetectionFrame {
  const contour = extractPitchContourFromPCM(pcm16k, sampleRate);
  const tonicHz = contour.tonicHz > 0 ? contour.tonicHz : 146.83;
  const cents = contour.frames
    .map((f) => f.f0Hz)
    .filter((hz): hz is number => hz !== null && hz > 55 && hz < 700)
    .map((hz) => 1200 * Math.log2(hz / tonicHz));

  return detectMaqamFromCentsContour(cents, tonicHz);
}

export const MAQAM_TONIC_PRESETS: Array<{ label: string; hz: number }> = [
  { label: 'C3', hz: 130.81 },
  { label: 'D3', hz: 146.83 },
  { label: 'Eb3', hz: 155.56 },
  { label: 'E3', hz: 164.81 },
  { label: 'F3', hz: 174.61 },
  { label: 'G3', hz: 196.0 },
];

export function selectMaqamKeyPreservingAyah(
  nextMaqamId: MaqamType,
  currentSelection: { selectedSurah: number; selectedAyah: number }
): { maqamId: MaqamType; selectedSurah: number; selectedAyah: number } {
  return {
    maqamId: nextMaqamId,
    selectedSurah: currentSelection.selectedSurah,
    selectedAyah: currentSelection.selectedAyah,
  };
}

/**
 * Generates exact 24-TET ascending/descending Jins tetrachord frequencies
 * anchored to `tonicHz` and paced to `wordCount`.
 */
export function getMaqamCadenceFrequencies(
  maqamId: MaqamType,
  tonicHz = 146.83,
  wordCount = 4
): Array<{ cents: number; hz: number; durationSec: number }> {
  const scale =
    EXTENDED_MAQAM_SCALES.find((s) => s.id === maqamId) ?? EXTENDED_MAQAM_SCALES[0];
  const jinsUp = scale.degreesCents.slice(0, 4);
  const jinsDown = [...jinsUp].reverse().slice(1);
  const sequenceCents = [...jinsUp, ...jinsDown, 0];
  const noteDur = Math.max(0.28, Math.min(0.55, (Math.max(3, wordCount) * 0.45) / sequenceCents.length));

  return sequenceCents.map((cents, idx) => ({
    cents,
    hz: Math.round(tonicHz * Math.pow(2, cents / 1200) * 100) / 100,
    durationSec: idx === sequenceCents.length - 1 ? noteDur * 1.6 : noteDur,
  }));
}

/**
 * Synthesizes a warm filtered triangle/sine vocal-formant Jins cadence & Qarar
 * drone in the chosen Maqam's exact 24-TET intervals using Web Audio API.
 */
export function playMaqamReferenceGuide(
  maqamId: MaqamType,
  tonicHz = 146.83,
  wordCount = 4,
  onEnded?: () => void
): { stop: () => void } {
  if (typeof window === 'undefined') {
    onEnded?.();
    return { stop: () => {} };
  }
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }

  const notes = getMaqamCadenceFrequencies(maqamId, tonicHz, wordCount);
  const master = ctx.createGain();
  master.gain.value = 0.22;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 1150;
  filter.Q.value = 1.4;
  filter.connect(master);
  master.connect(ctx.destination);

  let t = ctx.currentTime + 0.04;
  const totalDur = notes.reduce((s, n) => s + n.durationSec, 0);

  // Subtle Qarar tonic drone
  const drone = ctx.createOscillator();
  const droneGain = ctx.createGain();
  drone.type = 'sine';
  drone.frequency.value = tonicHz;
  droneGain.gain.setValueAtTime(0.001, t);
  droneGain.gain.exponentialRampToValueAtTime(0.18, t + 0.15);
  droneGain.gain.exponentialRampToValueAtTime(0.001, t + totalDur);
  drone.connect(droneGain);
  droneGain.connect(filter);
  drone.start(t);
  drone.stop(t + totalDur + 0.05);

  // Melody voice with 5 Hz vibrato
  const osc = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  const env = ctx.createGain();
  osc.type = 'triangle';
  lfo.type = 'sine';
  lfo.frequency.value = 5.2;
  lfoGain.gain.value = 2.5;
  lfo.connect(lfoGain);
  lfoGain.connect(osc.frequency);

  for (const n of notes) {
    osc.frequency.setValueAtTime(n.hz, t);
    env.gain.setValueAtTime(0.02, t);
    env.gain.linearRampToValueAtTime(0.65, t + 0.05);
    env.gain.linearRampToValueAtTime(0.45, t + n.durationSec - 0.04);
    t += n.durationSec;
  }
  env.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
  osc.connect(env);
  env.connect(filter);
  osc.start(ctx.currentTime + 0.04);
  lfo.start(ctx.currentTime + 0.04);
  osc.stop(t + 0.06);
  lfo.stop(t + 0.06);

  let stopped = false;
  const timer = setTimeout(() => {
    if (!stopped) {
      stopped = true;
      void ctx.close().catch(() => {});
      onEnded?.();
    }
  }, Math.ceil((totalDur + 0.15) * 1000));

  return {
    stop: () => {
      if (stopped) return;
      stopped = true;
      clearTimeout(timer);
      void ctx.close().catch(() => {});
      onEnded?.();
    },
  };
}

export interface MaqamAyahWordNote {
  wordIndex: number;
  degreeIndex: number;
  degreeLabel: string;
  cents: number;
  hz: number;
  durationSec: number;
}

const DEGREE_LABELS = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];

/**
 * Shapes a natural melodic contour across an ayah's words in the selected Maqam:
 * opens on the Qarar tonic (1st), rises through the Jins 2nd/3rd/4th/5th on middle
 * words, and resolves cleanly down to the Qarar tonic (1st) on the final word.
 */
export function getMaqamAyahWordContour(
  maqamId: MaqamType,
  wordCount: number,
  tonicHz = 146.83
): MaqamAyahWordNote[] {
  const scale =
    EXTENDED_MAQAM_SCALES.find((s) => s.id === maqamId) ?? EXTENDED_MAQAM_SCALES[0];
  const safeCount = Math.max(1, Math.floor(wordCount));
  const notes: MaqamAyahWordNote[] = [];

  for (let i = 0; i < safeCount; i++) {
    let degIdx = 0;
    if (safeCount === 1) {
      degIdx = 0;
    } else if (i === 0 || i === safeCount - 1) {
      degIdx = 0;
    } else {
      const progress = i / (safeCount - 1);
      // Arch from 1st -> 3rd/4th/5th -> 2nd -> 1st
      if (progress < 0.35) degIdx = 1;
      else if (progress < 0.6) degIdx = 2;
      else if (progress < 0.8) degIdx = 3;
      else degIdx = Math.min(4, Math.max(1, safeCount - 1 - i));
    }
    const cents = scale.degreesCents[degIdx] ?? 0;
    const hz = Math.round(tonicHz * Math.pow(2, cents / 1200) * 100) / 100;
    notes.push({
      wordIndex: i,
      degreeIndex: degIdx,
      degreeLabel: DEGREE_LABELS[degIdx] ?? `${degIdx + 1}th`,
      cents,
      hz,
      durationSec: i === safeCount - 1 ? 0.72 : 0.48,
    });
  }
  return notes;
}

function synthesizeVocalFormantSequence(
  notes: Array<{ hz: number; durationSec: number; wordIndex?: number; degreeLabel?: string; cents?: number }>,
  tonicHz: number,
  onStep?: (idx: number) => void,
  onEnded?: () => void
): { stop: () => void } {
  if (typeof window === 'undefined') {
    onEnded?.();
    return { stop: () => {} };
  }
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }

  const master = ctx.createGain();
  master.gain.value = 0.24;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 1250;
  filter.Q.value = 1.5;
  filter.connect(master);
  master.connect(ctx.destination);

  let t = ctx.currentTime + 0.04;
  const totalDur = notes.reduce((s, n) => s + n.durationSec, 0);

  // Subtle Qarar tonic drone
  const drone = ctx.createOscillator();
  const droneGain = ctx.createGain();
  drone.type = 'sine';
  drone.frequency.value = tonicHz;
  droneGain.gain.setValueAtTime(0.001, t);
  droneGain.gain.exponentialRampToValueAtTime(0.16, t + 0.12);
  droneGain.gain.exponentialRampToValueAtTime(0.001, t + totalDur);
  drone.connect(droneGain);
  droneGain.connect(filter);
  drone.start(t);
  drone.stop(t + totalDur + 0.05);

  // Triangle + sine harmonic vocal voice with gentle vibrato
  const oscTri = ctx.createOscillator();
  const oscSine = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  const env = ctx.createGain();
  oscTri.type = 'triangle';
  oscSine.type = 'sine';
  lfo.type = 'sine';
  lfo.frequency.value = 5.2;
  lfoGain.gain.value = 2.6;
  lfo.connect(lfoGain);
  lfoGain.connect(oscTri.frequency);
  lfoGain.connect(oscSine.frequency);

  const stepTimers: Array<ReturnType<typeof setTimeout>> = [];
  let elapsedMs = 40;

  notes.forEach((n, idx) => {
    oscTri.frequency.setValueAtTime(n.hz, t);
    oscSine.frequency.setValueAtTime(n.hz * 2, t);
    env.gain.setValueAtTime(0.02, t);
    env.gain.linearRampToValueAtTime(0.68, t + 0.05);
    env.gain.linearRampToValueAtTime(0.45, t + n.durationSec - 0.04);
    if (onStep) {
      stepTimers.push(setTimeout(() => onStep(idx), elapsedMs));
    }
    elapsedMs += Math.round(n.durationSec * 1000);
    t += n.durationSec;
  });

  env.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
  const sineGain = ctx.createGain();
  sineGain.gain.value = 0.22;
  oscTri.connect(env);
  oscSine.connect(sineGain);
  sineGain.connect(env);
  env.connect(filter);

  oscTri.start(ctx.currentTime + 0.04);
  oscSine.start(ctx.currentTime + 0.04);
  lfo.start(ctx.currentTime + 0.04);
  oscTri.stop(t + 0.06);
  oscSine.stop(t + 0.06);
  lfo.stop(t + 0.06);

  let stopped = false;
  const endTimer = setTimeout(() => {
    if (!stopped) {
      stopped = true;
      void ctx.close().catch(() => {});
      onEnded?.();
    }
  }, Math.ceil((totalDur + 0.15) * 1000));

  return {
    stop: () => {
      if (stopped) return;
      stopped = true;
      clearTimeout(endTimer);
      stepTimers.forEach(clearTimeout);
      void ctx.close().catch(() => {});
      onEnded?.();
    },
  };
}

/**
 * Sings/steps through the selected Maqam's exact 24-TET cent intervals across
 * the words of the current ayah, firing `onWordStep` for synced word highlighting.
 */
export function playMaqamAyahGuide(params: {
  maqamId: MaqamType;
  tonicHz?: number;
  wordCount: number;
  onWordStep?: (step: MaqamAyahWordNote) => void;
  onEnded?: () => void;
}): { stop: () => void } {
  const tonic = params.tonicHz ?? 146.83;
  const notes = getMaqamAyahWordContour(params.maqamId, params.wordCount, tonic);
  return synthesizeVocalFormantSequence(
    notes,
    tonic,
    (idx) => {
      if (notes[idx]) params.onWordStep?.(notes[idx]);
    },
    params.onEnded
  );
}

/**
 * Plays a brief 4-note Jins signature preview when clicking any of the 8 Maqam cards.
 */
export function playMaqamJinsPreview(
  maqamId: MaqamType,
  tonicHz = 146.83,
  onEnded?: () => void
): { stop: () => void } {
  const scale =
    EXTENDED_MAQAM_SCALES.find((s) => s.id === maqamId) ?? EXTENDED_MAQAM_SCALES[0];
  const jins4 = scale.degreesCents.slice(0, 4).map((cents, i) => ({
    cents,
    hz: Math.round(tonicHz * Math.pow(2, cents / 1200) * 100) / 100,
    durationSec: i === 3 ? 0.36 : 0.22,
  }));
  return synthesizeVocalFormantSequence(jins4, tonicHz, undefined, onEnded);
}

export const BISMILLAH_KEY_TEXT = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ';
export const BISMILLAH_KEY_WORDS = ['بِسْمِ', 'اللَّهِ', 'الرَّحْمَٰنِ', 'الرَّحِيمِ'] as const;

const BISMILLAH_DEGREE_MAP: Record<MaqamType, [number, number, number, number]> = {
  bayati: [0, 1, 3, 0],
  hijaz: [0, 1, 2, 0],
  rast: [0, 2, 4, 0],
  saba: [0, 2, 3, 0],
  nahawand: [0, 2, 4, 0],
  ajam: [0, 2, 4, 0],
  kurd: [0, 1, 3, 0],
  sikah: [0, 1, 4, 0],
};

function formatBismillahDegreeLabel(degIdx: number): string {
  if (degIdx === 0) return '1st Qarar';
  if (degIdx === 3 || degIdx === 4) return `${DEGREE_LABELS[degIdx]} Ghammaz`;
  return DEGREE_LABELS[degIdx] ?? `${degIdx + 1}th`;
}

/**
 * Generates a distinct 4-word 24-TET melodic contour over بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
 * for each of the 8 Maqamat, opening and resolving on 1st Qarar while highlighting each
 * Maqam's signature Jins & Ghammaz intervals on اللَّهِ and الرَّحْمَٰنِ.
 */
export function getBismillahMaqamKeyContour(
  maqamId: MaqamType,
  tonicHz = 146.83
): MaqamAyahWordNote[] {
  const scale =
    EXTENDED_MAQAM_SCALES.find((s) => s.id === maqamId) ?? EXTENDED_MAQAM_SCALES[0];
  const degreeIndices = BISMILLAH_DEGREE_MAP[maqamId] ?? [0, 2, 3, 0];
  return degreeIndices.map((degIdx, wordIndex) => {
    const cents = scale.degreesCents[degIdx] ?? 0;
    const hz = Math.round(tonicHz * Math.pow(2, cents / 1200) * 100) / 100;
    return {
      wordIndex,
      degreeIndex: degIdx,
      degreeLabel: formatBismillahDegreeLabel(degIdx),
      cents,
      hz,
      durationSec: wordIndex === 3 ? 0.78 : 0.52,
    };
  });
}

/**
 * Plays بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ in the selected Maqam's 24-TET contour,
 * firing `onWordStep` for each of the 4 words in real time.
 */
export function playBismillahMaqamKey(params: {
  maqamId: MaqamType;
  tonicHz?: number;
  onWordStep?: (step: MaqamAyahWordNote) => void;
  onEnded?: () => void;
}): { stop: () => void } {
  const tonic = params.tonicHz ?? 146.83;
  const notes = getBismillahMaqamKeyContour(params.maqamId, tonic);
  return synthesizeVocalFormantSequence(
    notes,
    tonic,
    (idx) => {
      if (notes[idx]) params.onWordStep?.(notes[idx]);
    },
    params.onEnded
  );
}
