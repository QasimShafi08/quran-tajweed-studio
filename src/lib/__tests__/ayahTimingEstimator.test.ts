import test from 'node:test';
import assert from 'node:assert/strict';
import {
  estimateAyahWordTimings,
  findWordIndexAtTime,
  computeLivePacingDelta,
  buildWordDurationComparisons,
} from '../audio/ayahTimingEstimator';

test('estimateAyahWordTimings weights 6-beat Madd words heavier than short words and sums to totalDurationSec', () => {
  // Al-Fatihah 1:7 ends with وَلَا الضَّالِّينَ (6-beat Madd Lazim + Shaddah)
  const words = ['وَلَا', 'الضَّالِّينَ'];
  const timings = estimateAyahWordTimings(words, 4.0, 260, { surahNumber: 1, ayahNumber: 7 });
  assert.equal(timings.length, 2);
  assert.ok(timings[1].durationSec > timings[0].durationSec, 'Madd Lazim word should receive more duration');
  assert.equal(timings[0].startSec, 0);
  assert.ok(Math.abs(timings[1].endSec - 4.0) < 1e-6);
  assert.ok(timings[1].targetBeats >= 6);
});

test('findWordIndexAtTime and computeLivePacingDelta resolve intervals and pacing labels accurately', () => {
  const words = ['بِسْمِ', 'اللَّهِ', 'الرَّحْمَٰنِ', 'الرَّحِيمِ'];
  const timings = estimateAyahWordTimings(words, 4.8, 260, { surahNumber: 1, ayahNumber: 1 });

  assert.equal(findWordIndexAtTime(timings, 0.1), 0);
  assert.equal(findWordIndexAtTime(timings, 4.7), 3);

  const midFirst = (timings[0].startSec + timings[0].endSec) / 2;
  const onPace = computeLivePacingDelta(timings, 0, midFirst);
  assert.equal(onPace.tone, 'on_pace');
  assert.equal(onPace.label, 'On Pace');

  const midLast = (timings[3].startSec + timings[3].endSec) / 2;
  const rushing = computeLivePacingDelta(timings, 3, midLast - 0.6);
  assert.equal(rushing.tone, 'rushing');
  assert.ok(rushing.label.startsWith('Rushing'));

  const holding = computeLivePacingDelta(timings, 0, midFirst + 0.5);
  assert.equal(holding.tone, 'holding');
  assert.ok(holding.label.startsWith('Holding'));
});

test('buildWordDurationComparisons pairs Qari estimated duration with user decoded timings', () => {
  const words = ['الْحَمْدُ', 'لِلَّهِ'];
  const timings = estimateAyahWordTimings(words, 2.4, 260, { surahNumber: 1, ayahNumber: 2 });
  const rows = buildWordDurationComparisons(
    timings,
    [
      { firstMs: 0, lastMs: 1100 },
      { firstMs: 1100, lastMs: 2400 },
    ],
    [
      { wordIndex: 0, score: 95, status: 'mastered', reasons: [] },
      { wordIndex: 1, score: 85, status: 'needs_polish', reasons: ['Madd cut short'] },
    ]
  );
  assert.equal(rows.length, 2);
  assert.equal(rows[0].userDurationSec, 1.1);
  assert.equal(rows[1].userDurationSec, 1.3);
  assert.equal(rows[1].status, 'needs_polish');
});
