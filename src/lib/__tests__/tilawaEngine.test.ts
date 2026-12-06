import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectTilawaDeviceProfile,
  formatTajweedBackendLabel,
  formatTajweedStatusBadge,
} from '../audio/tilawaDeviceProfile';

test('detectTilawaDeviceProfile detects iPadOS Safari (MacIntel + maxTouchPoints=5) and enforces lite single-threaded /ort/ WASM', () => {
  const iPadProfile = detectTilawaDeviceProfile({
    userAgent:
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
    platform: 'MacIntel',
    maxTouchPoints: 5,
  });

  assert.equal(iPadProfile.isAppleMobileOrIPad, true);
  assert.equal(iPadProfile.isMobileOrTablet, true);
  assert.equal(iPadProfile.recommendedTier, 'lite');
  assert.equal(iPadProfile.estimatedSizeMb, 25);
  assert.equal(iPadProfile.wasmPaths, '/ort/');
  assert.equal(iPadProfile.numThreads, 1);
  assert.equal(iPadProfile.proxy, false);
  assert.deepEqual(iPadProfile.executionProviders, ['wasm']);

  const desktopProfile = detectTilawaDeviceProfile({
    userAgent:
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    platform: 'MacIntel',
    maxTouchPoints: 0,
    deviceMemory: 8,
  });
  assert.equal(desktopProfile.isAppleMobileOrIPad, false);
  assert.equal(desktopProfile.recommendedTier, 'full');
  assert.equal(desktopProfile.estimatedSizeMb, 68);
});

test('formatTajweedStatusBadge extracts backend string and never renders [object Object]', () => {
  const fromBackendField = formatTajweedStatusBadge({
    model: { version: '4.0.0' },
    backend: { backend: 'wasm', threads: 1 },
  });
  assert.equal(fromBackendField, 'Ready (4.0.0 · wasm)');
  assert.ok(!fromBackendField.includes('[object Object]'));

  const fromModeField = formatTajweedStatusBadge({
    model: { version: '4.0.0' },
    backend: { mode: 'Local LPC' },
  });
  assert.equal(fromModeField, 'Ready (4.0.0 · Local LPC)');
  assert.ok(!fromModeField.includes('[object Object]'));

  const fromEmptyObject = formatTajweedStatusBadge({
    model: { version: '4.0.0' },
    backend: {},
  });
  assert.equal(fromEmptyObject, 'Ready (4.0.0 · Local LPC)');
  assert.ok(!fromEmptyObject.includes('[object Object]'));

  assert.equal(formatTajweedBackendLabel('onnx-wasm'), 'onnx-wasm');
});
