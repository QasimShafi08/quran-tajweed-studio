import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceToNextAyahRange,
  ARABIC_FONT_SCALE_STORAGE_KEY,
  clampArabicFontScale,
  computeFrameRms,
  evaluateAdaptiveSilenceGate,
  getArabicFontSizeClass,
  shouldAutoAdvanceAyah,
  stepArabicFontScale,
} from '../ui/mushafUxPolish';

test('Arabic font scale clamps across 4 steps and maps to Tailwind classes', () => {
  assert.equal(ARABIC_FONT_SCALE_STORAGE_KEY, 'qts_arabic_font_scale');
  assert.equal(clampArabicFontScale(-2), 0);
  assert.equal(clampArabicFontScale(99), 3);
  assert.equal(stepArabicFontScale(1, 1), 2);
  assert.equal(stepArabicFontScale(3, 1), 3);
  assert.equal(stepArabicFontScale(0, -1), 0);
  assert.equal(getArabicFontSizeClass(0), 'text-2xl sm:text-3xl');
  assert.equal(getArabicFontSizeClass(3), 'text-5xl sm:text-6xl');
});

test('adaptive RMS silence gate suppresses quiet room hum and passes vocal speech', () => {
  const hum = new Float32Array([0.002, -0.002, 0.003, -0.003]);
  const humRms = computeFrameRms(hum);
  const gated = evaluateAdaptiveSilenceGate(humRms, 0.003);
  assert.equal(gated.isSpeech, false);
  assert.ok(gated.normalizedLevel < 0.1);

  const voice = new Float32Array([0.06, -0.07, 0.05, -0.06]);
  const voiceRms = computeFrameRms(voice);
  const passed = evaluateAdaptiveSilenceGate(voiceRms, gated.nextNoiseFloor);
  assert.equal(passed.isSpeech, true);
  assert.ok(passed.normalizedLevel > 0.4);
});

test('non-blocking Ayah progression and Auto-Advance work cleanly', () => {
  assert.deepEqual(advanceToNextAyahRange(1, 3, 7), { fromAyah: 2, toAyah: 4 });
  assert.deepEqual(advanceToNextAyahRange(6, 7, 7), { fromAyah: 7, toAyah: 7 });

  assert.equal(
    shouldAutoAdvanceAyah({
      autoAdvance: true,
      isReciting: true,
      activeWordIndex0: 5,
      lastWordGlobalIdx: 5,
      alreadyScheduled: false,
    }),
    true
  );
  assert.equal(
    shouldAutoAdvanceAyah({
      autoAdvance: false,
      isReciting: true,
      activeWordIndex0: 5,
      lastWordGlobalIdx: 5,
      alreadyScheduled: false,
    }),
    false
  );
});
