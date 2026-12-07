import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveInitialUiMode,
  translateTechnicalTipToPlainEnglish,
  UI_MODE_STORAGE_KEY,
} from '../ui/uiMode';

test('resolveInitialUiMode defaults to simple and respects ?mode=studio / stored preference', () => {
  assert.equal(UI_MODE_STORAGE_KEY, 'qts_ui_mode');
  assert.equal(resolveInitialUiMode(null, null), 'simple');
  assert.equal(resolveInitialUiMode(undefined, 'unknown'), 'simple');
  assert.equal(resolveInitialUiMode(null, 'studio'), 'studio');
  assert.equal(resolveInitialUiMode('studio', 'simple'), 'studio');
  assert.equal(resolveInitialUiMode('simple', 'studio'), 'simple');
});

test('translateTechnicalTipToPlainEnglish converts technical Tajweed/ASR terms into plain-English tips', () => {
  const ghunnah = translateTechnicalTipToPlainEnglish({ ruleFamily: 'Ghunnah' });
  assert.match(ghunnah.headline, /Hold the nasal/i);
  assert.equal(ghunnah.category, 'tajweed');

  const madd = translateTechnicalTipToPlainEnglish({ ruleFamily: 'madd_muttasil' });
  assert.match(madd.headline, /Stretch/i);

  const qalqalah = translateTechnicalTipToPlainEnglish({ ruleFamily: 'qalqalah' });
  assert.match(qalqalah.headline, /bounce/i);

  const tafkheem = translateTechnicalTipToPlainEnglish({
    ruleFamily: 'tafkheem',
    expectedWord: 'قُلْ',
  });
  assert.match(tafkheem.headline, /deeper/i);
  assert.equal(tafkheem.category, 'pronunciation');

  const omitted = translateTechnicalTipToPlainEnglish({
    errorClass: 'omitted_word',
    expectedWord: 'عَمَّ',
  });
  assert.match(omitted.headline, /Missed word: عَمَّ/);
  assert.equal(omitted.category, 'word');
});
