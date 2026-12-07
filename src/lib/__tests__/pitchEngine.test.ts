import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractPitchContourFromPCM,
  computePitchComparison,
  classifyMaqamFromSemitones,
  identifyMaqam,
  extractLPCFormantsFromPCM,
  encodePCMToWavBlob,
  RollingPCMRingBuffer,
  matchVoiceToQaris,
  suppressOctaveOutliers,
} from '../audio/pitchEngine';

/**
 * Generates synthetic vocal harmonic PCM test buffer (fundamental + 2nd + 3rd harmonic)
 * purely in memory for unit testing the YIN pitch detector.
 */
function buildVocalSegmentsPCM(
  sampleRate: number,
  segments: Array<{ durationSec: number; freqHz: number | null }>
): Float32Array {
  const totalSamples = segments.reduce(
    (sum, seg) => sum + Math.round(seg.durationSec * sampleRate),
    0
  );
  const out = new Float32Array(totalSamples);
  let cursor = 0;
  let phase = 0;

  for (const seg of segments) {
    const count = Math.round(seg.durationSec * sampleRate);
    if (seg.freqHz === null) {
      cursor += count;
      continue;
    }
    const omega = (2 * Math.PI * seg.freqHz) / sampleRate;
    for (let i = 0; i < count; i++) {
      phase += omega;
      out[cursor++] =
        0.55 * Math.sin(phase) + 0.25 * Math.sin(2 * phase) + 0.12 * Math.sin(3 * phase);
    }
  }
  return out;
}

test('extractPitchContourFromPCM accurately tracks F0 and breath pauses', () => {
  const sr = 16000;
  const pcm = buildVocalSegmentsPCM(sr, [
    { durationSec: 0.45, freqHz: 140 },
    { durationSec: 0.36, freqHz: null }, // breath pause >= 260ms
    { durationSec: 0.45, freqHz: 175 },
  ]);

  const contour = extractPitchContourFromPCM(pcm, sr, 20, 45);
  assert.ok(contour.voicedDurationSec > 0.7);
  assert.ok(contour.breathPauses.length >= 1, 'Expected breath pause to be detected');

  const voiced = contour.f0Hz.filter((v): v is number => v !== null);
  assert.ok(voiced.some((hz) => Math.abs(hz - 140) < 5), 'Expected ~140 Hz segment');
  assert.ok(voiced.some((hz) => Math.abs(hz - 175) < 6), 'Expected ~175 Hz segment');
  assert.ok(contour.stabilityPct >= 70);
});

test('computePitchComparison normalizes vocal registers and handles pacing differences', () => {
  const sr = 16000;
  // Qari at 120 Hz -> 150 Hz (+3.86 st) -> 120 Hz
  const refPcm = buildVocalSegmentsPCM(sr, [
    { durationSec: 0.4, freqHz: 120 },
    { durationSec: 0.4, freqHz: 150 },
    { durationSec: 0.4, freqHz: 120 },
  ]);
  // Learner one octave higher (240 Hz -> 300 Hz -> 240 Hz) and slightly faster
  const userPcm = buildVocalSegmentsPCM(sr, [
    { durationSec: 0.32, freqHz: 240 },
    { durationSec: 0.32, freqHz: 300 },
    { durationSec: 0.32, freqHz: 240 },
  ]);

  const refContour = extractPitchContourFromPCM(refPcm, sr, 20, 45);
  const userContour = extractPitchContourFromPCM(userPcm, sr, 20, 45);
  const comparison = computePitchComparison(userContour, refContour);

  assert.ok(
    comparison.mean_semitone_error < 1.0,
    `Expected fair octave-normalized match (< 1.0 st), got ${comparison.mean_semitone_error}`
  );
  assert.ok(comparison.contourMatchPct >= 85);
  assert.ok(comparison.pacing_ratio > 1.05, 'Expected faster learner pacing ratio > 1.05');
  assert.equal(comparison.source, 'local-yin');
});

test('classifyMaqamFromSemitones detects Hijaz interval leaps', () => {
  // Hijaz-like contour: tonic 0 -> +1 -> +4 -> +1 -> 0
  const series = [0, 0, 1, 1, 4, 4, 4, 1, 1, 0, 0, 1, 4, 4, 1, 0];
  const res = classifyMaqamFromSemitones(series);
  assert.equal(res.id, 'hijaz');
  assert.equal(res.label, 'Hijaz');
});

/**
 * Generates a synthetic voiced vowel signal passing an impulse train through
 * a cascade all-pole vocal tract model (F1 followed by F2 resonator, normalized without clipping).
 */
function buildFormantVowelPCM(
  sampleRate: number,
  durationSec: number,
  f0Hz: number,
  f1Hz: number,
  f2Hz: number
): Float32Array {
  const nSamples = Math.round(durationSec * sampleRate);
  const raw = new Float32Array(nSamples);
  const bw1 = 75;
  const bw2 = 100;

  const r1 = Math.exp((-Math.PI * bw1) / sampleRate);
  const a1_1 = -2 * r1 * Math.cos((2 * Math.PI * f1Hz) / sampleRate);
  const a1_2 = r1 * r1;

  const r2 = Math.exp((-Math.PI * bw2) / sampleRate);
  const a2_1 = -2 * r2 * Math.cos((2 * Math.PI * f2Hz) / sampleRate);
  const a2_2 = r2 * r2;

  const periodSamples = Math.round(sampleRate / f0Hz);
  let y1_prev1 = 0;
  let y1_prev2 = 0;
  let y2_prev1 = 0;
  let y2_prev2 = 0;
  let peak = 1e-6;

  for (let i = 0; i < nSamples; i++) {
    const exc = i % periodSamples === 0 ? 1.0 : 0.0;
    const y1 = exc - a1_1 * y1_prev1 - a1_2 * y1_prev2;
    y1_prev2 = y1_prev1;
    y1_prev1 = y1;

    const y2 = y1 - a2_1 * y2_prev1 - a2_2 * y2_prev2;
    y2_prev2 = y2_prev1;
    y2_prev1 = y2;

    raw[i] = y2;
    const abs = Math.abs(y2);
    if (abs > peak) peak = abs;
  }

  const out = new Float32Array(nSamples);
  const scale = 0.75 / peak;
  for (let i = 0; i < nSamples; i++) {
    out[i] = raw[i] * scale;
  }
  return out;
}

test('extractLPCFormantsFromPCM extracts F1/F2 & scores heavy Tafkheem compression above light Tarqeeq', () => {
  const sr = 16000;
  // Heavy / Mufakham vowel (back pharyngealized /ɑː/ around ص/ض/ط): high F1 (~620 Hz), backed F2 (~1050 Hz)
  const heavyPcm = buildFormantVowelPCM(sr, 0.45, 130, 620, 1050);
  const heavy = extractLPCFormantsFromPCM(heavyPcm, sr, 20, 14);

  // Light / Muraqqaq vowel (fronted /æː/ or /iː/ around س/ت): lower F1 (~420 Hz), fronted F2 (~1950 Hz)
  const lightPcm = buildFormantVowelPCM(sr, 0.45, 130, 420, 1950);
  const light = extractLPCFormantsFromPCM(lightPcm, sr, 20, 14);

  assert.equal(heavy.source, 'local-lpc');
  assert.ok(heavy.f1MeanHz !== null && Math.abs(heavy.f1MeanHz - 620) < 120, `Expected heavy F1 ~620 Hz, got ${heavy.f1MeanHz}`);
  assert.ok(heavy.f2MeanHz !== null && Math.abs(heavy.f2MeanHz - 1050) < 150, `Expected heavy F2 ~1050 Hz, got ${heavy.f2MeanHz}`);
  assert.ok(light.f1MeanHz !== null && Math.abs(light.f1MeanHz - 420) < 120, `Expected light F1 ~420 Hz, got ${light.f1MeanHz}`);
  assert.ok(light.f2MeanHz !== null && Math.abs(light.f2MeanHz - 1950) < 180, `Expected light F2 ~1950 Hz, got ${light.f2MeanHz}`);

  assert.ok(heavy.f2MinusF1Hz !== null && light.f2MinusF1Hz !== null);
  assert.ok(
    heavy.f2MinusF1Hz < light.f2MinusF1Hz,
    `Expected smaller F2-F1 for heavy Tafkheem (${heavy.f2MinusF1Hz}) vs light (${light.f2MinusF1Hz})`
  );
  assert.ok(heavy.tafkheemIndexPct !== null && light.tafkheemIndexPct !== null);
  assert.ok(
    heavy.tafkheemIndexPct > light.tafkheemIndexPct,
    `Expected higher Tafkheem index for heavy (${heavy.tafkheemIndexPct}%) vs light (${light.tafkheemIndexPct}%)`
  );
});

test('encodePCMToWavBlob produces a valid RIFF/WAVE header and 16-bit PCM byte length', async () => {
  const pcm = new Float32Array([0, 0.5, -0.5, 0.25]);
  const blob = encodePCMToWavBlob(pcm, 16000);
  assert.equal(blob.type, 'audio/wav');
  assert.equal(blob.size, 44 + pcm.length * 2);

  const bytes = new Uint8Array(await blob.arrayBuffer());
  const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  const wave = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
  assert.equal(riff, 'RIFF');
  assert.equal(wave, 'WAVE');
});

/**
 * Generates synthetic F0 frames (in Hz) following a sequence of cent offsets above `tonicHz`,
 * finishing on a cadential rest at 0¢ (Qarar). Optional octave jump tests octave invariance.
 */
function buildSyntheticMaqamF0(
  tonicHz: number,
  centSequence: number[],
  framesPerStep = 6,
  octaveFlipEvery = 0
): number[] {
  const frames: number[] = [];
  let idx = 0;
  for (const cents of centSequence) {
    for (let k = 0; k < framesPerStep; k++) {
      const octaveMul = octaveFlipEvery > 0 && idx % octaveFlipEvery === 0 ? 2 : 1;
      frames.push(Number((tonicHz * Math.pow(2, cents / 1200) * octaveMul).toFixed(2)));
      idx++;
    }
  }
  return frames;
}

test('identifyMaqam accurately classifies Bayati, Hijaz, Rast, and Saba across 24 quarter-tone bins', () => {
  // Bayati [0, 150, 300, 500] around D3 (146.83 Hz)
  const bayatiF0 = buildSyntheticMaqamF0(146.83, [0, 150, 300, 500, 300, 150, 0, 0]);
  const bayati = identifyMaqam(bayatiF0);
  assert.equal(bayati.primaryMaqam, 'Bayati');
  assert.equal(bayati.arabicName, 'بياتي');
  assert.deepEqual(bayati.jinsDegreesCents, [0, 150, 300, 500]);
  assert.ok(Math.abs(bayati.tonicHz - 146.83) < 2, `Expected Bayati Qarar ~146.8Hz, got ${bayati.tonicHz}`);
  assert.ok(bayati.confidence >= 60);
  assert.ok(bayati.runnerUp && bayati.runnerUp.maqam !== 'Bayati');

  // Hijaz [0, 100, 400, 500] around E3 (164.81 Hz) with octave folding checks
  const hijazF0 = buildSyntheticMaqamF0(164.81, [0, 100, 400, 500, 400, 100, 0, 0], 6, 5);
  const hijaz = identifyMaqam(hijazF0);
  assert.equal(hijaz.primaryMaqam, 'Hijaz');
  assert.equal(hijaz.arabicName, 'حجاز');
  assert.deepEqual(hijaz.jinsDegreesCents, [0, 100, 400, 500]);
  assert.ok(hijaz.confidence >= 60);

  // Rast [0, 200, 350, 500] around C3 (130.81 Hz)
  const rastF0 = buildSyntheticMaqamF0(130.81, [0, 200, 350, 500, 350, 200, 0, 0]);
  const rast = identifyMaqam(rastF0);
  assert.equal(rast.primaryMaqam, 'Rast');
  assert.equal(rast.arabicName, 'راست');
  assert.deepEqual(rast.jinsDegreesCents, [0, 200, 350, 500]);
  assert.ok(Math.abs(rast.tonicHz - 130.81) < 2, `Expected Rast Qarar ~130.8Hz, got ${rast.tonicHz}`);
  assert.ok(rast.confidence >= 60);

  // Saba [0, 150, 300, 400] around D3 (146.83 Hz) — diminishes 4th to +400¢ instead of +500¢
  const sabaF0 = buildSyntheticMaqamF0(146.83, [0, 150, 300, 400, 300, 150, 0, 0]);
  const saba = identifyMaqam(sabaF0);
  assert.equal(saba.primaryMaqam, 'Saba');
  assert.equal(saba.arabicName, 'صبا');
  assert.deepEqual(saba.jinsDegreesCents, [0, 150, 300, 400]);
  assert.ok(saba.confidence >= 60);
});

test('matchVoiceToQaris ranks closest Qari profiles by F0, dynamic span, LPC formants, and harakah tempo', () => {
  // Deep slow classical profile closely matching Al-Husary / Al-Hudhaify
  const husaryLike = matchVoiceToQaris({
    medianF0Hz: 120,
    semitoneRange: 6.4,
    f1MeanHz: 482,
    f2MeanHz: 1290,
    harakahMsPerBeat: 156,
  });
  assert.equal(husaryLike.length, 10);
  assert.equal(husaryLike[0].reciterId, 'mahmoud_khalil_husary');
  assert.ok(husaryLike[0].matchPct >= 88);

  // Higher bright crisp profile closely matching Sudais / Abdul Basit
  const sudaisLike = matchVoiceToQaris({
    medianF0Hz: 175,
    semitoneRange: 8.9,
    f1MeanHz: 442,
    f2MeanHz: 1595,
    harakahMsPerBeat: 112,
  });
  assert.equal(sudaisLike[0].reciterId, 'abdurrahman_alsudais');
  assert.ok(sudaisLike.slice(0, 2).some((m) => m.reciterId === 'abdul_basit_murattal'));
});

test('RollingPCMRingBuffer keeps 4s circular window and slices 2s around mistake timestamps', () => {
  const sr = 16000;
  const ring = new RollingPCMRingBuffer(4.0, sr);
  assert.equal(ring.capacitySamples, 64000);

  // Push 5.0 seconds total where each second stores its 1-based second index
  for (let sec = 1; sec <= 5; sec++) {
    const block = new Float32Array(sr);
    block.fill(sec * 0.1);
    ring.push(block);
  }
  assert.equal(ring.totalSamplesPushed, 80000);
  assert.equal(ring.currentElapsedMs, 5000);

  // Requesting 2.0s centered at 3.5s -> covers 2.5s..4.5s inside the retained 1.0s..5.0s buffer
  const slice = ring.sliceAroundMs(3500, 2.0);
  assert.equal(slice.length, 32000);
  // First samples from 2.5s..3.0s had sec=3 (0.3), last samples from 4.0s..4.5s had sec=5 (0.5)
  assert.ok(Math.abs(slice[0] - 0.3) < 1e-4);
  assert.ok(Math.abs(slice[slice.length - 1] - 0.5) < 1e-4);
});

test('extractPitchContourFromPCM gates silent/noisy frames and tracks relative cents & confidence', () => {
  const sr = 16000;
  // Pure high-ZCR alternating noise (should be gated out as unvoiced)
  const noisy = new Float32Array(sr * 0.5);
  for (let i = 0; i < noisy.length; i++) {
    noisy[i] = i % 2 === 0 ? 0.15 : -0.15;
  }
  const noisyContour = extractPitchContourFromPCM(noisy, sr, 20, 45);
  assert.equal(noisyContour.voicingRatio, 0);
  assert.equal(noisyContour.meanConfidence, 0);
  assert.equal(noisyContour.stabilityPct, 0);

  const maqamFallback = identifyMaqam(noisyContour.f0Hz);
  assert.equal(maqamFallback.confidence, 0);
  assert.equal(maqamFallback.stabilityPct, 0);
  assert.equal(maqamFallback.voicedFrameCount, 0);

  // Voiced phrase: 150 Hz -> 180 Hz (~+315 cents above 150 Hz)
  const voicedPcm = buildVocalSegmentsPCM(sr, [
    { durationSec: 0.4, freqHz: 150 },
    { durationSec: 0.4, freqHz: 180 },
  ]);
  const voicedContour = extractPitchContourFromPCM(voicedPcm, sr, 20, 45);
  assert.ok((voicedContour.meanConfidence ?? 0) >= 0.7);
  assert.ok(Array.isArray(voicedContour.centsFromTonic) && voicedContour.centsFromTonic.length > 0);
  const validCents = (voicedContour.centsFromTonic ?? []).filter((c): c is number => c !== null);
  assert.ok(validCents.some((c) => c > 150 && c < 400), 'Expected positive cent interval on pitch rise');

  const maqam = identifyMaqam(voicedContour.f0Hz);
  assert.ok((maqam.stabilityPct ?? 0) >= 50);
  assert.ok((maqam.voicedFrameCount ?? 0) >= 10);
});

test('suppressOctaveOutliers folds isolated octave jumps back to local register', () => {
  const smoothed = suppressOctaveOutliers([140, 141, 280, 142, 139, 70, 141]);
  assert.equal(smoothed[2], 140);
  assert.equal(smoothed[5], 140);
});
