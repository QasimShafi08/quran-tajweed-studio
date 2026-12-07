export interface WordBlurStateInput {
  wordIndex: number;
  hideWords: boolean;
  unlockedWordIndices: Iterable<number>;
  activeWordIndex0: number | null;
  peekedWordIndex: number | null;
}

/**
 * Determines whether an Arabic word at `wordIndex` should currently be blurred
 * in Simple Mode's "Hide Words" memorization mode.
 */
export function isSimpleWordBlurred({
  wordIndex,
  hideWords,
  unlockedWordIndices,
  activeWordIndex0,
  peekedWordIndex,
}: WordBlurStateInput): boolean {
  if (!hideWords) {
    return false;
  }

  if (peekedWordIndex !== null && peekedWordIndex === wordIndex) {
    return false;
  }

  if (activeWordIndex0 !== null && wordIndex <= activeWordIndex0) {
    return false;
  }

  for (const idx of unlockedWordIndices) {
    if (idx === wordIndex) {
      return false;
    }
  }

  return true;
}

/**
 * Returns the Tailwind blur classes for a word in Simple Mode.
 */
export function getSimpleWordBlurClass(blurred: boolean): string {
  return blurred
    ? 'blur-[7px] select-none transition-all duration-200 cursor-pointer'
    : 'blur-0 transition-all duration-200';
}
