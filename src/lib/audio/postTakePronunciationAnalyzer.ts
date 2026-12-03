// ============================================================================
// lib/audio/postTakePronunciationAnalyzer.ts
// Post-Take Deep Pronunciation & Harakah Vowel Check (0ms Live-Tracking Lag)
// Runs ONLY after the user presses Stop on the captured 16 kHz PCM buffer
// paired with Tilawa word-level timeMs spans and Uthmani Tashkeel.
// ============================================================================

import { extractLPCFormantsFromPCM, type FormantFrame } from './pitchEngine';
import { normalizeArabicForMatching } from './quranWordAligner';
import {
  detectAcousticMakhrajSlip,
  findCharIndexInArabicWord,
  type FrameTelemetry,
  type MakhrajSubstitutionRule,
} from '../tajweedRules';

export type HarakahType = 'fathah' | 'kasrah' | 'dammah' | 'sukun' | 'shaddah' | 'tanwin' | 'madd';

export type PronunciationWordStatus =
  | 'clean'
  | 'harakah_drift'
  | 'shaddah_short'
  | 'makhraj_soft';

export interface WordFormantProfile {
  f1Hz: number | null;
  f2Hz: number | null;
  f2DriftHz?: number | null;
  shaddahDurationMs?: number | null;
  epentheticSukunBounce?: boolean;
}

export interface PostTakeWordPronunciationFinding {
  wordIndex: number;
  arabicWord: string;
  status: PronunciationWordStatus;
  expectedFeature: string;
  detectedFeature: string;
  tip: string;
  summaryLabel: string;
  f1Hz: number | null;
  f2Hz: number | null;
  shaddahDurationMs: number | null;
  isImalahException: boolean;
  makhrajSlip?: {
    expectedChar: string;
    inferredHeardChar: string;
    charIndex: number;
    rule: MakhrajSubstitutionRule;
  } | null;
}

export interface PostTakePronunciationReport {
  surahNumber: number;
  ayahNumber: number;
  analyzedWordsCount: number;
  cleanWordsCount: number;
  flaggedWords: PostTakeWordPronunciationFinding[];
  allWords: PostTakeWordPronunciationFinding[];
  speakerBaseline: { f1MeanHz: number; f2MeanHz: number };
}

export interface AnalyzePostTakePronunciationParams {
  pcm16k?: Float32Array;
  sampleRate?: number;
  expectedWords: string[];
  surahNumber: number;
  ayahNumber: number;
  wordTimeSpansMs?: Record<number, { startMs: number; endMs: number }>;
  syntheticWordFormants?: Record<number, WordFormantProfile>;
  telemetryByWord?: Record<number, Partial<FrameTelemetry>>;
  tajweedFormerFlagsByWord?: Record<
    number,
    { wordFlagged?: boolean; qalqalahFlagged?: boolean; maddFlagged?: boolean; reasons?: string[] }
  >;
}

const FATHAH = '\u064E';
const DAMMAH = '\u064F';
const KASRAH = '\u0650';
const SHADDAH = '\u0651';
const SUKOON = '\u0652';
const UTHMANI_SUKOON = '\u06E1';
const FATHATAN = '\u064B';
const DAMMATAN = '\u064C';
const KASRATAN = '\u064D';
const QALQALAH_LETTERS = new Set(['ق', 'ط', 'ب', 'ج', 'د']);

export function isHafsImalahException(
  surahNumber: number,
  ayahNumber: number,
  arabicWord: string
): boolean {
  if (surahNumber === 11 && ayahNumber === 41) {
    const norm = normalizeArabicForMatching(arabicWord);
    if (norm.includes('مجريها') || arabicWord.includes('\u06EA')) {
      return true;
    }
  }
  return false;
}

function detectWordHarakahTargets(word: string): {
  hasFathah: boolean;
  hasKasrah: boolean;
  hasDammah: boolean;
  hasShaddah: boolean;
  hasTanwin: boolean;
  hasNonQalqalahSukun: boolean;
  hasMadd: boolean;
  primaryVowel: 'dammah' | 'kasrah' | 'fathah' | null;
} {
  const hasFathah = word.includes(FATHAH);
  const hasKasrah = word.includes(KASRAH);
  const hasDammah = word.includes(DAMMAH);
  const hasShaddah = word.includes(SHADDAH);
  const hasTanwin = word.includes(FATHATAN) || word.includes(DAMMATAN) || word.includes(KASRATAN);
  const hasMadd = /[\u064E][\u0627\u0670]|[\u064F]\u0648|[\u0650]\u064A|\u0653/.test(word);

  let hasNonQalqalahSukun = false;
  for (let i = 1; i < word.length; i++) {
    if (word[i] === SUKOON || word[i] === UTHMANI_SUKOON) {
      const prev = word[i - 1];
      if (!QALQALAH_LETTERS.has(prev)) {
        hasNonQalqalahSukun = true;
        break;
      }
    }
  }

  // Prioritize rounded/front vowels when checking posture if present
  const primaryVowel: 'dammah' | 'kasrah' | 'fathah' | null = hasDammah
    ? 'dammah'
    : hasKasrah
    ? 'kasrah'
    : hasFathah
    ? 'fathah'
    : null;

  return {
    hasFathah,
    hasKasrah,
    hasDammah,
    hasShaddah,
    hasTanwin,
    hasNonQalqalahSukun,
    hasMadd,
    primaryVowel,
  };
}

function estimateWordPcmMetrics(
  slice: Float32Array,
  sampleRate: number,
  hasShaddah: boolean,
  hasNonQalqalahSukun: boolean
): WordFormantProfile {
  if (slice.length < 320) {
    return { f1Hz: null, f2Hz: null, shaddahDurationMs: null };
  }

  const lpc = extractLPCFormantsFromPCM(slice, sampleRate);
  const validFrames = lpc.frames.filter(
    (f): f is FormantFrame & { f1Hz: number; f2Hz: number } =>
      f.f1Hz !== null && f.f2Hz !== null
  );
  const f2DriftHz =
    validFrames.length >= 3
      ? Math.round(
          Math.max(...validFrames.map((f) => f.f2Hz)) -
            Math.min(...validFrames.map((f) => f.f2Hz))
        )
      : null;

  // Measure consonant closure / low-energy gemination hold for Shaddah (10ms hops)
  let shaddahDurationMs: number | null = null;
  let epentheticSukunBounce = false;
  const hop = Math.max(1, Math.round(sampleRate * 0.01));
  const energies: number[] = [];
  for (let i = 0; i + hop <= slice.length; i += hop) {
    let sumSq = 0;
    for (let j = 0; j < hop; j++) {
      const s = slice[i + j];
      sumSq += s * s;
    }
    energies.push(Math.sqrt(sumSq / hop));
  }

  if (energies.length >= 6) {
    const sorted = [...energies].sort((a, b) => a - b);
    const peak = sorted[sorted.length - 1] || 0.01;
    const closureThresh = peak * 0.25;
    let maxRun = 0;
    let curRun = 0;
    for (let i = 1; i < energies.length - 1; i++) {
      if (energies[i] <= closureThresh) {
        curRun += 1;
        if (curRun > maxRun) maxRun = curRun;
      } else {
        curRun = 0;
      }
    }
    if (hasShaddah) {
      shaddahDurationMs = maxRun * 10;
    }
    if (hasNonQalqalahSukun && energies.length >= 8) {
      // Detect sharp post-closure rebound spike on non-Qalqalah sukun
      for (let i = 2; i < energies.length - 2; i++) {
        if (
          energies[i - 1] <= closureThresh &&
          energies[i] > peak * 0.55 &&
          energies[i + 1] < energies[i] * 0.5
        ) {
          epentheticSukunBounce = true;
          break;
        }
      }
    }
  }

  return {
    f1Hz: lpc.f1MeanHz,
    f2Hz: lpc.f2MeanHz,
    f2DriftHz,
    shaddahDurationMs,
    epentheticSukunBounce,
  };
}

export function classifyWordHarakahAndArticulation(params: {
  wordIndex: number;
  arabicWord: string;
  surahNumber: number;
  ayahNumber: number;
  formants: WordFormantProfile;
  speakerBaseline: { f1MeanHz: number; f2MeanHz: number };
  telemetry?: Partial<FrameTelemetry>;
  tajweedFormerFlags?: {
    wordFlagged?: boolean;
    qalqalahFlagged?: boolean;
    maddFlagged?: boolean;
    reasons?: string[];
  };
}): PostTakeWordPronunciationFinding {
  const {
    wordIndex,
    arabicWord,
    surahNumber,
    ayahNumber,
    formants,
    speakerBaseline,
    telemetry,
    tajweedFormerFlags,
  } = params;

  const targets = detectWordHarakahTargets(arabicWord);
  const isImalahEx = isHafsImalahException(surahNumber, ayahNumber, arabicWord);
  const issues: string[] = [];
  let status: PronunciationWordStatus = 'clean';
  let expectedFeature = 'Clear Harakah & Makhraj';
  let detectedFeature = 'On target';
  let tip = 'Vowel posture and consonant timing are balanced.';

  const f1 = formants.f1Hz;
  const f2 = formants.f2Hz;
  const f1Norm = f1 !== null ? f1 / Math.max(250, speakerBaseline.f1MeanHz) : null;
  const f2Norm = f2 !== null ? f2 / Math.max(800, speakerBaseline.f2MeanHz) : null;

  // 1. Shaddah gemination duration threshold (1.6x-2.2x ~75ms -> >=120ms)
  if (
    targets.hasShaddah &&
    formants.shaddahDurationMs !== null &&
    formants.shaddahDurationMs !== undefined &&
    formants.shaddahDurationMs < 120
  ) {
    status = 'shaddah_short';
    expectedFeature = 'Shaddah gemination (≥130ms)';
    detectedFeature = `Shaddah hold ${Math.round(formants.shaddahDurationMs)}ms`;
    issues.push(`Shaddah hold ${Math.round(formants.shaddahDurationMs)}ms (target ≥130ms)`);
    tip = 'Hold the doubled consonant slightly longer before releasing into the vowel.';
  }

  // 2. Harakah F1/F2 vowel posture classification
  if (f1 !== null && f2 !== null && f1Norm !== null && f2Norm !== null) {
    if (targets.primaryVowel === 'dammah' && (f2 > 1280 || f2Norm > 0.92)) {
      if (status === 'clean') status = 'harakah_drift';
      expectedFeature = 'Ḍammah rounded posture (low F2 ≤1150 Hz)';
      detectedFeature = `Unrounded F2=${Math.round(f2)} Hz`;
      issues.push('Ḍammah lip-rounding weak');
      tip = 'Round both lips forward firmly so F2 drops for a clean Ḍammah (ـُ).';
    } else if (targets.primaryVowel === 'kasrah' && (f2 < 1550 || f1 > 540)) {
      if (status === 'clean') status = 'harakah_drift';
      expectedFeature = 'Kasrah front posture (low F1, high F2 ≥1750 Hz)';
      detectedFeature = `Centralized F1=${Math.round(f1)} Hz, F2=${Math.round(f2)} Hz`;
      issues.push('Kasrah muffled / centralized');
      tip = 'Raise the middle of the tongue cleanly without dropping the jaw for Kasrah (ـِ).';
    } else if (
      targets.primaryVowel === 'fathah' &&
      !isImalahEx &&
      f1 < 430 &&
      f2 > 1850
    ) {
      if (status === 'clean') status = 'harakah_drift';
      expectedFeature = 'Open Fatḥah (F1 high, mid F2)';
      detectedFeature = `Imālah-like drift F1=${Math.round(f1)} Hz, F2=${Math.round(f2)} Hz`;
      issues.push('Fatḥah drifting toward Imālah');
      tip = 'Open the jaw vertically for a pure Fatḥah (ـَ) rather than fronting the vowel.';
    }
  }

  // 3. Sukun epenthetic bounce check
  if (targets.hasNonQalqalahSukun && formants.epentheticSukunBounce) {
    if (status === 'clean') status = 'makhraj_soft';
    issues.push('Epenthetic bounce on non-Qalqalah Sukūn');
    tip = 'Rest cleanly on the Sukūn without adding an extra vowel bounce.';
  }

  // 4. Madd vowel stability & TajweedFormer V4 cross-reference
  if (targets.hasMadd && formants.f2DriftHz && formants.f2DriftHz > 420) {
    if (status === 'clean') status = 'harakah_drift';
    issues.push(`Madd formant drift (${formants.f2DriftHz} Hz)`);
    tip = 'Keep tongue and lip posture steady throughout the Madd hold.';
  }

  if (tajweedFormerFlags?.qalqalahFlagged || telemetry?.ghunnahAssessment === 'needs_nasal' || telemetry?.tafkheemAssessment === 'too_light') {
    if (status === 'clean') status = 'makhraj_soft';
    if (tajweedFormerFlags?.qalqalahFlagged) issues.push('Weak Qalqalah burst');
    if (telemetry?.ghunnahAssessment === 'needs_nasal') issues.push('Short Ghunnah nasal hold');
    if (telemetry?.tafkheemAssessment === 'too_light') issues.push('Flat Tafkheem cavity depth');
  }

  const summaryLabel =
    issues.length > 0
      ? `Word ${wordIndex + 1} (${arabicWord}): ${issues.join(' · ')}`
      : `Word ${wordIndex + 1} (${arabicWord}): Clean`;

  return {
    wordIndex,
    arabicWord,
    status,
    expectedFeature,
    detectedFeature,
    tip,
    summaryLabel,
    f1Hz: f1 !== null ? Math.round(f1) : null,
    f2Hz: f2 !== null ? Math.round(f2) : null,
    shaddahDurationMs:
      formants.shaddahDurationMs !== null && formants.shaddahDurationMs !== undefined
        ? Math.round(formants.shaddahDurationMs)
        : null,
    isImalahException: isImalahEx,
  };
}

/**
 * Post-take analyzer executed strictly after recording stops.
 * Combines 16 kHz PCM formant/envelope windows (from Tilawa word timeMs spans)
 * with TajweedFormer V4 acoustic flags.
 */
export function analyzePostTakePronunciation(
  params: AnalyzePostTakePronunciationParams
): PostTakePronunciationReport {
  const {
    pcm16k,
    sampleRate = 16000,
    expectedWords,
    surahNumber,
    ayahNumber,
    wordTimeSpansMs,
    syntheticWordFormants,
    telemetryByWord,
    tajweedFormerFlagsByWord,
  } = params;

  const wordProfiles: Record<number, WordFormantProfile> = {};
  const totalDurationMs = pcm16k ? (pcm16k.length / sampleRate) * 1000 : 0;

  for (let wi = 0; wi < expectedWords.length; wi++) {
    if (syntheticWordFormants?.[wi]) {
      wordProfiles[wi] = syntheticWordFormants[wi];
      continue;
    }
    if (pcm16k && pcm16k.length > 0) {
      const span = wordTimeSpansMs?.[wi] ?? {
        startMs: (wi / Math.max(1, expectedWords.length)) * totalDurationMs,
        endMs: ((wi + 1) / Math.max(1, expectedWords.length)) * totalDurationMs,
      };
      const startSample = Math.max(0, Math.floor((span.startMs / 1000) * sampleRate));
      const endSample = Math.min(
        pcm16k.length,
        Math.max(startSample + 320, Math.ceil((span.endMs / 1000) * sampleRate))
      );
      const targets = detectWordHarakahTargets(expectedWords[wi] ?? '');
      wordProfiles[wi] = estimateWordPcmMetrics(
        pcm16k.subarray(startSample, endSample),
        sampleRate,
        targets.hasShaddah,
        targets.hasNonQalqalahSukun
      );
    } else {
      wordProfiles[wi] = { f1Hz: null, f2Hz: null, shaddahDurationMs: null };
    }
  }

  // Compute speaker vocal-tract baseline across all measured words
  const f1Vals = Object.values(wordProfiles)
    .map((p) => p.f1Hz)
    .filter((v): v is number => v !== null);
  const f2Vals = Object.values(wordProfiles)
    .map((p) => p.f2Hz)
    .filter((v): v is number => v !== null);
  const speakerBaseline = {
    f1MeanHz: f1Vals.length > 0 ? f1Vals.reduce((a, b) => a + b, 0) / f1Vals.length : 520,
    f2MeanHz: f2Vals.length > 0 ? f2Vals.reduce((a, b) => a + b, 0) / f2Vals.length : 1550,
  };

  const allWords: PostTakeWordPronunciationFinding[] = expectedWords.map((arabicWord, wi) => {
    const base = classifyWordHarakahAndArticulation({
      wordIndex: wi,
      arabicWord,
      surahNumber,
      ayahNumber,
      formants: wordProfiles[wi],
      speakerBaseline,
      telemetry: telemetryByWord?.[wi],
      tajweedFormerFlags: tajweedFormerFlagsByWord?.[wi],
    });
    const acousticSlip = detectAcousticMakhrajSlip(arabicWord, wordProfiles[wi]);
    if (acousticSlip) {
      const charIndex = findCharIndexInArabicWord(arabicWord, acousticSlip.expectedChar);
      return {
        ...base,
        status: base.status === 'clean' ? 'makhraj_soft' : base.status,
        tip: base.status === 'clean' ? acousticSlip.rule.tip : base.tip,
        summaryLabel: base.status === 'clean' ? 'Makhraj Slip' : base.summaryLabel,
        makhrajSlip: {
          expectedChar: acousticSlip.expectedChar,
          inferredHeardChar: acousticSlip.inferredHeardChar,
          charIndex,
          rule: acousticSlip.rule,
        },
      };
    }
    return base;
  });

  const flaggedWords = allWords.filter((w) => w.status !== 'clean');

  return {
    surahNumber,
    ayahNumber,
    analyzedWordsCount: allWords.length,
    cleanWordsCount: allWords.length - flaggedWords.length,
    flaggedWords,
    allWords,
    speakerBaseline: {
      f1MeanHz: Math.round(speakerBaseline.f1MeanHz),
      f2MeanHz: Math.round(speakerBaseline.f2MeanHz),
    },
  };
}
