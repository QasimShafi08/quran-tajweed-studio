import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  checkServerHealth,
  getProcessingStatusBadge,
  isServerCircuitOpen,
  resetServerCircuitBreaker,
  reverifyTakeOnServer,
  syncFsrsStateToServer,
} from '../api/serverComputeClient';
import { useEngineSettingsStore } from '../stores/engineSettingsStore';
import { evaluateRecitationTake } from '../audio/unifiedRecitationEvaluator';
import { ProcessingModeToggle } from '../../components/mushaf/ProcessingModeToggle';

test('browser_only mode bypasses all /v1/* network calls and evaluates locally', async () => {
  resetServerCircuitBreaker();
  useEngineSettingsStore.getState().resetEngineSettings();
  useEngineSettingsStore.getState().setComputeLocationMode('browser_only');

  const originalFetch = globalThis.fetch;
  let fetchCallCount = 0;
  globalThis.fetch = (async () => {
    fetchCallCount += 1;
    throw new Error('fetch should not be called in browser_only mode');
  }) as unknown as typeof fetch;

  try {
    const health = await checkServerHealth();
    const reverify = await reverifyTakeOnServer({
      surah: 1,
      fromAyah: 1,
      toAyah: 1,
      expectedWords: ['بِسْمِ', 'ٱللَّهِ'],
    });
    const synced = await syncFsrsStateToServer({
      userId: 'local-user',
      fsrsCards: {},
      tajweedMastery: {},
      mistakeLogs: [],
    });

    assert.equal(health, null);
    assert.equal(reverify, null);
    assert.equal(synced, null);
    assert.equal(fetchCallCount, 0);
    assert.equal(isServerCircuitOpen(), false);

    // Local evaluation still runs cleanly
    const localEval = evaluateRecitationTake({
      expectedWords: ['بِسْمِ', 'ٱللَّهِ', 'ٱلرَّحْمَـٰنِ', 'ٱلرَّحِيمِ'],
      surahNumber: 1,
      ayahNumber: 1,
      spokenText: 'بسم الله الرحمن الرحيم',
      isLiveRecordingTick: true,
    });
    assert.equal(localEval.alignmentStatus.status, 'matched');
    assert.equal(localEval.alignmentStatus.accuracyPct, 100);
  } finally {
    globalThis.fetch = originalFetch;
    useEngineSettingsStore.getState().resetEngineSettings();
    resetServerCircuitBreaker();
  }
});

test('server_connected routes through /v1/* when healthy and falls back cleanly when unreachable', async () => {
  resetServerCircuitBreaker();
  useEngineSettingsStore.getState().resetEngineSettings();
  useEngineSettingsStore.getState().setComputeLocationMode('server_connected');

  const originalFetch = globalThis.fetch;
  const calledUrls: string[] = [];

  globalThis.fetch = (async (input: string | URL | Request) => {
    calledUrls.push(String(input));
    return new Response(
      JSON.stringify({ status: 'ok', uptimeSec: 5, device: 'cpu' }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as typeof fetch;

  try {
    const ok = await checkServerHealth();
    assert.equal(ok?.status, 'ok');
    assert.equal(calledUrls[0], '/v1/health');
    assert.equal(useEngineSettingsStore.getState().serverFallbackActive, false);

    // Simulate server going offline
    globalThis.fetch = (async () => {
      throw new Error('Network offline');
    }) as unknown as typeof fetch;

    const failed = await checkServerHealth();
    assert.equal(failed, null);
    assert.equal(useEngineSettingsStore.getState().serverFallbackActive, true);
  } finally {
    globalThis.fetch = originalFetch;
    useEngineSettingsStore.getState().resetEngineSettings();
    resetServerCircuitBreaker();
  }
});

test('ProcessingModeToggle and status badges render plain-English copy without jargon', () => {
  assert.deepEqual(getProcessingStatusBadge('browser_only', false), {
    tone: 'green',
    label: 'Private · On-Device',
    isServerActive: false,
  });
  assert.deepEqual(getProcessingStatusBadge('server_connected', false), {
    tone: 'green',
    label: 'Connected · Server Boost',
    isServerActive: true,
  });
  assert.deepEqual(getProcessingStatusBadge('server_connected', true), {
    tone: 'amber',
    label: 'Server unreachable · Using On-Device',
    isServerActive: false,
  });

  const onDeviceHtml = renderToStaticMarkup(
    React.createElement(ProcessingModeToggle, {
      computeLocationMode: 'browser_only',
      serverFallbackActive: false,
      onChangeMode: () => {},
      defaultHelpOpen: true,
    })
  );
  assert.ok(onDeviceHtml.includes('On-Device'));
  assert.ok(onDeviceHtml.includes('Server Boost'));
  assert.ok(onDeviceHtml.includes('Private · On-Device'));
  assert.ok(
    onDeviceHtml.includes(
      '100% private in your browser. Audio never leaves your device and works offline.'
    )
  );
  assert.ok(
    onDeviceHtml.includes(
      'Use On-Device for complete audio privacy, travel, or instant offline practice.'
    )
  );

  const fallbackHtml = renderToStaticMarkup(
    React.createElement(ProcessingModeToggle, {
      computeLocationMode: 'server_connected',
      serverFallbackActive: true,
      onChangeMode: () => {},
    })
  );
  assert.ok(fallbackHtml.includes('Server unreachable · Using On-Device'));
  assert.ok(
    fallbackHtml.includes(
      'Connects to the server for deeper AI Tajweed and pronunciation analysis.'
    )
  );
});
