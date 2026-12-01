'use client';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { FlashCard, LearningStats, QuizResult, UserProgress, VocabWord, SRSRating } from '@/types/learning';
import { calculateNextReview, TOP_QURAN_VOCAB } from '@/types/learning';

interface LearningState {
  flashCards: Record<string, FlashCard>;
  stats: LearningStats;
  completedLessons: string[];
  quizResults: QuizResult[];
  currentSession: { cards: string[]; index: number } | null;
  activeModuleId: string | null;

  initializeCards: () => void;
  reviewCard: (cardId: string, rating: SRSRating) => void;
  getDueCards: () => FlashCard[];
  startSession: () => void;
  nextCard: () => void;
  endSession: () => void;
  completeLesson: (lessonId: string) => void;
  addQuizResult: (result: QuizResult) => void;
  setActiveModule: (moduleId: string | null) => void;
  addXP: (amount: number) => void;
}

export const useLearningStore = create<LearningState>()(
  persist(
    (set, get) => ({
      flashCards: {},
      stats: {
        totalWordsLearned: 0,
        totalDueCards: 0,
        streakDays: 0,
        xpPoints: 0,
        level: 1,
        modulesCompleted: [],
      },
      completedLessons: [],
      quizResults: [],
      currentSession: null,
      activeModuleId: null,

      initializeCards: () => {
        const existing = get().flashCards;
        if (Object.keys(existing).length > 0) return;
        const cards: Record<string, FlashCard> = {};
        TOP_QURAN_VOCAB.forEach((w) => {
          if (!w.id) return;
          cards[w.id] = {
            id: w.id,
            word: w as VocabWord,
            interval: 0,
            repetitions: 0,
            easeFactor: 2.5,
            dueDate: new Date().toISOString(),
          };
        });
        set({ flashCards: cards });
      },

      reviewCard: (cardId, rating) => {
        const card = get().flashCards[cardId];
        if (!card) return;
        const updated = calculateNextReview(card, rating);
        set((s) => ({
          flashCards: { ...s.flashCards, [cardId]: updated },
          stats: {
            ...s.stats,
            totalWordsLearned: rating !== 'again' ? s.stats.totalWordsLearned + 1 : s.stats.totalWordsLearned,
          },
        }));
      },

      getDueCards: () => {
        const now = new Date().toISOString();
        return Object.values(get().flashCards).filter((c) => c.dueDate <= now);
      },

      startSession: () => {
        const dueCards = get().getDueCards();
        const cardIds = dueCards.slice(0, 20).map((c) => c.id);
        set({ currentSession: { cards: cardIds, index: 0 } });
      },

      nextCard: () => {
        const session = get().currentSession;
        if (!session) return;
        if (session.index + 1 >= session.cards.length) {
          set({ currentSession: null });
          return;
        }
        set({ currentSession: { ...session, index: session.index + 1 } });
      },

      endSession: () => set({ currentSession: null }),

      completeLesson: (lessonId) => set((s) => ({
        completedLessons: s.completedLessons.includes(lessonId)
          ? s.completedLessons
          : [...s.completedLessons, lessonId],
      })),

      addQuizResult: (result) => set((s) => ({
        quizResults: [...s.quizResults, result],
      })),

      setActiveModule: (moduleId) => set({ activeModuleId: moduleId }),

      addXP: (amount) => set((s) => {
        const newXP = s.stats.xpPoints + amount;
        const newLevel = Math.floor(newXP / 500) + 1;
        return { stats: { ...s.stats, xpPoints: newXP, level: newLevel } };
      }),
    }),
    {
      name: 'learning-store',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        flashCards: state.flashCards,
        stats: state.stats,
        completedLessons: state.completedLessons,
        quizResults: state.quizResults,
      }),
    }
  )
);
