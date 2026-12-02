import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzePostTakePronunciation,
  isHafsImalahException,
} from '../audio/postTakePronunciationAnalyzer';
import { evaluateRecitationTake } from '../audio/unifiedRecitationEvaluator';

test('postTakePronunciationAnalyzer classifies Fathah, Kasrah, Dammah & Shaddah duration thresholds', () => {
  const expectedWords = ['بِسْمِ', 'قُلْ', 'رَبِّ', 'قَالَ'];
  const report = analyzePostTakePronunciation({
    expectedWords,
    surahNumber: 1,
    ayahNumber: 1,
    syntheticWordFormants: {
      // Word 0 (بِسْمِ): clean Kasrah (F1 low, F2 high)
      0: { f1Hz: 340, f2Hz: 2100, shaddahDurationMs: null },
      // Word 1 (قُلْ): unrounded Dammah (F2 too high -> harakah_drift)
      1: { f1Hz: 390, f2Hz: 1520, shaddahDurationMs: null },
      // Word 2 (رَبِّ): short Shaddah hold (85ms < 120ms threshold)
      2: { f1Hz: 420, f2Hz: 1850, shaddahDurationMs: 85 },
      // Word 3 (قَالَ): clean Fathah (F1 high, mid F2)
      3: { f1Hz: 680, f2Hz: 1420, shaddahDurationMs: null },
    },
  });

  assert.equal(report.analyzedWordsCount, 4);
  assert.equal(report.cleanWordsCount, 2);
  assert.equal(report.flaggedWords.length, 2);

  assert.equal(report.flaggedWords[0].wordIndex, 1);
  assert.equal(report.flaggedWords[0].status, 'harakah_drift');
  assert.match(report.flaggedWords[0].summaryLabel, /Ḍammah lip-rounding weak/);

  assert.equal(report.flaggedWords[1].wordIndex, 2);
  assert.equal(report.flaggedWords[1].status, 'shaddah_short');
  assert.match(report.flaggedWords[1].summaryLabel, /85ms \(target ≥130ms\)/);
});

test('postTakePronunciationAnalyzer exempts valid Hafs Imalah in Surah 11:41 (مَجْر۪ىٰهَا)', () => {
  assert.equal(isHafsImalahException(11, 41, 'مَجْر۪ىٰهَا'), true);
  assert.equal(isHafsImalahException(1, 2, 'رَبِّ'), false);

  const report = analyzePostTakePronunciation({
    expectedWords: ['مَجْر۪ىٰهَا'],
    surahNumber: 11,
    ayahNumber: 41,
    syntheticWordFormants: {
      // Imalah-like F1/F2 profile must NOT be flagged on 11:41
      0: { f1Hz: 390, f2Hz: 2050, shaddahDurationMs: null },
    },
  });

  assert.equal(report.flaggedWords.length, 0);
  assert.equal(report.allWords[0].isImalahException, true);
  assert.equal(report.allWords[0].status, 'clean');
});

test('evaluateRecitationTake skips post-take pronunciation analyzer during live recording ticks', () => {
  const expectedWords = ['قُلْ', 'هُوَ', 'اللَّهُ', 'أَحَدٌ'];
  const syntheticWordFormants = {
    0: { f1Hz: 390, f2Hz: 1520, shaddahDurationMs: null },
    1: { f1Hz: 360, f2Hz: 950, shaddahDurationMs: null },
    2: { f1Hz: 420, f2Hz: 1020, shaddahDurationMs: 145 },
    3: { f1Hz: 660, f2Hz: 1450, shaddahDurationMs: null },
  };

  // During active live recording tick -> 0ms overhead, returns null
  const liveRes = evaluateRecitationTake({
    expectedWords,
    surahNumber: 112,
    ayahNumber: 1,
    isLiveRecordingTick: true,
    deepPronunciationCheckEnabled: true,
    syntheticWordFormants,
  });
  assert.equal(liveRes.postTakePronunciationReport, null);

  // After pressing Stop -> runs full post-take Harakah check
  const postStopRes = evaluateRecitationTake({
    expectedWords,
    surahNumber: 112,
    ayahNumber: 1,
    isLiveRecordingTick: false,
    deepPronunciationCheckEnabled: true,
    syntheticWordFormants,
  });
  assert.ok(postStopRes.postTakePronunciationReport);
  assert.equal(postStopRes.postTakePronunciationReport?.flaggedWords.length, 1);
  assert.equal(postStopRes.postTakePronunciationReport?.flaggedWords[0].wordIndex, 0);
});
