import { getDeckSummaryStats, type FsrsDeckState } from '../arabic/fsrsEngine';
import type { ComprehensionMasteryLevel } from './arabicComprehensionStore';

export type LearnArabicModeId = 'vocab' | 'patterns' | 'comprehension' | 'fsrs_review';

export interface LearnArabicModeMeta {
  id: LearnArabicModeId;
  label: string;
  shortLabel: string;
  description: string;
  href: string;
}

export const LEARN_ARABIC_MODES: LearnArabicModeMeta[] = [
  {
    id: 'vocab',
    label: 'High-Yield Vocab & Roots',
    shortLabel: 'Vocab & Roots',
    description: '320 high-frequency Quranic words, root families & 4-mode recall.',
    href: '/learn?tab=vocab',
  },
  {
    id: 'patterns',
    label: 'Grammar & Pattern Foundations',
    shortLabel: 'Patterns',
    description: '3-stage Quranic Arabic endings, particles & unvocalized reading.',
    href: '/learn?tab=arabic&stage=1',
  },
  {
    id: 'comprehension',
    label: 'Comprehension & Recall',
    shortLabel: 'Comprehension',
    description: 'Word-by-word glosses, triliteral roots & active recall toggles.',
    href: '/arabic',
  },
  {
    id: 'fsrs_review',
    label: 'FSRS Review Queue',
    shortLabel: 'FSRS Queue',
    description: 'Spaced-repetition due cards across roots and vocabulary.',
    href: '/learn?tab=arabic&stage=3',
  },
];

export function resolveLearnArabicMode(
  tabParam?: string | null,
  pathname?: string | null
): LearnArabicModeId {
  if (pathname?.startsWith('/arabic') || tabParam === 'comprehension') {
    return 'comprehension';
  }
  if (tabParam === 'vocab' || tabParam === 'high-yield') {
    return 'vocab';
  }
  if (tabParam === 'fsrs' || tabParam === 'review') {
    return 'fsrs_review';
  }
  return 'patterns';
}

export interface UnifiedArabicMasterySnapshot {
  totalTracked: number;
  masteredCount: number;
  learningCount: number;
  dueCount: number;
}

export function buildUnifiedArabicMasterySnapshot(
  deck: FsrsDeckState,
  wordMastery: Record<string, ComprehensionMasteryLevel>,
  nowMs: number = Date.now()
): UnifiedArabicMasterySnapshot {
  const deckSummary = getDeckSummaryStats(deck, nowMs);
  let extraMastered = 0;
  let extraLearning = 0;

  for (const [id, level] of Object.entries(wordMastery)) {
    if (id in deck.cards) continue;
    if (level === 'mastered') extraMastered += 1;
    else extraLearning += 1;
  }

  return {
    totalTracked: deckSummary.knownCount + extraMastered + extraLearning,
    masteredCount: deckSummary.masteredCount + extraMastered,
    learningCount: deckSummary.learningCount + extraLearning,
    dueCount: deckSummary.dueCount,
  };
}
