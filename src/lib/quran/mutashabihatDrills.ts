import {
  MUTASHABIHAT_ENTRIES,
  type MutashabihReference,
  type MutashabihatEntry,
} from '../../data/mutashabihat';
import { arabicWordSimilarity, normalizeArabicSkeleton } from '../asr/reshape';

export interface MutashabihatForkDrill {
  id: string;
  topic: string;
  note: string;
  target: MutashabihReference;
  twin: MutashabihReference;
  sharedWords: string[];
  targetForkWords: string[];
  twinForkWords: string[];
  /** Word-level tokens for target verse indicating shared vs diverging fork words */
  targetDisplayWords: Array<{ text: string; isFork: boolean }>;
}

export interface MutashabihatForkGrade {
  passed: boolean;
  crossedOverToTwin: boolean;
  targetSimilarity: number;
  twinSimilarity: number;
  feedback: string;
}

function splitArabicWords(text: string): string[] {
  return text.trim().split(/\s+/).filter(Boolean);
}

/**
 * Builds a Twin-Verse (Mutashabihat) fork drill pairing `target` vs `twin`,
 * identifying shared words vs diverging fork words.
 */
export function buildMutashabihatForkDrill(
  entry: MutashabihatEntry,
  branchIndex: 0 | 1 = 0
): MutashabihatForkDrill {
  const target = entry.verses[branchIndex];
  const twin = entry.verses[branchIndex === 0 ? 1 : 0];

  const targetWords = splitArabicWords(target.arabic);
  const twinWords = splitArabicWords(twin.arabic);

  const targetNorms = targetWords.map((w) => normalizeArabicSkeleton(w)[0] ?? w);
  const twinNorms = twinWords.map((w) => normalizeArabicSkeleton(w)[0] ?? w);
  const twinNormSet = new Set(twinNorms);

  const sharedWords: string[] = [];
  const targetForkWords: string[] = [];
  const targetDisplayWords: Array<{ text: string; isFork: boolean }> = [];

  for (let i = 0; i < targetWords.length; i += 1) {
    const isShared =
      twinNormSet.has(targetNorms[i]) ||
      twinNorms.some((tn) => arabicWordSimilarity(targetNorms[i], tn) >= 0.85);
    if (isShared) {
      sharedWords.push(targetWords[i]);
      targetDisplayWords.push({ text: targetWords[i], isFork: false });
    } else {
      targetForkWords.push(targetWords[i]);
      targetDisplayWords.push({ text: targetWords[i], isFork: true });
    }
  }

  const targetNormSet = new Set(targetNorms);
  const twinForkWords: string[] = [];
  for (let i = 0; i < twinWords.length; i += 1) {
    const isShared =
      targetNormSet.has(twinNorms[i]) ||
      targetNorms.some((tn) => arabicWordSimilarity(twinNorms[i], tn) >= 0.85);
    if (!isShared) {
      twinForkWords.push(twinWords[i]);
    }
  }

  return {
    id: entry.id,
    topic: entry.topic,
    note: entry.note,
    target,
    twin,
    sharedWords,
    targetForkWords,
    twinForkWords,
    targetDisplayWords,
  };
}

export function getCuratedMutashabihatDrills(): MutashabihatForkDrill[] {
  return MUTASHABIHAT_ENTRIES.map((entry) => buildMutashabihatForkDrill(entry, 0));
}

function computeTokenGroupSimilarity(
  spokenTokens: string[],
  expectedWords: string[]
): number {
  if (expectedWords.length === 0) return 0;
  if (spokenTokens.length === 0) return 0;

  const expectedNorms = expectedWords.map((w) => normalizeArabicSkeleton(w)[0] ?? '');
  let sum = 0;
  for (const exp of expectedNorms) {
    if (!exp) continue;
    let best = 0;
    for (const spk of spokenTokens) {
      const sim = arabicWordSimilarity(spk, exp);
      if (sim > best) best = sim;
    }
    sum += best;
  }
  return Number((sum / expectedNorms.length).toFixed(3));
}

/**
 * Grades whether the reciter stayed on the target branch or crossed over
 * into the Mutashabihat twin verse.
 */
export function gradeMutashabihatForkAttempt(
  drill: MutashabihatForkDrill,
  spokenTranscript: string
): MutashabihatForkGrade {
  const spokenTokens = normalizeArabicSkeleton(spokenTranscript);
  const targetForkSource =
    drill.targetForkWords.length > 0 ? drill.targetForkWords : splitArabicWords(drill.target.arabic);
  const twinForkSource =
    drill.twinForkWords.length > 0 ? drill.twinForkWords : splitArabicWords(drill.twin.arabic);

  const targetSimilarity = computeTokenGroupSimilarity(spokenTokens, targetForkSource);
  const twinSimilarity = computeTokenGroupSimilarity(spokenTokens, twinForkSource);

  if (twinSimilarity > targetSimilarity && twinSimilarity >= 0.65) {
    return {
      passed: false,
      crossedOverToTwin: true,
      targetSimilarity,
      twinSimilarity,
      feedback: `Crossed over into twin verse ${drill.twin.surahName} (${drill.twin.surah}:${drill.twin.ayah}).`,
    };
  }

  if (targetSimilarity >= 0.65) {
    return {
      passed: true,
      crossedOverToTwin: false,
      targetSimilarity,
      twinSimilarity,
      feedback: `Correctly held ${drill.target.surahName} (${drill.target.surah}:${drill.target.ayah}) branch.`,
    };
  }

  return {
    passed: false,
    crossedOverToTwin: false,
    targetSimilarity,
    twinSimilarity,
    feedback: `Review the diverging fork words for ${drill.target.surah}:${drill.target.ayah}.`,
  };
}
