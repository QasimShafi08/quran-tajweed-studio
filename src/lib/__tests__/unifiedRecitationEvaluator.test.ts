import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialTilawaTrackingState,
  applyTilawaEvent,
  evaluateRecitationTake,
  getMushafWordHighlightState,
} from '../audio/unifiedRecitationEvaluator';

test('applyTilawaEvent handles position events, word timeMs spans, and checker suspected -> confirmed -> resolved', () => {
  const expectedWords = ['بِسْمِ', 'اللَّهِ', 'الرَّحْمَٰنِ', 'الرَّحِيمِ'];
  let state = createInitialTilawaTrackingState();

  // Position lock on word 1 (1-based)
  state = applyTilawaEvent(
    state,
    {
      type: 'position',
      timeMs: 320,
      state: 'locked',
      observed: [{ word: { surah: 1, ayah: 1, word: 1 }, confidence: 0.96 }],
    },
    expectedWords
  );
  assert.equal(state.activeWordIndex0, 0);
  assert.deepEqual(state.unlockedWordIndices, [0]);
  assert.equal(state.wordTimeSpansMs[0].startMs, 320);

  // Suspected wrong_word on word 3 (ر vs و)
  state = applyTilawaEvent(
    state,
    {
      type: 'checker',
      id: 'chk-1',
      timeMs: 1100,
      state: 'suspected',
      errorClass: 'wrong_word',
      location: { surah: 1, ayah: 1, word: 3 },
      expected: 'ر',
      observed: 'و',
      confidence: 0.84,
    },
    expectedWords
  );
  assert.equal(state.confirmedMistakes.length, 0);
  assert.equal(state.mistakesById['chk-1']?.letterDiff?.expectedChar, 'ر');
  assert.equal(state.mistakesById['chk-1']?.letterDiff?.spokenChar, 'و');

  // Confirmed wrong_word on word 3
  state = applyTilawaEvent(
    state,
    {
      type: 'checker',
      id: 'chk-1',
      timeMs: 1450,
      state: 'confirmed',
      errorClass: 'wrong_word',
      location: { surah: 1, ayah: 1, word: 3 },
      expected: 'ر',
      observed: 'و',
      confidence: 0.93,
    },
    expectedWords
  );
  assert.equal(state.confirmedMistakes.length, 1);

  // Self-correction: resolved automatically unmarks chk-1
  state = applyTilawaEvent(
    state,
    {
      type: 'checker',
      id: 'chk-1',
      timeMs: 1900,
      state: 'resolved',
      errorClass: 'wrong_word',
      location: { surah: 1, ayah: 1, word: 3 },
      expected: 'ر',
      observed: 'ر',
      confidence: 0.95,
    },
    expectedWords
  );
  assert.equal(state.confirmedMistakes.length, 0);
  assert.equal(state.mistakesById['chk-1'], undefined);
});

test('applyTilawaEvent tracks omitted_word, added_word, and skipped_passage mistakes', () => {
  const expectedWords = ['الْحَمْدُ', 'لِلَّهِ', 'رَبِّ', 'الْعَالَمِينَ'];
  let state = createInitialTilawaTrackingState();

  state = applyTilawaEvent(
    state,
    {
      type: 'checker',
      id: 'omit-1',
      timeMs: 800,
      state: 'confirmed',
      errorClass: 'omitted_word',
      location: { surah: 1, ayah: 2, word: 2 },
      confidence: 0.9,
    },
    expectedWords
  );
  state = applyTilawaEvent(
    state,
    {
      type: 'checker',
      id: 'add-1',
      timeMs: 1200,
      state: 'confirmed',
      errorClass: 'added_word',
      location: { surah: 1, ayah: 2, word: 3 },
      observed: 'الرحمن',
      confidence: 0.88,
    },
    expectedWords
  );
  state = applyTilawaEvent(
    state,
    {
      type: 'checker',
      id: 'skip-1',
      timeMs: 1600,
      state: 'confirmed',
      errorClass: 'skipped_passage',
      location: { surah: 1, ayah: 2, word: 4 },
      confidence: 0.92,
    },
    expectedWords
  );

  assert.equal(state.confirmedMistakes.length, 3);
  assert.deepEqual(
    state.confirmedMistakes.map((m) => m.errorClass),
    ['omitted_word', 'added_word', 'skipped_passage']
  );

  // evaluateRecitationTake flags Lahn Jali letter diff and Tajweed Lab drill link
  const evalRes = evaluateRecitationTake({
    expectedWords,
    surahNumber: 1,
    ayahNumber: 2,
    spokenText: 'الحمد لله وب العالمين',
  });
  assert.equal(evalRes.letterDiffs.length, 1);
  assert.equal(evalRes.letterDiffs[0].expectedChar, 'ر');
  assert.equal(evalRes.letterDiffs[0].spokenChar, 'و');
  assert.ok(evalRes.flaggedWeakness?.drillHref.startsWith('/tajweed-test?rule='));
});

test('getMushafWordHighlightState tracks active word, recited tint, errors, and ayah rollover', () => {
  const cursor1 = { surah: 67, ayah: 1, wordIndex: 2, confidence: 0.94, flaggedErrorIndices: [1] };
  assert.equal(getMushafWordHighlightState(cursor1, 67, 1, 0), 'recited');
  assert.equal(getMushafWordHighlightState(cursor1, 67, 1, 1), 'error');
  assert.equal(getMushafWordHighlightState(cursor1, 67, 1, 2), 'active');
  assert.equal(getMushafWordHighlightState(cursor1, 67, 1, 3), 'idle');
  assert.equal(getMushafWordHighlightState(cursor1, 67, 2, 0), 'idle');

  // Advances into Ayah 2
  const cursor2 = { surah: 67, ayah: 2, wordIndex: 1, confidence: 0.91 };
  assert.equal(getMushafWordHighlightState(cursor2, 67, 1, 5), 'recited');
  assert.equal(getMushafWordHighlightState(cursor2, 67, 2, 0), 'recited');
  assert.equal(getMushafWordHighlightState(cursor2, 67, 2, 1), 'active');
  assert.equal(getMushafWordHighlightState(null, 67, 2, 1), 'idle');
});
