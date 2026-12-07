import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildReferenceUrl,
  buildUstadhReportText,
  formatMicroRuleLabel,
  loadJsonStorage,
  stripHarakat,
} from '../../components/voice/voiceRecorderUtils';
import type { DetectedTajweedRule } from '../tajweedRules';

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
