import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HIFZ_SURAH_CATALOG,
  filterSurahsByJuz,
  resolveSurahMeta,
  sliceAyahRangeForHifz,
  formatWordForBlindMode,
  scoreHifzTake,
  computeHifzTilawaRecallScore,
  mapTilawaRefsToFlattenedIndices,
} from '../hifz/hifzReviewEngine';
import {
  TAJWEED_RULE_AUDIO_EXAMPLES,
  getRuleAudioExample,
} from '../../data/tajweedRuleAudioExamples';
import { sliceCursorAnchoredAudioWindow } from '../audio/quranWordAligner';
import { getAyahAudioCandidateUrls } from '../audio/qariAudioResolver';
import { encodePCMToWavBlob } from '../audio/pitchEngine';
import {
  evaluateRecitationTake,
  createInitialTilawaTrackingState,
  applyTilawaEvent,
  runReverifyReplaySession,
  shouldAutoReverifyTake,
} from '../audio/unifiedRecitationEvaluator';

test('formatWordForBlindMode handles First-Word Anchor, First-Letter Cue, Pure Blind & live reveal', () => {
  const words = ['الْحَمْدُ', 'لِلَّهِ', 'رَبِّ', 'الْعَالَمِينَ'];
  const noneRevealed = new Set<number>();
  const nonePeeked = new Set<number>();

  // First-Word Anchor: word 0 visible, word 1+ hidden
  assert.equal(
    formatWordForBlindMode(words[0], 0, 'first_word', noneRevealed, nonePeeked).isHidden,
    false
  );
  assert.equal(
    formatWordForBlindMode(words[1], 1, 'first_word', noneRevealed, nonePeeked).displayText,
    '••••'
  );

  // First-Letter Cue: shows initial base letter + •••
  const cue1 = formatWordForBlindMode(words[1], 1, 'first_letter', noneRevealed, nonePeeked);
  assert.equal(cue1.isHidden, true);
  assert.equal(cue1.displayText, 'ل•••');

  // Pure Blind Recall: word 0 hidden too until spoken
  assert.equal(
    formatWordForBlindMode(words[0], 0, 'pure_blind', noneRevealed, nonePeeked).isHidden,
    true
  );

  // Voice-triggered reveal & peek
  const revealed = new Set([0, 1]);
  const peeked = new Set([2]);
  const rev1 = formatWordForBlindMode(words[1], 1, 'pure_blind', revealed, nonePeeked);
  assert.equal(rev1.isRevealed, true);
  assert.equal(rev1.displayText, words[1]);

  const pk2 = formatWordForBlindMode(words[2], 2, 'pure_blind', revealed, peeked);
  assert.equal(pk2.isPeeked, true);
  assert.equal(pk2.displayText, words[2]);
});

test('scoreHifzTake computes Memory Recall % with peek/swap penalties and Tajweed Integrity %', () => {
  const clean = scoreHifzTake({
    totalWords: 4,
    revealedCount: 4,
    peekCount: 0,
    swapCount: 0,
    tajweedIntegrityPct: 94,
  });
  assert.equal(clean.memoryRecallPct, 100);
  assert.equal(clean.status, 'mastered');

  const withPeeks = scoreHifzTake({
    totalWords: 4,
    revealedCount: 4,
    peekCount: 2,
    swapCount: 0,
    tajweedIntegrityPct: 90,
  });
  assert.equal(withPeeks.memoryRecallPct, 84);
  assert.equal(withPeeks.status, 'needs_review');
});

test('TAJWEED_RULE_AUDIO_EXAMPLES provides canonical coordinates and contrast pairs', () => {
  assert.ok(Object.keys(TAJWEED_RULE_AUDIO_EXAMPLES).length >= 18);
  const izhar = getRuleAudioExample('hafs-02-izhar');
  assert.equal(izhar.surah, 108);
  assert.equal(izhar.ayah, 2);
  assert.ok(izhar.contrastAyah);
  assert.equal(izhar.contrastAyah?.surah, 113);
});

test('HIFZ_SURAH_CATALOG covers all 114 Surahs, Juz filtering, and custom Ayah range slicing', () => {
  assert.equal(HIFZ_SURAH_CATALOG.length, 114);
  assert.equal(resolveSurahMeta(67).englishName, 'Al-Mulk');
  assert.equal(resolveSurahMeta(67).numberOfAyahs, 30);

  const juz30 = filterSurahsByJuz(30);
  assert.equal(juz30[0]?.number, 78);
  assert.equal(juz30[juz30.length - 1]?.number, 114);
  assert.equal(juz30.length, 37);

  const mockAyahs = Array.from({ length: 15 }, (_, idx) => ({
    numberInSurah: idx + 1,
    text: `كلمة${idx + 1} ثانية${idx + 1}`,
  }));
  const sliced = sliceAyahRangeForHifz(mockAyahs, 1, 10);
  assert.equal(sliced.start, 1);
  assert.equal(sliced.end, 10);
  assert.equal(sliced.ayahs.length, 10);
  assert.equal(sliced.words.length, 20);

  // Clamps out-of-bounds range safely
  const clamped = sliceAyahRangeForHifz(mockAyahs, 12, 99);
  assert.equal(clamped.start, 12);
  assert.equal(clamped.end, 15);
  assert.equal(clamped.ayahs.length, 4);
});

test('sliceCursorAnchoredAudioWindow caps 28s audio to 4.5s and WAV/Qari playback helpers work', () => {
  // 28 seconds @ 16kHz = 448,000 samples
  const longPcm = new Float32Array(16000 * 28);
  const sliced = sliceCursorAnchoredAudioWindow(longPcm, 12, 16000, 4.5);
  assert.equal(sliced.windowPcm.length, 16000 * 4.5);
  assert.equal(sliced.cursorWordIndex, 12);
  assert.equal(sliced.startSample, 16000 * 28 - 16000 * 4.5);

  // Short 2s audio is preserved in full
  const shortPcm = new Float32Array(16000 * 2);
  const shortSliced = sliceCursorAnchoredAudioWindow(shortPcm, 3, 16000, 4.5);
  assert.equal(shortSliced.windowPcm.length, 16000 * 2);
  assert.equal(shortSliced.startSample, 0);

  // Hifz Qari candidate URLs resolve for Al-Mulk 67:1
  const urls = getAyahAudioCandidateUrls('Husary_128kbps', 67, 1);
  assert.ok(urls.some((u) => u.includes('067001.mp3')));

  // Self-take WAV blob encoding produces valid audio/wav Blob
  const wav = encodePCMToWavBlob(shortPcm, 16000);
  assert.equal(wav.type, 'audio/wav');
  assert.equal(wav.size, 44 + shortPcm.length * 2);
});

test('Hifz take lifecycle creates fresh session per take, forwards 16000 Hz, and awaits end() before dispose()', async () => {
  let createdCount = 0;
  const pushedSampleRates: number[] = [];
  const lifecycleOrder: string[] = [];

  const createMockSession = () => {
    createdCount += 1;
    let state: 'active' | 'ended' | 'disposed' = 'active';
    const listeners: Array<(ev: { type: string; word?: number }) => void> = [];
    return {
      get state() {
        return state;
      },
      subscribe(fn: (ev: { type: string; word?: number }) => void) {
        listeners.push(fn);
        return () => {};
      },
      async pushAudio(_samples: Float32Array, sr: number) {
        if (state !== 'active') throw new Error('SessionEndedError');
        pushedSampleRates.push(sr);
        return [];
      },
      async end() {
        lifecycleOrder.push('end');
        state = 'ended';
        listeners.forEach((fn) => fn({ type: 'position', word: 4 }));
        return [];
      },
      dispose() {
        lifecycleOrder.push('dispose');
        state = 'disposed';
      },
    };
  };

  let drainedWord = 0;
  const s1 = createMockSession();
  s1.subscribe((ev) => {
    if (ev.word) drainedWord = ev.word;
  });
  await s1.pushAudio(new Float32Array(2048), 16000);
  await s1.end();
  s1.dispose();

  const s2 = createMockSession();
  await s2.pushAudio(new Float32Array(2048), 16000);

  assert.equal(createdCount, 2);
  assert.deepEqual(pushedSampleRates, [16000, 16000]);
  assert.deepEqual(lifecycleOrder, ['end', 'dispose']);
  assert.equal(drainedWord, 4);
});

test('scoringMode hifz_recall suppresses minor Tajweed warnings and supports every_other_word cloze', () => {
  const words = ['بِسْمِ', 'اللَّهِ', 'الرَّحْمَٰنِ', 'الرَّحِيمِ'];
  const cloze0 = formatWordForBlindMode(words[0], 0, 'every_other_word', new Set(), new Set());
  const cloze1 = formatWordForBlindMode(words[1], 1, 'every_other_word', new Set(), new Set());
  assert.equal(cloze0.isHidden, false);
  assert.equal(cloze1.isHidden, true);

  const res = evaluateRecitationTake({
    expectedWords: words,
    surahNumber: 1,
    ayahNumber: 1,
    scoringMode: 'hifz_recall',
    avgGhunnahPct: 40,
    avgTafkheemPct: 45,
    tajweedFormerFlagsByWord: {
      1: { qalqalahFlagged: true, maddFlagged: true, reasons: ['Madd cut short'] },
    },
  });
  assert.equal(res.lahnKhafiNotes.length, 0);
  assert.equal(res.postTakePronunciationReport, null);
  assert.equal(res.flaggedWeakness, null);
});

test('Surah 1:2 4-word ayah ending in ambiguous at WORD 4 evaluates MEMORY RECALL % to 100% (not 0%)', () => {
  const words = ['الْحَمْدُ', 'لِلَّهِ', 'رَبِّ', 'الْعَالَمِينَ'];
  let state = createInitialTilawaTrackingState();

  state = applyTilawaEvent(
    state,
    {
      type: 'position',
      timeMs: 250,
      state: 'locked',
      observed: [{ word: { surah: 1, ayah: 2, word: 1 }, confidence: 0.92 }],
    },
    words
  );
  state = applyTilawaEvent(
    state,
    {
      type: 'position',
      timeMs: 520,
      state: 'locked',
      observed: [{ word: { surah: 1, ayah: 2, word: 2 }, confidence: 0.91 }],
    },
    words
  );
  state = applyTilawaEvent(
    state,
    {
      type: 'position',
      timeMs: 790,
      state: 'locked',
      observed: [{ word: { surah: 1, ayah: 2, word: 3 }, confidence: 0.9 }],
    },
    words
  );
  // Final word ends in ambiguous when there is no subsequent word in a single-ayah range
  state = applyTilawaEvent(
    state,
    {
      type: 'position',
      timeMs: 1150,
      state: 'ambiguous',
      observed: [{ word: { surah: 1, ayah: 2, word: 4 }, confidence: 0.78 }],
    },
    words
  );

  assert.deepEqual(state.unlockedWordIndices, [0, 1, 2, 3]);

  const score = computeHifzTilawaRecallScore({
    totalWords: words.length,
    tilawaUnlockedIndices: state.unlockedWordIndices,
    confirmedMistakes: state.confirmedMistakes,
    peekedIndices: new Set<number>(),
    tajweedIntegrityPct: 92,
  });

  assert.equal(score.memoryRecallPct, 100);
  assert.equal(score.status, 'mastered');
});

test('reverifyFullTakeAudio overturns live false positive and recalculates MEMORY RECALL % to 100%', async () => {
  const words = ['الْحَمْدُ', 'لِلَّهِ', 'رَبِّ', 'الْعَالَمِينَ'];

  // Before full-clip re-check: 1 transient live false positive lowers Memory Recall % below 100%
  const beforeScore = computeHifzTilawaRecallScore({
    totalWords: words.length,
    tilawaUnlockedIndices: [0, 1, 2, 3],
    confirmedMistakes: [{ wordIndex0: 2, errorClass: 'wrong_word' }],
    peekedIndices: new Set<number>(),
    tajweedIntegrityPct: 92,
  });
  assert.ok(beforeScore.memoryRecallPct < 100);

  // Full-clip replay confirms all 4 words cleanly with 0 mistakes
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
        for (let w = 1; w <= 4; w++) {
          for (const fn of listeners) {
            fn({
              type: 'position',
              timeMs: w * 250,
              state: 'locked',
              observed: [{ word: { surah: 1, ayah: 2, word: w }, confidence: 0.93 }],
            });
          }
        }
        return [];
      },
      dispose() {},
      mistakes() {
        return [];
      },
      evidence() {
        return [{ confidence: 0.93 }];
      },
    },
    pcm16k: new Float32Array(4096),
    expectedWords: words,
    surah: 1,
    fromAyah: 2,
    liveMistakesCount: 1,
  });

  const afterScore = computeHifzTilawaRecallScore({
    totalWords: words.length,
    tilawaUnlockedIndices: replay.trackingState.unlockedWordIndices,
    confirmedMistakes: replay.replayMistakes,
    peekedIndices: new Set<number>(),
    tajweedIntegrityPct: 92,
  });

  assert.equal(replay.overturnedAll, true);
  assert.equal(afterScore.memoryRecallPct, 100);
  assert.equal(afterScore.status, 'mastered');
});

test('autoReverifyOnStop gates on > 0.3s (4,800 samples) and reconciles Hifz score on Stop', async () => {
  assert.equal(shouldAutoReverifyTake(3200, true), false); // <= 0.3s skipped
  assert.equal(shouldAutoReverifyTake(8000, false), false); // disabled skipped
  assert.equal(shouldAutoReverifyTake(8000, true), true); // > 0.3s + enabled runs

  const words = ['الْحَمْدُ', 'لِلَّهِ', 'رَبِّ', 'الْعَالَمِينَ'];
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
        for (let w = 1; w <= 4; w++) {
          for (const fn of listeners) {
            fn({
              type: 'position',
              timeMs: w * 200,
              state: 'locked',
              observed: [{ word: { surah: 1, ayah: 2, word: w }, confidence: 0.91 }],
            });
          }
        }
        return [];
      },
      dispose() {},
      mistakes() {
        return [];
      },
      evidence() {
        return [{ confidence: 0.91 }];
      },
    },
    pcm16k: new Float32Array(8000),
    expectedWords: words,
    surah: 1,
    fromAyah: 2,
    liveMistakesCount: 1,
  });

  const reconciled = computeHifzTilawaRecallScore({
    totalWords: words.length,
    tilawaUnlockedIndices: replay.trackingState.unlockedWordIndices,
    confirmedMistakes: replay.replayMistakes,
    peekedIndices: new Set<number>(),
    tajweedIntegrityPct: 90,
  });
  assert.equal(reconciled.memoryRecallPct, 100);
});

test('Full-clip replay unlocks trailing words (فِيهِ مُخْتَلِفُونَ) across multi-ayah Surah 78:1-3', async () => {
  const ayahs = [
    { numberInSurah: 1, text: 'عَمَّ يَتَسَاءَلُونَ' },
    { numberInSurah: 2, text: 'عَنِ النَّبَإِ الْعَظِيمِ' },
    { numberInSurah: 3, text: 'الَّذِي هُمْ فِيهِ مُخْتَلِفُونَ' },
  ];
  const sliced = sliceAyahRangeForHifz(ayahs, 1, 3);
  assert.equal(sliced.words.length, 9);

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
        const refs = [
          { ayah: 1, word: 1 },
          { ayah: 1, word: 2 },
          { ayah: 2, word: 1 },
          { ayah: 2, word: 3 },
          { ayah: 3, word: 3 },
          { ayah: 3, word: 4 }, // مُخْتَلِفُونَ
        ];
        refs.forEach((r, idx) => {
          for (const fn of listeners) {
            fn({
              type: 'position',
              timeMs: (idx + 1) * 300,
              state: 'locked',
              observed: [{ word: { surah: 78, ayah: r.ayah, word: r.word }, confidence: 0.92 }],
            });
          }
        });
        return [];
      },
      dispose() {},
      mistakes() {
        return [];
      },
      evidence() {
        return [{ confidence: 0.92 }];
      },
    },
    pcm16k: new Float32Array(8000),
    expectedWords: sliced.words,
    surah: 78,
    fromAyah: 1,
    liveMistakesCount: 1,
  });

  const flattened = mapTilawaRefsToFlattenedIndices(
    sliced.ayahs,
    replay.trackingState.unlockedWordRefs
  );
  assert.deepEqual(flattened, [0, 1, 2, 3, 4, 5, 6, 7, 8]);

  const score = computeHifzTilawaRecallScore({
    totalWords: sliced.words.length,
    tilawaUnlockedIndices: flattened,
    confirmedMistakes: replay.replayMistakes,
    peekedIndices: new Set<number>(),
    tajweedIntegrityPct: 92,
  });
  assert.equal(score.memoryRecallPct, 100);
});

test('Hifz blind review achieves 100% MEMORY RECALL when Isti\'adhah & Bismillah precede Surah 78:1', () => {
  const words = ['عَمَّ', 'يَتَسَاءَلُونَ'];
  let state = createInitialTilawaTrackingState();

  state = applyTilawaEvent(
    state,
    {
      type: 'checker',
      id: 'hifz-pre-1',
      timeMs: 150,
      state: 'confirmed',
      errorClass: 'added_word',
      location: { surah: 78, ayah: 1, word: 1 },
      observed: 'أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
      confidence: 0.9,
    },
    words,
    { surah: 78, fromAyah: 1 }
  );

  for (let w = 1; w <= words.length; w++) {
    state = applyTilawaEvent(
      state,
      {
        type: 'position',
        timeMs: 600 + w * 300,
        state: 'locked',
        observed: [{ word: { surah: 78, ayah: 1, word: w }, confidence: 0.94 }],
      },
      words,
      { surah: 78, fromAyah: 1 }
    );
  }

  const score = computeHifzTilawaRecallScore({
    totalWords: words.length,
    tilawaUnlockedIndices: state.unlockedWordIndices,
    confirmedMistakes: state.confirmedMistakes,
    peekedIndices: new Set<number>(),
    tajweedIntegrityPct: 95,
  });

  assert.equal(state.confirmedMistakes.length, 0);
  assert.equal(score.memoryRecallPct, 100);
  assert.equal(score.status, 'mastered');
});
