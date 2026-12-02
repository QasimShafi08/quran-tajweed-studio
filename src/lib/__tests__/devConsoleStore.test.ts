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
