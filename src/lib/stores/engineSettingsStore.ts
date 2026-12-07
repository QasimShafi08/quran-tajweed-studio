// ============================================================================
// lib/stores/engineSettingsStore.ts — Individual ON/OFF Engine Toggles & Modes
// Persisted in localStorage (`quran-studio-v2-engines` & `qts_recitation_review_mode`)
// and read synchronously by micStreamManager, tilawaEngine, unifiedRecitationEvaluator
// & qariPlaybackController.
// ============================================================================

import { create } from 'zustand';

export const ENGINE_SETTINGS_STORAGE_KEY = 'quran-studio-v2-engines';
export const RECITATION_REVIEW_MODE_STORAGE_KEY = 'qts_recitation_review_mode';

export type RecitationReviewMode = 'hifz_tarteel' | 'acoustic_studio';
export type RecitationSessionScope = 'single_ayah' | 'full_page' | 'custom_range';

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
  recitationReviewMode: RecitationReviewMode;
  hifzTashkeelStrict: boolean;
  hifzHaltOnMistake: boolean;
  hideWords: boolean;
  sessionScope: RecitationSessionScope;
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
  recitationReviewMode: 'acoustic_studio',
  hifzTashkeelStrict: true,
  hifzHaltOnMistake: false,
  hideWords: false,
  sessionScope: 'single_ayah',
};

export function loadEngineSettingsFromStorage(): EngineSettingsFlags {
  if (typeof window === 'undefined') return { ...DEFAULT_ENGINE_SETTINGS };
  try {
    const raw = window.localStorage.getItem(ENGINE_SETTINGS_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<EngineSettingsFlags>) : {};
    const modeRaw = window.localStorage.getItem(RECITATION_REVIEW_MODE_STORAGE_KEY);
    const persistedMode: RecitationReviewMode | undefined =
      modeRaw === 'hifz_tarteel' || modeRaw === 'acoustic_studio'
        ? modeRaw
        : parsed.recitationReviewMode;

    return {
      ...DEFAULT_ENGINE_SETTINGS,
      ...parsed,
      ...(persistedMode ? { recitationReviewMode: persistedMode } : {}),
    };
  } catch {
    return { ...DEFAULT_ENGINE_SETTINGS };
  }
}

function saveEngineSettingsToStorage(settings: EngineSettingsFlags): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ENGINE_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    window.localStorage.setItem(RECITATION_REVIEW_MODE_STORAGE_KEY, settings.recitationReviewMode);
  } catch {
    // ignore storage errors
  }
}

export interface EngineSettingsStoreState extends EngineSettingsFlags {
  setEngineSetting: <K extends EngineSettingKey>(key: K, value: EngineSettingsFlags[K]) => void;
  applyInstantMistakePreset: (enabled: boolean) => void;
  setRecitationReviewMode: (mode: RecitationReviewMode) => void;
  setHifzHaltOnMistake: (enabled: boolean) => void;
  setHifzTashkeelStrict: (enabled: boolean) => void;
  setHideWords: (enabled: boolean) => void;
  setSessionScope: (scope: RecitationSessionScope) => void;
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
    recitationReviewMode: state.recitationReviewMode,
    hifzTashkeelStrict: state.hifzTashkeelStrict,
    hifzHaltOnMistake: state.hifzHaltOnMistake,
    hideWords: state.hideWords,
    sessionScope: state.sessionScope,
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
      return { [key]: value } as Partial<EngineSettingsStoreState>;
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

  setRecitationReviewMode: (mode) =>
    set((state) => {
      const current = pickFlags(state);
      const next: EngineSettingsFlags =
        mode === 'hifz_tarteel'
          ? {
              ...current,
              recitationReviewMode: 'hifz_tarteel',
              hideWords: true,
              sessionScope: 'full_page',
              instantMistakeMode: true,
              tilawaNeuralEnabled: true,
              selfCorrectionRetractionEnabled: true,
              tajweedDspEnabled: false,
              postTakeHarakahEnabled: false,
              maqamContourEnabled: false,
              haltOnMistake: current.hifzHaltOnMistake,
            }
          : {
              ...current,
              recitationReviewMode: 'acoustic_studio',
              hideWords: false,
              instantMistakeMode: false,
              tilawaNeuralEnabled: true,
              tajweedDspEnabled: true,
              postTakeHarakahEnabled: true,
              maqamContourEnabled: true,
              autoReverifyOnStop: true,
            };
      saveEngineSettingsToStorage(next);
      return next;
    }),

  setHifzHaltOnMistake: (enabled) =>
    set((state) => {
      const current = pickFlags(state);
      const next: EngineSettingsFlags = {
        ...current,
        hifzHaltOnMistake: enabled,
        ...(current.recitationReviewMode === 'hifz_tarteel' ? { haltOnMistake: enabled } : {}),
      };
      saveEngineSettingsToStorage(next);
      return next;
    }),

  setHifzTashkeelStrict: (enabled) =>
    set((state) => {
      const next: EngineSettingsFlags = {
        ...pickFlags(state),
        hifzTashkeelStrict: enabled,
      };
      saveEngineSettingsToStorage(next);
      return { hifzTashkeelStrict: enabled };
    }),

  setHideWords: (enabled) =>
    set((state) => {
      const next: EngineSettingsFlags = {
        ...pickFlags(state),
        hideWords: enabled,
      };
      saveEngineSettingsToStorage(next);
      return { hideWords: enabled };
    }),

  setSessionScope: (scope) =>
    set((state) => {
      const next: EngineSettingsFlags = {
        ...pickFlags(state),
        sessionScope: scope,
      };
      saveEngineSettingsToStorage(next);
      return { sessionScope: scope };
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
