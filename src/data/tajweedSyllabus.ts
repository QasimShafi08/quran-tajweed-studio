export interface MinimalPairDrill {
  heavy: string;
  light: string;
  heavyName: string;
  lightName: string;
  contrastCue: string;
}

export interface AyahExample {
  surah: number;
  ayah: number;
  surahName: string;
  arabic: string;
  highlightNote: string;
}

export interface TajweedLesson {
  id: string;
  title: string;
  arabicTitle: string;
  ruleExplanation: string;
  anatomicalCue: string;
  minimalPairs?: MinimalPairDrill[];
  tajweedFormerMapping?: string;
  examples: AyahExample[];
}

export interface TajweedModule {
  id: string;
  number: number;
  title: string;
  arabicTitle: string;
  summary: string;
  lessons: TajweedLesson[];
}

export const TAJWEED_SYLLABUS: TajweedModule[] = [
  {
    id: 'makharij-tafkheem',
    number: 1,
    title: 'Makharij al-Huruf & Tafkheem / Tarqeeq',
    arabicTitle: 'مخارج الحروف والتفخيم والترقيق',
    summary:
      'Master the five primary articulation zones (Al-Jawf, Al-Halq, Al-Lisan, Ash-Shafatan, Al-Khayshum) and distinguish heavy (Mufakham) letters from light (Muraqqaq) counterparts.',
    lessons: [
      {
        id: 'heavy-light-pairs',
        title: 'Heavy vs. Light Minimal-Pair Drills',
        arabicTitle: 'التفخيم والترقيق',
        ruleExplanation:
          'Letters of Isti‘la (خ ص ض غ ط ق ظ) elevate the back of the tongue toward the soft palate, creating a full, resonant sound. Minimal-pair drills prevent heavy letters from collapsing into light ones.',
        anatomicalCue:
          'Raise the posterior dorsum of the tongue (Aqsa al-Lisan) toward the soft palate for heavy letters; keep the tongue flat and relaxed for light letters.',
        minimalPairs: [
          {
            heavy: 'ص',
            light: 'س',
            heavyName: 'Sad',
            lightName: 'Seen',
            contrastCue: 'Blade of tongue behind lower incisors; Sad elevates back of tongue and rounds resonance.',
          },
          {
            heavy: 'ط',
            light: 'ت',
            heavyName: 'Ta (heavy)',
            lightName: 'Ta (light)',
            contrastCue: 'Tip of tongue on upper gum ridge; ط adds posterior tongue elevation and full occlusion without aspiration.',
          },
          {
            heavy: 'ض',
            light: 'د',
            heavyName: 'Dad',
            lightName: 'Dal',
            contrastCue: 'Dad presses lateral tongue edge against upper molars; Dal uses only tongue tip on upper gum ridge.',
          },
          {
            heavy: 'ظ',
            light: 'ذ',
            heavyName: 'Dha (heavy)',
            lightName: 'Dhal',
            contrastCue: 'Both place tongue tip under upper incisors; ظ raises the tongue root for deep pharyngeal resonance.',
          },
          {
            heavy: 'ق',
            light: 'ك',
            heavyName: 'Qaf',
            lightName: 'Kaf',
            contrastCue: 'Qaf articulates deeper at the uvula/soft palate; Kaf sits slightly forward on the hard-soft palate junction.',
          },
          {
            heavy: 'ح',
            light: 'هـ',
            heavyName: 'Ha (sharp pharyngeal)',
            lightName: 'Ha (glottal)',
            contrastCue: 'ح constricts the middle throat (epiglottis); هـ flows freely from the vocal cords in the lower throat.',
          },
          {
            heavy: 'ع',
            light: 'أ',
            heavyName: 'Ayn',
            lightName: 'Hamzah',
            contrastCue: 'ع squeezes the middle pharynx continuously; أ is a clean glottal stop from the bottom of the throat.',
          },
        ],
        examples: [
          {
            surah: 1,
            ayah: 6,
            surahName: 'Al-Fatihah',
            arabic: 'اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ',
            highlightNote: 'Notice الصِّرَاطَ (heavy ص and ط) contrasted with الْمُسْتَقِيمَ (light س and ت, then deep ق).',
          },
          {
            surah: 1,
            ayah: 7,
            surahName: 'Al-Fatihah',
            arabic: 'صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ',
            highlightNote: 'Practice غَيْرِ (deep throat), الْمَغْضُوبِ and الضَّالِّينَ (lateral molar contact on ض).',
          },
        ],
      },
    ],
  },
  {
    id: 'sifat-qalqalah',
    number: 2,
    title: 'Sifat al-Huruf & Qalqalah',
    arabicTitle: 'صفات الحروف والقلقلة',
    summary:
      'Understand intrinsic letter characteristics (Hams, Jahr, Shiddah, Rakhawah) and the echoing release (Qalqalah) on ق ط ب ج د when silent.',
    lessons: [
      {
        id: 'qalqalah-bounce',
        title: 'Qalqalah (Sughra & Kubra) on ق ط ب ج د',
        arabicTitle: 'القلقلة الصغرى والكبرى',
        ruleExplanation:
          'When any of the five Qalqalah letters (ق ط ب ج د) carries a sukoon, airflow and sound are completely blocked (Shiddah + Jahr). Releasing the closure cleanly produces a crisp bounce without adding a vowel.',
        anatomicalCue:
          'Form a firm articulatory seal (lips for ب, tongue tip for د/ط, mid-tongue for ج, uvula for ق) and release cleanly without moving the jaw.',
        tajweedFormerMapping:
          'Mapped to TajweedFormer’s `attr_qalqalah` head (`p_burst` over frames e+2..e+13 after the consonant span).',
        examples: [
          {
            surah: 112,
            ayah: 1,
            surahName: 'Al-Ikhlas',
            arabic: 'قُلْ هُوَ اللَّهُ أَحَدٌ',
            highlightNote: 'Qalqalah Kubra on the final د when stopping on أَحَدٌ.',
          },
          {
            surah: 113,
            ayah: 1,
            surahName: 'Al-Falaq',
            arabic: 'قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ',
            highlightNote: 'Strong uvular Qalqalah Kubra on ق at the end of الْفَلَقِ.',
          },
          {
            surah: 111,
            ayah: 1,
            surahName: 'Al-Masad',
            arabic: 'تَبَّتْ يَدَا أَبِي لَهَبٍ وَتَبَّ',
            highlightNote: 'Bilabial Qalqalah on ب at the stop on وَتَبَّ.',
          },
        ],
      },
    ],
  },
  {
    id: 'noon-sakinah-tanween',
    number: 3,
    title: 'Noon Sakinah & Tanween',
    arabicTitle: 'أحكام النون الساكنة والتنوين',
    summary:
      'Apply the four canonical rules when a vowelless Noon (نْ) or Tanween meets any Arabic letter: Izhar, Idgham, Iqlab, and Ikhfa Haqiqi.',
    lessons: [
      {
        id: 'izhar-idgham-iqlab-ikhfa',
        title: 'Izhar, Idgham, Iqlab & Ikhfa Haqiqi',
        arabicTitle: 'الإظهار والإدغام والإقلاب والإخفاء',
        ruleExplanation:
          'Before throat letters (ء هـ ع ح غ خ), pronounce Noon clearly (Izhar). Before ي ر م ل و ن, merge it (Idgham: with Ghunnah on ي ن م و, without Ghunnah on ل ر). Before ب, convert it to Meem with Ghunnah (Iqlab). Before the remaining 15 letters, conceal it with nasalization (Ikhfa).',
        anatomicalCue:
          'For Izhar, tap the tongue tip cleanly on the upper gum ridge. For Ikhfa, hover the tongue near the upcoming letter’s makhraj while directing airflow through the nasal passage (Al-Khayshum).',
        examples: [
          {
            surah: 108,
            ayah: 2,
            surahName: 'Al-Kawthar',
            arabic: 'فَصَلِّ لِرَبِّكَ وَانْحَرْ',
            highlightNote: 'Izhar Halqi: clear نْ before pharyngeal ح in وَانْحَرْ.',
          },
          {
            surah: 111,
            ayah: 1,
            surahName: 'Al-Masad',
            arabic: 'تَبَّتْ يَدَا أَبِي لَهَبٍ وَتَبَّ',
            highlightNote: 'Idgham with Ghunnah: tanween on لَهَبٍ merging into و of وَتَبَّ.',
          },
          {
            surah: 104,
            ayah: 4,
            surahName: 'Al-Humazah',
            arabic: 'كَلَّا ۖ لَيُنبَذَنَّ فِي الْحُطَمَةِ',
            highlightNote: 'Iqlab: نْ before ب in لَيُنبَذَنَّ converts into a light concealed Meem.',
          },
          {
            surah: 114,
            ayah: 4,
            surahName: 'An-Nas',
            arabic: 'مِن شَرِّ الْوَسْوَاسِ الْخَنَّاسِ',
            highlightNote: 'Ikhfa Haqiqi: نْ concealed before ش in مِن شَرِّ with nasal resonance.',
          },
        ],
      },
    ],
  },
  {
    id: 'meem-sakinah-ghunnah',
    number: 4,
    title: 'Meem Sakinah & Ghunnah Proportions',
    arabicTitle: 'أحكام الميم الساكنة والغنة',
    summary:
      'Control labial closure and nasal resonance (Ghunnah) across Ikhfa Shafawi, Idgham Shafawi, and Izhar Shafawi.',
    lessons: [
      {
        id: 'shafawi-rules',
        title: 'Ikhfa Shafawi, Idgham Shafawi & Izhar Shafawi',
        arabicTitle: 'الإخفاء والإدغام والإظهار الشفوي',
        ruleExplanation:
          'Before ب, conceal Meem Sakinah with a 2-count Ghunnah (Ikhfa Shafawi). Before another م, merge both Meems into one mushaddad Meem with Ghunnah (Idgham Shafawi). Before all other 26 letters, pronounce Meem clearly without lingering (Izhar Shafawi).',
        anatomicalCue:
          'Keep the dry outer-inner lip contact gentle without pressing tightly during Ikhfa Shafawi, and let the nasal cavity (Al-Khayshum) sustain the 2-count hum.',
        examples: [
          {
            surah: 105,
            ayah: 4,
            surahName: 'Al-Fil',
            arabic: 'تَرْمِيهِم بِحِجَارَةٍ مِّن سِجِّيلٍ',
            highlightNote: 'Ikhfa Shafawi on تَرْمِيهِم بِحِجَارَةٍ (مْ before ب).',
          },
          {
            surah: 106,
            ayah: 4,
            surahName: 'Quraysh',
            arabic: 'الَّذِي أَطْعَمَهُم مِّن جُوعٍ وَآمَنَهُم مِّنْ خَوْفٍ',
            highlightNote: 'Idgham Shafawi on أَطْعَمَهُم مِّن and وَآمَنَهُم مِّنْ.',
          },
          {
            surah: 1,
            ayah: 7,
            surahName: 'Al-Fatihah',
            arabic: 'صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ',
            highlightNote: 'Izhar Shafawi: clear مْ in أَنْعَمْتَ and عَلَيْهِمْ before غ and و.',
          },
        ],
      },
    ],
  },
  {
    id: 'madd-rules-counts',
    number: 5,
    title: 'Madd Rules & Counts',
    arabicTitle: 'أحكام المدود ومقاديرها',
    summary:
      'Calibrate vowel elongation ratios from 2-count Madd Tabi‘i through 4–5-count Muttasil/Munfasil to 6-count Madd Lazim.',
    lessons: [
      {
        id: 'madd-durations',
        title: 'Madd Tabi‘i (2), Muttasil/Munfasil (4–5) & Lazim (6)',
        arabicTitle: 'المد الطبيعي والفرعي واللازم',
        ruleExplanation:
          'Madd Tabi‘i holds for 2 harakat (natural vowel length). When followed by Hamzah in the same word (Muttasil) or next word (Munfasil), extend 4–5 counts. When followed by a permanent sukoon or shaddah (Madd Lazim), hold a full 6 counts.',
        anatomicalCue:
          'Keep the jaw, tongue, and lips steady throughout the entire elongation from Al-Jawf (the open oral-pharyngeal space) without wobbling pitch or closing early.',
        tajweedFormerMapping:
          'Mapped directly to TajweedFormer’s calibrated `madd` ratios (`short_vowel_median_frames` baseline with context-specific `2|4` and `4|6` cuts across `fixed2`, `free`, `muttasil`, and `lazim`).',
        examples: [
          {
            surah: 1,
            ayah: 2,
            surahName: 'Al-Fatihah',
            arabic: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ',
            highlightNote: 'Madd Tabi‘i (2 counts) in الْعَالَمِينَ on the first aa, and Madd ‘Arid lis-Sukoon (2/4/6) at the stop.',
          },
          {
            surah: 110,
            ayah: 1,
            surahName: 'An-Nasr',
            arabic: 'إِذَا جَاءَ نَصْرُ اللَّهِ وَالْفَتْحُ',
            highlightNote: 'Madd Wajib Muttasil (4–5 counts) in جَاءَ (long aa followed by Hamzah in one word).',
          },
          {
            surah: 108,
            ayah: 1,
            surahName: 'Al-Kawthar',
            arabic: 'إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ',
            highlightNote: 'Madd Ja’iz Munfasil (4–5 counts) between إِنَّا and أَعْطَيْنَاكَ.',
          },
          {
            surah: 1,
            ayah: 7,
            surahName: 'Al-Fatihah',
            arabic: 'وَلَا الضَّالِّينَ',
            highlightNote: 'Madd Lazim Kalimi Muthaqqal (6 counts) on الضَّالِّينَ before the shaddah on ل.',
          },
        ],
      },
    ],
  },
  {
    id: 'lam-ra-wasl-waqf',
    number: 6,
    title: 'Lam, Ra, Hamzat al-Wasl & Waqf',
    arabicTitle: 'اللام والراء وهمزة الوصل والوقف',
    summary:
      'Navigate heavy vs. light Lam in Lafz al-Jalalah (الله), Ra tafkheem/tarqeeq conditions, starting on Hamzat al-Wasl, and Quranic stopping signs.',
    lessons: [
      {
        id: 'lam-ra-waqf-rules',
        title: 'Lafz al-Jalalah, Ra, Hamzat al-Wasl & Waqf Signs',
        arabicTitle: 'تفخيم اللام والراء والوقف',
        ruleExplanation:
          'The Lam in الله is heavy after Fathah or Dammah and light after Kasrah. Ra is heavy with Fathah/Dammah and light with Kasrah (with specific sukoon rules). Hamzat al-Wasl is pronounced only when starting a phrase, and Waqf signs (مـ، ج، ۖ، ۗ، لا) guide permissible pauses.',
        anatomicalCue:
          'For heavy Lam/Ra, elevate the back of the tongue; for light Lam/Ra, keep the tongue body low and tap the front ridge gently without excessive trilling.',
        examples: [
          {
            surah: 112,
            ayah: 2,
            surahName: 'Al-Ikhlas',
            arabic: 'اللَّهُ الصَّمَدُ',
            highlightNote: 'Starting on Hamzat al-Wasl with Fathah on اللَّهُ, giving heavy Lam, and stopping cleanly on د.',
          },
          {
            surah: 1,
            ayah: 1,
            surahName: 'Al-Fatihah',
            arabic: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
            highlightNote: 'Light Lam in بِسْمِ اللَّهِ (preceded by Kasrah) and heavy Ra in الرَّحْمَٰنِ الرَّحِيمِ (Fathah).',
          },
          {
            surah: 103,
            ayah: 2,
            surahName: 'Al-‘Asr',
            arabic: 'إِنَّ الْإِنسَانَ لَفِي خُسْرٍ',
            highlightNote: 'Compare light Ra in خُسْرٍ when continuing (Kasrah) vs. heavy Ra when stopping on sukoon preceded by Dammah.',
          },
        ],
      },
    ],
  },
];
