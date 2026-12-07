import test from 'node:test';
import assert from 'node:assert/strict';
import type { MushafWord } from '../quran/mushafLoader';
import {
  applySlidingWindowLock,
  computeRepeatFromWordState,
  extractTajweedHint,
  findSmartRepeatTarget,
  projectHydratedMushafWords,
  type WordRecitationState,
} from '../quran/mushafHydration';

function makeWord(
  surahNumber: number,
  ayahNumber: number,
  wordIndex: number,
  text = 'قُلْ'
): MushafWord {
  const ayahKey = `${surahNumber}:${ayahNumber}`;
  return {
    id: `${ayahKey}:${wordIndex}`,
    ayahKey,
    surahNumber,
    ayahNumber,
    wordIndex,
    lineNumber: 1,
    text,
    plainText: text,
    normalizedText: text,
    isAyahEnd: false,
    status: 'idle',
  };
}

test('projectHydratedMushafWords enforces status priority and preserves pageCache immutability', () => {
  const baseWords: MushafWord[] = [
    makeWord(112, 1, 0, '[q[قُلْ]]'),
    makeWord(112, 1, 1),
    makeWord(112, 1, 2),
    makeWord(112, 1, 3),
    makeWord(112, 2, 0),
    makeWord(112, 2, 1),
  ];

  const wordStateMap = new Map<string, WordRecitationState>([
    ['112:1:0', { status: 'ok', heardText: 'قل' }],
    ['112:1:2', { status: 'bad', heardText: 'كل' }],
  ]);

  // Memorize mode with hideLevel='half': first half visible unless live status overrides
  const halfProjected = projectHydratedMushafWords(baseWords, {
    wordStateMap,
    mode: 'memorize',
    hideLevel: 'half',
    revealedWordIds: new Set(),
    memorizedAyahKeys: new Set(['112:2']),
  });

  assert.equal(halfProjected[0].recitationStatus, 'ok');
  assert.equal(halfProjected[0].tajweedHint, 'Qalqalah');
  assert.equal(halfProjected[1].recitationStatus, undefined); // first half (idx 1 < ceil(4/2)=2)
  assert.equal(halfProjected[2].recitationStatus, 'bad'); // live status overrides hidden!
  assert.equal(halfProjected[3].recitationStatus, 'hidden'); // second half (idx 3 >= 2)
  assert.equal(halfProjected[4].recitationStatus, 'memorized');

  // Verify original cached words were never mutated
  assert.equal(baseWords[0].status, 'idle');
  assert.equal(baseWords[3].status, 'idle');

  // extractTajweedHint parses rule labels
  assert.equal(extractTajweedHint('[g[نَّ]] [m[آ]]'), 'Ghunnah, Madd');
});

test('computeRepeatFromWordState clears downstream states and windows while preserving upstream', () => {
  const words = [
    makeWord(1, 1, 0),
    makeWord(1, 1, 1),
    makeWord(1, 2, 0),
    makeWord(1, 2, 1),
  ];

  const wordStateMap = new Map<string, WordRecitationState>([
    ['1:1:0', { status: 'ok', locked: true }],
    ['1:1:1', { status: 'ok', locked: true }],
    ['1:2:0', { status: 'bad' }],
    ['1:2:1', { status: 'near' }],
  ]);

  const completedAyahKeys = new Set(['1:1', '1:2']);
  const ayahWindowsByKey = new Map<string, [number, number]>([
    ['1:1', [0, 1200]],
    ['1:2', [1300, 2600]],
  ]);

  const res = computeRepeatFromWordState({
    words,
    wordStateMap,
    completedAyahKeys,
    ayahWindowsByKey,
    rawHypothesisLength: 9,
    targetAyahKey: '1:2',
    targetWordIndex: 0,
  });

  assert.equal(res.cursorWordId, '1:2:0');
  assert.equal(res.transcriptCutIndex, 9);
  assert.equal(res.rewoundWordCount, 2);
  assert.equal(res.nextMap.has('1:1:0'), true);
  assert.equal(res.nextMap.has('1:1:1'), true);
  assert.equal(res.nextMap.has('1:2:0'), false);
  assert.equal(res.nextMap.has('1:2:1'), false);
  assert.equal(res.nextCompletedAyahKeys.has('1:1'), true);
  assert.equal(res.nextCompletedAyahKeys.has('1:2'), false);
  assert.equal(res.nextAyahWindowsByKey.has('1:1'), true);
  assert.equal(res.nextAyahWindowsByKey.has('1:2'), false);
  assert.deepEqual(
    res.remainingQueue.map((w) => w.id),
    ['1:2:0', '1:2:1']
  );
});

test('findSmartRepeatTarget rewinds to earliest bad word within 2 ayahs or previous ayah', () => {
  const words = [
    makeWord(1, 1, 0),
    makeWord(1, 2, 0),
    makeWord(1, 2, 1),
    makeWord(1, 3, 0),
  ];

  const withBad = new Map<string, WordRecitationState>([
    ['1:1:0', { status: 'ok' }],
    ['1:2:1', { status: 'bad' }],
  ]);

  assert.deepEqual(
    findSmartRepeatTarget({
      words,
      wordStateMap: withBad,
      cursorAyahKey: '1:3',
      cursorWordIndex: 0,
    }),
    { ayahKey: '1:2', wordIndex: 1 }
  );

  // Without bad words, cursorWordIndex === 0 targets previous ayah
  const allOk = new Map<string, WordRecitationState>([['1:1:0', { status: 'ok' }]]);
  assert.deepEqual(
    findSmartRepeatTarget({
      words,
      wordStateMap: allOk,
      cursorAyahKey: '1:2',
      cursorWordIndex: 0,
    }),
    { ayahKey: '1:1', wordIndex: 0 }
  );
});

test('applySlidingWindowLock locks earliest alignedCount - 8 words when > 14 ahead', () => {
  const words = Array.from({ length: 20 }, (_, i) => makeWord(1, 1, i));
  const map = new Map<string, WordRecitationState>();
  const res = applySlidingWindowLock(words, map, 16);
  assert.equal(res.lockedCount, 8);
  assert.equal(res.activeQueueStartIdx, 8);
  assert.equal(res.nextMap.get('1:1:7')?.locked, true);
  assert.equal(res.nextMap.get('1:1:8')?.locked, undefined);
});
