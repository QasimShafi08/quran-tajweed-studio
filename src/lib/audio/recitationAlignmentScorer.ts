import {
  findCharIndexInArabicWord,
  lookupMakhrajSubstitutionTip,
  stripOpeningBasmalahFromAyah,
} from '../tajweedRules';
import { getEngineSettingsSnapshot } from '../stores/engineSettingsStore';
import {
  alignSpokenWordsToTarget,
  normalizeArabicForMatching,
  stepDualModeQuranAligner,
  type DualModeAlignerState,
  type QuranWordAlignmentResult,
} from './quranWordAligner';

export interface LahnJaliLetterDiff {
  expectedIndex: number;
  expectedWord: string;
  spokenWord: string;
  expectedChar: string;
  spokenChar: string;
  charIndexInWord?: number;
  category?: 'letter_makhraj';
  badge?: 'LETTER SWAP' | 'MAKHRAJ SLIP';
  makhrajTip?: string;
}

export interface AlignmentStatusSummary {
  status: 'matched' | 'partial' | 'unverified';
  accuracyPct: number | null;
  matchedWords: number;
  totalWords: number;
  hasLahnJali: boolean;
  confidence: number;
}

export type TilawaTrackerMode = 'acquiring' | 'locked' | 'ambiguous' | 'lost';
export type TilawaCheckerState = 'suspected' | 'confirmed' | 'resolved' | 'uncertain';

export interface TilawaWordRefLike {
  surah: number;
  ayah: number;
  word: number; // 1-based
}

export interface TilawaPositionEventLike {
  type: 'position';
  timeMs: number;
  observed: Array<{ word: TilawaWordRefLike; confidence: number }>;
  state: TilawaTrackerMode;
}

export interface TilawaCheckerEventLike {
  type: 'checker';
  id: string;
  timeMs: number;
  state: TilawaCheckerState;
  errorClass: string;
  location: TilawaWordRefLike;
  expected?: string;
  observed?: string;
  confidence: number;
}

export type TilawaEventLike = TilawaPositionEventLike | TilawaCheckerEventLike | { type: string };

export interface TilawaTrackedMistake {
  id: string;
  state: TilawaCheckerState;
  errorClass: string;
  location: TilawaWordRefLike;
  wordIndex0: number;
  expected?: string;
  observed?: string;
  expectedWord: string;
  letterDiff: LahnJaliLetterDiff | null;
  timeMs: number;
  confidence: number;
}

export interface LiveRecitedWordLike {
  surah: number;
  ayah: number;
  wordIndex: number;
  confidence: number;
  flaggedErrorIndices?: number[];
  suspectedErrorIndices?: number[];
  resolvedWordIndices?: number[];
  haltedWordIndex?: number | null;
}

export type MushafWordHighlightState = 'active' | 'recited' | 'suspected' | 'error' | 'resolved' | 'idle';

export type TilawaPreambleState = 'none' | 'istiadhah' | 'bismillah';

export interface TilawaSessionTrackingState {
  trackerState: TilawaTrackerMode;
  activeWordRef: TilawaWordRefLike | null;
  activeWordIndex0: number | null;
  unlockedWordIndices: number[];
  unlockedWordRefs: TilawaWordRefLike[];
  wordTimeSpansMs: Record<number, { startMs: number; endMs: number }>;
  mistakesById: Record<string, TilawaTrackedMistake>;
  suspectedMistakes: TilawaTrackedMistake[];
  confirmedMistakes: TilawaTrackedMistake[];
  resolvedMistakeIndices: number[];
  haltedAtWordIndex0: number | null;
  dismissedMistakeIds: string[];
  lastPositionAtMs: number | null;
  speechOnsetAtMs: number | null;
  preambleState: TilawaPreambleState;
  preambleTokensSeen: string[];
  ayahLocked: boolean;
  firstLockAtMs: number | null;
}

export function extractFirstLahnJaliLetterDiff(
  expectedIndex: number,
  expectedWord: string,
  spokenWord: string
): LahnJaliLetterDiff {
  const eNorm = normalizeArabicForMatching(expectedWord);
  const sNorm = normalizeArabicForMatching(spokenWord);
  const maxL = Math.max(eNorm.length, sNorm.length);
  for (let i = 0; i < maxL; i++) {
    const ec = eNorm[i] ?? '∅';
    const sc = sNorm[i] ?? '∅';
    if (ec !== sc) {
      const rule = lookupMakhrajSubstitutionTip(ec, sc);
      return {
        expectedIndex,
        expectedWord,
        spokenWord,
        expectedChar: ec,
        spokenChar: sc,
        charIndexInWord: findCharIndexInArabicWord(expectedWord, ec),
        category: 'letter_makhraj',
        badge: sc === '∅' || ec === '∅' ? 'MAKHRAJ SLIP' : 'LETTER SWAP',
        makhrajTip:
          rule?.tip ??
          `Articulate ${ec} from its exact Makhraj rather than ${sc}.`,
      };
    }
  }
  const fallbackExp = eNorm[0] ?? expectedWord[0] ?? '—';
  const fallbackSpk = sNorm[0] ?? spokenWord[0] ?? '—';
  const rule = lookupMakhrajSubstitutionTip(fallbackExp, fallbackSpk);
  return {
    expectedIndex,
    expectedWord,
    spokenWord,
    expectedChar: fallbackExp,
    spokenChar: fallbackSpk,
    charIndexInWord: findCharIndexInArabicWord(expectedWord, fallbackExp),
    category: 'letter_makhraj',
    badge: 'MAKHRAJ SLIP',
    makhrajTip:
      rule?.tip ??
      `Articulate ${fallbackExp} cleanly from its exact Makhraj.`,
  };
}

/**
 * Pure word/ayah alignment scorer. Computes alignment, letter diffs, and
 * `AlignmentStatusSummary` strictly independent of acoustic Tajweed `ruleCues`.
 */
export function scoreWordAyahAlignment(params: {
  expectedWords: string[];
  spokenText?: string;
  dualModeState?: DualModeAlignerState;
  tilawaTrackingState?: TilawaSessionTrackingState;
  extraLahnJaliCount?: number;
}): {
  alignment: QuranWordAlignmentResult | null;
  nextDualModeState?: DualModeAlignerState;
  letterDiffs: LahnJaliLetterDiff[];
  alignmentStatus: AlignmentStatusSummary;
} {
  let alignment: QuranWordAlignmentResult | null = null;
  let nextDualModeState: DualModeAlignerState | undefined = params.dualModeState;

  if (params.spokenText && params.spokenText.trim().length > 0) {
    if (params.dualModeState && params.expectedWords.length > 25) {
      const step = stepDualModeQuranAligner(
        params.dualModeState,
        params.spokenText,
        params.expectedWords
      );
      alignment = step.alignment;
      nextDualModeState = step.state;
    } else {
      alignment = alignSpokenWordsToTarget(params.spokenText, params.expectedWords);
    }
  }

  const letterDiffs: LahnJaliLetterDiff[] = (alignment?.substitutions ?? []).map((sub) =>
    extractFirstLahnJaliLetterDiff(sub.expectedIndex, sub.expectedWord, sub.spokenWord)
  );

  const totalExpectedWords = params.expectedWords.length;
  const matchedWords = alignment
    ? alignment.matchedIndices.length
    : params.tilawaTrackingState
    ? params.tilawaTrackingState.unlockedWordIndices.length
    : 0;
  const hasLahnJali = letterDiffs.length > 0 || (params.extraLahnJaliCount ?? 0) > 0;
  const alignmentConfidence = alignment
    ? 0.9
    : params.tilawaTrackingState && params.tilawaTrackingState.unlockedWordIndices.length > 0
    ? 0.78
    : 0;
  const alignmentAccuracyPct = alignment
    ? alignment.accuracyPct
    : totalExpectedWords > 0 &&
      params.tilawaTrackingState &&
      params.tilawaTrackingState.unlockedWordIndices.length > 0
    ? Math.round((matchedWords / totalExpectedWords) * 100)
    : null;

  const alignmentStatus: AlignmentStatusSummary = {
    status:
      alignmentAccuracyPct === null
        ? 'unverified'
        : !hasLahnJali && alignmentAccuracyPct >= 85
        ? 'matched'
        : 'partial',
    accuracyPct: alignmentAccuracyPct,
    matchedWords,
    totalWords: totalExpectedWords,
    hasLahnJali,
    confidence: alignmentConfidence,
  };

  return {
    alignment,
    nextDualModeState,
    letterDiffs,
    alignmentStatus,
  };
}

/**
 * Clamps an ayah number strictly to `[1, maxAyahCount]` so navigating between
 * Surahs (e.g., Surah 2 Ayah 32 -> Surah 1) can never render `Ayah 32 / 7`.
 */
export function clampAyahToSurah(ayah: number, totalAyahsInSurah: number): number {
  const maxAyah = Math.max(1, Math.floor(totalAyahsInSurah || 1));
  if (!Number.isFinite(ayah) || ayah < 1) return 1;
  return Math.min(maxAyah, Math.floor(ayah));
}

export function applyAtomicSurahAyahSelection(
  surah: number,
  ayah: number,
  totalAyahsInSurah: number
): { surah: number; ayah: number } {
  const safeSurah = Math.max(1, Math.min(114, Math.floor(surah || 1)));
  return {
    surah: safeSurah,
    ayah: clampAyahToSurah(ayah, totalAyahsInSurah),
  };
}

/**
 * Splits an Uthmani ayah string into 1:1 word tokens matching Tanzil / Tilawa
 * `ref-v2.json` indices: strips opening Basmalah on Surahs 2–114 Ayah 1 and
 * attaches any standalone Waqf-only marks (`ۛ`, `ۗ`, `ۖ`, `ۙ`, `ۚ`, `ۘ`) to the
 * preceding word so they never shift word indices.
 */
export function splitUthmaniAyahWords(
  surahNumber: number,
  ayahNumber: number,
  textUthmani: string
): string[] {
  const cleanText = stripOpeningBasmalahFromAyah(surahNumber, ayahNumber, textUthmani);
  const rawTokens = cleanText.split(/\s+/).filter(Boolean);
  const merged: string[] = [];
  for (const tok of rawTokens) {
    if (/^[\u06D6-\u06ED]+$/.test(tok) && merged.length > 0) {
      merged[merged.length - 1] = `${merged[merged.length - 1]} ${tok}`;
    } else {
      merged.push(tok);
    }
  }
  return merged;
}

export function getMushafWordHighlightState(
  liveRecitedWord: LiveRecitedWordLike | null,
  surahNumber: number,
  ayahNumber: number,
  wordIndex: number
): MushafWordHighlightState {
  if (!liveRecitedWord || liveRecitedWord.surah !== surahNumber) return 'idle';
  if (liveRecitedWord.ayah === ayahNumber) {
    if (liveRecitedWord.flaggedErrorIndices?.includes(wordIndex)) return 'error';
    if (liveRecitedWord.suspectedErrorIndices?.includes(wordIndex)) return 'suspected';
    if (wordIndex === liveRecitedWord.wordIndex) return 'active';
    if (liveRecitedWord.resolvedWordIndices?.includes(wordIndex)) return 'resolved';
    if (wordIndex < liveRecitedWord.wordIndex) return 'recited';
    return 'idle';
  }
  if (ayahNumber < liveRecitedWord.ayah) return 'recited';
  return 'idle';
}

const ISTIADHAH_ANCHORS = new Set([
  'اعوذ',
  'الشيطان',
  'شيطان',
  'الرجيم',
  'رجيم',
  'audhu',
  'aoodhu',
  'shaytan',
  'shaitan',
  'rajim',
  'rajeem',
]);
const ISTIADHAH_CONNECTORS = new Set(['بالله', 'من', 'الله', 'billah', 'minash']);

const BISMILLAH_ANCHORS = new Set([
  'بسم',
  'الرحمن',
  'الرحيم',
  'bismillah',
  'bism',
  'rahman',
  'rahim',
  'raheem',
]);
const BISMILLAH_CONNECTORS = new Set(['الله', 'allah']);

/**
 * Bismillah is treated as a zero-penalty preamble before any passage EXCEPT
 * Al-Fatihah 1:1 (where Bismillah IS Ayah 1) and Surah At-Tawbah (Surah 9).
 */
export function isBismillahPreambleAllowed(surah?: number, fromAyah?: number): boolean {
  if (surah === 9) return false;
  if (surah === 1 && fromAyah === 1) return false;
  return true;
}

/**
 * Classifies observed speech/transcript tokens against Isti'adhah and Bismillah
 * preambles so they are absorbed with zero penalty before surah:fromAyah:1 locks.
 */
export function classifyPreambleTokens(
  text: string,
  options?: {
    surah?: number;
    fromAyah?: number;
    currentPreambleState?: TilawaPreambleState;
  }
): { kind: 'istiadhah' | 'bismillah'; matchedTokens: string[] } | null {
  if (!text || !text.trim()) return null;
  const allowBismillah = isBismillahPreambleAllowed(options?.surah, options?.fromAyah);
  const rawTokens = text.trim().split(/\s+/).filter(Boolean);
  const matchedIstiadhah: string[] = [];
  const matchedBismillah: string[] = [];
  let hasIstiadhahAnchor = false;
  let hasBismillahAnchor = false;

  for (const raw of rawTokens) {
    const ar = normalizeArabicForMatching(raw);
    const lat = raw.toLowerCase().replace(/[^a-z']/g, '');
    const token = ar || lat;
    if (!token) continue;

    if (ISTIADHAH_ANCHORS.has(token)) {
      hasIstiadhahAnchor = true;
      matchedIstiadhah.push(token);
      continue;
    }
    if (allowBismillah && BISMILLAH_ANCHORS.has(token)) {
      hasBismillahAnchor = true;
      matchedBismillah.push(token);
      continue;
    }
    if (ISTIADHAH_CONNECTORS.has(token)) {
      if (hasIstiadhahAnchor || options?.currentPreambleState === 'istiadhah') {
        matchedIstiadhah.push(token);
      } else if (
        allowBismillah &&
        (hasBismillahAnchor || options?.currentPreambleState === 'bismillah') &&
        BISMILLAH_CONNECTORS.has(token)
      ) {
        matchedBismillah.push(token);
      }
      continue;
    }
    if (allowBismillah && BISMILLAH_CONNECTORS.has(token)) {
      if (hasBismillahAnchor || options?.currentPreambleState === 'bismillah') {
        matchedBismillah.push(token);
      }
    }
  }

  if (matchedBismillah.length > 0 && (hasBismillahAnchor || options?.currentPreambleState === 'bismillah')) {
    return {
      kind: 'bismillah',
      matchedTokens: [...matchedIstiadhah, ...matchedBismillah],
    };
  }
  if (matchedIstiadhah.length > 0 && (hasIstiadhahAnchor || options?.currentPreambleState === 'istiadhah')) {
    return {
      kind: 'istiadhah',
      matchedTokens: matchedIstiadhah,
    };
  }
  return null;
}

export function createInitialTilawaTrackingState(): TilawaSessionTrackingState {
  return {
    trackerState: 'acquiring',
    activeWordRef: null,
    activeWordIndex0: null,
    unlockedWordIndices: [],
    unlockedWordRefs: [],
    wordTimeSpansMs: {},
    mistakesById: {},
    suspectedMistakes: [],
    confirmedMistakes: [],
    resolvedMistakeIndices: [],
    haltedAtWordIndex0: null,
    dismissedMistakeIds: [],
    lastPositionAtMs: null,
    speechOnsetAtMs: null,
    preambleState: 'none',
    preambleTokensSeen: [],
    ayahLocked: false,
    firstLockAtMs: null,
  };
}

/**
 * Pure reducer for Tilawa `position` and `checker` events.
 */
export function applyTilawaEvent(
  prev: TilawaSessionTrackingState,
  event: TilawaEventLike,
  expectedWords: string[] = [],
  options?: { haltOnMistake?: boolean; surah?: number; fromAyah?: number }
): TilawaSessionTrackingState {
  if (!event || typeof event !== 'object') return prev;
  const haltOnMistake = Boolean(options?.haltOnMistake);
  const contextSurah = options?.surah ?? prev.activeWordRef?.surah;
  const contextFromAyah = options?.fromAyah ?? prev.activeWordRef?.ayah;

  if (event.type === 'position') {
    const pos = event as TilawaPositionEventLike;
    const expectedWord = (pos as { expected?: TilawaWordRefLike }).expected ?? null;
    const top = pos.observed?.[0]?.word ?? expectedWord ?? null;
    const rawIdx0 = top ? Math.max(0, top.word - 1) : prev.activeWordIndex0;
    const isHalted = haltOnMistake && prev.haltedAtWordIndex0 !== null;

    let steppedIdx0 = rawIdx0;
    if (
      !isHalted &&
      top &&
      prev.activeWordRef &&
      prev.activeWordIndex0 !== null &&
      top.surah === prev.activeWordRef.surah &&
      top.ayah === prev.activeWordRef.ayah &&
      rawIdx0 !== null &&
      rawIdx0 > prev.activeWordIndex0 + 1 &&
      prev.lastPositionAtMs !== null &&
      pos.timeMs - prev.lastPositionAtMs < 180
    ) {
      steppedIdx0 = prev.activeWordIndex0 + 1;
    }

    const idx0 = isHalted ? prev.haltedAtWordIndex0 : steppedIdx0;
    const nextSpans = { ...prev.wordTimeSpansMs };

    if (idx0 !== null) {
      const existing = nextSpans[idx0];
      nextSpans[idx0] = existing
        ? { startMs: existing.startMs, endMs: Math.max(existing.endMs, pos.timeMs) }
        : { startMs: pos.timeMs, endMs: pos.timeMs };
    }

    const unlockedSet = new Set(prev.unlockedWordIndices);
    const unlockedRefs = [...prev.unlockedWordRefs];
    const addUnlockedRef = (ref: TilawaWordRefLike) => {
      if (!unlockedRefs.some((r) => r.surah === ref.surah && r.ayah === ref.ayah && r.word === ref.word)) {
        unlockedRefs.push(ref);
      }
    };
    const topConfidence = pos.observed?.[0]?.confidence ?? (expectedWord ? 0.5 : 0);
    const inPreambleAcquiring =
      prev.preambleState !== 'none' &&
      !prev.ayahLocked &&
      pos.state === 'acquiring' &&
      topConfidence < 0.45;
    if (
      !inPreambleAcquiring &&
      idx0 !== null &&
      (!isHalted || idx0 <= (prev.haltedAtWordIndex0 ?? idx0)) &&
      (pos.state === 'locked' ||
        pos.state === 'ambiguous' ||
        (pos.state === 'acquiring' && topConfidence >= 0.38))
    ) {
      unlockedSet.add(idx0);
      if (top) {
        addUnlockedRef({ surah: top.surah, ayah: top.ayah, word: idx0 + 1 });
      }
    }

    const nextAyahLocked =
      prev.ayahLocked ||
      pos.state === 'locked' ||
      (pos.state === 'ambiguous' && topConfidence >= 0.5) ||
      (prev.preambleState === 'none' && unlockedSet.size > 0);
    const nextFirstLockAtMs =
      prev.firstLockAtMs ?? (nextAyahLocked ? pos.timeMs : null);

    const speechOnsetAtMs = prev.speechOnsetAtMs ?? pos.timeMs;

    let nextMistakes = prev.mistakesById;
    let nextSuspected = prev.suspectedMistakes;
    let nextConfirmed = prev.confirmedMistakes;
    let nextDismissed = prev.dismissedMistakeIds;
    let nextHalted = prev.haltedAtWordIndex0;
    const resolvedSet = new Set(prev.resolvedMistakeIndices);

    if (
      top &&
      top.word === 2 &&
      (pos.state === 'locked' || (pos.state === 'acquiring' && topConfidence >= 0.38)) &&
      pos.timeMs - speechOnsetAtMs <= 1100
    ) {
      const hasWord1Wrong = Object.values(prev.mistakesById).some(
        (m) => m.wordIndex0 === 0 && m.errorClass === 'wrong_word'
      );
      if (!hasWord1Wrong) {
        const word1Omitted = Object.values(prev.mistakesById).filter(
          (m) => m.wordIndex0 === 0 && m.errorClass === 'omitted_word'
        );
        if (word1Omitted.length > 0) {
          nextMistakes = { ...prev.mistakesById };
          const dismissedSet = new Set(prev.dismissedMistakeIds);
          for (const om of word1Omitted) {
            delete nextMistakes[om.id];
            dismissedSet.add(om.id);
          }
          nextDismissed = Array.from(dismissedSet);
          const allM = Object.values(nextMistakes);
          nextSuspected = allM.filter((m) => m.state === 'suspected');
          nextConfirmed = allM.filter((m) => m.state === 'confirmed');
          if (nextHalted === 0) nextHalted = null;
        }
        unlockedSet.add(0);
        addUnlockedRef({ surah: top.surah, ayah: top.ayah, word: 1 });
        resolvedSet.add(0);
      }
    }

    const steppedRef =
      !isHalted && top && idx0 !== null
        ? { surah: top.surah, ayah: top.ayah, word: idx0 + 1 }
        : prev.activeWordRef;

    return {
      ...prev,
      trackerState: pos.state,
      activeWordRef: isHalted ? prev.activeWordRef : steppedRef,
      activeWordIndex0: idx0,
      unlockedWordIndices: Array.from(unlockedSet).sort((a, b) => a - b),
      unlockedWordRefs: unlockedRefs,
      wordTimeSpansMs: nextSpans,
      mistakesById: nextMistakes,
      suspectedMistakes: nextSuspected,
      confirmedMistakes: nextConfirmed,
      resolvedMistakeIndices: Array.from(resolvedSet).sort((a, b) => a - b),
      haltedAtWordIndex0: haltOnMistake ? nextHalted : null,
      dismissedMistakeIds: nextDismissed,
      lastPositionAtMs: pos.timeMs,
      speechOnsetAtMs,
      ayahLocked: nextAyahLocked,
      firstLockAtMs: nextFirstLockAtMs,
    };
  }

  if (event.type === 'checker') {
    const chk = event as TilawaCheckerEventLike;
    if (prev.dismissedMistakeIds.includes(chk.id)) {
      return prev;
    }

    const chkWordIndex0 = Math.max(0, (chk.location?.word ?? 1) - 1);
    const inPreLockWindow =
      chkWordIndex0 === 0 &&
      (!prev.ayahLocked ||
        (prev.firstLockAtMs !== null && chk.timeMs <= prev.firstLockAtMs));
    if (inPreLockWindow) {
      const preambleMatch = chk.observed
        ? classifyPreambleTokens(chk.observed, {
            surah: contextSurah ?? chk.location?.surah,
            fromAyah: contextFromAyah ?? chk.location?.ayah,
            currentPreambleState: prev.preambleState,
          })
        : null;

      if (
        preambleMatch &&
        (chk.errorClass === 'added_word' ||
          chk.errorClass === 'wrong_word' ||
          chk.errorClass === 'omitted_word')
      ) {
        return {
          ...prev,
          preambleState:
            preambleMatch.kind === 'bismillah' || prev.preambleState === 'bismillah'
              ? 'bismillah'
              : 'istiadhah',
          preambleTokensSeen: Array.from(
            new Set([...prev.preambleTokensSeen, ...preambleMatch.matchedTokens])
          ),
          dismissedMistakeIds: [...prev.dismissedMistakeIds, chk.id],
          speechOnsetAtMs: prev.speechOnsetAtMs ?? chk.timeMs,
        };
      }

      if (prev.preambleState !== 'none' && chk.errorClass === 'omitted_word') {
        return {
          ...prev,
          dismissedMistakeIds: [...prev.dismissedMistakeIds, chk.id],
          speechOnsetAtMs: prev.speechOnsetAtMs ?? chk.timeMs,
        };
      }
    }

    const speechOnsetAtMs = prev.speechOnsetAtMs ?? chk.timeMs;
    const wordIndex0 = Math.max(0, (chk.location?.word ?? 1) - 1);

    if (
      chk.errorClass === 'omitted_word' &&
      wordIndex0 === 0 &&
      prev.unlockedWordIndices.includes(1) &&
      chk.timeMs - speechOnsetAtMs <= 1100
    ) {
      const hasWord1Wrong = Object.values(prev.mistakesById).some(
        (m) => m.wordIndex0 === 0 && m.errorClass === 'wrong_word'
      );
      if (!hasWord1Wrong) {
        const unlockedSet = new Set(prev.unlockedWordIndices);
        unlockedSet.add(0);
        const unlockedRefs = [...prev.unlockedWordRefs];
        if (chk.location) {
          const w1Ref = { surah: chk.location.surah, ayah: chk.location.ayah, word: 1 };
          if (!unlockedRefs.some((r) => r.surah === w1Ref.surah && r.ayah === w1Ref.ayah && r.word === 1)) {
            unlockedRefs.push(w1Ref);
          }
        }
        return {
          ...prev,
          unlockedWordIndices: Array.from(unlockedSet).sort((a, b) => a - b),
          unlockedWordRefs: unlockedRefs,
          dismissedMistakeIds: [...prev.dismissedMistakeIds, chk.id],
          speechOnsetAtMs,
        };
      }
    }

    const nextMistakes = { ...prev.mistakesById };
    const resolvedSet = new Set(prev.resolvedMistakeIndices);
    let nextHalted = prev.haltedAtWordIndex0;

    if (chk.state === 'resolved') {
      const settings = getEngineSettingsSnapshot();
      if (settings.selfCorrectionRetractionEnabled || settings.instantMistakeMode) {
        delete nextMistakes[chk.id];
        resolvedSet.add(wordIndex0);
      }
      if (nextHalted === wordIndex0) {
        const remaining = Object.values(nextMistakes).find(
          (m) => m.state === 'suspected' || m.state === 'confirmed'
        );
        nextHalted = remaining ? remaining.wordIndex0 : null;
      }
    } else {
      const expectedWord = expectedWords[wordIndex0] ?? chk.expected ?? '';
      let letterDiff: LahnJaliLetterDiff | null = null;

      if (chk.errorClass === 'wrong_word' || (chk.expected && chk.observed)) {
        const expNorm = chk.expected ? normalizeArabicForMatching(chk.expected) || chk.expected : '';
        const obsNorm = chk.observed ? normalizeArabicForMatching(chk.observed) || chk.observed : '';
        if (expNorm.length === 1 && obsNorm.length === 1 && expNorm !== obsNorm) {
          const rule = lookupMakhrajSubstitutionTip(expNorm, obsNorm);
          letterDiff = {
            expectedIndex: wordIndex0,
            expectedWord,
            spokenWord: chk.observed ?? '',
            expectedChar: expNorm,
            spokenChar: obsNorm,
            charIndexInWord: findCharIndexInArabicWord(expectedWord, expNorm),
            category: 'letter_makhraj',
            badge: 'LETTER SWAP',
            makhrajTip: rule?.tip ?? `Articulate ${expNorm} from its exact Makhraj rather than ${obsNorm}.`,
          };
        } else if (expectedWord && chk.observed) {
          letterDiff = extractFirstLahnJaliLetterDiff(wordIndex0, expectedWord, chk.observed);
        }
      }

      nextMistakes[chk.id] = {
        id: chk.id,
        state: chk.state,
        errorClass: chk.errorClass,
        location: chk.location,
        wordIndex0,
        expected: chk.expected,
        observed: chk.observed,
        expectedWord,
        letterDiff,
        timeMs: chk.timeMs,
        confidence: chk.confidence,
      };
      resolvedSet.delete(wordIndex0);
      if (haltOnMistake && (chk.state === 'suspected' || chk.state === 'confirmed')) {
        nextHalted = prev.haltedAtWordIndex0 ?? wordIndex0;
      }
    }

    const allMistakes = Object.values(nextMistakes);
    const suspectedMistakes = allMistakes.filter((m) => m.state === 'suspected');
    const confirmedMistakes = allMistakes.filter((m) => m.state === 'confirmed');
    return {
      ...prev,
      mistakesById: nextMistakes,
      suspectedMistakes,
      confirmedMistakes,
      resolvedMistakeIndices: Array.from(resolvedSet).sort((a, b) => a - b),
      haltedAtWordIndex0: haltOnMistake ? nextHalted : null,
      activeWordIndex0: haltOnMistake && nextHalted !== null ? nextHalted : prev.activeWordIndex0,
    };
  }

  return prev;
}

/**
 * Dismisses a false-positive Tilawa mistake by ID, clearing any active error
 * underline and releasing `haltedAtWordIndex0` if that word has no other errors.
 */
export function dismissTilawaMistake(
  prev: TilawaSessionTrackingState,
  mistakeId: string
): TilawaSessionTrackingState {
  const existing = prev.mistakesById[mistakeId];
  const nextMistakes = { ...prev.mistakesById };
  delete nextMistakes[mistakeId];

  const dismissedSet = new Set(prev.dismissedMistakeIds);
  dismissedSet.add(mistakeId);

  const allMistakes = Object.values(nextMistakes);
  const suspectedMistakes = allMistakes.filter((m) => m.state === 'suspected');
  const confirmedMistakes = allMistakes.filter((m) => m.state === 'confirmed');

  let nextHalted = prev.haltedAtWordIndex0;
  if (existing && nextHalted === existing.wordIndex0) {
    const remaining = allMistakes.find(
      (m) => m.state === 'suspected' || m.state === 'confirmed'
    );
    nextHalted = remaining ? remaining.wordIndex0 : null;
  }

  return {
    ...prev,
    mistakesById: nextMistakes,
    suspectedMistakes,
    confirmedMistakes,
    haltedAtWordIndex0: nextHalted,
    dismissedMistakeIds: Array.from(dismissedSet),
  };
}

/**
 * Returns true when `autoReverifyOnStop` is enabled and the retained 16 kHz PCM
 * take buffer exceeds 0.3s (4,800 samples @ 16 kHz).
 */
export function shouldAutoReverifyTake(
  pcm16kLength: number,
  autoReverifyOnStop: boolean
): boolean {
  return Boolean(autoReverifyOnStop) && pcm16kLength > 4800;
}

const RAW_ENUM_TOKENS = new Set([
  'omitted_word',
  'added_word',
  'wrong_word',
  'skipped_passage',
  'uncertain',
]);

/**
 * Formats Tilawa checker mistakes into clean human-readable labels, never
 * exposing raw enum strings like `omitted_word` or `added_word` in UI copy.
 */
export function formatMistakeLabel(mistake: {
  errorClass: string;
  expectedWord?: string;
  observedWord?: string | null;
  observed?: string | null;
  letterDiff?: LahnJaliLetterDiff | null;
}): string {
  if (mistake.errorClass === 'omitted_word') {
    return 'Missed / Skipped Word';
  }
  if (mistake.errorClass === 'added_word') {
    return 'Extra Word Inserted';
  }
  const rawObs = (mistake.observedWord ?? mistake.observed ?? '').trim();
  const isArabicToken =
    rawObs.length > 0 && !RAW_ENUM_TOKENS.has(rawObs) && /[\u0600-\u06FF]/.test(rawObs);
  const expected = mistake.expectedWord?.trim() || 'Target Word';

  if (mistake.letterDiff && isArabicToken) {
    return `Expected ${mistake.letterDiff.expectedChar} · Heard ${mistake.letterDiff.spokenChar} (${expected})`;
  }
  if (isArabicToken) {
    return `Expected ${expected} · Heard ${rawObs}`;
  }
  return `Mispronounced Word (${expected})`;
}
