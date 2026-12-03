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
  computeWarpedPitchRatio,
  mapContourToTargetMaqam,
  MAQAM_24TET_CENTS,
} from '../audio/maqamVoiceWarper';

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

test('maqamVoiceWarper maps source Qari contour onto all 8 target Maqam 24-TET scales', () => {
  const sourceContourCents = [0, 140, 320, 490, 710, 0];
  const maqamat = ['bayati', 'hijaz', 'rast', 'saba', 'nahawand', 'ajam', 'kurd', 'sikah'] as const;

  for (const m of maqamat) {
    const mapped = mapContourToTargetMaqam(sourceContourCents, m, 146.83, 146.83);
    assert.equal(mapped.length, sourceContourCents.length);
    for (const step of mapped) {
      assert.ok(MAQAM_24TET_CENTS[m].includes(step.snappedDegreeCents));
      assert.ok(step.shiftRatio >= 0.5 && step.shiftRatio <= 2.0);
    }
  }

  // Verify Hijaz snaps 140¢ -> 100¢ (flat 2nd) and 320¢ -> 400¢ (augmented 3rd)
  const hijazMapped = mapContourToTargetMaqam([140, 320], 'hijaz', 146.83, 146.83);
  assert.equal(hijazMapped[0].snappedDegreeCents, 100);
  assert.equal(hijazMapped[1].snappedDegreeCents, 400);

  // Verify Rast snaps 320¢ -> 350¢ (neutral 3rd)
  const rastMapped = mapContourToTargetMaqam([320], 'rast', 146.83, 146.83);
  assert.equal(rastMapped[0].snappedDegreeCents, 350);

  // Verify Tonic transposition (D3 146.83 Hz -> G3 196.0 Hz)
  const transposed = computeWarpedPitchRatio({
    detectedF0Hz: 146.83,
    sourceTonicHz: 146.83,
    targetMaqamId: 'bayati',
    targetTonicHz: 196.0,
  });
  assert.equal(transposed.targetF0Hz, 196.0);
  assert.ok(transposed.shiftRatio > 1.3);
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
