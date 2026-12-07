import type { MushafWord } from '../quran/mushafLoader';
import type { WordRecitationState } from '../quran/mushafHydration';
import type { RecitationSessionScope } from '../stores/engineSettingsStore';
import type { MistakeHistoryType } from '../stores/mistakeHistoryStore';
import { alignSpokenWordsToTarget, normalizeArabicForMatching } from './quranWordAligner';

export interface ContinuousPageTarget {
  words: MushafWord[];
  ayahKeys: string[];
  scope: RecitationSessionScope;
}

export interface ContinuousRecitationDetectedMistake {
  wordId: string;
  ayahKey: string;
  surah: number;
  ayah: number;
  wordIndex: number;
  mistakeType: MistakeHistoryType;
  expectedText: string;
  heardText: string;
}

export interface ContinuousPageStepResult {
  nextWordStateMap: Map<string, WordRecitationState>;
  nextRevealedWordIds: Set<string>;
  nextCursorWordId: string | null;
  nextSkippedAyahKeys: Set<string>;
  haltedWordId: string | null;
  detectedMistakes: ContinuousRecitationDetectedMistake[];
  pageCompleted: boolean;
  lockedCount: number;
}

const TASHKEEL_RE = /[\u064B-\u0652\u0670]/g;

function extractHarakatSignature(word: string): string {
  return (word.match(TASHKEEL_RE) ?? []).join('');
}

/**
 * Builds the contiguous target word sequence for a Mushaf page according to
 * `single_ayah`, `full_page`, or `custom_range` scope.
 */
export function buildPageContinuousTarget(
  pageWords: readonly MushafWord[],
  options: {
    scope: RecitationSessionScope;
    activeAyahKey?: string | null;
    customRange?: { fromAyah: number; toAyah: number } | null;
  }
): ContinuousPageTarget {
  if (pageWords.length === 0) {
    return { words: [], ayahKeys: [], scope: options.scope };
  }

  let filtered: MushafWord[];
  if (options.scope === 'single_ayah') {
    const targetKey = options.activeAyahKey || pageWords[0].ayahKey;
    filtered = pageWords.filter((w) => w.ayahKey === targetKey);
  } else if (options.scope === 'custom_range' && options.customRange) {
    const lo = Math.min(options.customRange.fromAyah, options.customRange.toAyah);
    const hi = Math.max(options.customRange.fromAyah, options.customRange.toAyah);
    filtered = pageWords.filter((w) => w.ayahNumber >= lo && w.ayahNumber <= hi);
  } else {
    filtered = [...pageWords];
  }

  const ayahKeys = Array.from(new Set(filtered.map((w) => w.ayahKey)));
  return {
    words: filtered,
    ayahKeys,
    scope: options.scope,
  };
}

/**
 * Pure continuous multi-ayah/full-page recitation stepper:
 * - Advances seamlessly across ayah boundaries on the active target list
 * - Reveals hidden words progressively as live ASR locks each word
 * - Detects omitted, substituted, added, skipped-ayah, and optional Tashkeel slips
 * - Supports both `haltOnMistake` (hold cursor until self-corrected) and
 *   non-halting (`continue & log`) modes
 */
export function stepContinuousPageRecitation(params: {
  targetWords: readonly MushafWord[];
  spokenTranscript: string;
  currentWordStateMap: ReadonlyMap<string, WordRecitationState>;
  currentRevealedWordIds: ReadonlySet<string>;
  currentCursorWordId: string | null;
  haltOnMistake: boolean;
  tashkeelStrict: boolean;
  nowMs?: number;
}): ContinuousPageStepResult {
  const {
    targetWords,
    spokenTranscript,
    currentWordStateMap,
    currentRevealedWordIds,
    currentCursorWordId,
    haltOnMistake,
    tashkeelStrict,
    nowMs = Date.now(),
  } = params;

  const nextWordStateMap = new Map(currentWordStateMap);
  const nextRevealedWordIds = new Set(currentRevealedWordIds);
  const nextSkippedAyahKeys = new Set<string>();
  const detectedMistakes: ContinuousRecitationDetectedMistake[] = [];

  if (targetWords.length === 0 || !spokenTranscript.trim()) {
    return {
      nextWordStateMap,
      nextRevealedWordIds,
      nextCursorWordId: currentCursorWordId ?? targetWords[0]?.id ?? null,
      nextSkippedAyahKeys,
      haltedWordId: null,
      detectedMistakes,
      pageCompleted: false,
      lockedCount: 0,
    };
  }

  const expectedStrings = targetWords.map((w) => w.plainText || w.text);
  const alignment = alignSpokenWordsToTarget(spokenTranscript, expectedStrings);

  const subByIdx = new Map(alignment.substitutions.map((s) => [s.expectedIndex, s]));
  const delSet = new Set(alignment.skippedIndices);
  const matchedSet = new Set(alignment.matchedIndices);
  const spokenTokens = spokenTranscript.trim().split(/\s+/).filter(Boolean);

  let highestMatchedIdx = -1;
  for (const idx of alignment.matchedIndices) {
    if (idx > highestMatchedIdx) highestMatchedIdx = idx;
  }
  for (const sub of alignment.substitutions) {
    if (sub.expectedIndex > highestMatchedIdx) highestMatchedIdx = sub.expectedIndex;
  }

  let haltedWordId: string | null = null;
  const maxScanIdx = Math.min(targetWords.length - 1, Math.max(0, highestMatchedIdx));

  for (let i = 0; i <= maxScanIdx; i += 1) {
    const w = targetWords[i];
    const sub = subByIdx.get(i);

    if (matchedSet.has(i)) {
      // Optional Tashkeel / Harakaat check when spoken token has diacritics
      const spokenTok = spokenTokens[i] ?? '';
      const hasSpokenHarakat = TASHKEEL_RE.test(spokenTok);
      TASHKEEL_RE.lastIndex = 0;
      const expHarakat = extractHarakatSignature(w.text);
      const spkHarakat = extractHarakatSignature(spokenTok);
      const tashkeelMismatch =
        tashkeelStrict &&
        hasSpokenHarakat &&
        expHarakat.length > 0 &&
        expHarakat !== spkHarakat &&
        normalizeArabicForMatching(w.text) === normalizeArabicForMatching(spokenTok);

      if (tashkeelMismatch) {
        nextWordStateMap.set(w.id, {
          status: 'bad',
          spokenText: spokenTok,
          heardText: spokenTok,
          mistakeReason: 'substituted',
          locked: !haltOnMistake,
          flashUntil: nowMs + 1800,
        });
        nextRevealedWordIds.add(w.id);
        detectedMistakes.push({
          wordId: w.id,
          ayahKey: w.ayahKey,
          surah: w.surahNumber,
          ayah: w.ayahNumber,
          wordIndex: w.wordIndex,
          mistakeType: 'tashkeel',
          expectedText: w.text,
          heardText: spokenTok,
        });
        if (haltOnMistake && !haltedWordId) {
          haltedWordId = w.id;
          break;
        }
      } else {
        nextWordStateMap.set(w.id, {
          status: 'ok',
          locked: true,
        });
        nextRevealedWordIds.add(w.id);
      }
      continue;
    }

    if (sub) {
      nextWordStateMap.set(w.id, {
        status: 'bad',
        spokenText: sub.spokenWord,
        heardText: sub.spokenWord,
        mistakeReason: 'substituted',
        locked: !haltOnMistake,
        flashUntil: nowMs + 1800,
      });
      nextRevealedWordIds.add(w.id);
      detectedMistakes.push({
        wordId: w.id,
        ayahKey: w.ayahKey,
        surah: w.surahNumber,
        ayah: w.ayahNumber,
        wordIndex: w.wordIndex,
        mistakeType: 'substituted',
        expectedText: w.plainText || w.text,
        heardText: sub.spokenWord,
      });
      if (haltOnMistake && !haltedWordId) {
        haltedWordId = w.id;
        break;
      }
      continue;
    }

    if (delSet.has(i) && i < highestMatchedIdx) {
      nextWordStateMap.set(w.id, {
        status: 'missed',
        mistakeReason: 'skipped',
        locked: !haltOnMistake,
        flashUntil: nowMs + 1800,
      });
      nextRevealedWordIds.add(w.id);
      detectedMistakes.push({
        wordId: w.id,
        ayahKey: w.ayahKey,
        surah: w.surahNumber,
        ayah: w.ayahNumber,
        wordIndex: w.wordIndex,
        mistakeType: 'omitted',
        expectedText: w.plainText || w.text,
        heardText: 'Skipped',
      });
      if (haltOnMistake && !haltedWordId) {
        haltedWordId = w.id;
        break;
      }
    }
  }

  // Detect any ayah where every word before `highestMatchedIdx` was skipped
  const wordsByAyah = new Map<string, MushafWord[]>();
  for (const w of targetWords) {
    const arr = wordsByAyah.get(w.ayahKey) ?? [];
    arr.push(w);
    wordsByAyah.set(w.ayahKey, arr);
  }
  for (const [ayahKey, wordsInAyah] of wordsByAyah.entries()) {
    if (
      wordsInAyah.length > 0 &&
      wordsInAyah.every((w) => nextWordStateMap.get(w.id)?.status === 'missed')
    ) {
      nextSkippedAyahKeys.add(ayahKey);
    }
  }

  // Extra inserted words
  if (alignment.extraSpokenWords.length > 0 && highestMatchedIdx >= 0) {
    const anchor = targetWords[Math.min(targetWords.length - 1, highestMatchedIdx)];
    for (const spokenWord of alignment.extraSpokenWords) {
      detectedMistakes.push({
        wordId: anchor.id,
        ayahKey: anchor.ayahKey,
        surah: anchor.surahNumber,
        ayah: anchor.ayahNumber,
        wordIndex: anchor.wordIndex,
        mistakeType: 'added',
        expectedText: anchor.plainText || anchor.text,
        heardText: spokenWord,
      });
    }
  }

  let lockedCount = 0;
  for (const w of targetWords) {
    if (nextWordStateMap.get(w.id)?.locked) lockedCount += 1;
  }

  const nextCursorWordId =
    haltedWordId ??
    targetWords[Math.min(targetWords.length - 1, Math.max(0, highestMatchedIdx + 1))]?.id ??
    currentCursorWordId;

  const finalWord = targetWords[targetWords.length - 1];
  const pageCompleted =
    !haltedWordId &&
    Boolean(finalWord && nextWordStateMap.get(finalWord.id)?.locked && highestMatchedIdx >= targetWords.length - 1);

  return {
    nextWordStateMap,
    nextRevealedWordIds,
    nextCursorWordId,
    nextSkippedAyahKeys,
    haltedWordId,
    detectedMistakes,
    pageCompleted,
    lockedCount,
  };
}
