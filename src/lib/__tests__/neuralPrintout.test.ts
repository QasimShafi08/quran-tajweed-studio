import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildNeuralPrintoutTrace,
  type EngineToggleMap,
  type EngineWordPrediction,
} from '../engineCrossReference';

test('buildNeuralPrintoutTrace builds normalized fusion weights, DSP readings, and AGREE/CONFLICT flags', () => {
  const toggles: EngineToggleMap = {
    tilawaAligner: true,
    tajweedFormer: true,
    dspAcoustics: true,
    cloudWhisper: false,
    phonemeG2P: true,
    wav2vec2Ctc: false,
  };

  const predictions: EngineWordPrediction[] = [
    {
      engine: 'tilawaAligner',
      wordIndex0: 0,
      expectedWord: 'بِسْمِ',
      expectedPhonemes: 'b i s m i',
      passed: true,
      confidence: 0.96,
      latencyMs: 18,
    },
    {
      engine: 'dspAcoustics',
      wordIndex0: 0,
      expectedWord: 'بِسْمِ',
      expectedPhonemes: 'b i s m i',
      tajweedRule: 'clean',
      passed: true,
      confidence: 0.91,
      latencyMs: 4,
      durationMs: 360,
      f2DropHz: 90,
      nasalRatio: 0.21,
    },
    {
      engine: 'tajweedFormer',
      wordIndex0: 1,
      expectedWord: 'الرَّحْمَٰنِ',
      expectedPhonemes: 'a r r a ħ m aː n i',
      tajweedRule: 'madd_tabii',
      passed: false,
      confidence: 0.72,
      latencyMs: 15,
    },
    {
      engine: 'phonemeG2P',
      wordIndex0: 1,
      expectedWord: 'الرَّحْمَٰنِ',
      expectedPhonemes: 'a r r a ħ m aː n i',
      tajweedRule: 'madd_tabii',
      passed: true,
      confidence: 0.99,
      latencyMs: 3,
    },
  ];

  const trace = buildNeuralPrintoutTrace(predictions, toggles);

  assert.equal(trace.nodes.length, 6);
  const weightSum = trace.nodes.reduce((sum, n) => sum + n.fusionWeight, 0);
  assert.ok(Math.abs(weightSum - 1) < 0.03);

  const wav2vecNode = trace.nodes.find((n) => n.engine === 'wav2vec2Ctc');
  assert.equal(wav2vecNode?.enabled, false);
  assert.equal(wav2vecNode?.fusionWeight, 0);

  assert.equal(trace.rows.length, 2);
  assert.equal(trace.rows[0].status, 'AGREE');
  assert.equal(trace.rows[0].durationMs, 360);
  assert.equal(trace.rows[0].f2DropHz, 90);
  assert.equal(trace.rows[0].nasalRatio, 0.21);

  assert.equal(trace.rows[1].status, 'CONFLICT');
  assert.equal(trace.consensus.consensusScore, 50);
});
