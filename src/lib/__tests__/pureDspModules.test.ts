import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeFrameZcr,
  extractPitchContourFromPCM,
  MAX_VOICED_ZCR,
  suppressOctaveOutliers,
} from '../audio/yinPitchTracker';
import {
  classifyMaqamFromSemitones,
  computeMaqamMatchPct,
  identifyMaqam,
} from '../audio/maqamIntervalAnalyzer';
import { extractLPCFormantsFromPCM } from '../audio/lpcFormantAnalyzer';

function buildHarmonicTone(
  sampleRate: number,
  durationSec: number,
  freqHz: number,
  amplitude = 0.5
): Float32Array {
  const n = Math.round(sampleRate * durationSec);
  const out = new Float32Array(n);
  const omega = (2 * Math.PI * freqHz) / sampleRate;
  for (let i = 0; i < n; i++) {
    const p = i * omega;
    out[i] = amplitude * (0.65 * Math.sin(p) + 0.25 * Math.sin(2 * p) + 0.1 * Math.sin(3 * p));
  }
  return out;
}

function buildSyntheticVowel(
  sampleRate: number,
  durationSec: number,
  f0Hz: number,
  f1Hz: number,
  f2Hz: number
): Float32Array {
  const n = Math.round(durationSec * sampleRate);
  const raw = new Float32Array(n);
  const r1 = Math.exp((-Math.PI * 75) / sampleRate);
  const a1_1 = -2 * r1 * Math.cos((2 * Math.PI * f1Hz) / sampleRate);
  const a1_2 = r1 * r1;

  const r2 = Math.exp((-Math.PI * 100) / sampleRate);
  const a2_1 = -2 * r2 * Math.cos((2 * Math.PI * f2Hz) / sampleRate);
  const a2_2 = r2 * r2;

  const period = Math.round(sampleRate / f0Hz);
  let y1a = 0;
  let y1b = 0;
  let y2a = 0;
  let y2b = 0;
  let peak = 1e-6;

  for (let i = 0; i < n; i++) {
    const exc = i % period === 0 ? 1.0 : 0.0;
    const y1 = exc - a1_1 * y1a - a1_2 * y1b;
    y1b = y1a;
    y1a = y1;
    const y2 = y1 - a2_1 * y2a - a2_2 * y2b;
    y2b = y2a;
    y2a = y2;
    raw[i] = y2;
    const abs = Math.abs(y2);
    if (abs > peak) peak = abs;
  }

  const out = new Float32Array(n);
  const scale = 0.7 / peak;
  for (let i = 0; i < n; i++) out[i] = raw[i] * scale;
  return out;
}

test('yinPitchTracker: voiced harmonic vs unvoiced high-ZCR and low-RMS gating', () => {
  const sr = 16000;
  const voiced = buildHarmonicTone(sr, 0.4, 160);
  const voicedZcr = computeFrameZcr(voiced, 0, 512);
  assert.ok(voicedZcr < MAX_VOICED_ZCR, `Expected voiced ZCR < ${MAX_VOICED_ZCR}, got ${voicedZcr}`);

  const fricative = new Float32Array(sr * 0.4);
  for (let i = 0; i < fricative.length; i++) {
    fricative[i] = i % 2 === 0 ? 0.2 : -0.2;
  }
  const fricativeZcr = computeFrameZcr(fricative, 0, 512);
  assert.ok(fricativeZcr > MAX_VOICED_ZCR, `Expected unvoiced ZCR > ${MAX_VOICED_ZCR}`);

  const voicedContour = extractPitchContourFromPCM(voiced, sr, 20, 45);
  assert.ok(voicedContour.voicingRatio > 0.7);
  assert.ok(Math.abs(voicedContour.tonicHz - 160) < 6);

  const unvoicedContour = extractPitchContourFromPCM(fricative, sr, 20, 45);
  assert.equal(unvoicedContour.voicingRatio, 0);
  assert.equal(unvoicedContour.meanConfidence, 0);

  const quiet = buildHarmonicTone(sr, 0.4, 160, 0.002);
  const quietContour = extractPitchContourFromPCM(quiet, sr, 20, 45);
  assert.equal(quietContour.voicingRatio, 0);
});

test('yinPitchTracker: suppressOctaveOutliers folds octave jumps and rejects non-octave spikes', () => {
  const input = [150, 152, 302, 149, 151, 75, 150, 500, 151, 150];
  const out = suppressOctaveOutliers(input);
  assert.equal(out[2], 151); // 302 / 2
  assert.equal(out[5], 150); // 75 * 2
  assert.equal(out[7], null); // 500 is > 1.82x local median and 250 is not within 25% of 150
});

test('maqamIntervalAnalyzer: cent-interval Maqam scoring distinguishes Bayati and Hijaz', () => {
  const tonic = 160;
  const centsToHz = (c: number) => tonic * Math.pow(2, c / 1200);

  // Bayati: 0, +150, +300, +500, ending on 0 (Qarar)
  const bayatiFrames = [
    0, 0, 0, 150, 150, 150, 300, 300, 500, 300, 150, 150, 0, 0, 0, 0,
  ].map(centsToHz);
  const bayatiRes = identifyMaqam(bayatiFrames);
  assert.equal(bayatiRes.id, 'bayati');
  assert.ok(bayatiRes.confidence >= 50);

  // Hijaz: 0, +100, +400, +500, ending on 0 (Qarar)
  const hijazFrames = [
    0, 0, 0, 100, 100, 400, 400, 400, 500, 400, 100, 100, 0, 0, 0, 0,
  ].map(centsToHz);
  const hijazRes = identifyMaqam(hijazFrames);
  assert.equal(hijazRes.id, 'hijaz');
  assert.ok(hijazRes.confidence >= 50);

  const selfMatch = computeMaqamMatchPct(bayatiRes, bayatiRes);
  const crossMatch = computeMaqamMatchPct(bayatiRes, hijazRes);
  assert.ok(selfMatch > crossMatch, `Expected self-match (${selfMatch}) > cross-match (${crossMatch})`);

  const semitoneHijaz = classifyMaqamFromSemitones([0, 0, 1, 1, 4, 4, 1, 0, 0, 1, 4, 1, 0]);
  assert.equal(semitoneHijaz.id, 'hijaz');
});

test('lpcFormantAnalyzer: extracts F1/F2 formants on synthetic vowel and handles silence', () => {
  const sr = 16000;
  const silent = new Float32Array(sr * 0.2);
  const silentRes = extractLPCFormantsFromPCM(silent, sr);
  assert.equal(silentRes.f1MeanHz, null);
  assert.equal(silentRes.f2MeanHz, null);
  assert.equal(silentRes.source, 'local-lpc');

  // Synthetic back/pharyngealized vowel: F1=620 Hz, F2=1080 Hz (compressed F2-F1 ~ 460 Hz)
  const vowel = buildSyntheticVowel(sr, 0.35, 130, 620, 1080);
  const res = extractLPCFormantsFromPCM(vowel, sr, 20, 14);
  assert.equal(res.source, 'local-lpc');
  assert.ok(res.f1MeanHz !== null && Math.abs(res.f1MeanHz - 620) < 120, `Got F1=${res.f1MeanHz}`);
  assert.ok(res.f2MeanHz !== null && Math.abs(res.f2MeanHz - 1080) < 160, `Got F2=${res.f2MeanHz}`);
  assert.ok(res.tafkheemIndexPct !== null && res.tafkheemIndexPct >= 60);
});
