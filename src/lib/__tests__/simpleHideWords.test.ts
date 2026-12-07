import test from 'node:test';
import assert from 'node:assert/strict';
import { createReciteTimerRegistry } from '../../components/simple/useSimpleReciteTimers';
import { getSimpleWordBlurClass, isSimpleWordBlurred } from '../ui/simpleHideWords';

test('toggling Hide Words off keeps all words unblurred', () => {
  for (let wordIndex = 0; wordIndex < 5; wordIndex += 1) {
    const blurred = isSimpleWordBlurred({
      wordIndex,
      hideWords: false,
      unlockedWordIndices: [],
      activeWordIndex0: null,
      peekedWordIndex: null,
    });
    assert.equal(blurred, false);
    assert.equal(getSimpleWordBlurClass(blurred), 'blur-0 transition-all duration-200');
  }
});

test('enabling Hide Words blurs unrecited words and applies blur-[7px]', () => {
  const blurred = isSimpleWordBlurred({
    wordIndex: 2,
    hideWords: true,
    unlockedWordIndices: [],
    activeWordIndex0: null,
    peekedWordIndex: null,
  });
  assert.equal(blurred, true);
  assert.match(getSimpleWordBlurClass(blurred), /blur-\[7px\]/);
  assert.match(getSimpleWordBlurClass(blurred), /select-none/);
  assert.match(getSimpleWordBlurClass(blurred), /transition-all duration-200/);
});

test('progressive reveal unblurs matched/unlocked words and words up to activeWordIndex0', () => {
  // Word 0 and 1 are unlocked or passed by activeWordIndex0 = 1; word 2+ remain blurred
  assert.equal(
    isSimpleWordBlurred({
      wordIndex: 0,
      hideWords: true,
      unlockedWordIndices: [0],
      activeWordIndex0: 1,
      peekedWordIndex: null,
    }),
    false
  );
  assert.equal(
    isSimpleWordBlurred({
      wordIndex: 1,
      hideWords: true,
      unlockedWordIndices: [0],
      activeWordIndex0: 1,
      peekedWordIndex: null,
    }),
    false
  );
  assert.equal(
    isSimpleWordBlurred({
      wordIndex: 2,
      hideWords: true,
      unlockedWordIndices: [0],
      activeWordIndex0: 1,
      peekedWordIndex: null,
    }),
    true
  );
  // Even if activeWordIndex0 is null, an explicitly unlocked word is unblurred
  assert.equal(
    isSimpleWordBlurred({
      wordIndex: 3,
      hideWords: true,
      unlockedWordIndices: [3],
      activeWordIndex0: null,
      peekedWordIndex: null,
    }),
    false
  );
});

test('single-word peek temporarily unblurs only the peeked word', () => {
  assert.equal(
    isSimpleWordBlurred({
      wordIndex: 4,
      hideWords: true,
      unlockedWordIndices: [],
      activeWordIndex0: 1,
      peekedWordIndex: 4,
    }),
    false
  );
  assert.equal(
    isSimpleWordBlurred({
      wordIndex: 5,
      hideWords: true,
      unlockedWordIndices: [],
      activeWordIndex0: 1,
      peekedWordIndex: 4,
    }),
    true
  );
});

test('createReciteTimerRegistry replaces same-key timers and clears all deterministically', async () => {
  const reg = createReciteTimerRegistry();
  let firstFired = false;
  let secondFired = false;

  reg.schedule('spotCue', () => {
    firstFired = true;
  }, 40);
  assert.equal(reg.isActive('spotCue'), true);
  assert.equal(reg.activeCount(), 1);

  // Re-scheduling spotCue cancels the first callback
  reg.schedule('spotCue', () => {
    secondFired = true;
  }, 15);
  reg.schedule('peek', () => {}, 50);
  reg.schedule('autoAdvance', () => {}, 50);
  assert.equal(reg.activeCount(), 3);

  await new Promise((r) => setTimeout(r, 25));
  assert.equal(firstFired, false);
  assert.equal(secondFired, true);
  assert.equal(reg.isActive('spotCue'), false);

  reg.clearAll();
  assert.equal(reg.activeCount(), 0);
  assert.equal(reg.isActive('peek'), false);
  assert.equal(reg.isActive('autoAdvance'), false);
});
