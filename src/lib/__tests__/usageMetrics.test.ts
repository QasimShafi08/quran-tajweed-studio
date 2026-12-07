import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getUsageMetricsSummary,
  resetUsageMetrics,
  sanitizeMetricProps,
  trackBetaReportExported,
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

test('trackBetaReportExported sends non-PII aggregate event without report body and tolerates offline errors', () => {
  resetUsageMetrics();
  const payloads: Array<{ url: string; body: Record<string, unknown> }> = [];

  const mockFetch = (async (url: string, init?: RequestInit) => {
    payloads.push({
      url,
      body: JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>,
    });
    return { ok: true } as Response;
  }) as unknown as typeof fetch;

  const summary = trackBetaReportExported(
    'md',
    'download',
    {
      report: '# Sensitive Report Content',
      snapshot: 'do not send',
      userId: 'u-999',
    },
    {
      analyticsEndpoint: 'https://api.example.com/v1/telemetry/events',
      fetchImpl: mockFetch,
    }
  );

  assert.equal(summary.counters.beta_report_exported, 1);
  assert.equal(payloads.length, 1);
  assert.deepEqual(payloads[0].body, {
    event: 'beta_report_exported',
    props: { category: 'md', source: 'download' },
  });

  // Failing fetch (offline) never throws or blocks
  const offlineSummary = trackBetaReportExported(
    'json',
    'copy',
    undefined,
    {
      analyticsEndpoint: 'https://api.example.com/v1/telemetry/events',
      fetchImpl: (async () => {
        throw new Error('Network offline');
      }) as unknown as typeof fetch,
    }
  );
  assert.equal(offlineSummary.counters.beta_report_exported, 2);
  resetUsageMetrics();
});
