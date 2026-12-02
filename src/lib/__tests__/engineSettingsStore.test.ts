import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ENGINE_SETTINGS,
  getEngineSettingsSnapshot,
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
