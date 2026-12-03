import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BISMILLAH_KEY_WORDS,
  detectMaqamFromCentsContour,
  getBismillahMaqamKeyContour,
  getMaqamCadenceFrequencies,
  getMaqamAyahWordContour,
  hzToNoteName,
  selectMaqamKeyPreservingAyah,
} from '../audio/maqamDetector';
import {
  computePitchComparison,
  extractPitchContourFromPCM,
  MIN_VOCAL_RMS,
} from '../audio/pitchEngine';

test('detectMaqamFromCentsContour classifies Bayati, Hijaz, Rast, Saba, Nahawand, Ajam & Kurd', () => {
  const cases: Array<{ expected: string; cents: number[] }> = [
    { expected: 'Maqam Bayati', cents: [0, 150, 300, 500, 300, 150, 0] },
    { expected: 'Maqam Hijaz', cents: [0, 100, 400, 500, 400, 100, 0] },
    { expected: 'Maqam Rast', cents: [0, 200, 350, 500, 700, 350, 200, 0] },
    { expected: 'Maqam Saba', cents: [0, 150, 300, 400, 600, 400, 150, 0] },
    { expected: 'Maqam Nahawand', cents: [0, 200, 300, 500, 700, 800, 500, 0] },
    { expected: 'Maqam Ajam', cents: [0, 200, 400, 500, 700, 900, 1100, 0] },
    { expected: 'Maqam Kurd', cents: [0, 100, 300, 500, 700, 800, 300, 100, 0] },
  ];

  for (const c of cases) {
    const res = detectMaqamFromCentsContour(c.cents, 146.83);
    assert.equal(res.primaryMaqam, c.expected, `Expected ${c.expected}, got ${res.primaryMaqam}`);
    assert.ok(res.confidence >= 85);
    assert.equal(res.tonicNoteName, 'D3');
  }
  assert.equal(hzToNoteName(440), 'A4');
});

test('selectMaqamKeyPreservingAyah keeps selectedSurah/Ayah locked and getMaqamCadenceFrequencies generates 24-TET Hz', () => {
  const maqamat = ['bayati', 'hijaz', 'rast', 'saba', 'nahawand', 'ajam', 'kurd', 'sikah'] as const;
  for (const m of maqamat) {
    const sel = selectMaqamKeyPreservingAyah(m, { selectedSurah: 67, selectedAyah: 3 });
    assert.deepEqual(sel, { maqamId: m, selectedSurah: 67, selectedAyah: 3 });

    const freqs = getMaqamCadenceFrequencies(m, 146.83, 6);
    assert.ok(freqs.length >= 6);
    assert.equal(freqs[0].cents, 0);
    assert.equal(freqs[0].hz, 146.83);
  }

  // Verify Hijaz 100¢ & 400¢ and Rast 350¢ neutral third frequencies
  const hijaz = getMaqamCadenceFrequencies('hijaz', 146.83, 4);
  assert.equal(hijaz[1].cents, 100);
  assert.equal(hijaz[2].cents, 400);
  const rast = getMaqamCadenceFrequencies('rast', 146.83, 4);
  assert.equal(rast[2].cents, 350);
});

test('playMaqamAyahGuide contour generates distinct Hz sequences for all 8 Maqamat on the same ayah & tonic', () => {
  const maqamat = ['bayati', 'hijaz', 'rast', 'saba', 'nahawand', 'ajam', 'kurd', 'sikah'] as const;
  const wordCount = 7;
  const tonicHz = 146.83;
  const signatures = new Set<string>();

  for (const m of maqamat) {
    const contour = getMaqamAyahWordContour(m, wordCount, tonicHz);
    assert.equal(contour.length, wordCount);
    // Opens on Qarar tonic and resolves cleanly to Qarar tonic on final word
    assert.equal(contour[0].cents, 0);
    assert.equal(contour[0].degreeLabel, '1st');
    assert.equal(contour[wordCount - 1].cents, 0);
    assert.equal(contour[wordCount - 1].degreeLabel, '1st');
    signatures.add(contour.map((n) => n.hz.toFixed(2)).join(','));
  }

  // All 8 Maqamat produce distinct Hz melodic contours on the exact same ayah & tonic
  assert.equal(signatures.size, 8);
});

test('silent and sub--38 dBFS noise frames produce 0% match and 0 plotted user pitch points', () => {
  const sr = 16000;
  // 1.5s of quiet room hum below -38 dBFS (~0.004 RMS < 0.012589)
  const quietNoise = new Float32Array(sr * 1.5);
  for (let i = 0; i < quietNoise.length; i++) {
    quietNoise[i] = Math.sin((2 * Math.PI * 160 * i) / sr) * (MIN_VOCAL_RMS * 0.35);
  }
  const userContour = extractPitchContourFromPCM(quietNoise, sr, 20, 45);
  assert.equal(
    userContour.frames.filter((f) => f.f0Hz !== null).length,
    0
  );

  // Reference voiced Qari contour at 160 Hz (1.5s)
  const refPcm = new Float32Array(sr * 1.5);
  for (let i = 0; i < refPcm.length; i++) {
    refPcm[i] = Math.sin((2 * Math.PI * 160 * i) / sr) * 0.25;
  }
  const refContour = extractPitchContourFromPCM(refPcm, sr, 20, 45);
  assert.ok(refContour.frames.filter((f) => f.f0Hz !== null).length >= 12);

  const cmp = computePitchComparison(userContour, refContour);
  assert.equal(cmp.contourMatchPct, 0);
  assert.equal(
    cmp.aligned_user_semitones.filter((v) => v !== null).length,
    0
  );
  assert.equal(cmp.detectedMaqam.label, 'No vocal recitation detected');
});

test('Bismillah Key mode generates distinct 24-TET melodies across all 8 Maqamat', () => {
  const maqamat = ['bayati', 'hijaz', 'rast', 'saba', 'nahawand', 'ajam', 'kurd', 'sikah'] as const;
  const tonicHz = 146.83;
  const signatures = new Set<string>();

  assert.equal(BISMILLAH_KEY_WORDS.length, 4);

  for (const m of maqamat) {
    const contour = getBismillahMaqamKeyContour(m, tonicHz);
    assert.equal(contour.length, 4);
    assert.equal(contour[0].degreeLabel, '1st Qarar');
    assert.equal(contour[0].cents, 0);
    assert.equal(contour[3].degreeLabel, '1st Qarar');
    assert.equal(contour[3].cents, 0);
    signatures.add(contour.map((n) => `${n.cents}:${n.hz.toFixed(2)}`).join(','));
  }

  assert.equal(signatures.size, 8);
});

test('silent and sub--38 dBFS noise frames produce 0% match and 0 plotted user pitch points', () => {
  const sr = 16000;
  // 1.5s of quiet room hum below -38 dBFS (~0.004 RMS < 0.012589)
  const quietNoise = new Float32Array(sr * 1.5);
  for (let i = 0; i < quietNoise.length; i++) {
    quietNoise[i] = Math.sin((2 * Math.PI * 160 * i) / sr) * (MIN_VOCAL_RMS * 0.35);
  }
  const userContour = extractPitchContourFromPCM(quietNoise, sr, 20, 45);
  assert.equal(
    userContour.frames.filter((f) => f.f0Hz !== null).length,
    0
  );

  // Reference voiced Qari contour at 160 Hz (1.5s)
  const refPcm = new Float32Array(sr * 1.5);
  for (let i = 0; i < refPcm.length; i++) {
    refPcm[i] = Math.sin((2 * Math.PI * 160 * i) / sr) * 0.25;
  }
  const refContour = extractPitchContourFromPCM(refPcm, sr, 20, 45);
  assert.ok(refContour.frames.filter((f) => f.f0Hz !== null).length >= 12);

  const cmp = computePitchComparison(userContour, refContour);
  assert.equal(cmp.contourMatchPct, 0);
  assert.equal(
    cmp.aligned_user_semitones.filter((v) => v !== null).length,
    0
  );
  assert.equal(cmp.detectedMaqam.label, 'No vocal recitation detected');
});
