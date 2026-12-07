import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildInitialFsrsDeck, previewFsrsIntervals } from '../arabic/fsrsEngine';
import { applyDrillAnswerOutcome } from '../arabic/useArabicDrillState';
import { ArabicRootCard } from '../../components/arabic/ArabicRootCard';
import { HighYieldVocabCard } from '../../components/arabic/HighYieldVocabCard';
import { HIGH_YIELD_VOCAB_320 } from '../../data/highYieldVocab';

test('applyDrillAnswerOutcome advances queue, tracks accuracy, and requeues again items', () => {
  const deck = buildInitialFsrsDeck(0);
  const cards = Object.values(deck.cards).slice(0, 4);
  assert.equal(cards.length, 4);

  const initialState = {
    deck,
    queue: cards,
    cardIdx: 0,
    isFlipped: true,
    sessionReviewed: 0,
    sessionCorrect: 0,
  };

  // Grading 'again' with requeueOnAgain inserts card 2 steps later and keeps sessionCorrect=0
  const afterAgain = applyDrillAnswerOutcome(initialState, cards[0].id, 'again', 1000, {
    advanceImmediately: true,
    requeueOnAgain: true,
  });
  assert.equal(afterAgain.needsQueueRebuild, false);
  assert.equal(afterAgain.nextState.cardIdx, 1);
  assert.equal(afterAgain.nextState.isFlipped, false);
  assert.equal(afterAgain.nextState.sessionReviewed, 1);
  assert.equal(afterAgain.nextState.sessionCorrect, 0);
  assert.equal(afterAgain.nextState.queue.length, 5);
  assert.equal(afterAgain.nextState.queue[3].id, cards[0].id);

  // Grading 'good' increments sessionCorrect
  const afterGood = applyDrillAnswerOutcome(
    afterAgain.nextState,
    cards[1].id,
    'good',
    2000,
    { advanceImmediately: true, requeueOnAgain: true }
  );
  assert.equal(afterGood.nextState.cardIdx, 2);
  assert.equal(afterGood.nextState.sessionReviewed, 2);
  assert.equal(afterGood.nextState.sessionCorrect, 1);

  // Grading last item triggers needsQueueRebuild
  const lastState = {
    ...afterGood.nextState,
    queue: [cards[2]],
    cardIdx: 0,
  };
  const afterLast = applyDrillAnswerOutcome(lastState, cards[2].id, 'easy', 3000, {
    advanceImmediately: true,
  });
  assert.equal(afterLast.needsQueueRebuild, true);
});

test('ArabicRootCard renders unflipped prompt and flipped FSRS rating controls', () => {
  const deck = buildInitialFsrsDeck(0);
  const card = Object.values(deck.cards)[0];
  const intervals = previewFsrsIntervals(card);

  const unflippedHtml = renderToStaticMarkup(
    React.createElement(ArabicRootCard, {
      card,
      isFlipped: false,
      intervals,
      isPlayingAudio: false,
      onFlip: () => {},
      onRate: () => {},
      onToggleAudio: () => {},
    })
  );
  assert.ok(unflippedHtml.includes(card.arabic));
  assert.ok(unflippedHtml.includes('Reveal Meaning'));
  assert.ok(!unflippedHtml.includes('1. again'));

  const flippedHtml = renderToStaticMarkup(
    React.createElement(ArabicRootCard, {
      card,
      isFlipped: true,
      intervals,
      isPlayingAudio: false,
      onFlip: () => {},
      onRate: () => {},
      onToggleAudio: () => {},
    })
  );
  assert.ok(flippedHtml.includes(card.meaning));
  assert.ok(flippedHtml.includes('1. again'));
  assert.ok(flippedHtml.includes('3. good'));
  assert.ok(flippedHtml.includes(`Surah ${card.surah}:${card.ayah}`));
});

test('HighYieldVocabCard renders unflipped prompt and flipped Ayah context + FSRS buttons', () => {
  const deck = buildInitialFsrsDeck(0);
  const item = HIGH_YIELD_VOCAB_320[0];
  const fsrsCard = deck.cards[item.id] ?? Object.values(deck.cards)[0];
  const intervals = previewFsrsIntervals(fsrsCard);

  const unflippedHtml = renderToStaticMarkup(
    React.createElement(HighYieldVocabCard, {
      item,
      isFlipped: false,
      intervalPreviews: intervals,
      isPlayingAudio: false,
      onFlip: () => {},
      onRate: () => {},
      onToggleAudio: () => {},
    })
  );
  assert.ok(unflippedHtml.includes(item.arabic));
  assert.ok(unflippedHtml.includes(item.transliteration));
  assert.ok(unflippedHtml.includes('Show Meaning'));

  const flippedHtml = renderToStaticMarkup(
    React.createElement(HighYieldVocabCard, {
      item,
      isFlipped: true,
      intervalPreviews: intervals,
      isPlayingAudio: true,
      onFlip: () => {},
      onRate: () => {},
      onToggleAudio: () => {},
    })
  );
  assert.ok(flippedHtml.includes(item.primaryMeaning));
  assert.ok(flippedHtml.includes('1. again'));
  assert.ok(flippedHtml.includes('4. easy'));
  assert.ok(flippedHtml.includes(`Open Surah ${item.sampleAyah.surah}:${item.sampleAyah.ayah}`));
});
