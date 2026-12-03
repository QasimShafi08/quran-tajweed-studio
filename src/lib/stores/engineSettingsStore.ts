// ============================================================================
// lib/stores/engineSettingsStore.ts — Individual ON/OFF Engine Toggles
// Persisted in localStorage (`quran-studio-v2-engines`) and read synchronously
// by micStreamManager, tilawaEngine, unifiedRecitationEvaluator & qariPlaybackController.
// ============================================================================

import { create } from 'zustand';

export const ENGINE_SETTINGS_STORAGE_KEY = 'quran-studio-v2-engines';

export interface EngineSettingsFlags {
  preDspEnabled: boolean;
  tilawaNeuralEnabled: boolean;
  tajweedDspEnabled: boolean;
  postTakeHarakahEnabled: boolean;
  selfCorrectionRetractionEnabled: boolean;
  qariPaceGhostEnabled: boolean;
  maqamContourEnabled: boolean;
  hifzSyllableFallbackEnabled: boolean;
  instantMistakeMode: boolean;
  haltOnMistake: boolean;
  autoReverifyOnStop: boolean;
}

export type EngineSettingKey = keyof EngineSettingsFlags;

export const DEFAULT_ENGINE_SETTINGS: EngineSettingsFlags = {
  preDspEnabled: true,
  tilawaNeuralEnabled: true,
  tajweedDspEnabled: true,
  postTakeHarakahEnabled: true,
  selfCorrectionRetractionEnabled: true,
  qariPaceGhostEnabled: true,
  maqamContourEnabled: true,
  hifzSyllableFallbackEnabled: true,
  instantMistakeMode: false,
  haltOnMistake: false,
  autoReverifyOnStop: true,
};

export function loadEngineSettingsFromStorage(): EngineSettingsFlags {
  if (typeof window === 'undefined') return { ...DEFAULT_ENGINE_SETTINGS };
  try {
    const raw = window.localStorage.getItem(ENGINE_SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_ENGINE_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<EngineSettingsFlags>;
    return {
      ...DEFAULT_ENGINE_SETTINGS,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_ENGINE_SETTINGS };
  }
}

function saveEngineSettingsToStorage(settings: EngineSettingsFlags): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ENGINE_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

export interface EngineSettingsStoreState extends EngineSettingsFlags {
  setEngineSetting: (key: EngineSettingKey, value: boolean) => void;
  applyInstantMistakePreset: (enabled: boolean) => void;
  resetEngineSettings: () => void;
}

function pickFlags(state: EngineSettingsFlags): EngineSettingsFlags {
  return {
    preDspEnabled: state.preDspEnabled,
    tilawaNeuralEnabled: state.tilawaNeuralEnabled,
    tajweedDspEnabled: state.tajweedDspEnabled,
    postTakeHarakahEnabled: state.postTakeHarakahEnabled,
    selfCorrectionRetractionEnabled: state.selfCorrectionRetractionEnabled,
    qariPaceGhostEnabled: state.qariPaceGhostEnabled,
    maqamContourEnabled: state.maqamContourEnabled,
    hifzSyllableFallbackEnabled: state.hifzSyllableFallbackEnabled,
    instantMistakeMode: state.instantMistakeMode,
    haltOnMistake: state.haltOnMistake,
    autoReverifyOnStop: state.autoReverifyOnStop,
  };
}

export const useEngineSettingsStore = create<EngineSettingsStoreState>((set) => ({
  ...loadEngineSettingsFromStorage(),

  setEngineSetting: (key, value) =>
    set((state) => {
      const next: EngineSettingsFlags = {
        ...pickFlags(state),
        [key]: value,
      };
      saveEngineSettingsToStorage(next);
      return { [key]: value };
    }),

  applyInstantMistakePreset: (enabled) =>
    set((state) => {
      const next: EngineSettingsFlags = enabled
        ? {
            ...pickFlags(state),
            instantMistakeMode: true,
            tilawaNeuralEnabled: true,
            selfCorrectionRetractionEnabled: true,
            tajweedDspEnabled: false,
            postTakeHarakahEnabled: false,
          }
        : {
            ...pickFlags(state),
            instantMistakeMode: false,
            tajweedDspEnabled: true,
            postTakeHarakahEnabled: true,
          };
      saveEngineSettingsToStorage(next);
      return next;
    }),

  resetEngineSettings: () => {
    const next = { ...DEFAULT_ENGINE_SETTINGS };
    saveEngineSettingsToStorage(next);
    set(next);
  },
}));

export function getEngineSettingsSnapshot(): EngineSettingsFlags {
  return pickFlags(useEngineSettingsStore.getState());
}
