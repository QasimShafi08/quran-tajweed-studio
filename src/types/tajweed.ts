// ============================================================================
// types/tajweed.ts — Tajweed Rule Specifications, Articulation (Makhraj), & Sifat
// ============================================================================

export type TajweedRuleId =
  | 'madd_tabee'
  | 'madd_munfasil'
  | 'madd_muttasil'
  | 'madd_lazim'
  | 'madd_lin'
  | 'madd_arid'
  | 'ghunnah'
  | 'idgham_kamil'
  | 'idgham_naqis'
  | 'idgham_shamsiyya'
  | 'ikhfa'
  | 'iqlab'
  | 'izhar'
  | 'qalqalah_sughra'
  | 'qalqalah_kubra'
  | 'tarqeeq'
  | 'tafkheem';

export type TajweedCategory =
  | 'madd'
  | 'noon_tanween'
  | 'meem_sakin'
  | 'qalqalah'
  | 'sifat_al_huroof'
  | 'lam_shamsiyya';

export type ArticulationArea =
  | 'al_jawf' // The Empty Space (Chest/Throat/Mouth)
  | 'al_halq' // The Throat
  | 'al_lisan' // The Tongue
  | 'al_shafatayn' // The Two Lips
  | 'al_khayshum'; // The Nasal Passage

export interface MakhrajInfo {
  area: ArticulationArea;
  locationArabic: string;
  locationEnglish: string;
  anatomicalDescription: string;
  associatedLetters: string[];
}

export interface SifatInfo {
  nameArabic: string;
  nameEnglish: string;
  classification: 'lazimah_mutadaddah' | 'lazimah_la_didd' | 'aridah'; // Intrinsic paired, unpaired, or conditional
  description: string;
}

export interface TajweedExample {
  arabic: string;
  transliteration: string;
  surahNumber: number;
  ayahNumber: number;
  wordPosition: number;
}

export interface TajweedRule {
  id: TajweedRuleId;
  nameArabic: string;
  nameEnglish: string;
  nameTransliteration: string;
  category: TajweedCategory;
  inkColor: string; // Grounded mineral color for text glyphs
  bgHighlight: string; // Subtle semi-transparent wash
  maddCounts?: number[];
  description: string;
  mechanics: string; // Physical vocal production
  makhraj: MakhrajInfo;
  sifat: SifatInfo[];
  examples: TajweedExample[];
}

export interface TajweedSpan {
  ruleId: TajweedRuleId;
  startOffset: number;
  endOffset: number;
  text: string;
}

// ─── Canonical Grounded Tajweed Rules ───────────────────────────────────────

export const TAJWEED_RULES: Record<TajweedRuleId, TajweedRule> = {
  madd_tabee: {
    id: 'madd_tabee',
    nameArabic: 'مَدّ طَبِيعِيّ',
    nameEnglish: 'Natural Elongation',
    nameTransliteration: "Madd Tabee'i",
    category: 'madd',
    inkColor: '#3B82F6', // Mineral Slate Blue
    bgHighlight: 'rgba(59, 130, 246, 0.12)',
    maddCounts: [2],
    description: 'The natural lengthening of an Alif preceded by Fathah, Waw preceded by Dammah, or Ya preceded by Kasrah, without Hamzah or Sukoon.',
    mechanics: 'Sustained airflow originating smoothly from the open chest and mouth cavity (Al-Jawf) for exactly two rhythmic counts.',
    makhraj: {
      area: 'al_jawf',
      locationArabic: 'الجَوْف',
      locationEnglish: 'The Oral & Throat Cavity',
      anatomicalDescription: 'The open void spanning the thoracic trachea through the mouth without tongue or palate blockage.',
      associatedLetters: ['ا', 'و', 'ي'],
    },
    sifat: [
      {
        nameArabic: 'اللِّين',
        nameEnglish: 'Al-Leen (Suppleness)',
        classification: 'lazimah_la_didd',
        description: 'Vowel letters flow effortlessly without friction against the palate.',
      },
    ],
    examples: [
      { arabic: 'قَالَ', transliteration: 'Qaala', surahNumber: 2, ayahNumber: 30, wordPosition: 1 },
      { arabic: 'يَقُولُ', transliteration: 'Yaqoolu', surahNumber: 2, ayahNumber: 8, wordPosition: 1 },
    ],
  },

  madd_muttasil: {
    id: 'madd_muttasil',
    nameArabic: 'مَدّ مُتَّصِل',
    nameEnglish: 'Connected Obligatory Elongation',
    nameTransliteration: 'Madd Muttasil',
    category: 'madd',
    inkColor: '#6366F1', // Mineral Indigo
    bgHighlight: 'rgba(99, 102, 241, 0.14)',
    maddCounts: [4, 5],
    description: 'When a Madd letter is immediately followed by a Hamzah within the very same word. Elongated for 4 to 5 counts.',
    mechanics: 'The voice is prolonged steadily across 4 to 5 metronomic units before closing precisely onto the Hamzah at the vocal cords.',
    makhraj: {
      area: 'al_halq',
      locationArabic: 'أَقْصَى الحَلْق',
      locationEnglish: 'Deepest Part of the Throat',
      anatomicalDescription: 'The glottis at the vocal cords where the following Hamzah is sharply enunciated.',
      associatedLetters: ['ء'],
    },
    sifat: [
      {
        nameArabic: 'الجَهْر',
        nameEnglish: 'Al-Jahr (Audibility)',
        classification: 'lazimah_mutadaddah',
        description: 'Full vibration of vocal cords preventing breath seepage on the Hamzah.',
      },
    ],
    examples: [
      { arabic: 'السَّمَاءِ', transliteration: "As-Samaa'i", surahNumber: 2, ayahNumber: 19, wordPosition: 2 },
      { arabic: 'جَاءَ', transliteration: "Jaa'a", surahNumber: 110, ayahNumber: 1, wordPosition: 2 },
    ],
  },

  madd_munfasil: {
    id: 'madd_munfasil',
    nameArabic: 'مَدّ مُنْفَصِل',
    nameEnglish: 'Separated Permissible Elongation',
    nameTransliteration: 'Madd Munfasil',
    category: 'madd',
    inkColor: '#818CF8', // Lighter Slate Indigo
    bgHighlight: 'rgba(129, 140, 248, 0.12)',
    maddCounts: [4, 5],
    description: 'When the Madd letter resides at the end of a word and the Hamzah appears at the start of the following word.',
    mechanics: 'Vowel breath extended between the boundary of two words, bridging them seamlessly without dropping pitch.',
    makhraj: {
      area: 'al_jawf',
      locationArabic: 'الجوف ثم أقصى الحلق',
      locationEnglish: 'Oral cavity crossing into deep throat',
      anatomicalDescription: 'Air stream extends from the jawf across the phonological boundary into the glottis.',
      associatedLetters: ['ا', 'ء'],
    },
    sifat: [],
    examples: [
      { arabic: 'إِنَّا أَعْطَيْنَاكَ', transliteration: "Innaa a'taynaka", surahNumber: 108, ayahNumber: 1, wordPosition: 1 },
    ],
  },

  madd_lazim: {
    id: 'madd_lazim',
    nameArabic: 'مَدّ لَازِم',
    nameEnglish: 'Compulsory Elongation',
    nameTransliteration: 'Madd Laazim',
    category: 'madd',
    inkColor: '#4F46E5', // Deep Imperial Indigo
    bgHighlight: 'rgba(79, 70, 229, 0.18)',
    maddCounts: [6],
    description: 'When a Madd letter is followed by an intrinsic sukoon or shaddah. Must be elongated for 6 full counts.',
    mechanics: 'Unwavering elongation for 6 full pulses before pressing firmly (Nabr) into the double consonant.',
    makhraj: {
      area: 'al_jawf',
      locationArabic: 'الجَوْف',
      locationEnglish: 'Deep Oral Cavity',
      anatomicalDescription: 'Extensive steady breath column supported by diaphragm.',
      associatedLetters: ['ا', 'و', 'ي'],
    },
    sifat: [],
    examples: [
      { arabic: 'الضَّالِّينَ', transliteration: 'Ad-Daalleen', surahNumber: 1, ayahNumber: 7, wordPosition: 9 },
      { arabic: 'الحَاقَّةُ', transliteration: 'Al-Haaqqah', surahNumber: 69, ayahNumber: 1, wordPosition: 1 },
    ],
  },

  madd_lin: {
    id: 'madd_lin',
    nameArabic: 'مَدّ لِين',
    nameEnglish: 'Soft Elongation',
    nameTransliteration: 'Madd Leen',
    category: 'madd',
    inkColor: '#38BDF8',
    bgHighlight: 'rgba(56, 189, 248, 0.12)',
    maddCounts: [2, 4, 6],
    description: 'A Waw or Ya with Sukoon preceded by a Fathah, occurring before an unvocalized stop.',
    mechanics: 'Smooth, relaxed transition across the glide consonant before soft closure.',
    makhraj: {
      area: 'al_shafatayn',
      locationArabic: 'الشفتان أو وسط اللسان',
      locationEnglish: 'Lips (Waw) or Middle Tongue (Ya)',
      anatomicalDescription: 'Glides gently along the oral contours without muscular tension.',
      associatedLetters: ['و', 'ي'],
    },
    sifat: [
      {
        nameArabic: 'اللِّين',
        nameEnglish: 'Al-Leen',
        classification: 'lazimah_la_didd',
        description: 'Effortless articulation without pressure.',
      },
    ],
    examples: [
      { arabic: 'خَوْفٍ', transliteration: 'Khawf', surahNumber: 106, ayahNumber: 4, wordPosition: 5 },
      { arabic: 'بَيْتٍ', transliteration: 'Bayt', surahNumber: 106, ayahNumber: 3, wordPosition: 3 },
    ],
  },

  madd_arid: {
    id: 'madd_arid',
    nameArabic: 'مَدّ عَارِض لِلسُّكُون',
    nameEnglish: 'Incidental Elongation on Stopping',
    nameTransliteration: "Madd 'Aarid li-s-Sukoon",
    category: 'madd',
    inkColor: '#2563EB',
    bgHighlight: 'rgba(37, 99, 235, 0.14)',
    maddCounts: [2, 4, 6],
    description: 'When an ayah end or breath pause forces a final vowel into sukoon immediately after a natural madd letter.',
    mechanics: 'Permissible to elongate for 2, 4, or 6 counts before terminating the sound on the consonant.',
    makhraj: {
      area: 'al_jawf',
      locationArabic: 'الجوف',
      locationEnglish: 'Oral cavity',
      anatomicalDescription: 'Sustained resonance prior to stopping.',
      associatedLetters: ['ا', 'و', 'ي'],
    },
    sifat: [],
    examples: [
      { arabic: 'الرَّحِيمِ', transliteration: 'Ar-Raheem', surahNumber: 1, ayahNumber: 1, wordPosition: 4 },
      { arabic: 'تَعْلَمُونَ', transliteration: "Ta'lamoon", surahNumber: 2, ayahNumber: 22, wordPosition: 9 },
    ],
  },

  ghunnah: {
    id: 'ghunnah',
    nameArabic: 'غُنَّة مَشْدُودَة',
    nameEnglish: 'Compulsory Nasalization',
    nameTransliteration: 'Ghunnah Mushaddadah',
    category: 'noon_tanween',
    inkColor: '#9333EA', // Mineral Purple
    bgHighlight: 'rgba(147, 51, 234, 0.15)',
    maddCounts: [2],
    description: 'Nasal resonance held for two full beats on any Noon or Meem carrying a Shaddah (نّ / مّ).',
    mechanics: 'The velum lowers entirely, diverting vocal resonance through the nasal cavity with consistent acoustic density.',
    makhraj: {
      area: 'al_khayshum',
      locationArabic: 'الخَيْشُوم',
      locationEnglish: 'The Nasal Passage',
      anatomicalDescription: 'The cavity connecting the top of the pharynx to the nasal passages.',
      associatedLetters: ['نّ', 'مّ'],
    },
    sifat: [
      {
        nameArabic: 'الغُنَّة',
        nameEnglish: 'Al-Ghunnah (Nasalization)',
        classification: 'lazimah_la_didd',
        description: 'An inherent metallic ringing sound produced purely inside the nose.',
      },
    ],
    examples: [
      { arabic: 'إِنَّ', transliteration: 'Inna', surahNumber: 110, ayahNumber: 3, wordPosition: 4 },
      { arabic: 'ثُمَّ', transliteration: 'Thumma', surahNumber: 102, ayahNumber: 4, wordPosition: 1 },
    ],
  },

  qalqalah_sughra: {
    id: 'qalqalah_sughra',
    nameArabic: 'قَلْقَلَة صُغْرَى',
    nameEnglish: 'Minor Echoing Bounce',
    nameTransliteration: 'Qalqalah Sughra',
    category: 'qalqalah',
    inkColor: '#C5A880', // Antique Gold / Warm Ochre
    bgHighlight: 'rgba(197, 168, 128, 0.18)',
    description: 'Crisp rebound vibration upon one of the five letters of Qutb Jadd (ق ط ب ج د) bearing a non-stopping Sukoon in the middle of a phrase.',
    mechanics: 'The articulators collide firmly and release instantly without producing any following short vowel sound (Fathah/Dammah/Kasrah).',
    makhraj: {
      area: 'al_lisan',
      locationArabic: 'أطراف اللسان أو الشفتان',
      locationEnglish: 'Tongue contours / Lips',
      anatomicalDescription: 'Immediate muscular decompression at the point of dental or palatal contact.',
      associatedLetters: ['ق', 'ط', 'ب', 'ج', 'د'],
    },
    sifat: [
      {
        nameArabic: 'الشِّدَّة',
        nameEnglish: 'Ash-Shiddah (Strength/Stoppage)',
        classification: 'lazimah_mutadaddah',
        description: 'Complete momentary containment of sound prior to explosive release.',
      },
    ],
    examples: [
      { arabic: 'يَجْعَلُونَ', transliteration: "Yaj'aloona", surahNumber: 2, ayahNumber: 19, wordPosition: 11 },
      { arabic: 'أَطْعَمَهُمْ', transliteration: "At'amahum", surahNumber: 106, ayahNumber: 4, wordPosition: 2 },
    ],
  },

  qalqalah_kubra: {
    id: 'qalqalah_kubra',
    nameArabic: 'قَلْقَلَة كُبْرَى',
    nameEnglish: 'Major Echoing Bounce (on Pause)',
    nameTransliteration: 'Qalqalah Kubra',
    category: 'qalqalah',
    inkColor: '#D97706', // Antique Burnished Gold
    bgHighlight: 'rgba(217, 119, 6, 0.2)',
    description: 'Powerful, resonant rebound when halting upon a Qalqalah letter located at the termination of a verse or phrase.',
    mechanics: 'Strong acoustic percussion upon separating the vocal organs at the end of the spoken breath.',
    makhraj: {
      area: 'al_lisan',
      locationArabic: 'اللسان أو الشفتان',
      locationEnglish: 'Tongue or lips on terminal pause',
      anatomicalDescription: 'Firm tactile impact followed by immediate resonant separation.',
      associatedLetters: ['ق', 'ط', 'ب', 'ج', 'د'],
    },
    sifat: [
      {
        nameArabic: 'القَلْقَلَة',
        nameEnglish: 'Al-Qalqalah',
        classification: 'lazimah_la_didd',
        description: 'Prominent acoustic disturbance audible even with stopped breath.',
      },
    ],
    examples: [
      { arabic: 'الْفَلَقِ', transliteration: 'Al-Falaq', surahNumber: 113, ayahNumber: 1, wordPosition: 3 },
      { arabic: 'وَتَبَّ', transliteration: 'Wa Tabb', surahNumber: 111, ayahNumber: 1, wordPosition: 4 },
    ],
  },

  idgham_kamil: {
    id: 'idgham_kamil',
    nameArabic: 'إِدْغَام كَامِل',
    nameEnglish: 'Complete Assimilation',
    nameTransliteration: 'Idgham Kaamil',
    category: 'noon_tanween',
    inkColor: '#059669', // Deep Emerald
    bgHighlight: 'rgba(5, 150, 105, 0.15)',
    description: 'Noon Sakinah or Tanween completely dissolves into the subsequent letter (ل or ر without ghunnah; or م, ن with ghunnah).',
    mechanics: 'The point of articulation of the Noon is skipped entirely, moving straight into the stressed form of the next letter.',
    makhraj: {
      area: 'al_lisan',
      locationArabic: 'حافتا اللسان أو طرفه',
      locationEnglish: 'Edge or tip of tongue',
      anatomicalDescription: 'Direct fusion into the subsequent consonant point of contact.',
      associatedLetters: ['ر', 'ل', 'م', 'ن'],
    },
    sifat: [],
    examples: [
      { arabic: 'مِن رَّبِّهِمْ', transliteration: 'Mir-Rabbihim', surahNumber: 2, ayahNumber: 5, wordPosition: 2 },
      { arabic: 'مِن لَّدُنْهُ', transliteration: 'Mil-Ladunhu', surahNumber: 4, ayahNumber: 40, wordPosition: 6 },
    ],
  },

  idgham_naqis: {
    id: 'idgham_naqis',
    nameArabic: 'إِدْغَام نَاقِص',
    nameEnglish: 'Incomplete Assimilation',
    nameTransliteration: 'Idgham Naaqis',
    category: 'noon_tanween',
    inkColor: '#10B981', // Muted Emerald Tint
    bgHighlight: 'rgba(16, 185, 129, 0.15)',
    maddCounts: [2],
    description: 'Noon Sakinah or Tanween assimilates into و or ي while retaining the distinct nasal ghunnah attribute.',
    mechanics: 'The tongue moves toward the Waw or Ya position while the velum stays relaxed to emit half of the sound through the nose.',
    makhraj: {
      area: 'al_khayshum',
      locationArabic: 'الخيشوم مع الشفتين/وسط اللسان',
      locationEnglish: 'Dual: Nasal passage and lips/tongue',
      anatomicalDescription: 'Co-articulated resonance distributed equally between nose and mouth.',
      associatedLetters: ['و', 'ي'],
    },
    sifat: [],
    examples: [
      { arabic: 'مَن يَقُولُ', transliteration: 'May-Yaqool', surahNumber: 2, ayahNumber: 8, wordPosition: 2 },
      { arabic: 'مِن وَالٍ', transliteration: 'Miw-Waal', surahNumber: 13, ayahNumber: 11, wordPosition: 12 },
    ],
  },

  idgham_shamsiyya: {
    id: 'idgham_shamsiyya',
    nameArabic: 'إِدْغَام شَمْسِيَّة',
    nameEnglish: 'Solar Letter Assimilation',
    nameTransliteration: 'Idgham Shamsiyyah',
    category: 'lam_shamsiyya',
    inkColor: '#047857', // Deep Forest Emerald
    bgHighlight: 'rgba(4, 120, 87, 0.15)',
    description: 'The definite article Lam (ال) merges completely into the following solar letter, which becomes doubled (Mushaddad).',
    mechanics: 'The tongue bypasses the dental ridge of the Lam and strikes the solar consonant directly.',
    makhraj: {
      area: 'al_lisan',
      locationArabic: 'طرف اللسان',
      locationEnglish: 'Tip of the tongue with teeth or alveolar ridge',
      anatomicalDescription: 'Instant assimilation with the adjacent coronal consonant.',
      associatedLetters: ['ت', 'ث', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ل', 'ن'],
    },
    sifat: [],
    examples: [
      { arabic: 'الشَّمْسُ', transliteration: 'Ash-Shamsu', surahNumber: 91, ayahNumber: 1, wordPosition: 1 },
      { arabic: 'الرَّحْمَـٰنِ', transliteration: 'Ar-Rahmaan', surahNumber: 1, ayahNumber: 1, wordPosition: 3 },
    ],
  },

  ikhfa: {
    id: 'ikhfa',
    nameArabic: 'إِخْفَاء حَقِيقِيّ',
    nameEnglish: 'Concealment with Nasalization',
    nameTransliteration: 'Ikhfaa Haqeeqi',
    category: 'noon_tanween',
    inkColor: '#7C3AED', // Royal Slate Violet
    bgHighlight: 'rgba(124, 58, 237, 0.14)',
    maddCounts: [2],
    description: 'Pronouncing the Noon Sakinah or Tanween in an intermediate state between clear Izhar and total Idgham, accompanied by Ghunnah.',
    mechanics: 'The tip of the tongue is positioned right next to the subsequent letter without pressing against the gums, releasing nasal air.',
    makhraj: {
      area: 'al_khayshum',
      locationArabic: 'قرب مخرج الحرف التالي مع الخيشوم',
      locationEnglish: 'Anticipatory tongue placement + Nasal cavity',
      anatomicalDescription: 'The tongue hovers near the target consonant while airflow passes purely through the nose.',
      associatedLetters: ['ص', 'ذ', 'ث', 'ك', 'ج', 'ش', 'ق', 'س', 'د', 'ط', 'ز', 'ف', 'ت', 'ض', 'ظ'],
    },
    sifat: [],
    examples: [
      { arabic: 'مِن قَبْلُ', transliteration: 'Min Qablu', surahNumber: 2, ayahNumber: 25, wordPosition: 7 },
      { arabic: 'كُنتُمْ', transliteration: 'Kuntum', surahNumber: 2, ayahNumber: 23, wordPosition: 4 },
    ],
  },

  iqlab: {
    id: 'iqlab',
    nameArabic: 'إِقْلَاب',
    nameEnglish: 'Conversion (Noon into Meem)',
    nameTransliteration: 'Iqlab',
    category: 'noon_tanween',
    inkColor: '#B45309', // Deep Mineral Amber
    bgHighlight: 'rgba(180, 83, 9, 0.16)',
    maddCounts: [2],
    description: 'Transforming a Noon Sakinah or Tanween into a concealed Meem (م) when followed by the letter Ba (ب).',
    mechanics: 'The lips close gently without strong compression, emitting a soft two-count nasal hum before sounding the Ba.',
    makhraj: {
      area: 'al_shafatayn',
      locationArabic: 'بَيْنَ الشَّفَتَيْن',
      locationEnglish: 'Between the Two Lips',
      anatomicalDescription: 'Light lip contact avoiding complete clamp, paired with nasal airflow.',
      associatedLetters: ['ب'],
    },
    sifat: [
      {
        nameArabic: 'الغُنَّة',
        nameEnglish: 'Al-Ghunnah',
        classification: 'lazimah_la_didd',
        description: 'Sustained nasal humming during lip closure.',
      },
    ],
    examples: [
      { arabic: 'مِن بَعْدِ', transliteration: "Mim-Ba'di", surahNumber: 2, ayahNumber: 27, wordPosition: 3 },
      { arabic: 'أَنۢبِئْهُم', transliteration: "Ambi'hum", surahNumber: 2, ayahNumber: 33, wordPosition: 2 },
    ],
  },

  izhar: {
    id: 'izhar',
    nameArabic: 'إِظْهَار حَلْقِيّ',
    nameEnglish: 'Clear Throat Pronunciation',
    nameTransliteration: 'Izhar Halqi',
    category: 'noon_tanween',
    inkColor: '#0D9488', // Mineral Sage / Teal
    bgHighlight: 'rgba(13, 148, 136, 0.14)',
    description: 'Pronouncing the Noon Sakinah or Tanween distinctly and briskly without dragging or prolonged ghunnah when preceding throat letters.',
    mechanics: 'The tongue tip firmly taps the upper alveolar ridge, immediately followed by clean, unrestricted phonation from the throat.',
    makhraj: {
      area: 'al_halq',
      locationArabic: 'الحَلْق',
      locationEnglish: 'The Throat (Upper, Middle, Deep)',
      anatomicalDescription: 'Vocal cords to epiglottis to top throat.',
      associatedLetters: ['ء', 'هـ', 'ع', 'ح', 'غ', 'خ'],
    },
    sifat: [
      {
        nameArabic: 'البَيْنِيَّة',
        nameEnglish: 'Al-Bayniyyah (Moderation)',
        classification: 'lazimah_mutadaddah',
        description: 'Midway flow of sound on the Noon before clear separation.',
      },
    ],
    examples: [
      { arabic: 'مَنْ آمَنَ', transliteration: 'Man Aamana', surahNumber: 2, ayahNumber: 62, wordPosition: 7 },
      { arabic: 'عَلِيمٌ حَكِيمٌ', transliteration: "'Aleemun Hakeem", surahNumber: 4, ayahNumber: 26, wordPosition: 6 },
    ],
  },

  tafkheem: {
    id: 'tafkheem',
    nameArabic: 'تَفْخِيم',
    nameEnglish: 'Velarization / Heaviness',
    nameTransliteration: 'Tafkheem',
    category: 'sifat_al_huroof',
    inkColor: '#DC2626', // Terracotta Madder
    bgHighlight: 'rgba(220, 38, 38, 0.15)',
    description: 'Producing an emphatic, full-mouth resonance by elevating the posterior of the tongue toward the soft palate.',
    mechanics: 'The back of the tongue rises (Isti’la) and the throat slightly constricts, filling the buccal cavity with acoustic echo.',
    makhraj: {
      area: 'al_lisan',
      locationArabic: 'أقصى اللسان مع الحنك اللحمي',
      locationEnglish: 'Root of tongue elevated to soft palate',
      anatomicalDescription: 'Pharyngeal constriction accompanied by deep tongue depression in the center.',
      associatedLetters: ['خ', 'ص', 'ض', 'غ', 'ط', 'ق', 'ظ', 'ر', 'ل'],
    },
    sifat: [
      {
        nameArabic: 'الاسْتِعْلَاء',
        nameEnglish: "Al-Isti'laa (Elevation)",
        classification: 'lazimah_mutadaddah',
        description: 'Back of tongue rises to create deep vocal timbre.',
      },
      {
        nameArabic: 'الإِطْبَاق',
        nameEnglish: 'Al-Itbaaq (Adhesion)',
        classification: 'lazimah_mutadaddah',
        description: 'Tongue adheres close to the upper roof on emphatic consonants (ص ض ط ظ).',
      },
    ],
    examples: [
      { arabic: 'الصِّرَاطَ', transliteration: 'As-Siraat', surahNumber: 1, ayahNumber: 6, wordPosition: 2 },
      { arabic: 'الظَّالِمِينَ', transliteration: 'Adh-Dhaalimeen', surahNumber: 2, ayahNumber: 35, wordPosition: 12 },
    ],
  },

  tarqeeq: {
    id: 'tarqeeq',
    nameArabic: 'تَرْقِيق',
    nameEnglish: 'Delicate / Light Enunciation',
    nameTransliteration: 'Tarqeeq',
    category: 'sifat_al_huroof',
    inkColor: '#F43F5E', // Muted Carmine Rose
    bgHighlight: 'rgba(244, 63, 94, 0.14)',
    description: 'Light, thin vocalisation produced by flattening and lowering the tongue into the base of the mouth.',
    mechanics: 'The tongue rests flat without pharyngeal narrowing, allowing acoustic air to exit smoothly and lightly.',
    makhraj: {
      area: 'al_lisan',
      locationArabic: 'وسط وأسفل الفم',
      locationEnglish: 'Floor of mouth with neutral palate',
      anatomicalDescription: 'No elevation of the tongue root; wide open oral aperture.',
      associatedLetters: ['ر', 'ل'],
    },
    sifat: [
      {
        nameArabic: 'الاسْتِفَال',
        nameEnglish: 'Al-Istifaal (Lowering)',
        classification: 'lazimah_mutadaddah',
        description: 'Lowering the tongue away from the palate.',
      },
    ],
    examples: [
      { arabic: 'بِسْمِ اللَّـهِ', transliteration: 'Bismil-Laah (Light Lam)', surahNumber: 1, ayahNumber: 1, wordPosition: 2 },
      { arabic: 'فِرْعَوْنَ', transliteration: "Fir'awn (Light Ra)", surahNumber: 2, ayahNumber: 49, wordPosition: 5 },
    ],
  },
};
