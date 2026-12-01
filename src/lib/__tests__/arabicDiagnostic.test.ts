import test from 'node:test';
import assert from 'node:assert/strict';
import { ARABIC_DIAGNOSTIC_QUESTIONS } from '../../data/arabicDiagnosticQuestions';
import {
  evaluateArabicDiagnostic,
  calibrateFsrsBaselineFromDiagnostic,
} from '../arabic/arabicDiagnosticEngine';
import { buildInitialFsrsDeck } from '../arabic/fsrsEngine';
import { calculateGlobalQuranComprehension } from '../arabic/comprehensionEngine';
import {
  CONVERSATION_SCENARIOS,
  stripArabicHarakat,
} from '../../data/conversationScenarios';
import {
  buildEmptyConversationProgress,
  recordConversationTurnPractice,
  getConversationalFluencySummary,
  scoreSpokenArabicTake,
  saveConversationPhraseToFsrs,
} from '../arabic/conversationStore';

test('ARABIC_DIAGNOSTIC_QUESTIONS spans 18 questions across Stages 1–4', () => {
  assert.equal(ARABIC_DIAGNOSTIC_QUESTIONS.length, 18);
  const stages = new Set(ARABIC_DIAGNOSTIC_QUESTIONS.map((q) => q.stage));
  assert.deepEqual([...stages].sort(), [1, 2, 3, 4]);
});

test('evaluateArabicDiagnostic classifies Foundation, Structural, and Classical Fluency accurately', () => {
  // All incorrect -> Stage 1: Foundation
  const blankReport = evaluateArabicDiagnostic({}, 1_700_000_000_000);
  assert.equal(blankReport.placementLevel, 'Stage 1: Foundation');
  assert.equal(blankReport.totalCorrect, 0);
  assert.equal(blankReport.overallScorePercent, 0);

  // Stage 1 + Stage 2 accurate (~55%) -> Stage 2: Structural
  const intermediateAnswers: Record<string, string> = {};
  for (const q of ARABIC_DIAGNOSTIC_QUESTIONS) {
    if (q.stage <= 2) {
      intermediateAnswers[q.id] = q.correctOptionId;
    } else {
      intermediateAnswers[q.id] = 'z_wrong';
    }
  }
  const interReport = evaluateArabicDiagnostic(intermediateAnswers, 1_700_000_000_000);
  assert.equal(interReport.placementLevel, 'Stage 2: Structural');
  assert.equal(interReport.recommendedStudyLevel, 'Intermediate');
  assert.equal(interReport.totalCorrect, 10);

  // All correct -> Stage 3: Classical Fluency
  const masterAnswers: Record<string, string> = {};
  for (const q of ARABIC_DIAGNOSTIC_QUESTIONS) {
    masterAnswers[q.id] = q.correctOptionId;
  }
  const masterReport = evaluateArabicDiagnostic(masterAnswers, 1_700_000_000_000);
  assert.equal(masterReport.placementLevel, 'Stage 3: Classical Fluency');
  assert.equal(masterReport.recommendedStudyLevel, 'Advanced');
  assert.equal(masterReport.overallScorePercent, 100);
});

test('calibrateFsrsBaselineFromDiagnostic updates FSRS cards to mastered and raises comprehension %', () => {
  const initialDeck = buildInitialFsrsDeck(1_700_000_000_000);
  const beforeGlobal = calculateGlobalQuranComprehension(initialDeck);

  const masterAnswers: Record<string, string> = {};
  for (const q of ARABIC_DIAGNOSTIC_QUESTIONS) {
    masterAnswers[q.id] = q.correctOptionId;
  }
  const report = evaluateArabicDiagnostic(masterAnswers, 1_700_000_000_000);

  const { updatedDeck, newlyMasteredCount } = calibrateFsrsBaselineFromDiagnostic(
    initialDeck,
    report,
    1_700_000_000_000,
  );

  assert.ok(newlyMasteredCount >= 15, `expected >=15 newly mastered roots, got ${newlyMasteredCount}`);
  assert.equal(updatedDeck.cards['من']?.state, 'mastered');
  assert.equal(updatedDeck.cards['علم']?.state, 'mastered');
  assert.equal(updatedDeck.cards['نزل']?.state, 'mastered');

  const afterGlobal = calculateGlobalQuranComprehension(updatedDeck);
  assert.ok(
    afterGlobal.overallComprehensionPct > beforeGlobal.overallComprehensionPct,
    'expected calibrated FSRS deck to raise global Quran comprehension %',
  );
});

test('conversationStore persists turn progress, scores clarity, and saves phrases to FSRS', () => {
  assert.equal(CONVERSATION_SCENARIOS.length, 6);
  assert.equal(stripArabicHarakat('السَّلَامُ عَلَيْكُمْ'), 'السلام عليكم');

  let state = buildEmptyConversationProgress(1_700_000_000_000);
  state = recordConversationTurnPractice(state, 'greetings_intro', 't1', { spokeOutLoud: true });
  state = recordConversationTurnPractice(state, 'greetings_intro', 't2', { spokeOutLoud: true });
  state = recordConversationTurnPractice(state, 'greetings_intro', 't3', {
    completedScenario: true,
    spokeOutLoud: true,
  });

  const summary = getConversationalFluencySummary(state);
  assert.equal(summary.completedScenarios, 1);
  assert.equal(summary.completedTurns, 3);
  assert.equal(summary.spokenAttemptsCount, 3);
  assert.ok(summary.fluencyPercent > 0);

  const strongMic = scoreSpokenArabicTake({
    durationSeconds: 3.1,
    waveformAmplitudes: [0.18, 0.25, 0.22, 0.19, 0.28, 0.14],
    expectedArabicPhrase: 'وَعَلَيْكُمُ السَّلَامُ وَرَحْمَةُ اللَّهِ',
  });
  assert.equal(strongMic.meetsThreshold, true);
  assert.ok(strongMic.clarityScore >= 75);

  const silentMic = scoreSpokenArabicTake({
    durationSeconds: 0.2,
    waveformAmplitudes: [0, 0, 0],
    expectedArabicPhrase: 'وَعَلَيْكُمُ السَّلَامُ وَرَحْمَةُ اللَّهِ',
  });
  assert.equal(silentMic.meetsThreshold, false);

  const deck = buildInitialFsrsDeck(1_700_000_000_000);
  const { updatedDeck, wasNewlyAdded } = saveConversationPhraseToFsrs(deck, {
    cardId: 'conv_greetings_intro_r1_a',
    arabic: 'وَعَلَيْكُمُ السَّلَامُ',
    meaning: 'And upon you be peace',
    rootSpaced: 'س ل م',
  });
  assert.equal(wasNewlyAdded, true);
  assert.equal(updatedDeck.cards['conv_greetings_intro_r1_a']?.state, 'learning');
});
