export const ARABIC_FONT_SCALE_STORAGE_KEY = 'qts_arabic_font_scale';

export type ArabicFontScale = 0 | 1 | 2 | 3;

const FONT_SCALE_CLASSES: Record<ArabicFontScale, string> = {
  0: 'text-2xl sm:text-3xl',
  1: 'text-3xl sm:text-4xl',
  2: 'text-4xl sm:text-5xl',
  3: 'text-5xl sm:text-6xl',
};

export function clampArabicFontScale(value: number): ArabicFontScale {
  if (!Number.isFinite(value)) return 1;
  const rounded = Math.round(value);
  if (rounded <= 0) return 0;
  if (rounded >= 3) return 3;
  return rounded as ArabicFontScale;
}

export function stepArabicFontScale(
  current: ArabicFontScale,
  delta: -1 | 1
): ArabicFontScale {
  return clampArabicFontScale(current + delta);
}

export function getArabicFontSizeClass(scale: ArabicFontScale): string {
  return FONT_SCALE_CLASSES[clampArabicFontScale(scale)];
}

export function loadArabicFontScale(): ArabicFontScale {
  if (typeof window === 'undefined') return 1;
  try {
    const raw = window.localStorage.getItem(ARABIC_FONT_SCALE_STORAGE_KEY);
    if (raw === null) return 1;
    return clampArabicFontScale(Number(raw));
  } catch {
    return 1;
  }
}

export function saveArabicFontScale(scale: ArabicFontScale): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ARABIC_FONT_SCALE_STORAGE_KEY, String(clampArabicFontScale(scale)));
  } catch {
    // ignore storage errors
  }
}

export function computeFrameRms(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const v = samples[i];
    sumSq += v * v;
  }
  return Math.sqrt(sumSq / samples.length);
}

export interface AdaptiveSilenceGateResult {
  isSpeech: boolean;
  nextNoiseFloor: number;
  normalizedLevel: number;
}

/**
 * Adaptive RMS silence/noise gate so quiet room hum or breathing pauses
 * do not trigger false Tajweed warnings before the reciter speaks.
 */
export function evaluateAdaptiveSilenceGate(
  rms: number,
  noiseFloor: number,
  minAbsoluteThreshold = 0.012
): AdaptiveSilenceGateResult {
  const safeRms = Number.isFinite(rms) && rms > 0 ? rms : 0;
  const safeFloor = Number.isFinite(noiseFloor) && noiseFloor > 0 ? noiseFloor : 0.003;
  const dynamicThreshold = Math.max(minAbsoluteThreshold, safeFloor * 2.4);
  const isSpeech = safeRms >= dynamicThreshold;

  // Slowly adapt noise floor only during quiet frames
  const nextNoiseFloor = isSpeech
    ? safeFloor
    : safeFloor * 0.85 + Math.min(safeRms, minAbsoluteThreshold) * 0.15;

  const normalizedLevel = Math.max(0, Math.min(1, safeRms / 0.12));
  return { isSpeech, nextNoiseFloor, normalizedLevel };
}

/**
 * Non-blocking Ayah progression: always allows advancing to the next Ayah
 * regardless of score or accent/mic artifacts.
 */
export function advanceToNextAyahRange(
  fromAyah: number,
  toAyah: number,
  totalAyahs: number
): { fromAyah: number; toAyah: number } {
  const span = Math.max(0, toAyah - fromAyah);
  const nextFrom = Math.min(totalAyahs, Math.max(1, fromAyah + 1));
  const nextTo = Math.min(totalAyahs, Math.max(nextFrom, nextFrom + span));
  return { fromAyah: nextFrom, toAyah: nextTo };
}

export function shouldAutoAdvanceAyah(params: {
  autoAdvance: boolean;
  isReciting: boolean;
  activeWordIndex0: number | null;
  lastWordGlobalIdx: number | null;
  alreadyScheduled: boolean;
}): boolean {
  if (!params.autoAdvance || !params.isReciting || params.alreadyScheduled) {
    return false;
  }
  if (params.activeWordIndex0 === null || params.lastWordGlobalIdx === null) {
    return false;
  }
  return params.activeWordIndex0 >= params.lastWordGlobalIdx;
}

/**
 * Lightweight, zero-latency Tajweed color accent for Simple Mode words
 * (Ghunnah = emerald, Qalqalah = sky, Madd = amber/rose).
 */
export function getSimpleWordTajweedColorClass(word: string, enabled: boolean): string {
  if (!enabled) return '';
  // Ghunnah: Noon or Meem with Shaddah
  if (/[نم]\u0651/.test(word)) {
    return 'text-[#15803D] dark:text-[#4ADE80]';
  }
  // Qalqalah: Qaf/Ta/Ba/Jim/Dal with Sukun
  if (/[قطبجد]\u0652/.test(word)) {
    return 'text-[#0369A1] dark:text-[#38BDF8]';
  }
  // Madd: Maddah sign or Alif/Waw/Ya with dagger alif / maddah
  if (/[\u0653\u0670\u0622]/.test(word)) {
    return 'text-[#B45309] dark:text-[#FBBF24]';
  }
  return '';
}
