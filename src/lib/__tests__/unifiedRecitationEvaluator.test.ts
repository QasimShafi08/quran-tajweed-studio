import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialTilawaTrackingState,
  applyTilawaEvent,
  dismissTilawaMistake,
  runReverifyReplaySession,
  buildTajweedLetterFindings,
  formatMistakeLabel,
  evaluateRecitationTake,
  getMushafWordHighlightState,
  splitUthmaniAyahWords,
  clampAyahToSurah,
  applyAtomicSurahAyahSelection,
  updateWeakSpotStats,
  type WeakSpotStatsState,
} from '../audio/unifiedRecitationEvaluator';
import { useEngineSettingsStore } from '../stores/engineSettingsStore';
import {
  PcmPreRollRingBuffer,
  applySoftPeakLimiter,
  primeTilawaSessionWithPreRoll,
  TilawaPcmBatcher,
  TakePcm16kRetainer,
} from '../audio/micStreamManager';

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

test('cross-references Tilawa word spans & checker with TajweedFormer V4 into Lahn Jali vs Lahn Khafi', () => {
  const expectedWords = ['بِسْمِ', 'اللَّهِ', 'الرَّحْمَٰنِ', 'الرَّحِيمِ'];
  let state = createInitialTilawaTrackingState();

  // Tilawa locks word 0 (200..480ms), word 1 (500..820ms), word 3 (1350..1800ms)
  state = applyTilawaEvent(
    state,
    { type: 'position', timeMs: 200, state: 'locked', observed: [{ word: { surah: 1, ayah: 1, word: 1 }, confidence: 0.95 }] },
    expectedWords
  );
  state = applyTilawaEvent(
    state,
    { type: 'position', timeMs: 480, state: 'locked', observed: [{ word: { surah: 1, ayah: 1, word: 1 }, confidence: 0.96 }] },
    expectedWords
  );
  state = applyTilawaEvent(
    state,
    { type: 'position', timeMs: 500, state: 'locked', observed: [{ word: { surah: 1, ayah: 1, word: 2 }, confidence: 0.95 }] },
    expectedWords
  );
  state = applyTilawaEvent(
    state,
    { type: 'position', timeMs: 820, state: 'locked', observed: [{ word: { surah: 1, ayah: 1, word: 2 }, confidence: 0.95 }] },
    expectedWords
  );
  state = applyTilawaEvent(
    state,
    { type: 'position', timeMs: 1350, state: 'locked', observed: [{ word: { surah: 1, ayah: 1, word: 4 }, confidence: 0.97 }] },
    expectedWords
  );
  state = applyTilawaEvent(
    state,
    { type: 'position', timeMs: 1800, state: 'locked', observed: [{ word: { surah: 1, ayah: 1, word: 4 }, confidence: 0.97 }] },
    expectedWords
  );

  // Tilawa confirms wrong_word on word 2 (index 2: ر vs و)
  state = applyTilawaEvent(
    state,
    {
      type: 'checker',
      id: 'chk-r-w',
      timeMs: 1120,
      state: 'confirmed',
      errorClass: 'wrong_word',
      location: { surah: 1, ayah: 1, word: 3 },
      expected: 'ر',
      observed: 'و',
      confidence: 0.92,
    },
    expectedWords
  );

  // Timed 20ms TajweedFormer telemetry: word 1 has flat Tafkheem, word 3 has cut-short Madd
  const timedTelemetrySamples = [
    {
      timeMs: 620,
      telemetry: {
        ghunnahProb: 0.2,
        ghunnahPct: 20,
        tafkheemProb: 0.25,
        tafkheemPct: 25,
        maddBeats: 1.8,
        consonantClarityPct: 88,
        makhrajHint: null,
        ghunnahAssessment: 'neutral' as const,
        tafkheemAssessment: 'too_light' as const,
        maddAssessment: 'neutral' as const,
        activeRule: null,
        coachingMessage: null,
        ema: { ghunnah: 0.2, tafkheem: 0.25 },
      },
    },
    {
      timeMs: 1550,
      telemetry: {
        ghunnahProb: 0.2,
        ghunnahPct: 20,
        tafkheemProb: 0.6,
        tafkheemPct: 60,
        maddBeats: 1.1,
        consonantClarityPct: 90,
        makhrajHint: null,
        ghunnahAssessment: 'neutral' as const,
        tafkheemAssessment: 'on_target' as const,
        maddAssessment: 'cut_short' as const,
        activeRule: null,
        coachingMessage: null,
        ema: { ghunnah: 0.2, tafkheem: 0.6 },
      },
    },
  ];

  const evalRes = evaluateRecitationTake({
    expectedWords,
    surahNumber: 1,
    ayahNumber: 1,
    tilawaTrackingState: state,
    timedTelemetrySamples,
    tajweedFormerFlagsByWord: {
      2: {
        wordFlagged: true,
        reasons: ['Missing alveolar tap on ر'],
      },
    },
  });

  // Both Tilawa & TajweedFormer agree on word 2 -> high-confidence Lahn Jali
  assert.equal(evalRes.lahnJaliFindings.length, 1);
  assert.equal(evalRes.lahnJaliFindings[0].wordIndex, 2);
  assert.equal(evalRes.lahnJaliFindings[0].highConfidence, true);
  assert.equal(evalRes.lahnJaliFindings[0].reason, 'Expected ر · Heard و');

  // Tilawa passed words 1 & 3 (locked), but TajweedFormer flagged Tafkheem & Madd -> Lahn Khafi notes
  assert.equal(evalRes.lahnKhafiNotes.length, 2);
  assert.deepEqual(
    evalRes.lahnKhafiNotes.map((n) => n.wordIndex),
    [1, 3]
  );
  assert.equal(evalRes.lahnKhafiNotes[0].tilawaStatus, 'locked');
  assert.match(evalRes.lahnKhafiNotes[0].reason, /Lahn Khafi:.*Tafkheem/);
  assert.match(evalRes.lahnKhafiNotes[1].reason, /Lahn Khafi:.*Madd/);
});

test('applyTilawaEvent unlocks acquiring words only when confidence >= 0.45', () => {
  const expectedWords = ['قُلْ', 'هُوَ', 'اللَّهُ'];
  let state = createInitialTilawaTrackingState();

  state = applyTilawaEvent(
    state,
    { type: 'position', timeMs: 120, state: 'acquiring', observed: [{ word: { surah: 112, ayah: 1, word: 1 }, confidence: 0.32 }] },
    expectedWords
  );
  assert.deepEqual(state.unlockedWordIndices, []);

  state = applyTilawaEvent(
    state,
    { type: 'position', timeMs: 240, state: 'acquiring', observed: [{ word: { surah: 112, ayah: 1, word: 1 }, confidence: 0.58 }] },
    expectedWords
  );
  assert.deepEqual(state.unlockedWordIndices, [0]);
});

test('splitUthmaniAyahWords strips opening Basmalah and attaches standalone Waqf marks', () => {
  const s33 = splitUthmaniAyahWords(
    33,
    1,
    'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ يَا أَيُّهَا النَّبِيُّ اتَّقِ اللَّهَ وَلَا تُطِعِ الْكَافِرِينَ وَالْمُنَافِقِينَ ۗ إِنَّ اللَّهَ كَانَ عَلِيمًا حَكِيمًا'
  );
  assert.equal(s33[0], 'يَا');
  assert.equal(s33[8], 'وَالْمُنَافِقِينَ ۗ');
  assert.equal(s33.length, 14);

  const s2 = splitUthmaniAyahWords(
    2,
    2,
    'ذَٰلِكَ الْكِتَابُ لَا رَيْبَ ۛ فِيهِ ۛ هُدًى لِّلْمُتَّقِينَ'
  );
  assert.deepEqual(s2, [
    'ذَٰلِكَ',
    'الْكِتَابُ',
    'لَا',
    'رَيْبَ ۛ',
    'فِيهِ ۛ',
    'هُدًى',
    'لِّلْمُتَّقِينَ',
  ]);
});

test('clampAyahToSurah and applyAtomicSurahAyahSelection prevent Ayah 32 / 7 and update surah+ayah atomically', () => {
  // Al-Fatihah (Surah 1) has 7 ayahs -> ayah 32 must clamp to 7 (never 32/7)
  assert.equal(clampAyahToSurah(32, 7), 7);
  assert.equal(clampAyahToSurah(0, 7), 1);
  assert.equal(clampAyahToSurah(-3, 7), 1);

  // Atomic selection from Recite-to-Find updates both surah and ayah together
  const atomic = applyAtomicSurahAyahSelection(2, 32, 286);
  assert.deepEqual(atomic, { surah: 2, ayah: 32 });
});

test('Al-Fatihah Ayah 1 (Bismillah) tracks words 1..4 and advances into Ayah 2', () => {
  const ayah1Words = splitUthmaniAyahWords(1, 1, 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ');
  assert.equal(ayah1Words.length, 4);

  let state = createInitialTilawaTrackingState();
  state = applyTilawaEvent(
    state,
    { type: 'position', timeMs: 650, state: 'locked', observed: [{ word: { surah: 1, ayah: 1, word: 4 }, confidence: 0.94 }] },
    ayah1Words
  );
  assert.equal(state.activeWordRef?.ayah, 1);
  assert.equal(state.activeWordIndex0, 3);

  state = applyTilawaEvent(
    state,
    { type: 'position', timeMs: 920, state: 'locked', observed: [{ word: { surah: 1, ayah: 2, word: 1 }, confidence: 0.95 }] },
    ['الْحَمْدُ', 'لِلَّهِ', 'رَبِّ', 'الْعَالَمِينَ']
  );
  assert.equal(state.activeWordRef?.ayah, 2);
  assert.equal(state.activeWordIndex0, 0);
});

test('Instant Mistake Mode: suspected -> confirmed -> resolved underline clearing, haltOnMistake cursor gating, and false-positive dismissal', () => {
  const expectedWords = ['الْحَمْدُ', 'لِلَّهِ', 'رَبِّ', 'الْعَالَمِينَ'];

  // 1. Preset enables Tilawa + Retraction and mutes secondary Tajweed duration coaching
  useEngineSettingsStore.getState().resetEngineSettings();
  useEngineSettingsStore.getState().applyInstantMistakePreset(true);
  const preset = useEngineSettingsStore.getState();
  assert.equal(preset.instantMistakeMode, true);
  assert.equal(preset.tilawaNeuralEnabled, true);
  assert.equal(preset.selfCorrectionRetractionEnabled, true);
  assert.equal(preset.tajweedDspEnabled, false);
  assert.equal(preset.postTakeHarakahEnabled, false);
  assert.equal(preset.haltOnMistake, false);

  // 2. suspected -> confirmed -> resolved underline clearing + highlight states
  let state = createInitialTilawaTrackingState();
  state = applyTilawaEvent(
    state,
    {
      type: 'checker',
      id: 'm-1',
      timeMs: 320,
      state: 'suspected',
      errorClass: 'wrong_word',
      location: { surah: 1, ayah: 2, word: 2 },
      expected: 'لِلَّهِ',
      observed: 'لِلَّهَ',
      confidence: 0.72,
    },
    expectedWords,
    { haltOnMistake: true }
  );
  assert.equal(state.suspectedMistakes.length, 1);
  assert.equal(state.confirmedMistakes.length, 0);
  assert.equal(state.haltedAtWordIndex0, 1);
  assert.equal(
    getMushafWordHighlightState(
      {
        surah: 1,
        ayah: 2,
        wordIndex: 1,
        confidence: 0.85,
        suspectedErrorIndices: state.suspectedMistakes.map((m) => m.wordIndex0),
      },
      1,
      2,
      1
    ),
    'suspected'
  );

  // While halted on wordIndex 1, a subsequent position event on word 3 must keep active cursor gated at 1
  state = applyTilawaEvent(
    state,
    {
      type: 'position',
      timeMs: 450,
      state: 'locked',
      observed: [{ word: { surah: 1, ayah: 2, word: 3 }, confidence: 0.91 }],
    },
    expectedWords,
    { haltOnMistake: true }
  );
  assert.equal(state.activeWordIndex0, 1);

  // Confirm mistake -> solid crimson 'error'
  state = applyTilawaEvent(
    state,
    {
      type: 'checker',
      id: 'm-1',
      timeMs: 500,
      state: 'confirmed',
      errorClass: 'wrong_word',
      location: { surah: 1, ayah: 2, word: 2 },
      expected: 'لِلَّهِ',
      observed: 'لِلَّهَ',
      confidence: 0.88,
    },
    expectedWords,
    { haltOnMistake: true }
  );
  assert.equal(state.confirmedMistakes.length, 1);
  assert.equal(state.suspectedMistakes.length, 0);
  assert.equal(
    getMushafWordHighlightState(
      {
        surah: 1,
        ayah: 2,
        wordIndex: 1,
        confidence: 0.88,
        flaggedErrorIndices: state.confirmedMistakes.map((m) => m.wordIndex0),
      },
      1,
      2,
      1
    ),
    'error'
  );

  // Reciter self-corrects -> resolved clears error underline, releases halt, and marks word as 'resolved'
  state = applyTilawaEvent(
    state,
    {
      type: 'checker',
      id: 'm-1',
      timeMs: 740,
      state: 'resolved',
      errorClass: 'wrong_word',
      location: { surah: 1, ayah: 2, word: 2 },
      confidence: 0.94,
    },
    expectedWords,
    { haltOnMistake: true }
  );
  assert.equal(state.confirmedMistakes.length, 0);
  assert.equal(state.haltedAtWordIndex0, null);
  assert.deepEqual(state.resolvedMistakeIndices, [1]);
  assert.equal(
    getMushafWordHighlightState(
      {
        surah: 1,
        ayah: 2,
        wordIndex: 2,
        confidence: 0.94,
        resolvedWordIndices: state.resolvedMistakeIndices,
      },
      1,
      2,
      1
    ),
    'resolved'
  );

  // 3. False-positive dismissal clears confirmed mistake & releases halt
  state = applyTilawaEvent(
    state,
    {
      type: 'checker',
      id: 'm-2',
      timeMs: 900,
      state: 'confirmed',
      errorClass: 'omitted_word',
      location: { surah: 1, ayah: 2, word: 4 },
      expected: 'الْعَالَمِينَ',
      confidence: 0.81,
    },
    expectedWords,
    { haltOnMistake: true }
  );
  assert.equal(state.confirmedMistakes.length, 1);
  assert.equal(state.haltedAtWordIndex0, 3);

  state = dismissTilawaMistake(state, 'm-2');
  assert.equal(state.confirmedMistakes.length, 0);
  assert.equal(state.haltedAtWordIndex0, null);
  assert.ok(state.dismissedMistakeIds.includes('m-2'));

  useEngineSettingsStore.getState().resetEngineSettings();
});

test('Word-1 cold-start pre-roll flush, adaptive batching, acquiring >= 0.38 highlight & Wasl sequential stepping', async () => {
  // 1. 160ms silence anchor (2,560) + 320ms pre-roll (5,120) flush on take start + 1.35x tanh limiter
  const boosted = applySoftPeakLimiter(new Float32Array([0.5, -0.5, 1.0]), 1.35);
  assert.ok(boosted[0] > 0.5 && boosted[0] < 1.0);
  assert.ok(boosted[2] < 1.0);

  const ring = new PcmPreRollRingBuffer(5120);
  const warmSamples = new Float32Array(5120);
  warmSamples.fill(0.12);
  ring.write(warmSamples);

  const pushedPayloads: Float32Array[] = [];
  const totalPrimed = await primeTilawaSessionWithPreRoll(
    {
      async pushAudio(samples: Float32Array) {
        pushedPayloads.push(samples);
        return [];
      },
    },
    ring.snapshot()
  );
  assert.equal(totalPrimed, 2560 + 5120);
  assert.equal(pushedPayloads[0].length, 7680);
  assert.equal(pushedPayloads[0][0], 0); // 160ms silence anchor
  assert.ok(Math.abs(pushedPayloads[0][2560] - 0.12) < 1e-5); // 320ms pre-roll

  // Adaptive TilawaPcmBatcher: 64ms (1,024) for first 1.5s (24,000 samples), then 128ms (2,048)
  const batcher = new TilawaPcmBatcher(2048, 1024, 24000);
  const chunkSizes: number[] = [];
  for (let i = 0; i < 26; i++) {
    batcher.push(new Float32Array(1024), (c) => chunkSizes.push(c.length));
  }
  assert.equal(chunkSizes[0], 1024);
  assert.equal(chunkSizes[chunkSizes.length - 1], 2048);

  // 2. Immediate Word-1 cursor highlight on acquiring (confidence >= 0.38)
  const words = ['بِسْمِ', 'اللَّهِ', 'الرَّحْمَٰنِ', 'الرَّحِيمِ'];
  let state = createInitialTilawaTrackingState();
  state = applyTilawaEvent(
    state,
    {
      type: 'position',
      timeMs: 90,
      state: 'acquiring',
      observed: [{ word: { surah: 1, ayah: 1, word: 1 }, confidence: 0.41 }],
    },
    words
  );
  assert.equal(state.activeWordIndex0, 0);
  assert.deepEqual(state.unlockedWordIndices, [0]);

  // 3. Sequential stepping across linked Wasl word pairs (Word 1 -> Word 2 when jump > 1 in < 180ms)
  state = applyTilawaEvent(
    state,
    {
      type: 'position',
      timeMs: 210, // +120ms (< 180ms)
      state: 'locked',
      observed: [{ word: { surah: 1, ayah: 1, word: 3 }, confidence: 0.89 }],
    },
    words
  );
  // Must step smoothly through Word 2 (index 1) instead of skipping straight to Word 3 (index 2)
  assert.equal(state.activeWordIndex0, 1);
  assert.deepEqual(state.unlockedWordIndices, [0, 1]);
});

test('TakePcm16kRetainer caps buffer and runReverifyReplaySession overturns transient live false positive', async () => {
  const retainer = new TakePcm16kRetainer(32000);
  retainer.push(new Float32Array(20000));
  retainer.push(new Float32Array(20000));
  assert.equal(retainer.getTotalSamples(), 32000);

  const pushedLengths: number[] = [];
  let ended = false;
  let disposed = false;
  const listeners: Array<(ev: any) => void> = [];

  const mockSession = {
    subscribe(fn: (ev: any) => void) {
      listeners.push(fn);
      return () => {};
    },
    async pushAudio(samples: Float32Array) {
      pushedLengths.push(samples.length);
      return [];
    },
    async end() {
      ended = true;
      for (const fn of listeners) {
        fn({
          type: 'position',
          timeMs: 300,
          state: 'locked',
          observed: [{ word: { surah: 1, ayah: 2, word: 4 }, confidence: 0.94 }],
        });
      }
      return [];
    },
    dispose() {
      disposed = true;
    },
    mistakes() {
      return [];
    },
    evidence() {
      return [{ confidence: 0.92 }, { confidence: 0.96 }];
    },
  };

  const result = await runReverifyReplaySession({
    session: mockSession,
    pcm16k: new Float32Array(5000),
    expectedWords: ['الْحَمْدُ', 'لِلَّهِ', 'رَبِّ', 'الْعَالَمِينَ'],
    surah: 1,
    fromAyah: 2,
    liveMistakesCount: 1,
  });

  // 2560 lead-in + [2048, 2048, 904] chunks + 7680 trailing silence
  assert.equal(pushedLengths[0], 2560);
  assert.equal(pushedLengths[1], 2048);
  assert.equal(pushedLengths[pushedLengths.length - 1], 7680);
  assert.equal(ended, true);
  assert.equal(disposed, true);
  assert.equal(result.liveMistakesCount, 1);
  assert.equal(result.replayMistakesCount, 0);
  assert.equal(result.overturnedCount, 1);
  assert.equal(result.overturnedAll, true);
  assert.equal(result.avgPhonemeConfidence, 0.94);
});

test('buildTajweedLetterFindings emits category letter_makhraj, exact charIndexInWord & Makhraj tip', () => {
  const words = ['اهْدِنَا', 'الصِّرَاطَ', 'الْمُسْتَقِيمَ'];
  let state = createInitialTilawaTrackingState();
  state = applyTilawaEvent(
    state,
    {
      type: 'checker',
      id: 'makhraj-1',
      timeMs: 420,
      state: 'confirmed',
      errorClass: 'wrong_word',
      location: { surah: 1, ayah: 6, word: 2 },
      expected: 'الصراط',
      observed: 'السراط',
      confidence: 0.9,
    },
    words
  );

  const findings = buildTajweedLetterFindings(state.confirmedMistakes);
  assert.equal(findings.length, 1);
  assert.equal(findings[0].category, 'letter_makhraj');
  assert.equal(findings[0].badge, 'LETTER SWAP');
  assert.equal(findings[0].expectedChar, 'ص');
  assert.equal(findings[0].heardChar, 'س');
  assert.equal(findings[0].charIndexInWord, 2); // 'ا' (0), 'ل' (1), 'ص' (2) in 'الصِّرَاطَ'
  assert.match(findings[0].makhrajTip, /Tafkheem/i);
});

test('Word-1 omitted_word is suppressed when Word 2 locks <= 1100ms on Surah 78:1 & formatMistakeLabel never renders raw enums', () => {
  const words = ['عَمَّ', 'يَتَسَاءَلُونَ'];
  let state = createInitialTilawaTrackingState();

  // Cold-start omitted_word on Word 1 (عَمَّ) at 180ms
  state = applyTilawaEvent(
    state,
    {
      type: 'checker',
      id: 'w1-cold-omit',
      timeMs: 180,
      state: 'confirmed',
      errorClass: 'omitted_word',
      location: { surah: 78, ayah: 1, word: 1 },
      expected: 'عَمَّ',
      confidence: 0.7,
    },
    words
  );
  assert.equal(state.confirmedMistakes.length, 1);

  // Word 2 (يَتَسَاءَلُونَ) locks cleanly at 720ms (<= 1100ms from speech onset)
  state = applyTilawaEvent(
    state,
    {
      type: 'position',
      timeMs: 720,
      state: 'locked',
      observed: [{ word: { surah: 78, ayah: 1, word: 2 }, confidence: 0.92 }],
    },
    words
  );
  assert.equal(state.confirmedMistakes.length, 0);
  assert.ok(state.unlockedWordIndices.includes(0));
  assert.ok(state.unlockedWordIndices.includes(1));

  // Human-readable mistake formatting never exposes raw enum keys
  const omittedLabel = formatMistakeLabel({
    errorClass: 'omitted_word',
    expectedWord: 'عَمَّ',
    observedWord: 'omitted_word',
  });
  assert.equal(omittedLabel, 'Missed / Skipped Word');
  assert.ok(!omittedLabel.includes('omitted_word'));
  assert.ok(!omittedLabel.includes('Heard'));

  const addedLabel = formatMistakeLabel({
    errorClass: 'added_word',
    expectedWord: 'عَمَّ',
  });
  assert.equal(addedLabel, 'Extra Word Inserted');

  const wrongLabel = formatMistakeLabel({
    errorClass: 'wrong_word',
    expectedWord: 'صِرَاطَ',
    observedWord: 'سراط',
  });
  assert.equal(wrongLabel, 'Expected صِرَاطَ · Heard سراط');
});

test('Isti\'adhah and Bismillah preamble before Surah 78:1 and 2:255 produces 0 mistakes in live and replay modes', async () => {
  const words78 = ['عَمَّ', 'يَتَسَاءَلُونَ'];
  let state = createInitialTilawaTrackingState();

  // Isti'adhah before Surah 78:1
  state = applyTilawaEvent(
    state,
    {
      type: 'checker',
      id: 'pre-1',
      timeMs: 180,
      state: 'confirmed',
      errorClass: 'added_word',
      location: { surah: 78, ayah: 1, word: 1 },
      observed: 'أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ',
      confidence: 0.9,
    },
    words78,
    { surah: 78, fromAyah: 1 }
  );
  assert.equal(state.preambleState, 'istiadhah');
  assert.equal(state.confirmedMistakes.length, 0);

  // Bismillah before Surah 78:1
  state = applyTilawaEvent(
    state,
    {
      type: 'checker',
      id: 'pre-2',
      timeMs: 520,
      state: 'confirmed',
      errorClass: 'wrong_word',
      location: { surah: 78, ayah: 1, word: 1 },
      expected: 'عَمَّ',
      observed: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
      confidence: 0.88,
    },
    words78,
    { surah: 78, fromAyah: 1 }
  );
  assert.equal(state.preambleState, 'bismillah');
  assert.equal(state.confirmedMistakes.length, 0);

  // Seamless lock onto Word 1 & Word 2 of Surah 78:1
  state = applyTilawaEvent(
    state,
    {
      type: 'position',
      timeMs: 900,
      state: 'locked',
      observed: [{ word: { surah: 78, ayah: 1, word: 1 }, confidence: 0.94 }],
    },
    words78,
    { surah: 78, fromAyah: 1 }
  );
  state = applyTilawaEvent(
    state,
    {
      type: 'position',
      timeMs: 1250,
      state: 'locked',
      observed: [{ word: { surah: 78, ayah: 1, word: 2 }, confidence: 0.95 }],
    },
    words78,
    { surah: 78, fromAyah: 1 }
  );
  assert.equal(state.ayahLocked, true);
  assert.equal(state.confirmedMistakes.length, 0);
  assert.deepEqual(state.unlockedWordIndices, [0, 1]);

  // Full-clip replay over Surah 2:255 also absorbs Isti'adhah + Bismillah with 0 mistakes
  const words255 = ['اللَّهُ', 'لَا', 'إِلَٰهَ', 'إِلَّا', 'هُوَ'];
  const listeners: Array<(ev: any) => void> = [];
  const replay = await runReverifyReplaySession({
    session: {
      subscribe(fn) {
        listeners.push(fn);
        return () => {};
      },
      async pushAudio() {
        return [];
      },
      async end() {
        for (let w = 1; w <= words255.length; w++) {
          for (const fn of listeners) {
            fn({
              type: 'position',
              timeMs: 900 + w * 250,
              state: 'locked',
              observed: [{ word: { surah: 2, ayah: 255, word: w }, confidence: 0.92 }],
            });
          }
        }
      },
      dispose() {},
      mistakes() {
        return [
          {
            id: 'replay-pre-1',
            state: 'confirmed',
            errorClass: 'added_word',
            location: { surah: 2, ayah: 255, word: 1 },
            observed: 'أعوذ بالله من الشيطان الرجيم بسم الله الرحمن الرحيم',
            timeMs: 250,
            confidence: 0.9,
          },
        ];
      },
      evidence() {
        return [{ confidence: 0.93 }];
      },
    },
    pcm16k: new Float32Array(8000),
    expectedWords: words255,
    surah: 2,
    fromAyah: 255,
  });

  assert.equal(replay.replayMistakesCount, 0);
  assert.deepEqual(replay.trackingState.unlockedWordIndices, [0, 1, 2, 3, 4]);
});

test('evaluateRecitationTake separates alignmentStatus from confidence-gated ruleCues', () => {
  const expectedWords = ['بِسْمِ', 'اللَّهِ', 'الرَّحْمَٰنِ', 'الرَّحِيمِ'];

  // High-confidence rule feedback with exact word alignment match
  const highConf = evaluateRecitationTake({
    expectedWords,
    surahNumber: 1,
    ayahNumber: 1,
    spokenText: 'بسم الله الرحمن الرحيم',
    avgGhunnahPct: 58,
    avgMaddPct: 86,
    avgQalqalahPct: 90,
    ruleCueConfidence: 0.85,
  });

  assert.equal(highConf.alignmentStatus.status, 'matched');
  assert.equal(highConf.alignmentStatus.hasLahnJali, false);
  const ghunnahCue = highConf.ruleCues.find((c) => c.category === 'ghunnah');
  const maddCue = highConf.ruleCues.find((c) => c.category === 'madd');
  assert.equal(ghunnahCue?.status, 'needs_attention');
  assert.equal(maddCue?.status, 'verified');
  assert.equal(highConf.flaggedWeakness?.ruleId, 'hafs-01-ghunnah');

  // Low-confidence acoustic take should NOT falsely flag Tajweed rule errors
  const lowConf = evaluateRecitationTake({
    expectedWords,
    surahNumber: 1,
    ayahNumber: 1,
    spokenText: 'بسم الله الرحمن الرحيم',
    avgGhunnahPct: 45,
    ruleCueConfidence: 0.35,
  });
  assert.equal(lowConf.alignmentStatus.status, 'matched');
  assert.equal(lowConf.ruleCues[0]?.status, 'insufficient_confidence');
  assert.equal(lowConf.flaggedWeakness, null);
});

test('updateWeakSpotStats aggregates non-PII per-rule and per-ayah counts', () => {
  let stats: WeakSpotStatsState = { byRule: {}, byAyah: {}, totalFlags: 0, updatedAt: 0 };
  stats = updateWeakSpotStats(stats, { ruleId: 'hafs-01-ghunnah', surahNumber: 1, ayahNumber: 1 }, 100);
  stats = updateWeakSpotStats(stats, { ruleId: 'hafs-01-ghunnah', surahNumber: 1, ayahNumber: 1 }, 200);
  stats = updateWeakSpotStats(stats, { ruleId: 'hafs-08-madd-muttasil', surahNumber: 2, ayahNumber: 255 }, 300);

  assert.equal(stats.totalFlags, 3);
  assert.equal(stats.byRule['hafs-01-ghunnah'], 2);
  assert.equal(stats.byRule['hafs-08-madd-muttasil'], 1);
  assert.equal(stats.byAyah['1:1'], 2);
  assert.equal(stats.byAyah['2:255'], 1);
});
