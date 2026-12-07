import { create } from 'zustand';

export const MUSHAF_STUDY_STORAGE_KEY = 'qts_mushaf_study_v1';

interface PersistedStudyData {
  bookmarks: Record<string, boolean>;
  notes: Record<string, string>;
}

function loadStudyData(): PersistedStudyData {
  if (typeof window === 'undefined') {
    return { bookmarks: {}, notes: {} };
  }
  try {
    const raw = window.localStorage.getItem(MUSHAF_STUDY_STORAGE_KEY);
    if (!raw) return { bookmarks: {}, notes: {} };
    const parsed = JSON.parse(raw) as Partial<PersistedStudyData>;
    return {
      bookmarks: parsed.bookmarks && typeof parsed.bookmarks === 'object' ? parsed.bookmarks : {},
      notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
    };
  } catch {
    return { bookmarks: {}, notes: {} };
  }
}

function saveStudyData(data: PersistedStudyData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MUSHAF_STUDY_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

export interface MushafStudyStoreState {
  bookmarks: Record<string, boolean>;
  notes: Record<string, string>;
  toggleBookmark: (surah: number, ayah: number) => boolean;
  isBookmarked: (surah: number, ayah: number) => boolean;
  setNote: (surah: number, ayah: number, note: string) => void;
  getNote: (surah: number, ayah: number) => string;
  deleteNote: (surah: number, ayah: number) => void;
}

const initial = loadStudyData();

export const useMushafStudyStore = create<MushafStudyStoreState>((set, get) => ({
  bookmarks: initial.bookmarks,
  notes: initial.notes,

  toggleBookmark: (surah, ayah) => {
    const key = `${surah}:${ayah}`;
    const nextVal = !get().bookmarks[key];
    set((s) => {
      const nextBookmarks = { ...s.bookmarks };
      if (nextVal) nextBookmarks[key] = true;
      else delete nextBookmarks[key];
      saveStudyData({ bookmarks: nextBookmarks, notes: s.notes });
      return { bookmarks: nextBookmarks };
    });
    return nextVal;
  },

  isBookmarked: (surah, ayah) => Boolean(get().bookmarks[`${surah}:${ayah}`]),

  setNote: (surah, ayah, note) => {
    const key = `${surah}:${ayah}`;
    set((s) => {
      const nextNotes = { ...s.notes };
      if (note.trim().length > 0) {
        nextNotes[key] = note;
      } else {
        delete nextNotes[key];
      }
      saveStudyData({ bookmarks: s.bookmarks, notes: nextNotes });
      return { notes: nextNotes };
    });
  },

  getNote: (surah, ayah) => get().notes[`${surah}:${ayah}`] ?? '',

  deleteNote: (surah, ayah) => {
    const key = `${surah}:${ayah}`;
    set((s) => {
      const nextNotes = { ...s.notes };
      delete nextNotes[key];
      saveStudyData({ bookmarks: s.bookmarks, notes: nextNotes });
      return { notes: nextNotes };
    });
  },
}));
