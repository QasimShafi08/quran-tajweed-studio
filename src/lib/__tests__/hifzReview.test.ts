import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatWordForBlindMode,
  scoreHifzTake,
} from '../hifz/hifzReviewEngine';
import {
  TAJWEED_RULE_AUDIO_EXAMPLES,
  getRuleAudioExample,
} from '../../data/tajweedRuleAudioExamples';

test('formatWordForBlindMode handles First-Word Anchor, First-Letter Cue, Pure Blind & live reveal', () => {
  const words = ['الْحَمْدُ', 'لِلَّهِ', 'رَبِّ', 'الْعَالَمِينَ'];
  const noneRevealed = new Set<number>();
  const nonePeeked = new Set<number>();

  // First-Word Anchor: word 0 visible, word 1+ hidden
  assert.equal(
    formatWordForBlindMode(words[0], 0, 'first_word', noneRevealed, nonePeeked).isHidden,
    false
  );
  assert.equal(
    formatWordForBlindMode(words[1], 1, 'first_word', noneRevealed, nonePeeked).displayText,
    '••••'
  );

  // First-Letter Cue: shows initial base letter + •••
  const cue1 = formatWordForBlindMode(words[1], 1, 'first_letter', noneRevealed, nonePeeked);
  assert.equal(cue1.isHidden, true);
  assert.equal(cue1.displayText, 'ل•••');

  // Pure Blind Recall: word 0 hidden too until spoken
  assert.equal(
    formatWordForBlindMode(words[0], 0, 'pure_blind', noneRevealed, nonePeeked).isHidden,
    true
  );

  // Voice-triggered reveal & peek
  const revealed = new Set([0, 1]);
  const peeked = new Set([2]);
  const rev1 = formatWordForBlindMode(words[1], 1, 'pure_blind', revealed, nonePeeked);
  assert.equal(rev1.isRevealed, true);
  assert.equal(rev1.displayText, words[1]);

  const pk2 = formatWordForBlindMode(words[2], 2, 'pure_blind', revealed, peeked);
  assert.equal(pk2.isPeeked, true);
  assert.equal(pk2.displayText, words[2]);
});

test('scoreHifzTake computes Memory Recall % with peek/swap penalties and Tajweed Integrity %', () => {
  const clean = scoreHifzTake({
    totalWords: 4,
    revealedCount: 4,
    peekCount: 0,
    swapCount: 0,
    tajweedIntegrityPct: 94,
  });
  assert.equal(clean.memoryRecallPct, 100);
  assert.equal(clean.status, 'mastered');

  const withPeeks = scoreHifzTake({
    totalWords: 4,
    revealedCount: 4,
    peekCount: 2,
    swapCount: 0,
    tajweedIntegrityPct: 90,
  });
  assert.equal(withPeeks.memoryRecallPct, 84);
  assert.equal(withPeeks.status, 'needs_review');
});

test('TAJWEED_RULE_AUDIO_EXAMPLES provides canonical coordinates and contrast pairs', () => {
  assert.ok(Object.keys(TAJWEED_RULE_AUDIO_EXAMPLES).length >= 18);
  const izhar = getRuleAudioExample('hafs-02-izhar');
  assert.equal(izhar.surah, 108);
  assert.equal(izhar.ayah, 2);
  assert.ok(izhar.contrastAyah);
  assert.equal(izhar.contrastAyah?.surah, 113);
});
