import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeArabicForMatching,
  alignSpokenWordsToTarget,
  detectMutashabihatJump,
} from '../audio/quranWordAligner';
import { MUTASHABIHAT_ENTRIES } from '../../data/mutashabihat';

test('normalizeArabicForMatching strips Tashkeel, Tatweel, and unifies Alif/Ya/Ta-Marbuta', () => {
  const input = 'بِسْـــمِ ٱللَّهِ الرَّحْمَٰنِ الرَّحِيمِ هَٰذِهِ الشَّجَرَةَ ى';
  const norm = normalizeArabicForMatching(input);
  assert.equal(norm, 'بسم الله الرحمن الرحيم هذه الشجره ي');
});

test('alignSpokenWordsToTarget detects exact matches, substitutions, and skipped words', () => {
  const expected = ['الْحَمْدُ', 'لِلَّهِ', 'رَبِّ', 'الْعَالَمِينَ'];

  // Exact match (without tashkeel, as Whisper outputs)
  const exact = alignSpokenWordsToTarget('الحمد لله رب العالمين', expected);
  assert.deepEqual(exact.matchedIndices, [0, 1, 2, 3]);
  assert.equal(exact.substitutions.length, 0);
  assert.equal(exact.skippedIndices.length, 0);
  assert.equal(exact.accuracyPct, 100);

  // Substitution on word 2 ("ملك" instead of "رب")
  const sub = alignSpokenWordsToTarget('الحمد لله ملك العالمين', expected);
  assert.deepEqual(sub.matchedIndices, [0, 1, 3]);
  assert.equal(sub.substitutions.length, 1);
  assert.equal(sub.substitutions[0].expectedIndex, 2);
  assert.equal(sub.substitutions[0].spokenWord, 'ملك');

  // Skipped word ("رب" omitted)
  const skipped = alignSpokenWordsToTarget('الحمد لله العالمين', expected);
  assert.deepEqual(skipped.matchedIndices, [0, 1, 3]);
  assert.deepEqual(skipped.skippedIndices, [2]);
});

test('detectMutashabihatJump flags when reciter jumps to a similar-sounding twin verse', () => {
  // User is supposed to recite Al-Baqarah 2:60 (فانفجرت), but recites Al-A'raf 7:160 (فانبجست)
  const alert = detectMutashabihatJump(
    'فانبجست منه اثنتا عشرة عينا',
    2,
    60,
    MUTASHABIHAT_ENTRIES
  );
  assert.ok(alert);
  assert.equal(alert.jumpedTo.surah, 7);
  assert.equal(alert.jumpedTo.ayah, 160);
  assert.equal(alert.expected.surah, 2);
  assert.equal(alert.expected.ayah, 60);

  // Reciting the expected verse (2:60) does not trigger a jump alert
  const noAlert = detectMutashabihatJump(
    'فانفجرت منه اثنتا عشرة عينا',
    2,
    60,
    MUTASHABIHAT_ENTRIES
  );
  assert.equal(noAlert, null);
});
