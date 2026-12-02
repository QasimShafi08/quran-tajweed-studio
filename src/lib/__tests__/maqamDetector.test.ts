import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectMaqamFromCentsContour,
  hzToNoteName,
} from '../audio/maqamDetector';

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
