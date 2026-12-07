import { create } from 'zustand';
import type { RecitationReviewMode } from './engineSettingsStore';

export const MISTAKE_HISTORY_STORAGE_KEY = 'qts_mistake_history_v1';

export type MistakeHistoryType =
  | 'omitted'
  | 'substituted'
  | 'added'
  | 'skipped_ayah'
  | 'tashkeel'
  | 'tajweed_makhraj';

export interface MistakeHistoryEntry {
  id: string;
  sessionId: string;
  mode: RecitationReviewMode;
  surah: number;
  ayah: number;
  wordKey: string;
  wordIndex: number;
  mistakeType: MistakeHistoryType;
  expectedText: string;
  heardText: string;
  timestampMs: number;
  wordSpanMs?: { startMs: number; endMs: number };
  dismissed: boolean;
  aiErrorFlagged: boolean;
  aiErrorNote?: string;
}

export interface SessionRecallMetrics {
  activeMistakeCount: number;
  dismissedCount: number;
  flaggedAiCount: number;
  memoryRecallPct: number;
  accuracyPct: number;
  missedAyahKeys: string[];
}

export interface SanitizedAiErrorReportEntry {
  id: string;
  mode: RecitationReviewMode;
  surah: number;
  ayah: number;
  wordIndex: number;
  mistakeType: MistakeHistoryType;
  timestampMs: number;
  aiErrorNote?: string;
}

const MAX_HISTORY_ENTRIES = 300;

function loadMistakeHistoryFromStorage(): MistakeHistoryEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(MISTAKE_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MistakeHistoryEntry[]).slice(0, MAX_HISTORY_ENTRIES) : [];
  } catch {
    return [];
  }
}

function saveMistakeHistoryToStorage(entries: MistakeHistoryEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      MISTAKE_HISTORY_STORAGE_KEY,
      JSON.stringify(entries.slice(0, MAX_HISTORY_ENTRIES))
    );
  } catch {
    // ignore storage errors
  }
}

export function computeSessionRecallMetrics(params: {
  totalExpectedWords: number;
  entries: readonly MistakeHistoryEntry[];
  sessionId?: string;
}): SessionRecallMetrics {
  const scoped = params.sessionId
    ? params.entries.filter((e) => e.sessionId === params.sessionId)
    : params.entries;

  const active = scoped.filter((e) => !e.dismissed);
  const dismissedCount = scoped.filter((e) => e.dismissed).length;
  const flaggedAiCount = scoped.filter((e) => e.aiErrorFlagged).length;

  const totalWords = Math.max(1, params.totalExpectedWords);
  const rawPct = Math.round(((totalWords - active.length) / totalWords) * 100);
  const clampedPct = Math.max(0, Math.min(100, rawPct));

  const missedAyahKeys = Array.from(
    new Set(active.map((e) => `${e.surah}:${e.ayah}`))
  ).sort((a, b) => {
    const [sa, aa] = a.split(':').map(Number);
    const [sb, ab] = b.split(':').map(Number);
    return sa !== sb ? sa - sb : aa - ab;
  });

  return {
    activeMistakeCount: active.length,
    dismissedCount,
    flaggedAiCount,
    memoryRecallPct: clampedPct,
    accuracyPct: clampedPct,
    missedAyahKeys,
  };
}

/**
 * Strips raw Arabic user-audio blobs or PII while preserving structured metadata
 * for Dev X-Ray JSON/Markdown diagnostics.
 */
export function exportSanitizedFlaggedAiErrors(
  entries: readonly MistakeHistoryEntry[]
): SanitizedAiErrorReportEntry[] {
  return entries
    .filter((e) => e.aiErrorFlagged)
    .map((e) => ({
      id: e.id,
      mode: e.mode,
      surah: e.surah,
      ayah: e.ayah,
      wordIndex: e.wordIndex,
      mistakeType: e.mistakeType,
      timestampMs: e.timestampMs,
      ...(e.aiErrorNote ? { aiErrorNote: e.aiErrorNote.slice(0, 160) } : {}),
    }));
}

export interface MistakeHistoryStoreState {
  entries: MistakeHistoryEntry[];
  recordMistake: (
    entry: Omit<MistakeHistoryEntry, 'dismissed' | 'aiErrorFlagged'>
  ) => void;
  dismissMistake: (id: string) => void;
  flagAiError: (id: string, note?: string) => void;
  clearSessionMistakes: (sessionId?: string) => void;
  resetAllMistakes: () => void;
}

export const useMistakeHistoryStore = create<MistakeHistoryStoreState>((set) => ({
  entries: loadMistakeHistoryFromStorage(),

  recordMistake: (entry) =>
    set((state) => {
      const existingIdx = state.entries.findIndex((e) => e.id === entry.id);
      const nextEntry: MistakeHistoryEntry = {
        ...entry,
        dismissed: false,
        aiErrorFlagged: existingIdx >= 0 ? state.entries[existingIdx].aiErrorFlagged : false,
      };
      const nextEntries =
        existingIdx >= 0
          ? state.entries.map((e, i) => (i === existingIdx ? nextEntry : e))
          : [nextEntry, ...state.entries].slice(0, MAX_HISTORY_ENTRIES);
      saveMistakeHistoryToStorage(nextEntries);
      return { entries: nextEntries };
    }),

  dismissMistake: (id) =>
    set((state) => {
      const nextEntries = state.entries.map((e) =>
        e.id === id ? { ...e, dismissed: true } : e
      );
      saveMistakeHistoryToStorage(nextEntries);
      return { entries: nextEntries };
    }),

  flagAiError: (id, note) =>
    set((state) => {
      const safeNote = note?.trim() ? note.trim().slice(0, 160) : undefined;
      const nextEntries = state.entries.map((e) =>
        e.id === id
          ? { ...e, aiErrorFlagged: true, ...(safeNote ? { aiErrorNote: safeNote } : {}) }
          : e
      );
      saveMistakeHistoryToStorage(nextEntries);
      return { entries: nextEntries };
    }),

  clearSessionMistakes: (sessionId) =>
    set((state) => {
      const nextEntries = sessionId
        ? state.entries.filter((e) => e.sessionId !== sessionId)
        : [];
      saveMistakeHistoryToStorage(nextEntries);
      return { entries: nextEntries };
    }),

  resetAllMistakes: () => {
    saveMistakeHistoryToStorage([]);
    set({ entries: [] });
  },
}));
