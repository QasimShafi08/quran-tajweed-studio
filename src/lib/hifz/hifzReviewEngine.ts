// ============================================================================
// lib/hifz/hifzReviewEngine.ts — 3-Level Blind Hifz Masking, Recall Scoring
// & Spaced-Repetition Queue Persistence
// ============================================================================

export type BlindnessLevel = 'first_word' | 'first_letter' | 'pure_blind' | 'every_other_word';

export interface BlindWordDisplay {
  wordIndex: number;
  displayText: string;
  isHidden: boolean;
  isPeeked: boolean;
  isRevealed: boolean;
}

export interface HifzTakeScoreInput {
  totalWords: number;
  revealedCount: number;
  peekCount: number;
  swapCount: number;
  tajweedIntegrityPct: number;
}

export interface HifzTakeScore {
  memoryRecallPct: number;
  tajweedIntegrityPct: number;
  status: 'mastered' | 'needs_review';
}

export interface HifzSrsEntry {
  id: string;
  surah: number;
  ayahStart: number;
  ayahEnd: number;
  level: BlindnessLevel;
  memoryRecallPct: number;
  tajweedIntegrityPct: number;
  intervalDays: number;
  dueAt: number;
  lastReviewedAt: number;
}

export const HIFZ_SRS_STORAGE_KEY = 'quranlab_hifz_srs_v1';
export const HIFZ_UPDATED_EVENT = 'quranlab-hifz-updated';

const DIACRITICS_RE = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

/**
 * Formats a single Arabic word according to the selected progressive blindness level
 * and whether it has already been spoken/revealed or peeked.
 */
export function formatWordForBlindMode(
  word: string,
  wordIndex: number,
  level: BlindnessLevel,
  revealedIndices: Set<number>,
  peekedIndices: Set<number>
): BlindWordDisplay {
  const isRevealed = revealedIndices.has(wordIndex);
  const isPeeked = peekedIndices.has(wordIndex);

  if (isRevealed || isPeeked) {
    return {
      wordIndex,
      displayText: word,
      isHidden: false,
      isPeeked,
      isRevealed,
    };
  }

  if (level === 'first_word' && wordIndex === 0) {
    return {
      wordIndex,
      displayText: word,
      isHidden: false,
      isPeeked: false,
      isRevealed: true,
    };
  }

  if (level === 'every_other_word' && wordIndex % 2 === 0) {
    return {
      wordIndex,
      displayText: word,
      isHidden: false,
      isPeeked: false,
      isRevealed: true,
    };
  }

  if (level === 'first_letter') {
    const base = word.replace(DIACRITICS_RE, '').trim();
    const firstChar = base.charAt(0) || word.charAt(0) || '•';
    return {
      wordIndex,
      displayText: `${firstChar}•••`,
      isHidden: true,
      isPeeked: false,
      isRevealed: false,
    };
  }

  return {
    wordIndex,
    displayText: '••••',
    isHidden: true,
    isPeeked: false,
    isRevealed: false,
  };
}

/**
 * Scores a blind Hifz recitation take across Memory Recall % and Tajweed Integrity %.
 */
export function scoreHifzTake(input: HifzTakeScoreInput): HifzTakeScore {
  const total = Math.max(1, input.totalWords);
  const rawCoverage = (Math.min(total, Math.max(0, input.revealedCount)) / total) * 100;
  const penalty = input.peekCount * 8 + input.swapCount * 10;
  const memoryRecallPct = Math.max(0, Math.min(100, Math.round(rawCoverage - penalty)));
  const tajweedIntegrityPct = Math.max(0, Math.min(100, Math.round(input.tajweedIntegrityPct)));
  return {
    memoryRecallPct,
    tajweedIntegrityPct,
    status: memoryRecallPct >= 90 && tajweedIntegrityPct >= 85 ? 'mastered' : 'needs_review',
  };
}

export interface HifzTilawaRecallInput {
  totalWords: number;
  tilawaUnlockedIndices: Iterable<number>;
  localRevealedIndices?: Iterable<number>;
  confirmedMistakes: Array<{ wordIndex0: number; errorClass: string }>;
  peekedIndices: Iterable<number>;
  tajweedIntegrityPct: number;
}

/**
 * Computes Memory Recall % from the union of all words verified/unlocked by Tilawa
 * (`locked`, `ambiguous`, or `acquiring` >= 0.45) minus confirmed `wrong_word`/`omitted_word`
 * checker flags and peeked words. Never returns 0% when Tilawa unlocked verified words.
 */
export function computeHifzTilawaRecallScore(input: HifzTilawaRecallInput): HifzTakeScore {
  const total = Math.max(1, input.totalWords);
  const peekedSet = new Set<number>();
  for (const idx of input.peekedIndices) {
    if (idx >= 0 && idx < total) peekedSet.add(idx);
  }

  const flaggedIndices = new Set<number>();
  for (const m of input.confirmedMistakes) {
    if (m.errorClass === 'wrong_word' || m.errorClass === 'omitted_word') {
      flaggedIndices.add(m.wordIndex0);
    }
  }

  const verifiedSet = new Set<number>();
  for (const idx of input.tilawaUnlockedIndices) {
    if (idx >= 0 && idx < total && !peekedSet.has(idx) && !flaggedIndices.has(idx)) {
      verifiedSet.add(idx);
    }
  }
  if (input.localRevealedIndices) {
    for (const idx of input.localRevealedIndices) {
      if (idx >= 0 && idx < total && !peekedSet.has(idx) && !flaggedIndices.has(idx)) {
        verifiedSet.add(idx);
      }
    }
  }

  const base = scoreHifzTake({
    totalWords: total,
    revealedCount: verifiedSet.size,
    peekCount: peekedSet.size,
    swapCount: input.confirmedMistakes.length,
    tajweedIntegrityPct: input.tajweedIntegrityPct,
  });

  if (verifiedSet.size > 0 && base.memoryRecallPct === 0) {
    return {
      ...base,
      memoryRecallPct: 1,
    };
  }
  return base;
}

export function loadHifzSrsQueue(): HifzSrsEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(HIFZ_SRS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHifzReviewResult(params: {
  surah: number;
  ayahStart: number;
  ayahEnd: number;
  level: BlindnessLevel;
  memoryRecallPct: number;
  tajweedIntegrityPct: number;
  now?: number;
}): HifzSrsEntry[] {
  const now = params.now ?? Date.now();
  const id = `${params.surah}:${params.ayahStart}-${params.ayahEnd}`;
  const existing = loadHifzSrsQueue();
  const prev = existing.find((e) => e.id === id);

  const passed = params.memoryRecallPct >= 85 && params.tajweedIntegrityPct >= 80;
  const nextIntervalDays = passed
    ? Math.min(30, prev ? Math.max(1, prev.intervalDays * 2) : 2)
    : 1;

  const entry: HifzSrsEntry = {
    id,
    surah: params.surah,
    ayahStart: params.ayahStart,
    ayahEnd: params.ayahEnd,
    level: params.level,
    memoryRecallPct: params.memoryRecallPct,
    tajweedIntegrityPct: params.tajweedIntegrityPct,
    intervalDays: nextIntervalDays,
    dueAt: now + nextIntervalDays * 86_400_000,
    lastReviewedAt: now,
  };

  const nextList = [entry, ...existing.filter((e) => e.id !== id)].slice(0, 40);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(HIFZ_SRS_STORAGE_KEY, JSON.stringify(nextList));
      window.dispatchEvent(new CustomEvent(HIFZ_UPDATED_EVENT));
    } catch {
      // ignore
    }
  }
  return nextList;
}

export function getDueHifzReviews(now = Date.now()): HifzSrsEntry[] {
  return loadHifzSrsQueue().filter((e) => e.dueAt <= now);
}

export interface HifzSurahMeta {
  number: number;
  englishName: string;
  arabicName: string;
  numberOfAyahs: number;
  juzNumbers: number[];
}

export const HIFZ_SURAH_CATALOG: HifzSurahMeta[] = [
  { number: 1, englishName: 'Al-Fatihah', arabicName: 'الفاتحة', numberOfAyahs: 7, juzNumbers: [1] },
  { number: 2, englishName: 'Al-Baqarah', arabicName: 'البقرة', numberOfAyahs: 286, juzNumbers: [1, 2, 3] },
  { number: 3, englishName: "Ali 'Imran", arabicName: 'آل عمران', numberOfAyahs: 200, juzNumbers: [3, 4] },
  { number: 4, englishName: 'An-Nisa', arabicName: 'النساء', numberOfAyahs: 176, juzNumbers: [4, 5, 6] },
  { number: 5, englishName: "Al-Ma'idah", arabicName: 'المائدة', numberOfAyahs: 120, juzNumbers: [6, 7] },
  { number: 6, englishName: "Al-An'am", arabicName: 'الأنعام', numberOfAyahs: 165, juzNumbers: [7, 8] },
  { number: 7, englishName: "Al-A'raf", arabicName: 'الأعراف', numberOfAyahs: 206, juzNumbers: [8, 9] },
  { number: 8, englishName: 'Al-Anfal', arabicName: 'الأنفال', numberOfAyahs: 75, juzNumbers: [9, 10] },
  { number: 9, englishName: 'At-Tawbah', arabicName: 'التوبة', numberOfAyahs: 129, juzNumbers: [10, 11] },
  { number: 10, englishName: 'Yunus', arabicName: 'يونس', numberOfAyahs: 109, juzNumbers: [11] },
  { number: 11, englishName: 'Hud', arabicName: 'هود', numberOfAyahs: 123, juzNumbers: [11, 12] },
  { number: 12, englishName: 'Yusuf', arabicName: 'يوسف', numberOfAyahs: 111, juzNumbers: [12, 13] },
  { number: 13, englishName: "Ar-Ra'd", arabicName: 'الرعد', numberOfAyahs: 43, juzNumbers: [13] },
  { number: 14, englishName: 'Ibrahim', arabicName: 'إبراهيم', numberOfAyahs: 52, juzNumbers: [13] },
  { number: 15, englishName: 'Al-Hijr', arabicName: 'الحجر', numberOfAyahs: 99, juzNumbers: [14] },
  { number: 16, englishName: 'An-Nahl', arabicName: 'النحل', numberOfAyahs: 128, juzNumbers: [14] },
  { number: 17, englishName: 'Al-Isra', arabicName: 'الإسراء', numberOfAyahs: 111, juzNumbers: [15] },
  { number: 18, englishName: 'Al-Kahf', arabicName: 'الكهف', numberOfAyahs: 110, juzNumbers: [15, 16] },
  { number: 19, englishName: 'Maryam', arabicName: 'مريم', numberOfAyahs: 98, juzNumbers: [16] },
  { number: 20, englishName: 'Taha', arabicName: 'طه', numberOfAyahs: 135, juzNumbers: [16] },
  { number: 21, englishName: 'Al-Anbya', arabicName: 'الأنبياء', numberOfAyahs: 112, juzNumbers: [17] },
  { number: 22, englishName: 'Al-Hajj', arabicName: 'الحج', numberOfAyahs: 78, juzNumbers: [17] },
  { number: 23, englishName: "Al-Mu'minun", arabicName: 'المؤمنون', numberOfAyahs: 118, juzNumbers: [18] },
  { number: 24, englishName: 'An-Nur', arabicName: 'النور', numberOfAyahs: 64, juzNumbers: [18] },
  { number: 25, englishName: 'Al-Furqan', arabicName: 'الفرقان', numberOfAyahs: 77, juzNumbers: [18, 19] },
  { number: 26, englishName: "Ash-Shu'ara", arabicName: 'الشعراء', numberOfAyahs: 227, juzNumbers: [19] },
  { number: 27, englishName: 'An-Naml', arabicName: 'النمل', numberOfAyahs: 93, juzNumbers: [19, 20] },
  { number: 28, englishName: 'Al-Qasas', arabicName: 'القصص', numberOfAyahs: 88, juzNumbers: [20] },
  { number: 29, englishName: "Al-'Ankabut", arabicName: 'العنكبوت', numberOfAyahs: 69, juzNumbers: [20, 21] },
  { number: 30, englishName: 'Ar-Rum', arabicName: 'الروم', numberOfAyahs: 60, juzNumbers: [21] },
  { number: 31, englishName: 'Luqman', arabicName: 'لقمان', numberOfAyahs: 34, juzNumbers: [21] },
  { number: 32, englishName: 'As-Sajdah', arabicName: 'السجدة', numberOfAyahs: 30, juzNumbers: [21] },
  { number: 33, englishName: 'Al-Ahzab', arabicName: 'الأحزاب', numberOfAyahs: 73, juzNumbers: [21, 22] },
  { number: 34, englishName: 'Saba', arabicName: 'سبأ', numberOfAyahs: 54, juzNumbers: [22] },
  { number: 35, englishName: 'Fatir', arabicName: 'فاطر', numberOfAyahs: 45, juzNumbers: [22] },
  { number: 36, englishName: 'Ya-Sin', arabicName: 'يس', numberOfAyahs: 83, juzNumbers: [22, 23] },
  { number: 37, englishName: 'As-Saffat', arabicName: 'الصافات', numberOfAyahs: 182, juzNumbers: [23] },
  { number: 38, englishName: 'Sad', arabicName: 'ص', numberOfAyahs: 88, juzNumbers: [23] },
  { number: 39, englishName: 'Az-Zumar', arabicName: 'الزمر', numberOfAyahs: 75, juzNumbers: [23, 24] },
  { number: 40, englishName: 'Ghafir', arabicName: 'غافر', numberOfAyahs: 85, juzNumbers: [24] },
  { number: 41, englishName: 'Fussilat', arabicName: 'فصلت', numberOfAyahs: 54, juzNumbers: [24, 25] },
  { number: 42, englishName: 'Ash-Shuraa', arabicName: 'الشورى', numberOfAyahs: 53, juzNumbers: [25] },
  { number: 43, englishName: 'Az-Zukhruf', arabicName: 'الزخرف', numberOfAyahs: 89, juzNumbers: [25] },
  { number: 44, englishName: 'Ad-Dukhan', arabicName: 'الدخان', numberOfAyahs: 59, juzNumbers: [25] },
  { number: 45, englishName: 'Al-Jathiyah', arabicName: 'الجاثية', numberOfAyahs: 37, juzNumbers: [25] },
  { number: 46, englishName: 'Al-Ahqaf', arabicName: 'الأحقاف', numberOfAyahs: 35, juzNumbers: [26] },
  { number: 47, englishName: 'Muhammad', arabicName: 'محمد', numberOfAyahs: 38, juzNumbers: [26] },
  { number: 48, englishName: 'Al-Fath', arabicName: 'الفتح', numberOfAyahs: 29, juzNumbers: [26] },
  { number: 49, englishName: 'Al-Hujurat', arabicName: 'الحجرات', numberOfAyahs: 18, juzNumbers: [26] },
  { number: 50, englishName: 'Qaf', arabicName: 'ق', numberOfAyahs: 45, juzNumbers: [26] },
  { number: 51, englishName: 'Adh-Dhariyat', arabicName: 'الذاريات', numberOfAyahs: 60, juzNumbers: [26, 27] },
  { number: 52, englishName: 'At-Tur', arabicName: 'الطور', numberOfAyahs: 49, juzNumbers: [27] },
  { number: 53, englishName: 'An-Najm', arabicName: 'النجم', numberOfAyahs: 62, juzNumbers: [27] },
  { number: 54, englishName: 'Al-Qamar', arabicName: 'القمر', numberOfAyahs: 55, juzNumbers: [27] },
  { number: 55, englishName: 'Ar-Rahman', arabicName: 'الرحمن', numberOfAyahs: 78, juzNumbers: [27] },
  { number: 56, englishName: "Al-Waqi'ah", arabicName: 'الواقعة', numberOfAyahs: 96, juzNumbers: [27] },
  { number: 57, englishName: 'Al-Hadid', arabicName: 'الحديد', numberOfAyahs: 29, juzNumbers: [27] },
  { number: 58, englishName: 'Al-Mujadila', arabicName: 'المجادلة', numberOfAyahs: 22, juzNumbers: [28] },
  { number: 59, englishName: 'Al-Hashr', arabicName: 'الحشر', numberOfAyahs: 24, juzNumbers: [28] },
  { number: 60, englishName: 'Al-Mumtahanah', arabicName: 'الممتحنة', numberOfAyahs: 13, juzNumbers: [28] },
  { number: 61, englishName: 'As-Saf', arabicName: 'الصف', numberOfAyahs: 14, juzNumbers: [28] },
  { number: 62, englishName: "Al-Jumu'ah", arabicName: 'الجمعة', numberOfAyahs: 11, juzNumbers: [28] },
  { number: 63, englishName: 'Al-Munafiqun', arabicName: 'المنافقون', numberOfAyahs: 11, juzNumbers: [28] },
  { number: 64, englishName: 'At-Taghabun', arabicName: 'التغابن', numberOfAyahs: 18, juzNumbers: [28] },
  { number: 65, englishName: 'At-Talaq', arabicName: 'الطلاق', numberOfAyahs: 12, juzNumbers: [28] },
  { number: 66, englishName: 'At-Tahrim', arabicName: 'التحريم', numberOfAyahs: 12, juzNumbers: [28] },
  { number: 67, englishName: 'Al-Mulk', arabicName: 'الملك', numberOfAyahs: 30, juzNumbers: [29] },
  { number: 68, englishName: 'Al-Qalam', arabicName: 'القلم', numberOfAyahs: 52, juzNumbers: [29] },
  { number: 69, englishName: 'Al-Haqqah', arabicName: 'الحاقة', numberOfAyahs: 52, juzNumbers: [29] },
  { number: 70, englishName: "Al-Ma'arij", arabicName: 'المعارج', numberOfAyahs: 44, juzNumbers: [29] },
  { number: 71, englishName: 'Nuh', arabicName: 'نوح', numberOfAyahs: 28, juzNumbers: [29] },
  { number: 72, englishName: 'Al-Jinn', arabicName: 'الجن', numberOfAyahs: 28, juzNumbers: [29] },
  { number: 73, englishName: 'Al-Muzzammil', arabicName: 'المزمل', numberOfAyahs: 20, juzNumbers: [29] },
  { number: 74, englishName: 'Al-Muddaththir', arabicName: 'المدثر', numberOfAyahs: 56, juzNumbers: [29] },
  { number: 75, englishName: 'Al-Qiyamah', arabicName: 'القيامة', numberOfAyahs: 40, juzNumbers: [29] },
  { number: 76, englishName: 'Al-Insan', arabicName: 'الإنسان', numberOfAyahs: 31, juzNumbers: [29] },
  { number: 77, englishName: 'Al-Mursalat', arabicName: 'المرسلات', numberOfAyahs: 50, juzNumbers: [29] },
  { number: 78, englishName: 'An-Naba', arabicName: 'النبأ', numberOfAyahs: 40, juzNumbers: [30] },
  { number: 79, englishName: "An-Nazi'at", arabicName: 'النازعات', numberOfAyahs: 46, juzNumbers: [30] },
  { number: 80, englishName: "'Abasa", arabicName: 'عبس', numberOfAyahs: 42, juzNumbers: [30] },
  { number: 81, englishName: 'At-Takwir', arabicName: 'التكوير', numberOfAyahs: 29, juzNumbers: [30] },
  { number: 82, englishName: 'Al-Infitar', arabicName: 'الانفطار', numberOfAyahs: 19, juzNumbers: [30] },
  { number: 83, englishName: 'Al-Mutaffifin', arabicName: 'المطففين', numberOfAyahs: 36, juzNumbers: [30] },
  { number: 84, englishName: 'Al-Inshiqaq', arabicName: 'الانشقاق', numberOfAyahs: 25, juzNumbers: [30] },
  { number: 85, englishName: 'Al-Buruj', arabicName: 'البروج', numberOfAyahs: 22, juzNumbers: [30] },
  { number: 86, englishName: 'At-Tariq', arabicName: 'الطارق', numberOfAyahs: 17, juzNumbers: [30] },
  { number: 87, englishName: "Al-A'la", arabicName: 'الأعلى', numberOfAyahs: 19, juzNumbers: [30] },
  { number: 88, englishName: 'Al-Ghashiyah', arabicName: 'الغاشية', numberOfAyahs: 26, juzNumbers: [30] },
  { number: 89, englishName: 'Al-Fajr', arabicName: 'الفجر', numberOfAyahs: 30, juzNumbers: [30] },
  { number: 90, englishName: 'Al-Balad', arabicName: 'البلد', numberOfAyahs: 20, juzNumbers: [30] },
  { number: 91, englishName: 'Ash-Shams', arabicName: 'الشمس', numberOfAyahs: 15, juzNumbers: [30] },
  { number: 92, englishName: 'Al-Layl', arabicName: 'الليل', numberOfAyahs: 21, juzNumbers: [30] },
  { number: 93, englishName: 'Ad-Duhaa', arabicName: 'الضحى', numberOfAyahs: 11, juzNumbers: [30] },
  { number: 94, englishName: 'Ash-Sharh', arabicName: 'الشرح', numberOfAyahs: 8, juzNumbers: [30] },
  { number: 95, englishName: 'At-Tin', arabicName: 'التين', numberOfAyahs: 8, juzNumbers: [30] },
  { number: 96, englishName: "Al-'Alaq", arabicName: 'العلق', numberOfAyahs: 19, juzNumbers: [30] },
  { number: 97, englishName: 'Al-Qadr', arabicName: 'القدر', numberOfAyahs: 5, juzNumbers: [30] },
  { number: 98, englishName: 'Al-Bayyinah', arabicName: 'البينة', numberOfAyahs: 8, juzNumbers: [30] },
  { number: 99, englishName: 'Az-Zalzalah', arabicName: 'الزلزلة', numberOfAyahs: 8, juzNumbers: [30] },
  { number: 100, englishName: "Al-'Adiyat", arabicName: 'العاديات', numberOfAyahs: 11, juzNumbers: [30] },
  { number: 101, englishName: "Al-Qari'ah", arabicName: 'القارعة', numberOfAyahs: 11, juzNumbers: [30] },
  { number: 102, englishName: 'At-Takathur', arabicName: 'التكاثر', numberOfAyahs: 8, juzNumbers: [30] },
  { number: 103, englishName: "Al-'Asr", arabicName: 'العصر', numberOfAyahs: 3, juzNumbers: [30] },
  { number: 104, englishName: 'Al-Humazah', arabicName: 'الهمزة', numberOfAyahs: 9, juzNumbers: [30] },
  { number: 105, englishName: 'Al-Fil', arabicName: 'الفيل', numberOfAyahs: 5, juzNumbers: [30] },
  { number: 106, englishName: 'Quraysh', arabicName: 'قريش', numberOfAyahs: 4, juzNumbers: [30] },
  { number: 107, englishName: "Al-Ma'un", arabicName: 'الماعون', numberOfAyahs: 7, juzNumbers: [30] },
  { number: 108, englishName: 'Al-Kawthar', arabicName: 'الكوثر', numberOfAyahs: 3, juzNumbers: [30] },
  { number: 109, englishName: 'Al-Kafirun', arabicName: 'الكافرون', numberOfAyahs: 6, juzNumbers: [30] },
  { number: 110, englishName: 'An-Nasr', arabicName: 'النصر', numberOfAyahs: 3, juzNumbers: [30] },
  { number: 111, englishName: 'Al-Masad', arabicName: 'المسد', numberOfAyahs: 5, juzNumbers: [30] },
  { number: 112, englishName: 'Al-Ikhlas', arabicName: 'الإخلاص', numberOfAyahs: 4, juzNumbers: [30] },
  { number: 113, englishName: 'Al-Falaq', arabicName: 'الفلق', numberOfAyahs: 5, juzNumbers: [30] },
  { number: 114, englishName: 'An-Nas', arabicName: 'الناس', numberOfAyahs: 6, juzNumbers: [30] },
];

export function filterSurahsByJuz(juz: number | 'all'): HifzSurahMeta[] {
  if (juz === 'all') return HIFZ_SURAH_CATALOG;
  return HIFZ_SURAH_CATALOG.filter((s) => s.juzNumbers.includes(juz));
}

export function resolveSurahMeta(surahNumber: number): HifzSurahMeta {
  const clamped = Math.max(1, Math.min(114, Math.floor(surahNumber || 1)));
  return HIFZ_SURAH_CATALOG.find((s) => s.number === clamped) ?? HIFZ_SURAH_CATALOG[0];
}

export function sliceAyahRangeForHifz<T extends { numberInSurah?: number; number?: number; text: string }>(
  ayahs: T[],
  ayahStart: number,
  ayahEnd: number
): { start: number; end: number; ayahs: T[]; words: string[]; combinedArabic: string } {
  const maxAyah = ayahs.length || 1;
  const start = Math.max(1, Math.min(maxAyah, Math.floor(ayahStart || 1)));
  const end = Math.max(start, Math.min(maxAyah, Math.floor(ayahEnd || start)));

  const selectedAyahs = ayahs.filter((a, idx) => {
    const num = a.numberInSurah ?? idx + 1;
    return num >= start && num <= end;
  });

  const words = selectedAyahs
    .flatMap((a) => a.text.split(/\s+/).filter(Boolean));

  return {
    start,
    end,
    ayahs: selectedAyahs,
    words,
    combinedArabic: words.join(' '),
  };
}

/**
 * Maps a `(ayahNumber, word1)` reference from Tilawa into the 0-based flattened
 * word index inside `sliceAyahRangeForHifz(...).words` for multi-ayah passages
 * (e.g. Surah 78:1-3).
 */
export function resolveFlattenedPassageWordIndex<
  T extends { numberInSurah?: number; number?: number; text: string }
>(ayahs: T[], ayahNumber: number, word1: number): number {
  let offset = 0;
  for (let i = 0; i < ayahs.length; i++) {
    const num = ayahs[i].numberInSurah ?? ayahs[i].number ?? i + 1;
    const ayahWords = ayahs[i].text.split(/\s+/).filter(Boolean);
    if (num === ayahNumber) {
      return offset + Math.max(0, Math.min(Math.max(0, ayahWords.length - 1), word1 - 1));
    }
    offset += ayahWords.length;
  }
  return Math.max(0, word1 - 1);
}

/**
 * Maps all Tilawa `(ayah, word)` refs unlocked during a live or full-clip pass
 * into flattened 0-based indices across the full passage.
 */
export function mapTilawaRefsToFlattenedIndices<
  T extends { numberInSurah?: number; number?: number; text: string }
>(ayahs: T[], refs: Array<{ ayah: number; word: number }>): number[] {
  if (refs.length === 0) return [];
  const totalWords = ayahs.reduce(
    (sum, a) => sum + a.text.split(/\s+/).filter(Boolean).length,
    0
  );
  const out = new Set<number>();
  let maxFlattened = -1;
  for (const r of refs) {
    const idx = resolveFlattenedPassageWordIndex(ayahs, r.ayah, r.word);
    if (idx >= 0 && idx < totalWords) {
      out.add(idx);
      if (idx > maxFlattened) maxFlattened = idx;
    }
  }
  // Fill contiguous prefix up to maxFlattened when no mistake blocks it
  for (let i = 0; i <= maxFlattened && i < totalWords; i++) {
    out.add(i);
  }
  return Array.from(out).sort((a, b) => a - b);
}

export interface HifzSpotTestSelection {
  surah: number;
  fromAyah: number;
  toAyah: number;
  surahName: string;
  hideWords: true;
  anchorMode: 'first-word';
  promptDurationMs: 2000;
}

const JUZ_SURAH_RANGES: ReadonlyArray<[number, number]> = [
  [1, 2], [2, 2], [2, 3], [3, 4], [4, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9],
  [9, 11], [11, 12], [12, 14], [15, 16], [17, 18], [18, 20], [21, 22], [23, 25],
  [25, 27], [27, 29], [29, 33], [33, 36], [36, 39], [39, 41], [41, 45], [46, 51],
  [51, 57], [58, 66], [67, 77], [78, 114],
];

/**
 * Selects a random non-final ayah within the user's chosen Surah/Juz scope,
 * enables Hide Words with First-Word Anchor, and provides a 2s Qari cue window.
 */
export function pickRandomHifzSpotTest(params: {
  surahs?: number[];
  juz?: number;
  excludeCurrent?: { surah: number; ayah: number } | null;
  rng?: () => number;
} = {}): HifzSpotTestSelection {
  const { surahs, juz, excludeCurrent, rng = Math.random } = params;

  let candidateSurahs: number[];
  if (surahs && surahs.length > 0) {
    candidateSurahs = surahs.filter((s) => s >= 1 && s <= 114);
  } else if (typeof juz === 'number' && juz >= 1 && juz <= 30) {
    const [startS, endS] = JUZ_SURAH_RANGES[juz - 1];
    candidateSurahs = Array.from({ length: endS - startS + 1 }, (_, i) => startS + i);
  } else {
    candidateSurahs = HIFZ_SURAH_CATALOG.map((s) => s.number);
  }
  if (candidateSurahs.length === 0) candidateSurahs = [1];

  const candidates: Array<{ surah: number; ayah: number; numberOfAyahs: number; surahName: string }> = [];
  for (const sNum of candidateSurahs) {
    const meta = resolveSurahMeta(sNum);
    const maxNonFinal = Math.max(1, meta.numberOfAyahs - 1);
    for (let a = 1; a <= maxNonFinal; a += 1) {
      if (excludeCurrent && excludeCurrent.surah === sNum && excludeCurrent.ayah === a) {
        continue;
      }
      candidates.push({
        surah: sNum,
        ayah: a,
        numberOfAyahs: meta.numberOfAyahs,
        surahName: meta.englishName,
      });
    }
  }

  // Fallback if excluding the only ayah
  if (candidates.length === 0) {
    const sNum = candidateSurahs[0];
    const meta = resolveSurahMeta(sNum);
    candidates.push({
      surah: sNum,
      ayah: 1,
      numberOfAyahs: meta.numberOfAyahs,
      surahName: meta.englishName,
    });
  }

  const pickIdx = Math.min(candidates.length - 1, Math.max(0, Math.floor(rng() * candidates.length)));
  const chosen = candidates[pickIdx];
  return {
    surah: chosen.surah,
    fromAyah: chosen.ayah,
    toAyah: Math.min(chosen.numberOfAyahs, chosen.ayah + 1),
    surahName: chosen.surahName,
    hideWords: true,
    anchorMode: 'first-word',
    promptDurationMs: 2000,
  };
}
