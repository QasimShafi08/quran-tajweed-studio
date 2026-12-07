import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculatePaceMetrics,
  computeBufferNetSeconds,
  mergeVoicedDurationMs,
} from '../audio/pace';
import { normalizeArabicSkeleton, reshapeTokens } from '../asr/reshape';
import { buildTajweedClusters, toArabicIndicDigits } from '../mushaf/tajweedClusters';

test('mergeVoicedDurationMs merges gaps <= 250ms and strips silences > 250ms', () => {
  const frames = [
    { tMs: 0, durationMs: 20, voiced: true },
    { tMs: 120, durationMs: 20, voiced: true }, // gap 100ms <= 250ms -> merged (0..140ms)
    { tMs: 600, durationMs: 20, voiced: true }, // gap 460ms > 250ms -> separate (600..620ms)
  ];
  assert.equal(mergeVoicedDurationMs(frames, 250), 160);
});

test('computeBufferNetSeconds strips silence from decoded PCM and calculatePaceMetrics classifies status', () => {
  const sampleRate = 16000;
  const totalSamples = sampleRate * 2; // 2s total
  const pcm = new Float32Array(totalSamples);
  // 0.5s active speech in the first half-second
  for (let i = 0; i < sampleRate * 0.5; i += 1) {
    pcm[i] = 0.2 * Math.sin((2 * Math.PI * 220 * i) / sampleRate);
  }
  const netSec = computeBufferNetSeconds(pcm, sampleRate, 250);
  assert.ok(netSec >= 0.45 && netSec <= 0.6, `Expected ~0.5s net speaking, got ${netSec}`);

  assert.equal(calculatePaceMetrics(1.0, 2.0).status, 'fast');
  assert.equal(calculatePaceMetrics(2.0, 2.0).status, 'balanced');
  assert.equal(calculatePaceMetrics(2.0, 2.0).score, 100);
  assert.equal(calculatePaceMetrics(3.0, 2.0).status, 'slow');
});

test('reshapeTokens repairs 1-to-2 splits, 2-to-1 merges, stutters, and preserves sourceIndices', () => {
  const expected = normalizeArabicSkeleton('بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ');
  // 1-to-2 split: "بسمالله" -> ["بسم", "الله"], plus stutter on "الرحيم"
  const hypSplit = ['بسمالله', 'الرحمن', 'الرحيم', 'الرحيم'];
  const splitRes = reshapeTokens(hypSplit, expected, 0.85);
  assert.deepEqual(splitRes.tokens, ['بسم', 'الله', 'الرحمن', 'الرحيم']);
  assert.deepEqual(splitRes.sourceIndices, [0, 0, 1, 2]);
  assert.equal(splitRes.stats.splitsRepaired, 1);
  assert.equal(splitRes.stats.stuttersDropped, 1);

  // 2-to-1 merge: ["ال", "رحمن"] -> ["الرحمن"]
  const hypMerge = ['بسم', 'الله', 'ال', 'رحمن', 'الرحيم'];
  const mergeRes = reshapeTokens(hypMerge, expected, 0.85);
  assert.deepEqual(mergeRes.tokens, ['بسم', 'الله', 'الرحمن', 'الرحيم']);
  assert.deepEqual(mergeRes.sourceIndices, [0, 1, 3, 4]);
  assert.equal(mergeRes.stats.mergesRepaired, 1);
});

test('buildTajweedClusters keeps base letters with combining marks and merges same-rule clusters', () => {
  const raw = 'بِ[g[نَّ]]ا';
  const clusters = buildTajweedClusters(raw);
  assert.equal(clusters.length, 3);
  assert.deepEqual(clusters[0], { text: 'بِ', rule: null });
  assert.deepEqual(clusters[1], { text: 'نَّ', rule: 'g' });
  assert.deepEqual(clusters[2], { text: 'ا', rule: null });

  // Splitting tag inside a harakah never separates base letter from its combining mark
  const splitTag = '[g[ن]]َّ';
  const safe = buildTajweedClusters(splitTag);
  assert.equal(safe.length, 1);
  assert.deepEqual(safe[0], { text: 'نَّ', rule: 'g' });

  assert.equal(toArabicIndicDigits(12), '١٢');
});
