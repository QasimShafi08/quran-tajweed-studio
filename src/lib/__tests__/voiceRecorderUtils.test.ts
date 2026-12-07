import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildReferenceUrl,
  buildUstadhReportText,
  formatMicroRuleLabel,
  loadJsonStorage,
  stripHarakat,
} from '../../components/voice/voiceRecorderUtils';
import {
  buildWordFlagsFromEngineResult,
  deriveCoachingMetricsSummary,
} from '../../components/voice/voiceTakeSummaryHelper';
import type { CompositeWordScore, DetectedTajweedRule, FrameTelemetry } from '../tajweedRules';
import type { EngineResult } from '../feedback/engine';

test('buildReferenceUrl zero-pads surah and ayah to SSSAAA.mp3', () => {
  assert.equal(
    buildReferenceUrl('https://everyayah.com/data/Husary_128kbps', 1, 7),
    'https://everyayah.com/data/Husary_128kbps/001007.mp3'
  );
  assert.equal(
    buildReferenceUrl('https://everyayah.com/data/Husary_128kbps', 114, 6),
    'https://everyayah.com/data/Husary_128kbps/114006.mp3'
  );
});

test('stripHarakat removes Arabic diacritics and Quranic annotation marks', () => {
  assert.equal(stripHarakat('بِسْمِ اللَّهِ الرَّحْمَٰنِ'), 'بسم الله الرحمن');
});

test('formatMicroRuleLabel formats short rule names and beat counts', () => {
  const maddRule = {
    kind: 'madd_wajib_muttasil',
    nameEn: 'Madd Wajib Muttasil',
    targetBeats: 4,
  } as unknown as DetectedTajweedRule;
  assert.equal(formatMicroRuleLabel(maddRule), 'MUTTASIL · 4B');

  const qalqalahRule = {
    kind: 'qalqalah_kubra',
    nameEn: 'Qalqalah Kubra',
    targetBeats: null,
  } as unknown as DetectedTajweedRule;
  assert.equal(formatMicroRuleLabel(qalqalahRule), 'QALQALAH');
});

test('buildUstadhReportText formats accuracy, telemetry, and flagged words cleanly', () => {
  const report = buildUstadhReportText({
    surahNumber: 2,
    ayahNumber: 255,
    reciterName: 'Al-Husary',
    sessionAccuracy: 94,
    ghunnahPct: 88,
    tafkheemPct: 91,
    maddBeatsRounded: 4.0,
    consonantClarityPct: 95,
    flaggedComposite: [],
  });
  assert.match(report, /Surah 2, Ayah 255 \(Al-Husary\)/);
  assert.match(report, /Accuracy Score: 94%/);
  assert.match(report, /Flagged Words: None/);
});

test('loadJsonStorage returns fallback safely in Node/SSR without window', () => {
  assert.deepEqual(loadJsonStorage('missing_key', { ok: true }), { ok: true });
});

test('deriveCoachingMetricsSummary handles empty takes and aggregates graded scores + telemetry', () => {
  const empty = deriveCoachingMetricsSummary({
    compositeScores: [],
    telemetry: null,
  });
  assert.equal(empty.sessionAccuracy, null);
  assert.equal(empty.maddBeatsRounded, 0);
  assert.equal(empty.flaggedComposite.length, 0);
  assert.equal(empty.ghunnahPct, null);

  const scores: CompositeWordScore[] = [
    { wordIndex: 0, score: 96, status: 'mastered', reasons: [] } as unknown as CompositeWordScore,
    {
      wordIndex: 1,
      score: 72,
      status: 'needs_polish',
      reasons: ['Madd slightly short'],
    } as unknown as CompositeWordScore,
    { wordIndex: 2, score: 0, status: 'ungraded', reasons: ['Ignored'] } as unknown as CompositeWordScore,
  ];
  const telemetry = {
    maddBeats: 4.2,
    ghunnahPct: 88,
    tafkheemPct: 85,
    consonantClarityPct: 92,
  } as unknown as FrameTelemetry;

  const populated = deriveCoachingMetricsSummary({ compositeScores: scores, telemetry });
  assert.equal(populated.sessionAccuracy, 84);
  assert.equal(populated.maddBeatsRounded, 4.2);
  assert.equal(populated.flaggedComposite.length, 1);
  assert.equal(populated.ghunnahPct, 88);
  assert.equal(populated.consonantClarityPct, 92);
});

test('buildWordFlagsFromEngineResult maps strict site flags, madd, and qalqalah per word', () => {
  const mockResult = {
    words: [{ word: 0, flagged: { strict: true } }],
    sites: [{ i: 3, word: 0 }],
    must_flag: { strict: [[3, 'vowel_sub']] },
    madd: { items: [{ i: 5, flagged: true }] },
    qalqalah: [{ i: 6, flagged: true }],
    path_word: { 5: 1, 6: 1 },
  } as unknown as EngineResult;

  const flags = buildWordFlagsFromEngineResult(2, mockResult);
  assert.equal(flags[0].wordFlagged, true);
  assert.deepEqual(flags[0].reasons, ['Vowel substitution']);
  assert.equal(flags[1].maddFlagged, true);
  assert.equal(flags[1].qalqalahFlagged, true);
});
