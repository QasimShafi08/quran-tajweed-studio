import { create } from 'zustand';
import {
  applyComprehensionMasteryToCard,
  fsrsCardToComprehensionLevel,
  FSRS_UPDATED_EVENT,
  loadFsrsDeck,
  saveFsrsDeck,
  type FsrsDeckState,
} from '../arabic/fsrsEngine';

export const QURANIC_COMPREHENSION_STORAGE_KEY = 'qts_quranic_comprehension';

export type ComprehensionMasteryLevel = 'needs_review' | 'familiar' | 'mastered';

export interface ComprehensionScaffoldingToggles {
  showWordGloss: boolean;
  showRootFamilies: boolean;
  showPartOfSpeech: boolean;
  hideTranslationForRecall: boolean;
}

export interface PersistedComprehensionState {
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

export function mergeFsrsDeckIntoComprehensionState(
  base: PersistedComprehensionState,
  deck: FsrsDeckState
): PersistedComprehensionState {
  const nextMastery: Record<string, ComprehensionMasteryLevel> = { ...base.wordMastery };
  const studiedSet = new Set(base.studiedRootIds);
  let changed = false;

  for (const card of Object.values(deck.cards)) {
    const projected = fsrsCardToComprehensionLevel(card);
    if (!projected) continue;
    if (nextMastery[card.id] !== projected) {
      nextMastery[card.id] = projected;
      changed = true;
    }
    if (!studiedSet.has(card.id)) {
      studiedSet.add(card.id);
      changed = true;
    }
  }

  if (!changed) return base;
  return {
    wordMastery: nextMastery,
    studiedRootIds: Array.from(studiedSet),
    toggles: base.toggles,
  };
}

function loadPersisted(): PersistedComprehensionState {
  if (typeof window === 'undefined') {
    return { wordMastery: {}, studiedRootIds: [], toggles: { ...DEFAULT_TOGGLES } };
  }
  let base: PersistedComprehensionState = {
    wordMastery: {},
    studiedRootIds: [],
    toggles: { ...DEFAULT_TOGGLES },
  };
  try {
    const raw = window.localStorage.getItem(QURANIC_COMPREHENSION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedComprehensionState>;
      base = {
        wordMastery:
          parsed.wordMastery && typeof parsed.wordMastery === 'object' ? parsed.wordMastery : {},
        studiedRootIds: Array.isArray(parsed.studiedRootIds) ? parsed.studiedRootIds : [],
        toggles: { ...DEFAULT_TOGGLES, ...(parsed.toggles ?? {}) },
      };
    }
  } catch {
    // fallback to defaults
  }

  try {
    const deck = loadFsrsDeck();
    const merged = mergeFsrsDeckIntoComprehensionState(base, deck);
    if (merged !== base) {
      savePersisted(merged);
    }
    return merged;
  } catch {
    return base;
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
  syncFromFsrs: () => void;
  getMasterySummary: () => { needsReview: number; familiar: number; mastered: number };
}

const initial = loadPersisted();
let isDispatchingFsrsSync = false;

export const useArabicComprehensionStore = create<ArabicComprehensionStore>((set, get) => ({
  ...initial,

  setWordMastery: (key, level) => {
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
    });

    if (typeof window !== 'undefined') {
      try {
        const deck = loadFsrsDeck();
        const card = deck.cards[key];
        if (card) {
          const nowMs = Date.now();
          deck.cards[key] = applyComprehensionMasteryToCard(card, level, nowMs);
          deck.updatedAt = nowMs;
          deck.totalReviews += 1;
          isDispatchingFsrsSync = true;
          try {
            saveFsrsDeck(deck);
          } finally {
            isDispatchingFsrsSync = false;
          }
        }
      } catch {
        // ignore FSRS sync error
      }
    }
  },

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

  syncFromFsrs: () => {
    if (typeof window === 'undefined') return;
    try {
      const deck = loadFsrsDeck();
      set((s) => {
        const merged = mergeFsrsDeckIntoComprehensionState(
          {
            wordMastery: s.wordMastery,
            studiedRootIds: s.studiedRootIds,
            toggles: s.toggles,
          },
          deck
        );
        if (
          merged.wordMastery === s.wordMastery &&
          merged.studiedRootIds === s.studiedRootIds
        ) {
          return s;
        }
        savePersisted(merged);
        return {
          wordMastery: merged.wordMastery,
          studiedRootIds: merged.studiedRootIds,
        };
      });
    } catch {
      // ignore
    }
  },

  getMasterySummary: () => {
    const vals = Object.values(get().wordMastery);
    return {
      needsReview: vals.filter((v) => v === 'needs_review').length,
      familiar: vals.filter((v) => v === 'familiar').length,
      mastered: vals.filter((v) => v === 'mastered').length,
    };
  },
}));

if (typeof window !== 'undefined') {
  window.addEventListener(FSRS_UPDATED_EVENT, () => {
    if (isDispatchingFsrsSync) return;
    useArabicComprehensionStore.getState().syncFromFsrs();
  });
}
