import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeMaqamFrames,
  extractFramePitch,
  MAQAM_TEMPLATES,
  type PitchFrame,
} from '../audio/maqamPitch';

function makeSineBuffer(hz: number, sampleRate = 48000, length = 4096): Float32Array {
  const buf = new Float32Array(length);
  for (let i = 0; i < length; i += 1) {
    buf[i] = 0.5 * Math.sin((2 * Math.PI * hz * i) / sampleRate);
  }
  return buf;
}

function makeSyntheticMaqamFrames(
  tonicMidi: number,
  degrees: readonly number[],
  framesPerNote = 8
): PitchFrame[] {
  const frames: PitchFrame[] = [];
  let elapsedMs = 0;
  for (const deg of degrees) {
    const midi = tonicMidi + deg;
    const hz = 440 * Math.pow(2, (midi - 69) / 12);
    for (let k = 0; k < framesPerNote; k += 1) {
      frames.push({ elapsedMs, midi, clarity: 0.94, hz });
      elapsedMs += 50;
    }
  }
  return frames;
}

test('extractFramePitch detects 110 Hz, 220 Hz, 440 Hz within < 1 Hz and rejects noise/silence', () => {
  for (const targetHz of [110, 220, 440]) {
    const res = extractFramePitch(makeSineBuffer(targetHz, 48000, 4096), 48000);
    assert.ok(res !== null, `Expected pitch for ${targetHz} Hz`);
    assert.ok(
      Math.abs(res!.hz - targetHz) < 1.0,
      `Expected ${targetHz} Hz +/- 1 Hz, got ${res!.hz}`
    );
    assert.ok(res!.clarity >= 0.9);
  }

  // Silence rejected
  assert.equal(extractFramePitch(new Float32Array(4096), 48000), null);

  // Deterministic pseudo-random noise rejected
  const noise = new Float32Array(4096);
  let seed = 12345;
  for (let i = 0; i < noise.length; i += 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    noise[i] = (seed / 0xffffffff) * 2 - 1;
  }
  assert.equal(extractFramePitch(noise, 48000), null);
});

test('analyzeMaqamFrames classifies Hijaz on D and quarter-tone Bayati / Rast with >= 95% accuracy', () => {
  // Hijaz on D (MIDI 62)
  const hijazFrames = makeSyntheticMaqamFrames(62, MAQAM_TEMPLATES.Hijaz, 8);
  const hijazRes = analyzeMaqamFrames(hijazFrames, 'Hijaz');
  assert.equal(hijazRes.status, 'ok');
  assert.equal(hijazRes.best.maqam, 'Hijaz');
  assert.equal(hijazRes.best.tonicLabel, 'D');
  assert.ok(hijazRes.best.accuracyPct >= 95);

  // Quarter-tone Bayati on D (MIDI 62)
  const bayatiFrames = makeSyntheticMaqamFrames(62, MAQAM_TEMPLATES.Bayati, 8);
  const bayatiRes = analyzeMaqamFrames(bayatiFrames, 'Bayati');
  assert.equal(bayatiRes.status, 'ok');
  assert.equal(bayatiRes.best.maqam, 'Bayati');
  assert.equal(bayatiRes.best.tonicLabel, 'D');
  assert.ok(bayatiRes.best.accuracyPct >= 95);

  // Quarter-tone Rast on C (MIDI 60)
  const rastFrames = makeSyntheticMaqamFrames(60, MAQAM_TEMPLATES.Rast, 8);
  const rastRes = analyzeMaqamFrames(rastFrames, 'Rast');
  assert.equal(rastRes.status, 'ok');
  assert.equal(rastRes.best.maqam, 'Rast');
  assert.equal(rastRes.best.tonicLabel, 'C');
  assert.ok(rastRes.best.accuracyPct >= 95);

  // < 40 voiced frames returns insufficient_data
  const shortRes = analyzeMaqamFrames(hijazFrames.slice(0, 20));
  assert.equal(shortRes.status, 'insufficient_data');
});
