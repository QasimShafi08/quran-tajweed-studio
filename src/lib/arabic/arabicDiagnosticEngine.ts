/**
 * Pure deterministic evaluator & FSRS baseline calibrator for the
 * 4-Stage Adaptive Arabic Diagnostic Placement Test (/arabic-diagnostic).
 */

import {
  ARABIC_DIAGNOSTIC_QUESTIONS,
  DIAGNOSTIC_STAGE_METADATA,
  type DiagnosticStageNumber,
} from '../../data/arabicDiagnosticQuestions';
import {
  applyFsrsReviewToDeck,
  type FsrsDeckState,
} from './fsrsEngine';

export const ARABIC_DIAGNOSTIC_STORAGE_KEY = 'quranlab_arabic_diagnostic_v1';
export const ARABIC_DIAGNOSTIC_UPDATED_EVENT = 'quranlab:arabic-diagnostic-updated';

export type DiagnosticPlacementLevel =
  | 'Stage 1: Foundation'
  | 'Stage 2: Structural'
  | 'Stage 3: Classical Fluency';

export interface StageScoreSummary {
  stage: DiagnosticStageNumber;
  shortTitle: string;
  fullTitle: string;
  correctCount: number;
  totalCount: number;
  accuracyPercent: number;
  academyTargetTab: 'stage1' | 'stage2' | 'stage3' | 'vocab';
}

export interface DiagnosticModuleRecommendation {
  stageTitle: string;
  reason: string;
  href: string;
  actionLabel: string;
}

export interface ArabicDiagnosticReport {
  version: 1;
  completedAtMs: number;
  totalCorrect: number;
  totalQuestions: number;
  overallScorePercent: number;
  weightedScorePercent: number;
  placementLevel: DiagnosticPlacementLevel;
  recommendedStudyLevel: 'Beginner' | 'Intermediate' | 'Advanced';
  stageBreakdown: StageScoreSummary[];
  recommendedModules: DiagnosticModuleRecommendation[];
  calibratedRootIds: string[];
  calibratedCardCount: number;
  answersByQuestionId: Record<string, string>;
}

const CORE_STAGE1_GLUE_ROOTS = ['من', 'في', 'ما', 'لا', 'ان', 'على', 'هو', 'هم', 'قبل', 'لعل', 'سمو'];

export function evaluateArabicDiagnostic(
  answersByQuestionId: Record<string, string>,
  nowMs: number = Date.now(),
): ArabicDiagnosticReport {
  const stageStats: Record<DiagnosticStageNumber, { correct: number; total: number }> = {
    1: { correct: 0, total: 0 },
    2: { correct: 0, total: 0 },
    3: { correct: 0, total: 0 },
    4: { correct: 0, total: 0 },
  };

  let totalCorrect = 0;
  let totalWeight = 0;
  let earnedWeight = 0;
  const calibratedSet = new Set<string>();

  for (const question of ARABIC_DIAGNOSTIC_QUESTIONS) {
    const selectedOptionId = answersByQuestionId[question.id];
    const isCorrect = selectedOptionId === question.correctOptionId;

    stageStats[question.stage].total += 1;
    totalWeight += question.weight;

    if (isCorrect) {
      stageStats[question.stage].correct += 1;
      totalCorrect += 1;
      earnedWeight += question.weight;
      for (const rootId of question.calibratedRootIds) {
        calibratedSet.add(rootId);
      }
    }
  }

  const totalQuestions = ARABIC_DIAGNOSTIC_QUESTIONS.length;
  const overallScorePercent = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;
  const weightedScorePercent = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 0;

  const stageBreakdown: StageScoreSummary[] = ([1, 2, 3, 4] as DiagnosticStageNumber[]).map((stageNum) => {
    const meta = DIAGNOSTIC_STAGE_METADATA[stageNum];
    const stat = stageStats[stageNum];
    const accuracyPercent = stat.total > 0 ? Math.round((stat.correct / stat.total) * 100) : 0;
    return {
      stage: stageNum,
      shortTitle: meta.shortTitle,
      fullTitle: meta.fullTitle,
      correctCount: stat.correct,
      totalCount: stat.total,
      accuracyPercent,
      academyTargetTab: meta.academyTargetTab,
    };
  });

  const stage1Accuracy = stageBreakdown[0].accuracyPercent;
  const advancedCorrect = stageStats[3].correct + stageStats[4].correct;
  const advancedTotal = stageStats[3].total + stageStats[4].total;
  const advancedAccuracy = advancedTotal > 0 ? advancedCorrect / advancedTotal : 0;

  let placementLevel: DiagnosticPlacementLevel = 'Stage 1: Foundation';
  let recommendedStudyLevel: 'Beginner' | 'Intermediate' | 'Advanced' = 'Beginner';

  if (overallScorePercent >= 78 && advancedAccuracy >= 0.625) {
    placementLevel = 'Stage 3: Classical Fluency';
    recommendedStudyLevel = 'Advanced';
  } else if (overallScorePercent >= 45 && stage1Accuracy >= 60) {
    placementLevel = 'Stage 2: Structural';
    recommendedStudyLevel = 'Intermediate';
  }

  // Learners placing into Stage 2+ already recognize core foundational glue particles
  if (placementLevel !== 'Stage 1: Foundation') {
    for (const coreId of CORE_STAGE1_GLUE_ROOTS) {
      calibratedSet.add(coreId);
    }
  }

  // Sort weakest stages first so the learner gets actionable Academy recommendations
  const sortedByWeakness = [...stageBreakdown].sort((a, b) => a.accuracyPercent - b.accuracyPercent);
  const recommendedModules: DiagnosticModuleRecommendation[] = [];

  for (const stageItem of sortedByWeakness.slice(0, 2)) {
    const meta = DIAGNOSTIC_STAGE_METADATA[stageItem.stage];
    recommendedModules.push({
      stageTitle: meta.fullTitle,
      reason:
        stageItem.accuracyPercent < 70
          ? `Scored ${stageItem.correctCount}/${stageItem.totalCount} (${stageItem.accuracyPercent}%) — prioritize this track to unlock higher ayah comprehension.`
          : `Scored ${stageItem.correctCount}/${stageItem.totalCount} (${stageItem.accuracyPercent}%) — reinforce mastery with rapid FSRS drills.`,
      href: `/learn?tab=${meta.academyTargetTab}`,
      actionLabel: `Open ${meta.shortTitle} →`,
    });
  }

  recommendedModules.push({
    stageTitle: 'Active Speaking & Roleplay',
    reason: 'Convert passive root recognition into spontaneous spoken Fusha sentences.',
    href: '/conversation',
    actionLabel: 'Enter Conversational Studio →',
  });

  const calibratedRootIds = Array.from(calibratedSet);

  return {
    version: 1,
    completedAtMs: nowMs,
    totalCorrect,
    totalQuestions,
    overallScorePercent,
    weightedScorePercent,
    placementLevel,
    recommendedStudyLevel,
    stageBreakdown,
    recommendedModules,
    calibratedRootIds,
    calibratedCardCount: calibratedRootIds.length,
    answersByQuestionId: { ...answersByQuestionId },
  };
}

export function calibrateFsrsBaselineFromDiagnostic(
  deck: FsrsDeckState,
  report: ArabicDiagnosticReport,
  nowMs: number = Date.now(),
): { updatedDeck: FsrsDeckState; newlyMasteredCount: number } {
  let updatedDeck = deck;
  let newlyMasteredCount = 0;

  for (const rootId of report.calibratedRootIds) {
    const existingCard = updatedDeck.cards[rootId];
    if (!existingCard) continue;
    if (existingCard.state === 'mastered') continue;

    updatedDeck = applyFsrsReviewToDeck(updatedDeck, rootId, 'easy', nowMs);
    if (updatedDeck.cards[rootId]?.state === 'mastered') {
      newlyMasteredCount += 1;
    }
  }

  return { updatedDeck, newlyMasteredCount };
}

export function loadArabicDiagnosticReport(): ArabicDiagnosticReport | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(ARABIC_DIAGNOSTIC_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ArabicDiagnosticReport;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.stageBreakdown)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveArabicDiagnosticReport(report: ArabicDiagnosticReport): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(ARABIC_DIAGNOSTIC_STORAGE_KEY, JSON.stringify(report));
    window.dispatchEvent(new CustomEvent(ARABIC_DIAGNOSTIC_UPDATED_EVENT));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function clearArabicDiagnosticReport(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(ARABIC_DIAGNOSTIC_STORAGE_KEY);
    window.dispatchEvent(new CustomEvent(ARABIC_DIAGNOSTIC_UPDATED_EVENT));
  } catch {
    // Ignore
  }
}
