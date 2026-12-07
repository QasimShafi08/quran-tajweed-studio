import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computePencilStrokeWidth,
  loadPencilStrokes,
  PENCIL_NOTES_STORAGE_KEY,
  resolveIpadKeyboardAction,
  savePencilStrokes,
  shouldShowIosInstallBanner,
  type PencilStroke,
} from '../ipad/ipadAndPencil';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
  };
}

test('Apple Pencil strokes persist per Surah:Ayah and compute pen pressure width', () => {
  assert.equal(PENCIL_NOTES_STORAGE_KEY, 'qts_pencil_notes');
  const storage = createMemoryStorage();
  const sample: PencilStroke[] = [
    {
      tool: 'pen',
      color: '#236B4E',
      baseWidth: 3,
      points: [
        { x: 10, y: 20, pressure: 0.25 },
        { x: 30, y: 40, pressure: 0.85 },
      ],
    },
  ];

  savePencilStrokes(1, 2, sample, storage);
  assert.equal(loadPencilStrokes(1, 2, storage).length, 1);
  assert.equal(loadPencilStrokes(1, 3, storage).length, 0);

  const lightWidth = computePencilStrokeWidth(3, 0.2, 'pen');
  const heavyWidth = computePencilStrokeWidth(3, 0.9, 'pen');
  assert.ok(heavyWidth > lightWidth);

  savePencilStrokes(1, 2, [], storage);
  assert.equal(loadPencilStrokes(1, 2, storage).length, 0);
});

test('iPad hardware keyboard shortcuts map Space/Arrows/R and ignore editable targets', () => {
  assert.equal(resolveIpadKeyboardAction({ key: ' ', code: 'Space' }), 'toggle_mic');
  assert.equal(resolveIpadKeyboardAction({ key: 'ArrowRight' }), 'next_ayah');
  assert.equal(resolveIpadKeyboardAction({ key: 'ArrowLeft' }), 'prev_ayah');
  assert.equal(resolveIpadKeyboardAction({ key: 'r' }), 'replay_qari');
  assert.equal(resolveIpadKeyboardAction({ key: 'R' }), 'replay_qari');

  // Ignored inside inputs or with modifier keys
  assert.equal(
    resolveIpadKeyboardAction({ key: ' ', targetTagName: 'INPUT' }),
    null
  );
  assert.equal(
    resolveIpadKeyboardAction({ key: 'r', targetTagName: 'TEXTAREA' }),
    null
  );
  assert.equal(
    resolveIpadKeyboardAction({ key: 'r', isContentEditable: true }),
    null
  );
  assert.equal(
    resolveIpadKeyboardAction({ key: 'r', metaKey: true }),
    null
  );
});

test('iOS Safari standalone detection shows install banner only in non-standalone Safari', () => {
  const ipadUa = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15';
  const iphoneUa = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15';

  assert.equal(
    shouldShowIosInstallBanner({ userAgent: ipadUa, maxTouchPoints: 5, standalone: false }),
    true
  );
  assert.equal(
    shouldShowIosInstallBanner({ userAgent: iphoneUa, maxTouchPoints: 5, standalone: false }),
    true
  );
  assert.equal(
    shouldShowIosInstallBanner({ userAgent: iphoneUa, maxTouchPoints: 5, standalone: true }),
    false
  );
  assert.equal(
    shouldShowIosInstallBanner({ userAgent: iphoneUa, maxTouchPoints: 5, dismissed: true }),
    false
  );
  assert.equal(
    shouldShowIosInstallBanner({ userAgent: ipadUa, maxTouchPoints: 0, standalone: false }),
    false
  );
});
