import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeStageHealth,
  detectStateAnomalies,
  useDevConsoleStore,
  verifyXrayPasscode,
} from '../stores/devConsoleStore';

test('computeStageHealth detects healthy (<400ms), stalled (>1500ms while recording), and error', () => {
  const now = 10000;
  assert.equal(computeStageHealth(9800, true, false, now), 'healthy');
  assert.equal(computeStageHealth(8000, true, false, now), 'stalled');
  assert.equal(computeStageHealth(9900, true, true, now), 'error');
  assert.equal(computeStageHealth(null, false, false, now), 'idle');
});

test('detectStateAnomalies flags out-of-range ayah (32 / 7) and ayah below 1', () => {
  const outOfRange = detectStateAnomalies({
    selectedSurah: 1,
    surahAyahCount: 7,
    selectedAyah: 32,
    bismillahMode: 'ayah1_fatihah',
    isRecording: false,
  });
  assert.equal(outOfRange.length, 1);
  assert.equal(outOfRange[0].code, 'AYAH_OUT_OF_RANGE');

  const belowOne = detectStateAnomalies({
    selectedSurah: 1,
    surahAyahCount: 7,
    selectedAyah: 0,
    bismillahMode: 'ayah1_fatihah',
    isRecording: false,
  });
  assert.equal(belowOne.length, 1);
  assert.equal(belowOne[0].code, 'AYAH_BELOW_ONE');
});

test('devConsoleStore caps ring buffer at 250 events and exports diagnostic JSON', () => {
  const store = useDevConsoleStore.getState();
  store.clearEvents();
  for (let i = 0; i < 275; i++) {
    store.logEvent('TILAWA', 'tilawaV2', `event-${i}`);
  }
  const stateAfter = useDevConsoleStore.getState();
  assert.equal(stateAfter.events.length, 250);
  assert.equal(stateAfter.events[0].message, 'event-25');
  assert.equal(stateAfter.events[249].message, 'event-274');

  const json = JSON.parse(stateAfter.exportDiagnosticJson());
  assert.equal(json.recentEvents.length, 100);
  assert.ok(json.pipelinePulse);
  assert.ok(json.integrity);
});

test('verifyXrayPasscode, unlockXray/lockXray & formatAiDebugReportMarkdown work end-to-end', async () => {
  assert.equal(await verifyXrayPasscode('tilawa2026'), true);
  assert.equal(await verifyXrayPasscode('wrong-passcode'), false);

  const store = useDevConsoleStore.getState();
  store.lockXray();
  assert.equal(useDevConsoleStore.getState().isXrayUnlocked, false);

  const ok = await store.unlockXray('tilawa2026');
  assert.equal(ok, true);
  assert.equal(useDevConsoleStore.getState().isXrayUnlocked, true);

  store.updateIntegrity({ selectedSurah: 1, surahAyahCount: 7, selectedAyah: 32, isRecording: true });
  store.logEvent('ERRORS', 'tilawaV2', 'Sample error event', 'detail');

  const md = useDevConsoleStore.getState().formatAiDebugReportMarkdown({
    pathname: '/surah/1',
    userAgent: 'TestAgent',
    crossOriginIsolated: false,
    webGpuAvailable: false,
    engineSettings: { preDspEnabled: true, tilawaNeuralEnabled: true },
  });

  assert.match(md, /## 1\. Environment & Backend/);
  assert.match(md, /## 2\. 5-Stage Pipeline Pulse & Bottleneck Diagnosis/);
  assert.match(md, /## 3\. Reader \/ Hifz State & Bounds/);
  assert.match(md, /AYAH_OUT_OF_RANGE/);
  assert.match(md, /## 4\. Recent Error & State Timeline/);
  assert.match(md, /Sample error event/);

  store.lockXray();
  assert.equal(useDevConsoleStore.getState().isXrayUnlocked, false);
});

test('tajweedMetrics throttles at 10 Hz, filters TAJWEED events, and includes metrics in Markdown debug report', () => {
  const store = useDevConsoleStore.getState();
  store.clearEvents();

  // First pulse at t=1000 succeeds
  const first = store.pulseTajweedMetrics(
    {
      f1Hz: 520,
      f2Hz: 1080,
      barkZ2MinusZ1: 2.45,
      tafkheemDetected: true,
      a1P0NasalRatioDb: -1.8,
      ghunnahActive: true,
      calibratedHarakahMs: 148,
      activeMaddBeatsHeld: 3.8,
      targetMaddBeats: 4,
    },
    { throttleMs: 100, nowMs: 1000 }
  );
  assert.equal(first, true);

  // Second pulse 20ms later (t=1020) is throttled (skipped)
  const throttled = store.pulseTajweedMetrics(
    { barkZ2MinusZ1: 9.99 },
    { throttleMs: 100, nowMs: 1020 }
  );
  assert.equal(throttled, false);
  assert.equal(useDevConsoleStore.getState().tajweedMetrics.barkZ2MinusZ1, 2.45);

  // Pulse after 100ms (t=1120) succeeds
  const after100 = store.pulseTajweedMetrics(
    { activeMaddBeatsHeld: 4.0 },
    { throttleMs: 100, nowMs: 1120 }
  );
  assert.equal(after100, true);
  assert.equal(useDevConsoleStore.getState().tajweedMetrics.activeMaddBeatsHeld, 4.0);

  // TAJWEED event logging & filtering
  store.logEvent('TAJWEED', 'tajweedDsp', 'Tafkheem slip detected');
  store.logEvent('AUDIO', 'micPcm', 'Mic frame');
  const tajweedOnly = useDevConsoleStore
    .getState()
    .events.filter((e) => e.category === 'TAJWEED');
  assert.equal(tajweedOnly.length, 1);
  assert.equal(tajweedOnly[0].message, 'Tafkheem slip detected');

  // Markdown debug report includes TajweedFormer V4 Metrics
  const md = useDevConsoleStore.getState().formatAiDebugReportMarkdown({
    pathname: '/tajweed',
  });
  assert.match(md, /TajweedFormer V4 Metrics:/);
  assert.match(md, /Bark\(Z2-Z1\)=2\.45/);
  assert.match(md, /Nasal\(A1-P0\)=-1\.8dB/);
  assert.match(md, /Harakah=148ms/);
});
