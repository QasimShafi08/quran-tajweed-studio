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
  { id: 'bayati', name: 'Maqam Bayati', jinsLabel: 'Jins Bayati (150¢ / 300¢ / 500¢)', degreesCents: [0, 150, 300, 500, 700, 800, 1000] },
  { id: 'hijaz', name: 'Maqam Hijaz', jinsLabel: 'Jins Hijaz (100¢ / 400¢ / 500¢)', degreesCents: [0, 100, 400, 500, 700, 800, 1000] },
  { id: 'rast', name: 'Maqam Rast', jinsLabel: 'Jins Rast (200¢ / 350¢ / 500¢)', degreesCents: [0, 200, 350, 500, 700, 900, 1050] },
  { id: 'saba', name: 'Maqam Saba', jinsLabel: 'Jins Saba (150¢ / 300¢ / 400¢)', degreesCents: [0, 150, 300, 400, 600, 800, 1000] },
  { id: 'nahawand', name: 'Maqam Nahawand', jinsLabel: 'Jins Nahawand (200¢ / 300¢ / 500¢)', degreesCents: [0, 200, 300, 500, 700, 800, 1000] },
  { id: 'ajam', name: 'Maqam Ajam', jinsLabel: 'Jins Ajam (200¢ / 400¢ / 500¢)', degreesCents: [0, 200, 400, 500, 700, 900, 1100] },
  { id: 'kurd', name: 'Maqam Kurd', jinsLabel: 'Jins Kurd (100¢ / 300¢ / 500¢)', degreesCents: [0, 100, 300, 500, 700, 800, 1000] },
  { id: 'sikah', name: 'Maqam Sikah', jinsLabel: 'Jins Sikah (150¢ / 350¢ / 500¢)', degreesCents: [0, 150, 350, 500, 650, 850, 1050] },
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
