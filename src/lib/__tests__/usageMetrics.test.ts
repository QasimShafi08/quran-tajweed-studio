import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getUsageMetricsSummary,
  resetUsageMetrics,
  sanitizeMetricProps,
  trackUsageEvent,
} from '../telemetry/usageMetrics';

test('sanitizeMetricProps strips PII, audio, and user-text fields', () => {
  const safe = sanitizeMetricProps({
    mode: 'recite',
    surah: 1,
    hasAudio: true,
    transcript: 'secret user speech',
    arabicText: 'بِسْمِ اللَّهِ',
    audioBase64: 'AAAA',
    email: 'user@example.com',
    note: 'personal note',
    userId: 'u-123',
  });

  assert.deepEqual(safe, {
    mode: 'recite',
    surah: 1,
    hasAudio: true,
  });
});

test('trackUsageEvent aggregates counters and forwards sanitized payload to endpoint', async () => {
  resetUsageMetrics();
  const payloads: Array<{ url: string; body: Record<string, unknown> }> = [];

  const mockFetch = (async (url: string, init?: RequestInit) => {
    payloads.push({
      url,
      body: JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>,
    });
    return { ok: true } as Response;
  }) as unknown as typeof fetch;

  trackUsageEvent('mode_recite', { surah: 1, transcript: 'do not send' }, {
    analyticsEndpoint: 'https://analytics.example.com/collect',
    fetchImpl: mockFetch,
  });
  const summary = trackUsageEvent('mode_recite', { surah: 2 });

  assert.equal(summary.totalEvents, 2);
  assert.equal(summary.counters.mode_recite, 2);
  assert.equal(payloads.length, 1);
  assert.equal(payloads[0].url, 'https://analytics.example.com/collect');
  assert.deepEqual(payloads[0].body, {
    event: 'mode_recite',
    props: { surah: 1 },
  });

  resetUsageMetrics();
  assert.equal(getUsageMetricsSummary().totalEvents, 0);
});
