export type UiMode = 'simple' | 'studio';

export const UI_MODE_STORAGE_KEY = 'qts_ui_mode';

/**
 * Resolves initial UI mode from URL query (?mode=studio|simple) or localStorage,
 * defaulting to 'simple' for first-time visitors.
 */
export function resolveInitialUiMode(
  urlMode?: string | null,
  storedMode?: string | null
): UiMode {
  if (urlMode === 'studio' || urlMode === 'simple') {
    return urlMode;
  }
  if (storedMode === 'studio' || storedMode === 'simple') {
    return storedMode;
  }
  return 'simple';
}

export interface PlainEnglishCoachingTip {
  headline: string;
  detail: string;
  category: 'tajweed' | 'pronunciation' | 'word';
}

/**
 * Translates technical Tajweed / phoneme / ASR findings into short,
 * encouraging, plain-English tips for Simple Mode beginners.
 */
export function translateTechnicalTipToPlainEnglish(input: {
  errorClass?: string | null;
  ruleFamily?: string | null;
  expectedWord?: string | null;
  observedWord?: string | null;
  makhrajTip?: string | null;
}): PlainEnglishCoachingTip {
  const family = (input.ruleFamily ?? '').toLowerCase();
  const errClass = (input.errorClass ?? '').toLowerCase();

  if (family.includes('ghunnah') || family.includes('noon') || family.includes('meem')) {
    return {
      headline: "Hold the nasal 'n' sound (Ghunnah) for 2 counts",
      detail: 'Let the resonance hum gently through your nose before moving to the next letter.',
      category: 'tajweed',
    };
  }

  if (family.includes('madd')) {
    return {
      headline: 'Stretch this long vowel smoothly (2–6 counts)',
      detail: 'Keep your breath steady so the elongated vowel does not cut off early.',
      category: 'tajweed',
    };
  }

  if (family.includes('qalqalah')) {
    return {
      headline: 'Give this resting letter a crisp echoing bounce',
      detail: 'Release the consonant cleanly without adding a full extra vowel.',
      category: 'tajweed',
    };
  }

  if (family.includes('tafkheem') || family.includes('makhraj') || input.makhrajTip) {
    return {
      headline: input.expectedWord
        ? `Pronounce ${input.expectedWord} deeper and fuller`
        : "Pronounce the heavy letter deeper from the throat",
      detail:
        input.makhrajTip ||
        'Raise the back of your tongue slightly to give the letter full resonance.',
      category: 'pronunciation',
    };
  }

  if (errClass === 'omitted_word') {
    return {
      headline: input.expectedWord
        ? `Missed word: ${input.expectedWord}`
        : 'It sounds like a word was skipped',
      detail: 'Take a breath and recite that word clearly before continuing.',
      category: 'word',
    };
  }

  if (errClass === 'added_word') {
    return {
      headline: 'An extra word was heard here',
      detail: 'Follow the highlighted word in the Mushaf and keep a steady pace.',
      category: 'word',
    };
  }

  return {
    headline: input.expectedWord
      ? `Double-check ${input.expectedWord}`
      : 'Take another look at this word',
    detail: 'Listen to the Qari example once, then repeat it slowly.',
    category: 'word',
  };
}
