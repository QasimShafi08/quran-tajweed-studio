import test from 'node:test';
import assert from 'node:assert/strict';
import {
  crossReferenceEnginePredictions,
  type EngineToggleMap,
  type EngineWordPrediction,
} from '../engineCrossReference';

const allEnabled: EngineToggleMap = {
  tilawaAligner: true,
  tajweedFormer: true,
  cloudWhisper: true,
  phonemeG2P: true,
};

test('crossReferenceEnginePredictions computes 100% consensus when all enabled engines agree', () => {
  const predictions: EngineWordPrediction[] = [
    { engine: 'tilawaAligner', wordIndex0: 0, expectedWord: 'بِسْمِ', passed: true, confidence: 0.96 },
    {
      engine: 'tajweedFormer',
      wordIndex0: 0,
      expectedWord: 'بِسْمِ',
      tajweedRule: 'clean',
      passed: true,
      confidence: 0.92,
    },
    { engine: 'cloudWhisper', wordIndex0: 0, expectedWord: 'بِسْمِ', passed: true, confidence: 0.97 },
    {
      engine: 'phonemeG2P',
      wordIndex0: 0,
      expectedWord: 'بِسْمِ',
      tajweedRule: 'clean',
      passed: true,
      confidence: 0.99,
    },
  ];

  const result = crossReferenceEnginePredictions(predictions, allEnabled);
  assert.equal(result.consensusScore, 100);
  assert.equal(result.activeEnginesCount, 4);
  assert.equal(result.agreedWordsCount, 1);
  assert.equal(result.disagreements.length, 0);
  assert.equal(result.summaryLabel, '100% Cross-Engine Consensus');
});

test('crossReferenceEnginePredictions flags disagreements and computes partial consensusScore', () => {
  const predictions: EngineWordPrediction[] = [
    // Word 0: full agreement
    { engine: 'tajweedFormer', wordIndex0: 0, expectedWord: 'قُلْ', passed: true, confidence: 0.9 },
    { engine: 'phonemeG2P', wordIndex0: 0, expectedWord: 'قُلْ', passed: true, confidence: 0.95 },
    // Word 1: pass/fail disagreement between TajweedFormer and Cloud Whisper
    {
      engine: 'tajweedFormer',
      wordIndex0: 1,
      expectedWord: 'أَعُوذُ',
      tajweedRule: 'ghunnah',
      passed: false,
      confidence: 0.78,
    },
    {
      engine: 'cloudWhisper',
      wordIndex0: 1,
      expectedWord: 'أَعُوذُ',
      passed: true,
      confidence: 0.94,
    },
  ];

  const result = crossReferenceEnginePredictions(predictions, allEnabled);
  assert.equal(result.consensusScore, 50);
  assert.equal(result.agreedWordsCount, 1);
  assert.equal(result.evaluatedWordsCount, 2);
  assert.equal(result.disagreements.length, 1);
  assert.equal(result.disagreements[0].wordIndex0, 1);
  assert.match(result.disagreements[0].reason, /TajweedFormer V4 vs\. Cloud Whisper/);
});

test('crossReferenceEnginePredictions ignores disabled engines and handles single-engine isolation', () => {
  const predictions: EngineWordPrediction[] = [
    { engine: 'tilawaAligner', wordIndex0: 0, passed: true, confidence: 0.91 },
    { engine: 'tajweedFormer', wordIndex0: 0, passed: false, tajweedRule: 'madd', confidence: 0.6 },
  ];

  const onlyTilawa: EngineToggleMap = {
    tilawaAligner: true,
    tajweedFormer: false,
    cloudWhisper: false,
    phonemeG2P: false,
  };

  const result = crossReferenceEnginePredictions(predictions, onlyTilawa);
  assert.equal(result.activeEnginesCount, 1);
  assert.equal(result.consensusScore, 91);
  assert.equal(result.disagreements.length, 0);
  assert.match(result.summaryLabel, /Single-Engine Mode/);
});
