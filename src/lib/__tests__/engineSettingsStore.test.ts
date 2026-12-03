import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ENGINE_SETTINGS,
  ENGINE_SETTINGS_STORAGE_KEY,
  getEngineSettingsSnapshot,
  loadEngineSettingsFromStorage,
  useEngineSettingsStore,
} from '../stores/engineSettingsStore';
import {
  applyTilawaEvent,
  createInitialTilawaTrackingState,
  evaluateRecitationTake,
} from '../audio/unifiedRecitationEvaluator';

test('engineSettingsStore defaults all 8 engines ON and gates evaluator & retraction', () => {
  const store = useEngineSettingsStore.getState();
  store.resetEngineSettings();
  assert.deepEqual(getEngineSettingsSnapshot(), DEFAULT_ENGINE_SETTINGS);

  // Disable postTakeHarakahEnabled -> evaluateRecitationTake skips post-take analyzer
  store.setEngineSetting('postTakeHarakahEnabled', false);
  assert.equal(getEngineSettingsSnapshot().postTakeHarakahEnabled, false);
  const evalDisabled = evaluateRecitationTake({
    expectedWords: ['قُلْ'],
    surahNumber: 112,
    ayahNumber: 1,
    isLiveRecordingTick: false,
    syntheticWordFormants: { 0: { f1Hz: 390, f2Hz: 1520, shaddahDurationMs: null } },
  });
  assert.equal(evalDisabled.postTakePronunciationReport, null);

  // Disable selfCorrectionRetractionEnabled -> resolved does not delete confirmed mistake
  store.setEngineSetting('selfCorrectionRetractionEnabled', false);
  let state = createInitialTilawaTrackingState();
  state = applyTilawaEvent(
    state,
    {
      type: 'checker',
      id: 'chk-keep',
      timeMs: 500,
      state: 'confirmed',
      errorClass: 'wrong_word',
      location: { surah: 112, ayah: 1, word: 1 },
      expected: 'ق',
      observed: 'ك',
      confidence: 0.9,
    },
    ['قُلْ']
  );
  state = applyTilawaEvent(
    state,
    {
      type: 'checker',
      id: 'chk-keep',
      timeMs: 900,
      state: 'resolved',
      errorClass: 'wrong_word',
      location: { surah: 112, ayah: 1, word: 1 },
      expected: 'ق',
      observed: 'ق',
      confidence: 0.95,
    },
    ['قُلْ']
  );
  assert.equal(state.confirmedMistakes.length, 1);

  // Reset defaults
  store.resetEngineSettings();
  assert.equal(getEngineSettingsSnapshot().postTakeHarakahEnabled, true);
  assert.equal(getEngineSettingsSnapshot().selfCorrectionRetractionEnabled, true);
});

test('autoReverifyOnStop defaults to true and persists across localStorage', () => {
  const mem = new Map<string, string>();
  const prevWindow = (globalThis as unknown as { window?: unknown }).window;
  (globalThis as unknown as { window: { localStorage: Storage } }).window = {
    localStorage: {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mem.set(k, v);
      },
      removeItem: (k: string) => {
        mem.delete(k);
      },
      clear: () => mem.clear(),
      key: () => null,
      length: 0,
    },
  };

  try {
    const store = useEngineSettingsStore.getState();
    store.resetEngineSettings();
    assert.equal(getEngineSettingsSnapshot().autoReverifyOnStop, true);

    store.setEngineSetting('autoReverifyOnStop', false);
    assert.equal(getEngineSettingsSnapshot().autoReverifyOnStop, false);
    const loaded = loadEngineSettingsFromStorage();
    assert.equal(loaded.autoReverifyOnStop, false);
    assert.ok(mem.get(ENGINE_SETTINGS_STORAGE_KEY)?.includes('"autoReverifyOnStop":false'));

    store.resetEngineSettings();
    assert.equal(getEngineSettingsSnapshot().autoReverifyOnStop, true);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as unknown as { window?: unknown }).window;
    } else {
      (globalThis as unknown as { window: unknown }).window = prevWindow;
    }
  }
});
