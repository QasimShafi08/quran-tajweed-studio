import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HIGH_YIELD_VOCAB_320,
  HIGH_YIELD_VOCAB_BY_ID,
} from '../../data/highYieldVocab';
import {
  applyFsrsReviewToDeck,
  buildInitialFsrsDeck,
} from '../arabic/fsrsEngine';
import { calculateSurahComprehension } from '../arabic/comprehensionEngine';
import {
  buildHighYieldStudyQueue,
  buildQuizChoices,
  generateSamePosDistractors,
  getHighYieldVocabStats,
  getUnlearnedVocabForSurah,
  gradeClozeTypedInput,
  gradeTypedMeaning,
  levenshteinDistance,
} from '../arabic/highYieldQuizEngine';

test('HIGH_YIELD_VOCAB_320 provides 320 complete frequency-ranked entries mapped 1:1 to FSRS cards', () => {
  assert.equal(HIGH_YIELD_VOCAB_320.length, 320);

  const deck = buildInitialFsrsDeck(1_700_000_000_000);
  const tiers = new Set<string>();
  const posSet = new Set<string>();

  for (const item of HIGH_YIELD_VOCAB_320) {
    assert.ok(item.arabic.length > 0);
    assert.ok(item.bareArabic.length > 0);
    assert.ok(item.primaryMeaning.length > 0);
    assert.ok(item.acceptedSynonyms.length >= 1);
    assert.ok(item.root.length > 0);
    assert.ok(item.quranFrequency > 0);
    assert.ok(item.sampleAyah.blankedSnippet.includes('_____'));
    assert.ok(item.sampleAyah.surah >= 1 && item.sampleAyah.surah <= 114);
    assert.ok(deck.cards[item.id], `Missing FSRS card for high-yield vocab id: ${item.id}`);
    tiers.add(item.tier);
    posSet.add(item.partOfSpeech);
  }

  assert.equal(tiers.size, 3);
  assert.equal(posSet.size, 4);
});

test('Typed meaning grading accepts exact matches, synonyms, articles & Levenshtein <= 1 typos cleanly', () => {
  const rahm = HIGH_YIELD_VOCAB_BY_ID['رحم'];
  assert.ok(rahm);

  const exact = gradeTypedMeaning(rahm.primaryMeaning, rahm);
  assert.equal(exact.isCorrect, true);
  assert.equal(exact.matchType, 'exact');

  const syn = gradeTypedMeaning('compassion', rahm);
  assert.equal(syn.isCorrect, true);
  assert.equal(syn.matchType, 'synonym');

  // 1-char typo on 5+ letter word 'mercy' -> 'mervy'
  const typo = gradeTypedMeaning('mervy', rahm);
  assert.equal(typo.isCorrect, true);
  assert.equal(typo.matchType, 'typo-tolerant');
  assert.equal(typo.distance, 1);

  // Far incorrect word rejected
  const wrong = gradeTypedMeaning('mountain', rahm);
  assert.equal(wrong.isCorrect, false);
  assert.equal(wrong.matchType, 'incorrect');

  // Short 2-letter prepositions should NOT wrongly fuzzy-match another preposition
  const fi = HIGH_YIELD_VOCAB_BY_ID['في'];
  assert.ok(fi);
  assert.equal(gradeTypedMeaning('on', fi).isCorrect, false);
  assert.equal(gradeTypedMeaning('in', fi).isCorrect, true);

  assert.equal(levenshteinDistance('mercy', 'mervy'), 1);

  // Arabic Cloze grading accepts bare word or 3-letter root
  assert.equal(gradeClozeTypedInput(rahm.bareArabic, rahm), true);
  assert.equal(gradeClozeTypedInput('ر ح م', rahm), true);
  assert.equal(gradeClozeTypedInput('ق و ل', rahm), false);
});

test('Same-POS distractor generator builds distinct choices sharing Part of Speech', () => {
  const verbItem = HIGH_YIELD_VOCAB_320.find((x) => x.partOfSpeech === 'Verb');
  const particleItem = HIGH_YIELD_VOCAB_320.find((x) => x.partOfSpeech === 'Particle');
  assert.ok(verbItem && particleItem);

  const verbDistractors = generateSamePosDistractors(verbItem, HIGH_YIELD_VOCAB_320, 3, 2);
  assert.equal(verbDistractors.length, 3);
  for (const d of verbDistractors) {
    assert.equal(d.partOfSpeech, 'Verb');
    assert.notEqual(d.id, verbItem.id);
    assert.notEqual(d.primaryMeaning.toLowerCase(), verbItem.primaryMeaning.toLowerCase());
  }

  const choices = buildQuizChoices(particleItem, HIGH_YIELD_VOCAB_320, 1);
  assert.equal(choices.length, 4);
  assert.ok(choices.some((c) => c.id === particleItem.id));
});

test('High-Yield quiz outcomes update FSRS vault mastery and live Surah comprehension %', () => {
  const t0 = 1_700_000_000_000;
  let deck = buildInitialFsrsDeck(t0);

  const statsBefore = getHighYieldVocabStats(deck, t0);
  const fatihaBefore = calculateSurahComprehension(1, deck);
  const unlearnedBefore = getUnlearnedVocabForSurah(1, deck);
  assert.equal(statsBefore.masteredCount, 0);
  assert.equal(fatihaBefore.comprehensionPct, 0);
  assert.ok(unlearnedBefore.length >= 5);

  // Pass several Fatihah words/roots via Easy / Good ratings in the studio
  deck = applyFsrsReviewToDeck(deck, 'رحم', 'easy', t0);
  deck = applyFsrsReviewToDeck(deck, 'اله', 'easy', t0);
  deck = applyFsrsReviewToDeck(deck, 'ربب', 'good', t0);
  deck = applyFsrsReviewToDeck(deck, 'علم', 'easy', t0);

  const statsAfter = getHighYieldVocabStats(deck, t0);
  const fatihaAfter = calculateSurahComprehension(1, deck);
  const unlearnedAfter = getUnlearnedVocabForSurah(1, deck);

  assert.equal(statsAfter.masteredCount, 3);
  assert.equal(statsAfter.learningCount, 1);
  assert.ok(statsAfter.estimatedCoveragePct > statsBefore.estimatedCoveragePct);
  assert.ok(fatihaAfter.comprehensionPct > fatihaBefore.comprehensionPct);
  assert.ok(unlearnedAfter.length < unlearnedBefore.length);
  assert.equal(
    unlearnedAfter.some((x) => x.id === 'رحم'),
    false
  );

  // Surah-specific queue focuses only on remaining unlearned high-yield words in Surah 1
  const surahQueue = buildHighYieldStudyQueue({
    filterMode: 'surah',
    surahId: 1,
    fsrsDeck: deck,
    nowMs: t0,
  });
  assert.ok(surahQueue.length > 0);
  assert.equal(
    surahQueue.some((x) => x.id === 'رحم'),
    false
  );
});
