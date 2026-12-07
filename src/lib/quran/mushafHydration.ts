import { useMemo } from 'react';
import type { MushafWord, MushafWordStatus } from './mushafLoader';
import {
  findActiveTimelineWordKey,
  type RecordedWordSpan,
} from '../audio/recitationRecorder';

export type RecitationMode = 'read' | 'recite' | 'memorize';
export type HifzHideLevel = 'show' | 'half' | 'all';

export type WordMistakeReason = 'substituted' | 'skipped' | 'tajweed';

export interface WordRecitationState {
  status?: 'ok' | 'near' | 'bad' | 'missed';
  heardText?: string;
  spokenText?: string;
  mistakeReason?: WordMistakeReason;
  tajweedHint?: string;
  locked?: boolean;
  flashUntil?: number;
}

export interface HydratedMushafWord extends MushafWord {
  recitationStatus?: MushafWordStatus;
  heardText?: string;
  spokenText?: string;
  mistakeReason?: WordMistakeReason;
  tajweedHint?: string;
  locked?: boolean;
  isFlashing?: boolean;
  isReplaying?: boolean;
}

const RULE_NAME_MAP: Record<string, string> = {
  g: 'Ghunnah',
  ghunnah: 'Ghunnah',
  m: 'Madd',
  madd: 'Madd',
  q: 'Qalqalah',
  qalqalah: 'Qalqalah',
  i: 'Ikhfa',
  ikhfa: 'Ikhfa',
  idgham: 'Idgham',
  iqlab: 'Iqlab',
  t: 'Tafkheem',
  tafkheem: 'Tafkheem',
};

export function extractTajweedHint(taggedText: string): string | undefined {
  if (!taggedText) return undefined;
  const found = new Set<string>();
  const re = /\[([a-zA-Z_]+)(?::\d+)?\[/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(taggedText)) !== null) {
    const key = match[1].toLowerCase();
    const label = RULE_NAME_MAP[key];
    if (label) found.add(label);
  }
  return found.size > 0 ? Array.from(found).join(', ') : undefined;
}

export interface HydrateWordsParams {
  wordStateMap: ReadonlyMap<string, WordRecitationState>;
  mode: RecitationMode;
  hideLevel: HifzHideLevel;
  revealedWordIds: ReadonlySet<string>;
  memorizedAyahKeys: ReadonlySet<string>;
  nowMs?: number;
  replayTimeMs?: number | null;
  wordTimeline?: readonly RecordedWordSpan[];
}

/**
 * Pure projection of immutable `MushafPageData.words` against live recitation state,
 * Hifz masking, and memorized ayahs. Never mutates the cached `words` array.
 */
export function projectHydratedMushafWords(
  words: readonly MushafWord[],
  params: HydrateWordsParams
): HydratedMushafWord[] {
  const {
    wordStateMap,
    mode,
    hideLevel,
    revealedWordIds,
    memorizedAyahKeys,
    nowMs = Date.now(),
    replayTimeMs = null,
    wordTimeline = [],
  } = params;

  const activeReplayWordKey = findActiveTimelineWordKey(wordTimeline, replayTimeMs);

  const ayahWordCounts = new Map<string, number>();
  for (const w of words) {
    ayahWordCounts.set(w.ayahKey, (ayahWordCounts.get(w.ayahKey) ?? 0) + 1);
  }

  return words.map((w) => {
    const live = wordStateMap.get(w.id);
    const ayahCount = ayahWordCounts.get(w.ayahKey) ?? 1;

    let resolvedStatus: MushafWordStatus | undefined;
    if (live?.status) {
      resolvedStatus = live.status;
    } else if (
      mode === 'memorize' &&
      !revealedWordIds.has(w.id) &&
      !memorizedAyahKeys.has(w.ayahKey)
    ) {
      if (hideLevel === 'all') {
        resolvedStatus = 'hidden';
      } else if (hideLevel === 'half' && w.wordIndex >= Math.ceil(ayahCount / 2)) {
        resolvedStatus = 'hidden';
      }
    } else if (mode === 'memorize' && memorizedAyahKeys.has(w.ayahKey)) {
      resolvedStatus = 'memorized';
    }

    const resolvedTajweedHint = live?.tajweedHint ?? extractTajweedHint(w.text);
    const isMistake = resolvedStatus === 'bad' || resolvedStatus === 'missed';
    const resolvedSpokenText = isMistake ? (live?.spokenText ?? live?.heardText) : live?.heardText;
    const resolvedMistakeReason: WordMistakeReason | undefined = isMistake
      ? (live?.mistakeReason ??
        (resolvedStatus === 'missed'
          ? 'skipped'
          : live?.tajweedHint
            ? 'tajweed'
            : 'substituted'))
      : undefined;

    const isReplaying = activeReplayWordKey !== null && activeReplayWordKey === w.id;

    return {
      ...w,
      status: isReplaying ? 'replaying' : resolvedStatus,
      recitationStatus: resolvedStatus,
      heardText: live?.heardText ?? resolvedSpokenText,
      spokenText: isMistake ? resolvedSpokenText : undefined,
      mistakeReason: resolvedMistakeReason,
      tajweedHint: resolvedTajweedHint,
      locked: live?.locked,
      isFlashing: typeof live?.flashUntil === 'number' && live.flashUntil > nowMs,
      isReplaying,
    };
  });
}

export function useHydratedMushafWords(
  words: readonly MushafWord[],
  params: HydrateWordsParams
): HydratedMushafWord[] {
  return useMemo(
    () => projectHydratedMushafWords(words, params),
    [
      words,
      params.wordStateMap,
      params.mode,
      params.hideLevel,
      params.revealedWordIds,
      params.memorizedAyahKeys,
      params.nowMs,
    ]
  );
}

/**
 * Sliding window locking: when alignment advances > 14 words ahead of the locked prefix,
 * marks the earliest `alignedCount - 8` words as `locked = true`.
 */
export function applySlidingWindowLock(
  words: readonly MushafWord[],
  wordStateMap: ReadonlyMap<string, WordRecitationState>,
  alignedCount: number
): {
  nextMap: Map<string, WordRecitationState>;
  lockedCount: number;
  activeQueueStartIdx: number;
} {
  const nextMap = new Map(wordStateMap);
  let currentLocked = 0;
  for (const w of words) {
    if (nextMap.get(w.id)?.locked) currentLocked += 1;
    else break;
  }

  if (alignedCount - currentLocked <= 14) {
    return {
      nextMap,
      lockedCount: currentLocked,
      activeQueueStartIdx: currentLocked,
    };
  }

  const targetLockCount = Math.max(currentLocked, Math.min(words.length, alignedCount - 8));
  for (let i = 0; i < targetLockCount; i += 1) {
    const w = words[i];
    const prev = nextMap.get(w.id) ?? {};
    nextMap.set(w.id, { ...prev, locked: true });
  }

  return {
    nextMap,
    lockedCount: targetLockCount,
    activeQueueStartIdx: targetLockCount,
  };
}

export interface RepeatFromWordResult {
  nextMap: Map<string, WordRecitationState>;
  nextCompletedAyahKeys: Set<string>;
  nextAyahWindowsByKey: Map<string, [number, number]>;
  remainingQueue: MushafWord[];
  transcriptCutIndex: number;
  cursorWordId: string;
  rewoundWordCount: number;
}

/**
 * Atomic session reset from `(ayahKey, wordIndex)` onward:
 * clears downstream wordStateMap entries, ayah completion flags, and [t0, t1] windows,
 * rebuilds remaining expected queue E, and advances transcriptCutIndex.
 */
export function computeRepeatFromWordState(params: {
  words: readonly MushafWord[];
  wordStateMap: ReadonlyMap<string, WordRecitationState>;
  completedAyahKeys: ReadonlySet<string>;
  ayahWindowsByKey: ReadonlyMap<string, [number, number]>;
  rawHypothesisLength: number;
  targetAyahKey: string;
  targetWordIndex: number;
  surahLock?: number;
}): RepeatFromWordResult {
  const targetIdx = params.words.findIndex(
    (w) => w.ayahKey === params.targetAyahKey && w.wordIndex === params.targetWordIndex
  );
  const startIdx = targetIdx >= 0 ? targetIdx : 0;
  const startWord = params.words[startIdx];
  const cursorWordId = startWord
    ? startWord.id
    : `${params.targetAyahKey}:${params.targetWordIndex}`;

  const nextMap = new Map(params.wordStateMap);
  const clearedAyahKeys = new Set<string>();
  let rewoundWordCount = 0;

  for (let i = startIdx; i < params.words.length; i += 1) {
    const w = params.words[i];
    if (nextMap.has(w.id)) {
      nextMap.delete(w.id);
      rewoundWordCount += 1;
    }
    clearedAyahKeys.add(w.ayahKey);
  }

  const nextCompletedAyahKeys = new Set(params.completedAyahKeys);
  const nextAyahWindowsByKey = new Map(params.ayahWindowsByKey);
  for (const ak of clearedAyahKeys) {
    nextCompletedAyahKeys.delete(ak);
    nextAyahWindowsByKey.delete(ak);
  }

  const remainingQueue = params.words
    .slice(startIdx)
    .filter((w) => (params.surahLock ? w.surahNumber === params.surahLock : true));

  return {
    nextMap,
    nextCompletedAyahKeys,
    nextAyahWindowsByKey,
    remainingQueue,
    transcriptCutIndex: params.rawHypothesisLength,
    cursorWordId,
    rewoundWordCount,
  };
}

/**
 * Smart Repeat target selection:
 * scans backwards from cursor ayah up to 2 ayahs for earliest `'bad'` word;
 * else if at word 0 with a preceding ayah, targets start of previous ayah;
 * else repeats current ayah from word 0.
 */
export function findSmartRepeatTarget(params: {
  words: readonly MushafWord[];
  wordStateMap: ReadonlyMap<string, WordRecitationState>;
  cursorAyahKey: string;
  cursorWordIndex: number;
}): { ayahKey: string; wordIndex: number } {
  const ayahOrder: string[] = [];
  for (const w of params.words) {
    if (ayahOrder[ayahOrder.length - 1] !== w.ayahKey) {
      ayahOrder.push(w.ayahKey);
    }
  }

  const curAyahPos = ayahOrder.indexOf(params.cursorAyahKey);
  if (curAyahPos === -1) {
    const first = params.words[0];
    return { ayahKey: first?.ayahKey ?? params.cursorAyahKey, wordIndex: 0 };
  }

  const lookbackStartPos = Math.max(0, curAyahPos - 2);
  const candidateAyahs = new Set(ayahOrder.slice(lookbackStartPos, curAyahPos + 1));

  for (const w of params.words) {
    if (!candidateAyahs.has(w.ayahKey)) continue;
    if (params.wordStateMap.get(w.id)?.status === 'bad') {
      return { ayahKey: w.ayahKey, wordIndex: w.wordIndex };
    }
  }

  if (params.cursorWordIndex === 0 && curAyahPos > 0) {
    return { ayahKey: ayahOrder[curAyahPos - 1], wordIndex: 0 };
  }

  return { ayahKey: params.cursorAyahKey, wordIndex: 0 };
}
