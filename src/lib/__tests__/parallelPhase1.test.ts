import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildNeuralPrintoutTrace,
  type EngineToggleMap,
  type EngineWordPrediction,
} from '../engineCrossReference';
import { prefetchPageQariAudio } from '../quran/mushafLoader';
import { prefetchReciterNetSeconds } from '../audio/pace';

const ENABLED_TOGGLES: EngineToggleMap = {
  tilawaAligner: true,
  tajweedFormer: true,
  dspAcoustics: true,
  cloudWhisper: true,
  phonemeG2P: true,
  wav2vec2Ctc: false,
};

test('buildNeuralPrintoutTrace reports per-engine latencies and parallel wall-clock max', () => {
  const preds: EngineWordPrediction[] = [
    { engine: 'tilawaAligner', wordIndex0: 0, passed: true, confidence: 0.96, latencyMs: 18 },
    { engine: 'tajweedFormer', wordIndex0: 0, passed: true, confidence: 0.93, latencyMs: 14 },
    { engine: 'dspAcoustics', wordIndex0: 0, passed: true, confidence: 0.91, latencyMs: 4 },
    { engine: 'cloudWhisper', wordIndex0: 0, passed: true, confidence: 0.97, latencyMs: 62 },
    { engine: 'phonemeG2P', wordIndex0: 0, passed: true, confidence: 0.95, latencyMs: 9 },
  ];

  const trace = buildNeuralPrintoutTrace(preds, ENABLED_TOGGLES);
  assert.equal(trace.engineLatencyMs.cloudWhisper, 62);
  assert.equal(trace.engineLatencyMs.dspAcoustics, 4);
  // Parallel wall-clock is max (62ms), not sum (107ms)
  assert.equal(trace.totalWallClockMs, 62);

  const customTrace = buildNeuralPrintoutTrace(preds, ENABLED_TOGGLES, { totalWallClockMs: 68 });
  assert.equal(customTrace.totalWallClockMs, 68);
});

test('prefetchPageQariAudio pre-warms first 2 ayahs with active Qari slug via Promise.allSettled', async () => {
  const capturedUrls: string[] = [];
  const res = await prefetchPageQariAudio(
    [
      { surahNumber: 2, ayahNumber: 1 },
      { surahNumber: 2, ayahNumber: 2 },
      { surahNumber: 2, ayahNumber: 3 },
    ],
    'husary',
    async (urls) => {
      capturedUrls.push(...urls);
      return Promise.allSettled([
        Promise.resolve(3.2),
        Promise.reject(new Error('network blip')),
      ]);
    }
  );

  assert.equal(capturedUrls.length, 2);
  assert.match(capturedUrls[0], /002001\.mp3$/);
  assert.match(capturedUrls[1], /002002\.mp3$/);
  assert.match(capturedUrls[0], /Husary/i);
  assert.equal(res[0].status, 'fulfilled');
  assert.equal(res[1].status, 'rejected');
});

test('prefetchReciterNetSeconds handles empty URLs and deduplicates', async () => {
  const empty = await prefetchReciterNetSeconds([]);
  assert.deepEqual(empty, []);

  // In Node SSR, getReciterNetSeconds resolves 0 cleanly without throwing
  const settled = await prefetchReciterNetSeconds([
    'https://everyayah.com/data/Alafasy_128kbps/001001.mp3',
    'https://everyayah.com/data/Alafasy_128kbps/001001.mp3',
  ]);
  assert.equal(settled.length, 1);
  assert.equal(settled[0].status, 'fulfilled');
});
