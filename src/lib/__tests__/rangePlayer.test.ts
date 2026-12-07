import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceRepeatOrAyah,
  clampRangeToValid,
  countAyahsInRange,
  isAyahLessOrEqual,
  nextAyahRef,
} from '../audio/rangePlayer';

test('nextAyahRef rolls over across surah boundaries and returns null after 114:6', () => {
  assert.deepEqual(nextAyahRef({ surah: 1, ayah: 6 }), { surah: 1, ayah: 7 });
  assert.deepEqual(nextAyahRef({ surah: 1, ayah: 7 }), { surah: 2, ayah: 1 });
  assert.deepEqual(nextAyahRef({ surah: 113, ayah: 5 }), { surah: 114, ayah: 1 });
  assert.equal(nextAyahRef({ surah: 114, ayah: 6 }), null);
});

test('countAyahsInRange and clampRangeToValid handle cross-surah ranges and To >= From clamping', () => {
  assert.equal(isAyahLessOrEqual({ surah: 1, ayah: 7 }, { surah: 2, ayah: 1 }), true);
  assert.equal(isAyahLessOrEqual({ surah: 2, ayah: 1 }, { surah: 1, ayah: 7 }), false);

  // 1:6, 1:7, 2:1, 2:2 -> 4 ayahs
  assert.equal(
    countAyahsInRange({ surah: 1, ayah: 6 }, { surah: 2, ayah: 2 }),
    4
  );

  // If To < From, To clamps up to From
  assert.deepEqual(
    clampRangeToValid({ surah: 3, ayah: 10 }, { surah: 2, ayah: 5 }),
    { from: { surah: 3, ayah: 10 }, to: { surah: 3, ayah: 10 } }
  );
});

test('advanceRepeatOrAyah repeats current ayah before advancing and stops at end of range', () => {
  const s1 = advanceRepeatOrAyah({
    current: { surah: 1, ayah: 7 },
    currentRepeat: 1,
    repeatCount: 2,
    to: { surah: 2, ayah: 1 },
  });
  assert.deepEqual(s1, {
    done: false,
    current: { surah: 1, ayah: 7 },
    currentRepeat: 2,
    ayahChanged: false,
  });

  const s2 = advanceRepeatOrAyah({
    current: { surah: 1, ayah: 7 },
    currentRepeat: 2,
    repeatCount: 2,
    to: { surah: 2, ayah: 1 },
  });
  assert.deepEqual(s2, {
    done: false,
    current: { surah: 2, ayah: 1 },
    currentRepeat: 1,
    ayahChanged: true,
  });

  const s3 = advanceRepeatOrAyah({
    current: { surah: 2, ayah: 1 },
    currentRepeat: 2,
    repeatCount: 2,
    to: { surah: 2, ayah: 1 },
  });
  assert.deepEqual(s3, { done: true });
});
