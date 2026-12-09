import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveNextAyahOnEnded, nextAyahRef } from '../audio/rangePlayer';

test('resolveNextAyahOnEnded advances to next ayah within surah when autoAdvance is true', () => {
  const decision = resolveNextAyahOnEnded({
    current: { surah: 1, ayah: 1 },
    userPaused: false,
    shouldRepeatAyah: false,
    repeatMode: 'off',
    autoAdvance: true,
  });
  assert.deepEqual(decision, {
    action: 'advance',
    next: { surah: 1, ayah: 2 },
  });
});

test('resolveNextAyahOnEnded crosses surah boundary at end of surah when autoAdvance is true', () => {
  const decision = resolveNextAyahOnEnded({
    current: { surah: 1, ayah: 7 },
    userPaused: false,
    shouldRepeatAyah: false,
    repeatMode: 'off',
    autoAdvance: true,
  });
  assert.deepEqual(decision, {
    action: 'advance',
    next: { surah: 2, ayah: 1 },
  });
});

test('resolveNextAyahOnEnded stops at end of Quran (114:6) when repeatMode is off', () => {
  assert.equal(nextAyahRef({ surah: 114, ayah: 6 }), null);
  const decision = resolveNextAyahOnEnded({
    current: { surah: 114, ayah: 6 },
    userPaused: false,
    shouldRepeatAyah: false,
    repeatMode: 'off',
    autoAdvance: true,
  });
  assert.deepEqual(decision, { action: 'stop' });
});

test('resolveNextAyahOnEnded honors ayah repeat, surah repeat, userPaused, and autoAdvance=false', () => {
  // User paused overrides everything
  assert.deepEqual(
    resolveNextAyahOnEnded({
      current: { surah: 1, ayah: 2 },
      userPaused: true,
      shouldRepeatAyah: true,
      repeatMode: 'ayah',
      autoAdvance: true,
    }),
    { action: 'stop' }
  );

  // Per-ayah repeat count / ayah repeat mode repeats current ayah
  assert.deepEqual(
    resolveNextAyahOnEnded({
      current: { surah: 2, ayah: 5 },
      userPaused: false,
      shouldRepeatAyah: true,
      repeatMode: 'off',
      autoAdvance: true,
    }),
    { action: 'repeat_ayah', next: { surah: 2, ayah: 5 } }
  );

  // Surah repeat at end of surah loops to ayah 1 of same surah
  assert.deepEqual(
    resolveNextAyahOnEnded({
      current: { surah: 112, ayah: 4 },
      userPaused: false,
      shouldRepeatAyah: false,
      repeatMode: 'surah',
      autoAdvance: true,
    }),
    { action: 'advance', next: { surah: 112, ayah: 1 } }
  );

  // Single-ayah stop when autoAdvance is false
  assert.deepEqual(
    resolveNextAyahOnEnded({
      current: { surah: 1, ayah: 1 },
      userPaused: false,
      shouldRepeatAyah: false,
      repeatMode: 'off',
      autoAdvance: false,
    }),
    { action: 'stop' }
  );
});
