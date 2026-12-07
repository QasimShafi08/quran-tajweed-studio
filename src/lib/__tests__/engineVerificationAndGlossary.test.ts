import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PLAIN_LANGUAGE_NOTICES,
  XRAY_TECH_GLOSSARY,
} from '../diagnostics/xrayGlossary';
import {
  evaluateVerificationSummary,
  type EngineCheckItem,
} from '../diagnostics/engineVerification';

const HEALTHY_BROWSER_ITEMS: EngineCheckItem[] = [
  { id: 'ort', label: 'ORT', passed: true, detail: 'ok' },
  { id: 'audio', label: 'AudioContext', passed: true, detail: 'ok' },
  { id: 'cache', label: 'CacheStorage', passed: true, detail: 'ok' },
  { id: 'tilawa', label: 'Tilawa', passed: true, detail: 'ok' },
  { id: 'tajweedformer', label: 'TajweedFormer', passed: true, detail: 'ok' },
  { id: 'qari', label: 'Qari', passed: true, detail: 'ok' },
];

test('XRAY_TECH_GLOSSARY covers core DSP, ASR, RTT, cache, and fallback concepts', () => {
  const ids = new Set(XRAY_TECH_GLOSSARY.map((e) => e.id));
  for (const required of [
    'sample_rate',
    'vad',
    'f0_pitch',
    'ctc_phoneme',
    'rtt',
    'cache_hit_miss',
    'fallback_mode',
  ]) {
    assert.ok(ids.has(required), `Missing glossary entry: ${required}`);
  }
  assert.ok(PLAIN_LANGUAGE_NOTICES.offlineReady.includes('No Wi-Fi needed'));
});

test('evaluateVerificationSummary handles full_hybrid, browser_only, server_only, and limited modes', () => {
  const full = evaluateVerificationSummary(
    HEALTHY_BROWSER_ITEMS,
    { status: 'ok', uptimeSec: 12, device: 'cpu' },
    42
  );
  assert.equal(full.mode, 'full_hybrid');
  assert.equal(full.browserReady, true);
  assert.equal(full.serverReady, true);
  assert.equal(full.canContinue, true);

  const browserOnly = evaluateVerificationSummary(HEALTHY_BROWSER_ITEMS, null, null);
  assert.equal(browserOnly.mode, 'browser_only');
  assert.equal(browserOnly.browserReady, true);
  assert.equal(browserOnly.serverReady, false);
  assert.equal(browserOnly.canContinue, true);
  assert.match(browserOnly.noticeBody, /differ/i);

  const failedBrowserItems = HEALTHY_BROWSER_ITEMS.map((item) => ({ ...item, passed: false }));
  const serverOnly = evaluateVerificationSummary(
    failedBrowserItems,
    { status: 'ok', uptimeSec: 10, device: 'cuda' },
    35
  );
  assert.equal(serverOnly.mode, 'server_only');
  assert.equal(serverOnly.browserReady, false);
  assert.equal(serverOnly.serverReady, true);
  assert.equal(serverOnly.canContinue, true);

  const limited = evaluateVerificationSummary(failedBrowserItems, null, null);
  assert.equal(limited.mode, 'limited');
  assert.equal(limited.canContinue, true);
});
