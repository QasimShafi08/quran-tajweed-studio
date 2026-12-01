// ============================================================================
// data/maqamCurriculum.ts — 8 Canonical Quranic Maqamat Curriculum
// Strictly 100% human a cappella Qari reference anchors (zero instruments)
// ============================================================================

export type CanonicalMaqamId =
  | 'bayati'
  | 'rast'
  | 'hijaz'
  | 'nahawand'
  | 'saba'
  | 'sikah'
  | 'ajam'
  | 'kurd';

export interface MaqamLesson {
  id: CanonicalMaqamId;
  name: string;
  arabicName: string;
  mood: string;
  jinsName: string;
  /** Quarter-tone step intervals of the primary Jins */
  jinsIntervals: string[];
  anchorQariName: string;
  anchorQariSlug: string;
  anchorSurah: number;
  anchorAyah: number;
  anchorArabic: string;
  anchorTranslation: string;
  cadenceCue: string;
}

export const MAQAM_CURRICULUM: MaqamLesson[] = [
  {
    id: 'bayati',
    name: 'Maqam Bayati',
    arabicName: 'مقام البياتي',
    mood: 'Humble, grounded, serene opening tone',
    jinsName: 'Jins Bayati (Root)',
    jinsIntervals: ['3/4', '3/4', '1'],
    anchorQariName: 'Mahmoud Khalil Al-Husary',
    anchorQariSlug: 'Husary_128kbps',
    anchorSurah: 1,
    anchorAyah: 2,
    anchorArabic: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ',
    anchorTranslation: 'All praise belongs to Allah, Lord of all the worlds.',
    cadenceCue:
      'Settle gently on the tonic (Qarar), step up a 3/4-tone neutral second, and resolve cleanly on the root without vibrato excess.',
  },
  {
    id: 'rast',
    name: 'Maqam Rast',
    arabicName: 'مقام الرست',
    mood: 'Majestic, clear, authoritative proclamation',
    jinsName: 'Jins Rast',
    jinsIntervals: ['1', '3/4', '3/4'],
    anchorQariName: 'Saud Al-Shuraim',
    anchorQariSlug: 'Saood_ash-Shuraym_128kbps',
    anchorSurah: 1,
    anchorAyah: 4,
    anchorArabic: 'مَالِكِ يَوْمِ الدِّينِ',
    anchorTranslation: 'Sovereign of the Day of Recompense.',
    cadenceCue:
      'Open with a full whole-tone rise, keep the third degree slightly lowered (3/4 step), and sustain Madd on الدِّينِ with steady breath.',
  },
  {
    id: 'hijaz',
    name: 'Maqam Hijaz',
    arabicName: 'مقام الحجاز',
    mood: 'Awe-inspiring, desert resonance, spiritual yearning',
    jinsName: 'Jins Hijaz',
    jinsIntervals: ['1/2', '1 1/2', '1/2'],
    anchorQariName: 'Abdul Rahman Al-Sudais',
    anchorQariSlug: 'Abdurrahmaan_As-Sudais_192kbps',
    anchorSurah: 112,
    anchorAyah: 1,
    anchorArabic: 'قُلْ هُوَ اللَّهُ أَحَدٌ',
    anchorTranslation: 'Say: He is Allah, the One.',
    cadenceCue:
      'Articulate the signature augmented second (1 1/2 step) cleanly between the 2nd and 3rd degrees while keeping Qalqalah crisp on أَحَدٌ.',
  },
  {
    id: 'nahawand',
    name: 'Maqam Nahawand',
    arabicName: 'مقام النهاوند',
    mood: 'Reflective, tender, flowing narrative clarity',
    jinsName: 'Jins Nahawand',
    jinsIntervals: ['1', '1/2', '1'],
    anchorQariName: 'Muhammad Siddiq Al-Minshawi',
    anchorQariSlug: 'Minshawy_Murattal_128kbps',
    anchorSurah: 93,
    anchorAyah: 1,
    anchorArabic: 'وَالضُّحَىٰ',
    anchorTranslation: 'By the morning brightness.',
    cadenceCue:
      'Keep the minor third (1 + 1/2) smooth and unforced, letting the long vowel settle into calm contemplation.',
  },
  {
    id: 'saba',
    name: 'Maqam Saba',
    arabicName: 'مقام الصبا',
    mood: 'Deeply poignant, tearful humility and warning',
    jinsName: 'Jins Saba',
    jinsIntervals: ['3/4', '3/4', '1/2'],
    anchorQariName: 'Abdul Basit Abdul Samad',
    anchorQariSlug: 'Abdul_Basit_Murattal_192kbps',
    anchorSurah: 93,
    anchorAyah: 6,
    anchorArabic: 'أَلَمْ يَجِدْكَ يَتِيمًا فَآوَىٰ',
    anchorTranslation: 'Did He not find you an orphan and give you shelter?',
    cadenceCue:
      'Keep the narrowed fourth (3/4 + 3/4 + 1/2) tight and intimate without straining pitch above comfortable chest resonance.',
  },
  {
    id: 'sikah',
    name: 'Maqam Sikah',
    arabicName: 'مقام السيكاه',
    mood: 'Warm, buoyant, contemplative poise',
    jinsName: 'Jins Sikah',
    jinsIntervals: ['3/4', '1', '3/4'],
    anchorQariName: 'Yasser Al-Dossari',
    anchorQariSlug: 'Yasser_Ad-Dussary_128kbps',
    anchorSurah: 97,
    anchorAyah: 1,
    anchorArabic: 'إِنَّا أَنزَلْنَاهُ فِي لَيْلَةِ الْقَدْرِ',
    anchorTranslation: 'Indeed, We sent it down during the Night of Decree.',
    cadenceCue:
      'Anchor the phrase on the neutral 3/4 degree and maintain balanced 2-beat Ghunnah on إِنَّا before ascending.',
  },
  {
    id: 'ajam',
    name: 'Maqam Ajam',
    arabicName: 'مقام العجم',
    mood: 'Bright, hopeful, uplifting glad tidings',
    jinsName: 'Jins Ajam',
    jinsIntervals: ['1', '1', '1/2'],
    anchorQariName: 'Mishary Rashid Alafasy',
    anchorQariSlug: 'Alafasy_128kbps',
    anchorSurah: 108,
    anchorAyah: 1,
    anchorArabic: 'إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ',
    anchorTranslation: 'Indeed, We have granted you Al-Kawthar.',
    cadenceCue:
      'Project a clear major tetrachord (1, 1, 1/2) with bright oral resonance while preserving heavy Tafkheem on ط in أَعْطَيْنَاكَ.',
  },
  {
    id: 'kurd',
    name: 'Maqam Kurd',
    arabicName: 'مقام الكرد',
    mood: 'Gentle, lyrical, soothing composure',
    jinsName: 'Jins Kurd',
    jinsIntervals: ['1/2', '1', '1'],
    anchorQariName: 'Maher Al-Muaiqly',
    anchorQariSlug: 'MaherAlMuaiqly128kbps',
    anchorSurah: 112,
    anchorAyah: 2,
    anchorArabic: 'اللَّهُ الصَّمَدُ',
    anchorTranslation: 'Allah, the Eternal Refuge.',
    cadenceCue:
      'Step softly up a half-tone from the tonic, then open into two clean whole steps while holding heavy Lam al-Jalalah and Sad.',
  },
];
