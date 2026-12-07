import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getNextQaidaStage,
  QAIDA_ALPHABET_29,
  QAIDA_BRIDGE_AYAHS,
  QAIDA_HARAKAT_CARDS,
  QAIDA_MINIMAL_PAIRS,
  QAIDA_STAGES,
} from '../learn/qaidaLadder';
import {
  ARABIC_FONT_SCALE_STORAGE_KEY,
  clampArabicFontScale,
  computeFrameRms,
  evaluateAdaptiveSilenceGate,
  getArabicFontSizeClass,
  stepArabicFontScale,
} from '../ui/mushafUxPolish';

test('Qaida Ladder covers 29 letters, Harakat/Tanween, all 7 minimal pairs, and non-blocking navigation', () => {
  assert.equal(QAIDA_STAGES.length, 4);
  assert.equal(QAIDA_ALPHABET_29.length, 29);
  assert.equal(QAIDA_HARAKAT_CARDS.length, 6);
  assert.equal(QAIDA_MINIMAL_PAIRS.length, 7);
  assert.ok(QAIDA_BRIDGE_AYAHS.some((a) => a.surah === 1 && a.ayah === 1));
  assert.ok(QAIDA_BRIDGE_AYAHS.some((a) => a.surah === 112));

  assert.equal(getNextQaidaStage('alphabet', 1), 'harakat');
  assert.equal(getNextQaidaStage('harakat', 1), 'minimal-pairs');
  assert.equal(getNextQaidaStage('minimal-pairs', 1), 'first-ayahs');
  assert.equal(getNextQaidaStage('first-ayahs', 1), 'first-ayahs');
  assert.equal(getNextQaidaStage('alphabet', -1), 'alphabet');
});

test('Arabic font scale clamps across 4 steps and uses qts_arabic_font_scale', () => {
  assert.equal(ARABIC_FONT_SCALE_STORAGE_KEY, 'qts_arabic_font_scale');
  assert.equal(clampArabicFontScale(-1), 0);
  assert.equal(clampArabicFontScale(5), 3);
  assert.equal(stepArabicFontScale(1, 1), 2);
  assert.equal(getArabicFontSizeClass(2), 'text-4xl sm:text-5xl');
});

test('Adaptive RMS silence gate suppresses background hum and passes speech', () => {
  const quiet = new Float32Array([0.002, -0.002, 0.001, -0.001]);
  const gated = evaluateAdaptiveSilenceGate(computeFrameRms(quiet), 0.003);
  assert.equal(gated.isSpeech, false);

  const vocal = new Float32Array([0.07, -0.06, 0.08, -0.07]);
  const passed = evaluateAdaptiveSilenceGate(computeFrameRms(vocal), gated.nextNoiseFloor);
  assert.equal(passed.isSpeech, true);
});
