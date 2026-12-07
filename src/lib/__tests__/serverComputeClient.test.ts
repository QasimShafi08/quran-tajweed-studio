import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkServerHealth,
  getServerProxyModelBaseUrl,
  getServerProxyQariUrl,
  isServerCircuitOpen,
  resetServerCircuitBreaker,
  SERVER_API_BASE,
} from '../api/serverComputeClient';

test('serverComputeClient defaults to same-origin /v1/* routing with zero hardcoded domains', () => {
  assert.equal(SERVER_API_BASE, '');
  assert.equal(
    getServerProxyQariUrl('Husary_128kbps', 112, 1),
    '/v1/proxy/qari/Husary_128kbps/112001.mp3'
  );
  assert.equal(getServerProxyModelBaseUrl(), '/v1/proxy/models/');
});

test('checkServerHealth hits same-origin /v1/health and opens circuit breaker on failure', async () => {
  resetServerCircuitBreaker();
  const originalFetch = globalThis.fetch;
  const calledUrls: string[] = [];

  globalThis.fetch = (async (input: string | URL | Request) => {
    calledUrls.push(String(input));
    return new Response(
      JSON.stringify({ status: 'ok', uptimeSec: 12, device: 'cpu' }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as typeof fetch;

  try {
    const ok = await checkServerHealth();
    assert.equal(ok?.status, 'ok');
    assert.equal(calledUrls[0], '/v1/health');
    assert.equal(isServerCircuitOpen(), false);

    globalThis.fetch = (async () => {
      throw new Error('ECONNREFUSED');
    }) as unknown as typeof fetch;

    const failed = await checkServerHealth();
    assert.equal(failed, null);
    assert.equal(isServerCircuitOpen(), true);
  } finally {
    globalThis.fetch = originalFetch;
    resetServerCircuitBreaker();
  }
});
