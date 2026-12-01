import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyFsrsReviewToDeck,
  buildInitialFsrsDeck,
  exportFsrsDeckJson,
  getDeckSummaryStats,
  getDueFsrsCards,
  importFsrsDeckJson,
  reviewFsrsCard,
} from '../arabic/fsrsEngine';
import {
  calculateGlobalQuranComprehension,
  calculateSurahComprehension,
  classifyWordComprehensionStatus,
} from '../arabic/comprehensionEngine';
import {
  classifyMuslimRnjEnding,
  RNJ_CHART_DRILL_ITEMS,
  VERB_FORM_PATTERNS_IX,
} from '../../data/quranicArabicCurriculum';

const DAY_MS = 86_400_000;

test('FSRS deck pre-populates all 3 structured tiers (~70+ glue, 300 roots, ~700+ extended lemmas)', () => {
  const deck = buildInitialFsrsDeck(1_000_000);
  const summary = getDeckSummaryStats(deck, 1_000_000);
  assert.ok(summary.tier1Total >= 55, `Expected Tier 1 glue >= 55, got ${summary.tier1Total}`);
  assert.equal(summary.tier2Total, 300, 'Tier 2 should hold exactly top 300 triliteral roots');
  assert.ok(summary.tier3Total >= 650, `Expected Tier 3 extended >= 650, got ${summary.tier3Total}`);
  assert.ok(summary.totalCards >= 1000, `Expected 1000+ cards total, got ${summary.totalCards}`);
  assert.equal(summary.unseenCount, summary.totalCards);
});

test('FSRS deterministic scheduling preserves Again < Hard < Good < Easy and mastery states', () => {
  const t0 = 1_700_000_000_000;
  const deck = buildInitialFsrsDeck(t0);
  const card = deck.cards['رحم'];
  assert.ok(card);
  assert.equal(card.state, 'unseen');

  const afterAgain = reviewFsrsCard(card, 'again', t0);
  const afterHard = reviewFsrsCard(card, 'hard', t0);
  const afterGood = reviewFsrsCard(card, 'good', t0);
  const afterEasy = reviewFsrsCard(card, 'easy', t0);

  assert.ok(afterAgain.intervalDays < afterHard.intervalDays);
  assert.ok(afterHard.intervalDays < afterGood.intervalDays);
  assert.ok(afterGood.intervalDays < afterEasy.intervalDays);
  assert.equal(afterGood.state, 'learning');
  assert.equal(afterEasy.state, 'mastered');

  // Subsequent Good review increases stability and graduates to mastered
  const secondGood = reviewFsrsCard(afterGood, 'good', t0 + afterGood.intervalDays * DAY_MS);
  assert.ok(secondGood.stability > afterGood.stability);
  assert.ok(secondGood.intervalDays > afterGood.intervalDays);
  assert.equal(secondGood.state, 'mastered');

  // Lapse ('again') on mastered card contracts stability and returns state to 'learning'
  const lapsed = reviewFsrsCard(secondGood, 'again', t0 + 10 * DAY_MS);
  assert.ok(lapsed.stability < secondGood.stability);
  assert.equal(lapsed.intervalDays, 0);
  assert.equal(lapsed.state, 'learning');
  assert.equal(lapsed.lapses, 1);
});

test('FSRS export/import JSON preserves progress and focus queue prioritizes Surah roots', () => {
  const t0 = 1_700_000_000_000;
  let deck = buildInitialFsrsDeck(t0);
  deck = applyFsrsReviewToDeck(deck, 'رحم', 'easy', t0);
  deck = applyFsrsReviewToDeck(deck, 'علم', 'good', t0);

  const json = exportFsrsDeckJson(deck);
  const restored = importFsrsDeckJson(json, t0);
  assert.equal(restored.cards['رحم'].state, 'mastered');
  assert.equal(restored.cards['علم'].state, 'learning');
  assert.equal(restored.totalReviews, 2);

  const focused = getDueFsrsCards(restored, {
    focusIds: ['حمد', 'ربب', 'دين'],
    nowMs: t0,
  });
  assert.equal(focused.length, 3);
  assert.deepEqual(
    focused.map((c) => c.id).sort(),
    ['حمد', 'دين', 'ربب'].sort()
  );
});

test('R/N/J classification checks Ending Combinations before Ending Sounds across Muslim Chart', () => {
  // Combination-first traps: رَجُلَانِ ends in kasrah (ـِ) on Nun, MUST classify as Raf Dual Masc (ـَانِ)
  const rajulan = classifyMuslimRnjEnding('رَجُلَانِ');
  assert.equal(rajulan.ruleKind, 'ending-combination');
  assert.equal(rajulan.status, 'Raf');
  assert.equal(rajulan.number, 'Dual');
  assert.equal(rajulan.gender, 'Masculine');

  const muminun = classifyMuslimRnjEnding('الْمُؤْمِنُونَ');
  assert.equal(muminun.ruleKind, 'ending-combination');
  assert.equal(muminun.status, 'Raf');
  assert.equal(muminun.number, 'Plural');
  assert.equal(muminun.gender, 'Masculine');

  const jannatayn = classifyMuslimRnjEnding('جَنَّتَيْنِ');
  assert.equal(jannatayn.ruleKind, 'ending-combination');
  assert.equal(jannatayn.status, 'Nasb / Jarr');
  assert.equal(jannatayn.number, 'Dual');
  assert.equal(jannatayn.gender, 'Feminine');

  const salihat = classifyMuslimRnjEnding('الصَّالِحَاتِ');
  assert.equal(salihat.ruleKind, 'ending-combination');
  assert.equal(salihat.status, 'Nasb / Jarr');
  assert.equal(salihat.number, 'Plural');
  assert.equal(salihat.gender, 'Feminine');

  // Ending sounds fallback
  const rahmatin = classifyMuslimRnjEnding('رَحْمَةٍ');
  assert.equal(rahmatin.ruleKind, 'ending-sound');
  assert.equal(rahmatin.status, 'Jarr');
  assert.equal(rahmatin.number, 'Singular');
  assert.equal(rahmatin.gender, 'Feminine');

  assert.ok(RNJ_CHART_DRILL_ITEMS.length >= 8);
  assert.equal(VERB_FORM_PATTERNS_IX.length, 10);
});

test('Surah and global Quran comprehension percentages update deterministically from FSRS mastery', () => {
  const t0 = 1_700_000_000_000;
  let deck = buildInitialFsrsDeck(t0);

  const fatihaBefore = calculateSurahComprehension(1, deck, 5);
  assert.equal(fatihaBefore.comprehensionPct, 0);
  assert.equal(fatihaBefore.unlearnedTopRoots.length, 5);
  // Al-Fatihah repeats ر ح م 4 times ("Ar-Rahman Ar-Rahim" twice)
  assert.equal(fatihaBefore.unlearnedTopRoots[0].id, 'رحم');

  // Learn/master a few Fatihah roots
  deck = applyFsrsReviewToDeck(deck, 'رحم', 'easy', t0);
  deck = applyFsrsReviewToDeck(deck, 'اله', 'easy', t0);
  deck = applyFsrsReviewToDeck(deck, 'ربب', 'good', t0);

  const fatihaAfter = calculateSurahComprehension(1, deck, 5);
  assert.ok(
    fatihaAfter.comprehensionPct > fatihaBefore.comprehensionPct,
    `Expected Fatihah comprehension > 0, got ${fatihaAfter.comprehensionPct}%`
  );
  assert.equal(
    fatihaAfter.unlearnedTopRoots.some((r) => r.id === 'رحم'),
    false,
    'Mastered root رحم should drop out of unlearned top roots'
  );

  const wordStatus = classifyWordComprehensionStatus('ٱلرَّحْمَٰنِ', deck);
  assert.equal(wordStatus.status, 'mastered');

  const globalComp = calculateGlobalQuranComprehension(deck);
  assert.ok(globalComp.totalQuranWords > 70000);
  assert.ok(globalComp.overallComprehensionPct > 0);
  assert.equal(globalComp.masteredRootsCount, 2);
  assert.equal(globalComp.learningRootsCount, 1);
});
