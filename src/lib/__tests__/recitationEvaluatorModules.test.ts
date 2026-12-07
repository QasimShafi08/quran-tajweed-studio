import test from 'node:test';
import assert from 'node:assert/strict';
import {
  scoreWordAyahAlignment,
  splitUthmaniAyahWords,
} from '../audio/recitationAlignmentScorer';
import {
  evaluateConfidenceGatedRuleCues,
  MIN_RULE_CUE_CONFIDENCE,
} from '../audio/tajweedRuleCueEvaluator';
import {
  resolveFlaggedWeakness,
  summarizeWeakSpotTrends,
  updateWeakSpotStats,
  type WeakSpotStatsState,
} from '../audio/recitationWeakSpotAggregator';
import { evaluateRecitationTake } from '../audio/unifiedRecitationEvaluator';

test('recitationAlignmentScorer: handles unverified, matched, and substitution edge cases', () => {
  const expected = ['بِسْمِ', 'ٱللَّهِ', 'ٱلرَّحْمَـٰنِ', 'ٱلرَّحِيمِ'];

  const emptyRes = scoreWordAyahAlignment({ expectedWords: expected, spokenText: '   ' });
  assert.equal(emptyRes.alignmentStatus.status, 'unverified');
  assert.equal(emptyRes.alignmentStatus.accuracyPct, null);
  assert.equal(emptyRes.alignmentStatus.totalWords, 4);

  const exactRes = scoreWordAyahAlignment({
    expectedWords: expected,
    spokenText: 'بسم الله الرحمن الرحيم',
  });
  assert.equal(exactRes.alignmentStatus.status, 'matched');
  assert.equal(exactRes.alignmentStatus.accuracyPct, 100);
  assert.equal(exactRes.alignmentStatus.hasLahnJali, false);

  const subRes = scoreWordAyahAlignment({
    expectedWords: expected,
    spokenText: 'بسم الله الرحمن الكريم',
  });
  assert.equal(subRes.alignmentStatus.status, 'partial');
  assert.equal(subRes.alignmentStatus.hasLahnJali, true);
  assert.ok(subRes.letterDiffs.length >= 1);

  const waqfTokens = splitUthmaniAyahWords(1, 2, 'ٱلْحَمْدُ لِلَّهِ ۖ رَبِّ ٱلْعَـٰلَمِينَ');
  assert.equal(waqfTokens.length, 4);
  assert.ok(waqfTokens[1].includes('ۖ'));
});

test('tajweedRuleCueEvaluator: gates low-confidence ruleCues without altering word alignment', () => {
  const lowConf = evaluateConfidenceGatedRuleCues({
    isHifzRecall: false,
    ruleCueConfidence: MIN_RULE_CUE_CONFIDENCE - 0.15,
    avgGhunnahPct: 40,
    avgMaddPct: 50,
  });
  assert.ok(lowConf.ruleCues.length === 2);
  assert.ok(lowConf.ruleCues.every((c) => c.status === 'insufficient_confidence'));

  const highConf = evaluateConfidenceGatedRuleCues({
    isHifzRecall: false,
    ruleCueConfidence: 0.85,
    avgGhunnahPct: 55,
    avgMaddPct: 92,
  });
  assert.equal(highConf.ruleCues.find((c) => c.category === 'ghunnah')?.status, 'needs_attention');
  assert.equal(highConf.ruleCues.find((c) => c.category === 'madd')?.status, 'verified');

  // Verify end-to-end separation: low-confidence ruleCues never corrupt alignmentStatus
  const evalLow = evaluateRecitationTake({
    expectedWords: ['قُلْ', 'هُوَ', 'ٱللَّهُ', 'أَحَدٌ'],
    surahNumber: 112,
    ayahNumber: 1,
    spokenText: 'قل هو الله احد',
    avgGhunnahPct: 30,
    ruleCueConfidence: 0.25,
    isLiveRecordingTick: true,
  });
  assert.equal(evalLow.alignmentStatus.status, 'matched');
  assert.equal(evalLow.alignmentStatus.accuracyPct, 100);
  assert.equal(evalLow.ruleCues[0]?.status, 'insufficient_confidence');
  assert.equal(evalLow.flaggedWeakness, null);
});

test('recitationWeakSpotAggregator: aggregates counts, weights trends, and prioritizes Lahn Jali', () => {
  let stats: WeakSpotStatsState = { byRule: {}, byAyah: {}, totalFlags: 0, updatedAt: 0 };
  stats = updateWeakSpotStats(stats, { ruleId: 'hafs-01-ghunnah', surahNumber: 1, ayahNumber: 2 }, 1000);
  stats = updateWeakSpotStats(stats, { ruleId: 'hafs-01-ghunnah', surahNumber: 1, ayahNumber: 2 }, 2000);
  stats = updateWeakSpotStats(stats, { ruleId: 'hafs-06-qalqalah', surahNumber: 112, ayahNumber: 1 }, 3000);

  const trends = summarizeWeakSpotTrends(stats, 3);
  assert.equal(trends.totalFlags, 3);
  assert.equal(trends.topRules[0].ruleId, 'hafs-01-ghunnah');
  assert.equal(trends.topRules[0].count, 2);
  assert.equal(trends.topRules[0].weightPct, 67);
  assert.equal(trends.topAyahs[0].ayahKey, '1:2');

  const prioritized = resolveFlaggedWeakness({
    letterDiffs: [
      {
        expectedIndex: 0,
        expectedWord: 'قُلْ',
        spokenWord: 'كُلْ',
        expectedChar: 'ق',
        spokenChar: 'ك',
      },
    ],
    lahnJaliFindings: [],
    isHifzRecall: false,
    sampleConfidence: 0.9,
    ruleCues: [
      {
        category: 'ghunnah',
        ruleId: 'hafs-01-ghunnah',
        label: 'Ghunnah',
        status: 'needs_attention',
        confidence: 0.9,
        scorePct: 55,
        message: 'Low Ghunnah',
      },
    ],
    lahnKhafiNotes: [],
  });
  assert.ok(prioritized !== null);
  assert.equal(prioritized?.ruleId, 'hafs-07-tafkheem');
  assert.ok(prioritized?.reason.includes('Expected ق'));
});
