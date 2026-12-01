// ============================================================
// types/learning.ts — Quranic Arabic learning types
// ============================================================

export type DifficultyLevel = 'beginner' | 'intermediate' | 'advanced';

export interface VocabWord {
  id: string;
  arabic: string;
  transliteration: string;
  meaning: string;
  root?: string;
  rootMeaning?: string;
  partOfSpeech: PartOfSpeech;
  occurrencesInQuran: number;
  surahExamples: Array<{ surah: number; ayah: number; context: string }>;
  difficulty: DifficultyLevel;
  tags: string[];
  audioUrl?: string;
}

export type PartOfSpeech =
  | 'noun'
  | 'verb'
  | 'adjective'
  | 'preposition'
  | 'conjunction'
  | 'pronoun'
  | 'particle'
  | 'adverb';

export interface FlashCard {
  id: string;
  word: VocabWord;
  interval: number;         // days until next review (SRS)
  repetitions: number;      // times reviewed
  easeFactor: number;       // SRS ease factor (default 2.5)
  dueDate: string;          // ISO date
  lastReviewed?: string;
}

export type SRSRating = 'again' | 'hard' | 'good' | 'easy';

export interface LearningModule {
  id: string;
  title: string;
  description: string;
  type: 'vocabulary' | 'grammar' | 'quiz';
  lessons: Lesson[];
  difficulty: DifficultyLevel;
  estimatedMinutes: number;
  prerequisites: string[];
}

export interface Lesson {
  id: string;
  moduleId: string;
  title: string;
  content: LessonContent[];
  quiz?: Quiz;
  completed: boolean;
  completedAt?: string;
}

export type LessonContent =
  | { type: 'text'; content: string }
  | { type: 'example'; arabic: string; transliteration: string; translation: string }
  | { type: 'vocab_list'; words: string[] }  // VocabWord ids
  | { type: 'grammar_rule'; title: string; explanation: string; examples: GrammarExample[] };

export interface GrammarExample {
  arabic: string;
  analysis: string;
  translation: string;
}

export interface Quiz {
  id: string;
  questions: QuizQuestion[];
  timeLimit?: number; // seconds
}

export type QuizQuestion =
  | { type: 'fill_blank'; arabic: string; blanks: string[]; options: string[][]; answers: number[] }
  | { type: 'root_id'; word: string; options: string[]; answer: number }
  | { type: 'translation_match'; arabic: string; options: string[]; answer: number }
  | { type: 'meaning_select'; word: string; options: string[]; answer: number };

export interface QuizResult {
  quizId: string;
  score: number;
  total: number;
  percentage: number;
  answers: Array<{ questionIndex: number; correct: boolean; selectedOption: number }>;
  completedAt: string;
}

export interface LearningStats {
  totalWordsLearned: number;
  totalDueCards: number;
  streakDays: number;
  lastStudied?: string;
  xpPoints: number;
  level: number;
  modulesCompleted: number[];
}

export interface UserProgress {
  userId: string;
  flashCards: Record<string, FlashCard>;
  stats: LearningStats;
  completedLessons: string[];
  quizResults: QuizResult[];
}

// SM-2 Spaced Repetition Algorithm
export function calculateNextReview(card: FlashCard, rating: SRSRating): FlashCard {
  let { interval, repetitions, easeFactor } = card;
  const ratingMap: Record<SRSRating, number> = { again: 0, hard: 3, good: 4, easy: 5 };
  const q = ratingMap[rating];

  if (q < 3) {
    repetitions = 0;
    interval = 1;
  } else {
    if (repetitions === 0) interval = 1;
    else if (repetitions === 1) interval = 6;
    else interval = Math.round(interval * easeFactor);
    repetitions++;
  }

  easeFactor = Math.max(1.3, easeFactor + 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));

  const dueDate = new Date();
  dueDate.setDate(dueDate.getDate() + interval);

  return {
    ...card,
    interval,
    repetitions,
    easeFactor,
    dueDate: dueDate.toISOString(),
    lastReviewed: new Date().toISOString(),
  };
}

// Top 80 most frequent Quranic vocabulary words
export const TOP_QURAN_VOCAB: Partial<VocabWord>[] = [
  { id: 'v001', arabic: 'اللَّه', transliteration: 'Allah', meaning: 'God / The One God', root: 'اله', occurrencesInQuran: 2699, partOfSpeech: 'noun', difficulty: 'beginner', tags: ['divine-names', 'essential'] },
  { id: 'v002', arabic: 'رَبّ', transliteration: 'Rabb', meaning: 'Lord / Sustainer', root: 'ر ب ب', occurrencesInQuran: 970, partOfSpeech: 'noun', difficulty: 'beginner', tags: ['divine-names', 'essential'] },
  { id: 'v003', arabic: 'قَالَ', transliteration: 'Qaala', meaning: 'He said', root: 'ق و ل', occurrencesInQuran: 1722, partOfSpeech: 'verb', difficulty: 'beginner', tags: ['common-verbs', 'communication'] },
  { id: 'v004', arabic: 'إِنّ', transliteration: 'Inna', meaning: 'Indeed / Verily', root: 'ا ن ن', occurrencesInQuran: 1673, partOfSpeech: 'particle', difficulty: 'beginner', tags: ['particles', 'emphasis'] },
  { id: 'v005', arabic: 'كَانَ', transliteration: 'Kaana', meaning: 'Was / Were (to be)', root: 'ك و ن', occurrencesInQuran: 1360, partOfSpeech: 'verb', difficulty: 'beginner', tags: ['common-verbs', 'existence'] },
  { id: 'v006', arabic: 'مَا', transliteration: 'Maa', meaning: 'What / Not / That which', root: null as unknown as string, occurrencesInQuran: 2512, partOfSpeech: 'particle', difficulty: 'beginner', tags: ['particles', 'negation'] },
  { id: 'v007', arabic: 'مِن', transliteration: 'Min', meaning: 'From / Of / Among', root: null as unknown as string, occurrencesInQuran: 3226, partOfSpeech: 'preposition', difficulty: 'beginner', tags: ['prepositions', 'essential'] },
  { id: 'v008', arabic: 'الَّذِي', transliteration: 'Alladhi', meaning: 'The one who / That which', root: null as unknown as string, occurrencesInQuran: 1464, partOfSpeech: 'pronoun', difficulty: 'beginner', tags: ['pronouns', 'relative'] },
  { id: 'v009', arabic: 'وَ', transliteration: 'Wa', meaning: 'And', root: null as unknown as string, occurrencesInQuran: 50000, partOfSpeech: 'conjunction', difficulty: 'beginner', tags: ['conjunctions', 'essential'] },
  { id: 'v010', arabic: 'أَنّ', transliteration: 'Anna', meaning: 'That (following a verb of saying/knowing)', root: null as unknown as string, occurrencesInQuran: 1352, partOfSpeech: 'particle', difficulty: 'beginner', tags: ['particles'] },
  { id: 'v011', arabic: 'عَلَى', transliteration: 'Ala', meaning: 'Upon / On / Over', root: 'ع ل و', occurrencesInQuran: 1468, partOfSpeech: 'preposition', difficulty: 'beginner', tags: ['prepositions'] },
  { id: 'v012', arabic: 'هُوَ', transliteration: 'Huwa', meaning: 'He / It', root: null as unknown as string, occurrencesInQuran: 1071, partOfSpeech: 'pronoun', difficulty: 'beginner', tags: ['pronouns'] },
  { id: 'v013', arabic: 'لَا', transliteration: 'Laa', meaning: 'No / Not', root: null as unknown as string, occurrencesInQuran: 5631, partOfSpeech: 'particle', difficulty: 'beginner', tags: ['negation', 'essential'] },
  { id: 'v014', arabic: 'نَفْس', transliteration: 'Nafs', meaning: 'Soul / Self / Person', root: 'ن ف س', occurrencesInQuran: 295, partOfSpeech: 'noun', difficulty: 'beginner', tags: ['human', 'spiritual'] },
  { id: 'v015', arabic: 'آمَنَ', transliteration: 'Aamana', meaning: 'He believed / He had faith', root: 'ا م ن', occurrencesInQuran: 537, partOfSpeech: 'verb', difficulty: 'beginner', tags: ['faith', 'iman'] },
  { id: 'v016', arabic: 'رَحِيم', transliteration: 'Raheem', meaning: 'Most Merciful (ongoing)', root: 'ر ح م', occurrencesInQuran: 115, partOfSpeech: 'adjective', difficulty: 'beginner', tags: ['divine-names', 'mercy'] },
  { id: 'v017', arabic: 'رَحْمَن', transliteration: 'Rahman', meaning: 'Most Compassionate / Most Gracious', root: 'ر ح م', occurrencesInQuran: 57, partOfSpeech: 'adjective', difficulty: 'beginner', tags: ['divine-names', 'mercy'] },
  { id: 'v018', arabic: 'يَوْم', transliteration: 'Yawm', meaning: 'Day', root: 'ي و م', occurrencesInQuran: 405, partOfSpeech: 'noun', difficulty: 'beginner', tags: ['time', 'judgment'] },
  { id: 'v019', arabic: 'الْأَرْض', transliteration: 'Al-Ard', meaning: 'The Earth / The Land', root: 'ا ر ض', occurrencesInQuran: 461, partOfSpeech: 'noun', difficulty: 'beginner', tags: ['creation', 'nature'] },
  { id: 'v020', arabic: 'السَّمَاء', transliteration: 'As-Sama', meaning: 'The Sky / The Heaven', root: 'س م و', occurrencesInQuran: 310, partOfSpeech: 'noun', difficulty: 'beginner', tags: ['creation', 'nature'] },
];
