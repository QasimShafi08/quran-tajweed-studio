// ============================================================================
// store/quranStore.ts — State Management for Sacred Reading & Lexicon
// ============================================================================

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type {
  Surah,
  Ayah,
  QuranWord,
  Translation,
  TafsirEntry,
  QiraatType,
  BookmarkEntry,
  ReadingProgress,
} from '@/types/quran';
import type { PostTakeWordPronunciationFinding } from '@/lib/audio/postTakePronunciationAnalyzer';

export type DisplayMode = 'continuous' | 'ayah' | 'page';
export type QuranFontSize = 'sm' | 'md' | 'lg' | 'xl';

export interface QuranState {
  // Primary Data
  surahList: Surah[];
  currentSurah: Surah | null;
  currentAyahs: Ayah[];
  currentTranslations: Translation[];
  currentTafsir: TafsirEntry[];
  wordByWordMap: Record<number, QuranWord[]>; // Keyed by ayah numberInSurah

  // Reading Preferences & Typography Controls
  selectedAyahNumber: number | null;
  selectedQiraat: QiraatType;
  selectedTranslation: string; // Edition identifier e.g. "en.sahih"
  selectedTafsir: string;
  fontSize: QuranFontSize;
  displayMode: DisplayMode;
  showTajweed: boolean;
  showComprehension: boolean;
  showTranslation: boolean;
  showTafsir: boolean;
  showWordByWord: boolean;

  // Active Lexicon / Morphology Inspection
  activeWordInspection: QuranWord | null;
  isMakhrajDrawerOpen: boolean;
  wordInspectorPayload: {
    arabicWord: string;
    surahNumber: number;
    ayahNumber: number;
    wordIndex: number;
    transliteration?: string;
    translation?: string;
    initialRuleKind?: string | null;
    wordObj?: QuranWord;
    postTakeFinding?: PostTakeWordPronunciationFinding | null;
  } | null;

  // User History & Bookmarks
  bookmarks: BookmarkEntry[];
  readingProgress: ReadingProgress[];
  lastRead: { surah: number; ayah: number; timestamp: string } | null;

  // Legacy Playback bridge for backward-compatibility with existing views
  playback: {
    isPlaying: boolean;
    currentAyah: number;
    currentSurah: number;
    currentTime: number;
    duration: number;
    volume: number;
    playbackRate: number;
    reciterId: string;
    qiraat: QiraatType;
    loopMode: 'none' | 'ayah' | 'surah';
  };
  updatePlayback: (update: Partial<QuranState['playback']>) => void;

  // Actions
  setSurahList: (surahs: Surah[]) => void;
  setCurrentSurah: (surah: Surah) => void;
  setCurrentAyahs: (ayahs: Ayah[]) => void;
  setCurrentTranslations: (translations: Translation[]) => void;
  setCurrentTafsir: (tafsir: TafsirEntry[]) => void;
  setWordByWordForAyah: (ayahNumberInSurah: number, words: QuranWord[]) => void;

  setSelectedAyah: (ayahNumber: number | null) => void;
  setSelectedQiraat: (qiraat: QiraatType) => void;
  setSelectedTranslation: (edition: string) => void;
  setSelectedTafsir: (edition: string) => void;
  setFontSize: (size: QuranFontSize) => void;
  setDisplayMode: (mode: DisplayMode) => void;

  toggleTajweed: () => void;
  toggleComprehension: () => void;
  toggleTranslation: () => void;
  toggleTafsir: () => void;
  toggleWordByWord: () => void;

  openMakhrajInspection: (word: QuranWord) => void;
  closeMakhrajInspection: () => void;
  openWordInspector: (payload: {
    arabicWord: string;
    surahNumber: number;
    ayahNumber: number;
    wordIndex: number;
    transliteration?: string;
    translation?: string;
    initialRuleKind?: string | null;
    wordObj?: QuranWord;
    postTakeFinding?: PostTakeWordPronunciationFinding | null;
  }) => void;
  closeWordInspector: () => void;

  addBookmark: (surah: number, ayah: number, note?: string) => void;
  removeBookmark: (id: string) => void;
  updateReadingProgress: (surah: number, ayah: number, totalAyahs: number) => void;
  setLastRead: (surah: number, ayah: number) => void;
}

export const useQuranStore = create<QuranState>()(
  persist(
    (set, get) => ({
      surahList: [],
      currentSurah: null,
      currentAyahs: [],
      currentTranslations: [],
      currentTafsir: [],
      wordByWordMap: {},

      selectedAyahNumber: 1,
      selectedQiraat: 'hafs_asim',
      selectedTranslation: 'en.sahih',
      selectedTafsir: 'en.ibn-kathir',
      fontSize: 'lg',
      displayMode: 'continuous',
      showTajweed: true,
      showComprehension: false,
      showTranslation: true,
      showTafsir: false,
      showWordByWord: false,

      activeWordInspection: null,
      isMakhrajDrawerOpen: false,
      wordInspectorPayload: null,

      bookmarks: [],
      readingProgress: [],
      lastRead: null,

      playback: {
        isPlaying: false,
        currentAyah: 1,
        currentSurah: 1,
        currentTime: 0,
        duration: 0,
        volume: 0.85,
        playbackRate: 1.0,
        reciterId: 'mishary_rashid',
        qiraat: 'hafs_asim',
        loopMode: 'none',
      },
      updatePlayback: (update) =>
        set((state) => ({ playback: { ...state.playback, ...update } })),

      setSurahList: (surahs) => set({ surahList: surahs }),
      setCurrentSurah: (surah) => set({ currentSurah: surah }),
      setCurrentAyahs: (ayahs) => set({ currentAyahs: ayahs }),
      setCurrentTranslations: (translations) => set({ currentTranslations: translations }),
      setCurrentTafsir: (tafsir) => set({ currentTafsir: tafsir }),
      setWordByWordForAyah: (ayahNumberInSurah, words) =>
        set((state) => ({
          wordByWordMap: { ...state.wordByWordMap, [ayahNumberInSurah]: words },
        })),

      setSelectedAyah: (ayahNumber) => set({ selectedAyahNumber: ayahNumber }),
      setSelectedQiraat: (qiraat) => set({ selectedQiraat: qiraat }),
      setSelectedTranslation: (edition) => set({ selectedTranslation: edition }),
      setSelectedTafsir: (edition) => set({ selectedTafsir: edition }),
      setFontSize: (size) => set({ fontSize: size }),
      setDisplayMode: (mode) => set({ displayMode: mode }),

      toggleTajweed: () => set((state) => ({ showTajweed: !state.showTajweed })),
      toggleComprehension: () =>
        set((state) => ({ showComprehension: !state.showComprehension })),
      toggleTranslation: () => set((state) => ({ showTranslation: !state.showTranslation })),
      toggleTafsir: () => set((state) => ({ showTafsir: !state.showTafsir })),
      toggleWordByWord: () => set((state) => ({ showWordByWord: !state.showWordByWord })),

      openMakhrajInspection: (word) =>
        set({
          activeWordInspection: word,
          isMakhrajDrawerOpen: true,
        }),

      closeMakhrajInspection: () =>
        set({
          activeWordInspection: null,
          isMakhrajDrawerOpen: false,
        }),

      openWordInspector: (payload) => set({ wordInspectorPayload: payload }),
      closeWordInspector: () => set({ wordInspectorPayload: null }),

      addBookmark: (surah, ayah, note) => {
        const newBookmark: BookmarkEntry = {
          id: `${surah}:${ayah}-${Date.now()}`,
          surah,
          ayah,
          note,
          createdAt: new Date().toISOString(),
        };
        set((state) => ({
          bookmarks: [newBookmark, ...state.bookmarks.filter((b) => !(b.surah === surah && b.ayah === ayah))],
        }));
      },

      removeBookmark: (id) =>
        set((state) => ({
          bookmarks: state.bookmarks.filter((b) => b.id !== id),
        })),

      updateReadingProgress: (surah, ayah, totalAyahs) => {
        const percentage = Math.round((ayah / totalAyahs) * 100);
        const now = new Date().toISOString();
        set((state) => {
          const filtered = state.readingProgress.filter((p) => p.surah !== surah);
          return {
            readingProgress: [{ surah, ayah, percentage, lastReadAt: now }, ...filtered],
            lastRead: { surah, ayah, timestamp: now },
          };
        });
      },

      setLastRead: (surah, ayah) =>
        set({
          lastRead: { surah, ayah, timestamp: new Date().toISOString() },
        }),
    }),
    {
      name: 'antigravity-quran-storage',
      storage: createJSONStorage(() => (typeof window !== 'undefined' ? localStorage : sessionStorage)),
      partialize: (state) => ({
        selectedQiraat: state.selectedQiraat,
        selectedTranslation: state.selectedTranslation,
        selectedTafsir: state.selectedTafsir,
        fontSize: state.fontSize,
        displayMode: state.displayMode,
        showTajweed: state.showTajweed,
        showTranslation: state.showTranslation,
        bookmarks: state.bookmarks,
        readingProgress: state.readingProgress,
        lastRead: state.lastRead,
      }),
    }
  )
);
