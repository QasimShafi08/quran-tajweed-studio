import { create } from 'zustand';

export const QURANIC_COMPREHENSION_STORAGE_KEY = 'qts_quranic_comprehension';

export type ComprehensionMasteryLevel = 'needs_review' | 'familiar' | 'mastered';

export interface ComprehensionScaffoldingToggles {
  showWordGloss: boolean;
  showRootFamilies: boolean;
  showPartOfSpeech: boolean;
  hideTranslationForRecall: boolean;
}

interface PersistedComprehensionState {
  wordMastery: Record<string, ComprehensionMasteryLevel>;
  studiedRootIds: string[];
  toggles: ComprehensionScaffoldingToggles;
}

const DEFAULT_TOGGLES: ComprehensionScaffoldingToggles = {
  showWordGloss: true,
  showRootFamilies: true,
  showPartOfSpeech: true,
  hideTranslationForRecall: false,
};

function loadPersisted(): PersistedComprehensionState {
  if (typeof window === 'undefined') {
    return { wordMastery: {}, studiedRootIds: [], toggles: { ...DEFAULT_TOGGLES } };
  }
  try {
    const raw = window.localStorage.getItem(QURANIC_COMPREHENSION_STORAGE_KEY);
    if (!raw) {
      return { wordMastery: {}, studiedRootIds: [], toggles: { ...DEFAULT_TOGGLES } };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedComprehensionState>;
    return {
      wordMastery:
        parsed.wordMastery && typeof parsed.wordMastery === 'object' ? parsed.wordMastery : {},
      studiedRootIds: Array.isArray(parsed.studiedRootIds) ? parsed.studiedRootIds : [],
      toggles: { ...DEFAULT_TOGGLES, ...(parsed.toggles ?? {}) },
    };
  } catch {
    return { wordMastery: {}, studiedRootIds: [], toggles: { ...DEFAULT_TOGGLES } };
  }
}

function savePersisted(state: PersistedComprehensionState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(QURANIC_COMPREHENSION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export interface ArabicComprehensionStore extends PersistedComprehensionState {
  setWordMastery: (key: string, level: ComprehensionMasteryLevel) => void;
  toggleSetting: (key: keyof ComprehensionScaffoldingToggles) => void;
  getMasterySummary: () => { needsReview: number; familiar: number; mastered: number };
}

const initial = loadPersisted();

export const useArabicComprehensionStore = create<ArabicComprehensionStore>((set, get) => ({
  ...initial,

  setWordMastery: (key, level) =>
    set((s) => {
      const nextMastery = { ...s.wordMastery, [key]: level };
      const rootSet = new Set(s.studiedRootIds);
      rootSet.add(key);
      const nextStudied = Array.from(rootSet);
      savePersisted({
        wordMastery: nextMastery,
        studiedRootIds: nextStudied,
        toggles: s.toggles,
      });
      return { wordMastery: nextMastery, studiedRootIds: nextStudied };
    }),

  toggleSetting: (key) =>
    set((s) => {
      const nextToggles: ComprehensionScaffoldingToggles = {
        ...s.toggles,
        [key]: !s.toggles[key],
      };
      savePersisted({
        wordMastery: s.wordMastery,
        studiedRootIds: s.studiedRootIds,
        toggles: nextToggles,
      });
      return { toggles: nextToggles };
    }),

  getMasterySummary: () => {
    const vals = Object.values(get().wordMastery);
    return {
      needsReview: vals.filter((v) => v === 'needs_review').length,
      familiar: vals.filter((v) => v === 'familiar').length,
      mastered: vals.filter((v) => v === 'mastered').length,
    };
  },
}));
