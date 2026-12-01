// ============================================================================
// types/quran.ts — Strict Quranic Domain Models & Metadata
// ============================================================================

import type { TajweedRuleId } from './tajweed';

export type RevelationType = 'Meccan' | 'Medinan';

export interface Surah {
  number: number;
  name: string; // Arabic name e.g. "الفاتحة"
  englishName: string; // e.g. "Al-Faatiha"
  englishNameTranslation: string; // e.g. "The Opening"
  numberOfAyahs: number;
  revelationType: RevelationType;
}

export interface SajdaInfo {
  id: number;
  recommended: boolean;
  obligatory: boolean;
}

export interface WordMorphology {
  root: string;
  lemma: string;
  pos: string; // Part of speech (noun, verb, particle, etc.)
  features: Record<string, string>; // grammatical aspect, mood, voice, case
}

export interface QuranWord {
  id?: number;
  position: number; // 1-indexed position within the ayah
  arabic: string; // Uthmani glyphs
  transliteration: string; // Phonetic transliteration
  translation: string; // Word-level English gloss
  root?: string; // Arabic triliteral/quadriliteral root
  lemma?: string;
  morphology?: WordMorphology;
  tajweedRules: TajweedRuleId[];
  audioUrl?: string;
  charTypeName?: 'word' | 'end';
}

export interface Ayah {
  number: number; // Global verse index (1 - 6236)
  numberInSurah: number;
  surah: number;
  text: string;
  textUthmani: string;
  juz: number;
  manzil: number;
  page: number;
  ruku: number;
  hizbQuarter: number;
  sajda: boolean | SajdaInfo;
  words?: QuranWord[];
}

export interface TranslationEdition {
  identifier: string; // e.g. "en.sahih"
  language: string;
  name: string;
  englishName: string;
  type: 'translation' | 'transliteration' | 'tafsir';
  author?: string;
}

export interface Translation {
  ayah: number; // Global index
  surah: number;
  numberInSurah: number;
  text: string;
  language: string;
  edition: TranslationEdition;
}

export interface TafsirEdition {
  identifier: string;
  language: string;
  name: string;
  englishName: string;
  author: string;
  type: 'tafsir';
}

export interface TafsirEntry {
  ayah: number;
  surah: number;
  numberInSurah: number;
  text: string;
  edition: TafsirEdition;
}

export type QiraatType =
  | 'hafs_asim'
  | 'warsh_nafi'
  | 'qalun_nafi'
  | 'susi_abu_amr'
  | 'duri_abu_amr'
  | 'shubaah_asim'
  | 'ibn_kathir'
  | 'ibn_amir'
  | 'hamza'
  | 'kisaee';

export type MaqamType =
  | 'bayati'
  | 'rast'
  | 'hijaz'
  | 'nahawand'
  | 'sikah'
  | 'saba'
  | 'ajam'
  | 'kurd';

export interface MaqamMetadata {
  id: MaqamType;
  nameArabic: string;
  nameEnglish: string;
  emotionalCharacter: string;
  description: string;
  recommendedFor: string[];
}

export interface Reciter {
  id: string;
  name: string;
  arabicName: string;
  style: 'murattal' | 'mujawwad';
  qiraat: QiraatType;
  maqam: MaqamType;
  baseUrl: string;
  fileExtension: 'mp3' | 'ogg';
  subfolder: string;
}

export interface BookmarkEntry {
  id: string;
  surah: number;
  ayah: number;
  note?: string;
  createdAt: string;
}

export interface ReadingProgress {
  surah: number;
  ayah: number;
  percentage: number;
  lastReadAt: string;
}

// ─── Canon Canonical Data ───────────────────────────────────────────────────

export const AVAILABLE_TRANSLATIONS: TranslationEdition[] = [
  { identifier: 'en.sahih', language: 'en', name: 'Saheeh International', englishName: 'Saheeh International', type: 'translation' },
  { identifier: 'en.pickthall', language: 'en', name: 'Pickthall', englishName: 'Mohammed Marmaduke William Pickthall', type: 'translation' },
  { identifier: 'en.yusufali', language: 'en', name: 'Yusuf Ali', englishName: 'Abdullah Yusuf Ali', type: 'translation' },
  { identifier: 'ur.ahmedali', language: 'ur', name: 'Ahmed Ali', englishName: 'Ahmed Ali', type: 'translation' },
  { identifier: 'ur.jalandhry', language: 'ur', name: 'Fateh Muhammad Jalandhri', englishName: 'Fateh Muhammad Jalandhri', type: 'translation' },
  { identifier: 'fr.hamidullah', language: 'fr', name: 'Muhammad Hamidullah', englishName: 'Muhammad Hamidullah', type: 'translation' },
  { identifier: 'id.indonesian', language: 'id', name: 'Bahasa Indonesia', englishName: 'Indonesian Ministry of Religious Affairs', type: 'translation' },
  { identifier: 'tr.diyanet', language: 'tr', name: 'Diyanet', englishName: 'Diyanet Işleri', type: 'translation' },
];

export const AVAILABLE_TAFSIR: TafsirEdition[] = [
  { identifier: 'en.ibn-kathir', language: 'en', name: 'Ibn Kathir', englishName: 'Tafsir Ibn Kathir', author: 'Ismail ibn Kathir', type: 'tafsir' },
  { identifier: 'en.jalalayn', language: 'en', name: 'Al-Jalalayn', englishName: 'Tafsir Al-Jalalayn', author: 'Jalal al-Din al-Mahalli & Jalal al-Din al-Suyuti', type: 'tafsir' },
  { identifier: 'ur.maarifulquran', language: 'ur', name: "Ma'ariful Quran", englishName: "Ma'ariful Quran", author: 'Mufti Muhammad Shafi', type: 'tafsir' },
];

export const MAQAM_METADATA: Record<MaqamType, MaqamMetadata> = {
  bayati: {
    id: 'bayati',
    nameArabic: 'بياتي',
    nameEnglish: 'Bayati',
    emotionalCharacter: 'Tender, Longing, Devotional',
    description: 'The foundation of traditional tilawah, evoking heartfelt supplication, humility, and spiritual yearning.',
    recommendedFor: ["Du'a", 'Surah Al-Fatiha', 'Surah Maryam'],
  },
  rast: {
    id: 'rast',
    nameArabic: 'راست',
    nameEnglish: 'Rast',
    emotionalCharacter: 'Serene, Balanced, Hopeful',
    description: 'Conveys clarity, composure, and nobility. Often employed for foundational teachings and reassuring divine passages.',
    recommendedFor: ['Surah Ar-Rahman', 'Surah Yasin'],
  },
  hijaz: {
    id: 'hijaz',
    nameArabic: 'حجاز',
    nameEnglish: 'Hijaz',
    emotionalCharacter: 'Awe-Inspiring, Desert Majesty, Sacred Gravity',
    description: 'Named after the Hijaz region; brings a profound sense of reverence, divine grandeur, and solemn reminder.',
    recommendedFor: ['Surah Al-Fajr', 'Surah Qaf', 'Passages on the Day of Judgment'],
  },
  nahawand: {
    id: 'nahawand',
    nameArabic: 'نهاوند',
    nameEnglish: 'Nahawand',
    emotionalCharacter: 'Introspective, Melancholic, Contemplative',
    description: 'A deep minor-mode cadence that encourages personal introspection, repentance, and reflection.',
    recommendedFor: ['Surah Al-Mulk', 'Night Prayers (Qiyam)', 'Verses of Tawbah'],
  },
  sikah: {
    id: 'sikah',
    nameArabic: 'سيكاه',
    nameEnglish: 'Sikah',
    emotionalCharacter: 'Elevated, Ethereal, Transcendent',
    description: 'Distinctive quarter-tone intervals expressing spiritual ascent, sublime transcendence, and joy in divine mercy.',
    recommendedFor: ['Surah Al-Hashr', 'Surah An-Nur'],
  },
  saba: {
    id: 'saba',
    nameArabic: 'صبا',
    nameEnglish: 'Saba',
    emotionalCharacter: 'Deep Yearning, Tearful, Heart-rending',
    description: 'Intensely poignant mode that stirs tears of grief, remorse, and poignant seeking of divine forgiveness.',
    recommendedFor: ['Verses of Hellfire', 'Supplications of the Prophets'],
  },
  ajam: {
    id: 'ajam',
    nameArabic: 'عجم',
    nameEnglish: 'Ajam',
    emotionalCharacter: 'Triumphant, Radiant, Exultant',
    description: 'Resembling major modes, it expresses divine victory, spiritual triumph, and the glad tidings of Jannah.',
    recommendedFor: ['Surah Al-Fath', 'Surah An-Nasr'],
  },
  kurd: {
    id: 'kurd',
    nameArabic: 'كرد',
    nameEnglish: 'Kurd',
    emotionalCharacter: 'Gentle, Intimate, Comforting',
    description: 'Warm and comforting cadence ideal for prolonged meditation without auditory fatigue.',
    recommendedFor: ['Surah Yusuf', 'Surah Ad-Duha'],
  },
};

export const MAQAM_INFO = MAQAM_METADATA;
export type MaqamInfo = MaqamMetadata;

export const RECITERS: Reciter[] = [
  {
    id: 'mishary_rashid',
    name: 'Mishary Rashid Alafasy',
    arabicName: 'مشاري راشد العفاسي',
    style: 'murattal',
    qiraat: 'hafs_asim',
    maqam: 'bayati',
    baseUrl: 'https://everyayah.com/data/Alafasy_128kbps',
    fileExtension: 'mp3',
    subfolder: 'Alafasy_128kbps',
  },
  {
    id: 'abdurrahman_alsudais',
    name: 'Abdul Rahman Al-Sudais',
    arabicName: 'عبد الرحمن السديس',
    style: 'murattal',
    qiraat: 'hafs_asim',
    maqam: 'hijaz',
    baseUrl: 'https://everyayah.com/data/Abdurrahmaan_As-Sudais_192kbps',
    fileExtension: 'mp3',
    subfolder: 'Abdurrahmaan_As-Sudais_192kbps',
  },
  {
    id: 'mahmoud_khalil_husary',
    name: 'Mahmoud Khalil Al-Husary',
    arabicName: 'محمود خليل الحصري',
    style: 'murattal',
    qiraat: 'hafs_asim',
    maqam: 'bayati',
    baseUrl: 'https://everyayah.com/data/Husary_128kbps',
    fileExtension: 'mp3',
    subfolder: 'Husary_128kbps',
  },
  {
    id: 'muhammad_minshawi',
    name: 'Muhammad Siddiq Al-Minshawi',
    arabicName: 'محمد صديق المنشاوي',
    style: 'murattal',
    qiraat: 'hafs_asim',
    maqam: 'nahawand',
    baseUrl: 'https://everyayah.com/data/Minshawy_Murattal_128kbps',
    fileExtension: 'mp3',
    subfolder: 'Minshawy_Murattal_128kbps',
  },
  {
    id: 'abdul_basit_murattal',
    name: 'Abdul Basit Abdul Samad',
    arabicName: 'عبد الباسط عبد الصمد',
    style: 'murattal',
    qiraat: 'hafs_asim',
    maqam: 'saba',
    baseUrl: 'https://everyayah.com/data/Abdul_Basit_Murattal_192kbps',
    fileExtension: 'mp3',
    subfolder: 'Abdul_Basit_Murattal_192kbps',
  },
  {
    id: 'saud_shuraim',
    name: 'Saud Al-Shuraim',
    arabicName: 'سعود الشريم',
    style: 'murattal',
    qiraat: 'hafs_asim',
    maqam: 'rast',
    baseUrl: 'https://everyayah.com/data/Saood_ash-Shuraym_128kbps',
    fileExtension: 'mp3',
    subfolder: 'Saood_ash-Shuraym_128kbps',
  },
  {
    id: 'saad_al_ghamdi',
    name: 'Saad Al-Ghamdi',
    arabicName: 'سعد الغامدي',
    style: 'murattal',
    qiraat: 'hafs_asim',
    maqam: 'bayati',
    baseUrl: 'https://everyayah.com/data/Ghamadi_40kbps',
    fileExtension: 'mp3',
    subfolder: 'Ghamadi_40kbps',
  },
  {
    id: 'ahmed_al_ajamy',
    name: 'Ahmed ibn Ali Al-Ajamy',
    arabicName: 'أحمد بن علي العجمي',
    style: 'murattal',
    qiraat: 'hafs_asim',
    maqam: 'hijaz',
    baseUrl: 'https://everyayah.com/data/Ahmed_ibn_Ali_al-Ajamy_128kbps',
    fileExtension: 'mp3',
    subfolder: 'Ahmed_ibn_Ali_al-Ajamy_128kbps',
  },
  {
    id: 'yasser_aldossari',
    name: 'Yasser Al-Dossari',
    arabicName: 'ياسر الدوسري',
    style: 'murattal',
    qiraat: 'hafs_asim',
    maqam: 'sikah',
    baseUrl: 'https://everyayah.com/data/Yasser_Ad-Dussary_128kbps',
    fileExtension: 'mp3',
    subfolder: 'Yasser_Ad-Dussary_128kbps',
  },
  {
    id: 'maher_almuaiqly',
    name: 'Maher Al-Muaiqly',
    arabicName: 'ماهر المعيقلي',
    style: 'murattal',
    qiraat: 'hafs_asim',
    maqam: 'bayati',
    baseUrl: 'https://everyayah.com/data/MaherAlMuaiqly128kbps',
    fileExtension: 'mp3',
    subfolder: 'MaherAlMuaiqly128kbps',
  },
  {
    id: 'warsh_muzamil',
    name: 'Muzammil Hasab Alnabi (Warsh)',
    arabicName: 'مزمل حسب النبي (ورش عن نافع)',
    style: 'murattal',
    qiraat: 'warsh_nafi',
    maqam: 'kurd',
    baseUrl: 'https://everyayah.com/data/warsh_alnafi_by_muzamil_hasab_alnabi_192kbps',
    fileExtension: 'mp3',
    subfolder: 'warsh',
  },
];
