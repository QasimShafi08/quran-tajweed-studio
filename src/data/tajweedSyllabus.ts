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

export interface ConceptTeachBackCheck {
  unmarkedArabicPhrase: string;
  referenceLabel: string;
  question: string;
  triggerOptions: string[];
  correctTriggerIdx: number;
  mechanicsOptions: string[];
  correctMechanicsIdx: number;
  teachBackPrompt: string;
}

export interface TajweedLesson {
  id: string;
  title: string;
  arabicTitle: string;
  ruleExplanation: string;
  whyItHappens?: string;
  anatomicalCue: string;
  vocalZones?: Array<'jawf' | 'halq' | 'lisan' | 'shafatan' | 'khayshum'>;
  minimalPairs?: MinimalPairDrill[];
  tajweedFormerMapping?: string;
  conceptCheck?: ConceptTeachBackCheck;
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
        whyItHappens:
          'Raising the tongue root toward the soft palate expands the front oral chamber while narrowing the upper pharynx, dropping the second vocal-tract formant (F2) and turning thin vowels into deep, rounded resonance.',
        anatomicalCue:
          'Raise the posterior dorsum of the tongue (Aqsa al-Lisan) toward the soft palate for heavy letters; keep the tongue flat and relaxed for light letters.',
        vocalZones: ['lisan', 'halq'],
        minimalPairs: [
          {
            heavy: 'صَ',
            light: 'سَ',
            heavyName: 'Sad',
            lightName: 'Seen',
            contrastCue: 'Blade of tongue behind lower incisors; Sad elevates back of tongue and rounds resonance.',
          },
          {
            heavy: 'طَ',
            light: 'تَ',
            heavyName: 'Ta (heavy)',
            lightName: 'Ta (light)',
            contrastCue: 'Tip of tongue on upper gum ridge; ط adds posterior tongue elevation and full occlusion without aspiration.',
          },
          {
            heavy: 'ضَ',
            light: 'دَ',
            heavyName: 'Dad',
            lightName: 'Dal',
            contrastCue: 'Dad presses lateral tongue edge against upper molars; Dal uses only tongue tip on upper gum ridge.',
          },
          {
            heavy: 'ظَ',
            light: 'ذَ',
            heavyName: 'Dha (heavy)',
            lightName: 'Dhal',
            contrastCue: 'Both place tongue tip under upper incisors; ظ raises the tongue root for deep pharyngeal resonance.',
          },
          {
            heavy: 'قَ',
            light: 'كَ',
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
            light: 'ء',
            heavyName: 'Ayn',
            lightName: 'Hamzah',
            contrastCue: 'ع squeezes the middle pharynx continuously; ء is a crisp glottal stop from the bottom of the throat.',
          },
        ],
        conceptCheck: {
          unmarkedArabicPhrase: 'اهدنا الصراط المستقيم',
          referenceLabel: 'Al-Fatihah 1:6 (Unmarked Script)',
          question: 'Which pair in this unmarked phrase contrasts front tongue lightness with back-tongue Isti‘la heaviness?',
          triggerOptions: [
            'ص/ط in الصراط (heavy) vs. س/ت in المستقيم (light)',
            'هـ in اهدنا vs. م in المستقيم',
            'ن in اهدنا vs. ل in الصراط',
          ],
          correctTriggerIdx: 0,
          mechanicsOptions: [
            'Raising the back of the tongue lowers pharyngeal resonance for ص and ط while keeping س and ت flat and crisp.',
            'Closing both lips rounds the sound for ص and س equally.',
            'Redirecting airflow through the nose produces Isti‘la heaviness.',
          ],
          correctMechanicsIdx: 0,
          teachBackPrompt: 'Summarize in one sentence how back-tongue elevation separates صَ from سَ.',
        },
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
        whyItHappens:
          'Because ق ط ب ج د combine full vocal-cord pressure (Jahr) with complete oral occlusion (Shiddah), silent air pressure builds behind the seal; without an active release, a stopped consonant becomes inaudible.',
        anatomicalCue:
          'Form a firm articulatory seal (lips for ب, tongue tip for د/ط, mid-tongue for ج, uvula for ق) and release cleanly without moving the jaw.',
        vocalZones: ['lisan', 'shafatan'],
        minimalPairs: [
          {
            heavy: 'لَمْ يَلِدْ',
            light: 'يَلِدَ (خَطَأ)',
            heavyName: 'Crisp Qalqalah Release',
            lightName: 'Added Fathah Vowel',
            contrastCue: 'Separate tongue tip sharply on دْ without dropping the jaw toward a Fathah vowel.',
          },
          {
            heavy: 'الْفَلَقْ',
            light: 'الْفَلَكْ',
            heavyName: 'Qaf Kubra Bounce',
            lightName: 'Kaf Whisper (Hams)',
            contrastCue: 'ق builds deep voiced uvular pressure and bounces cleanly; ك releases breathy Hams.',
          },
        ],
        tajweedFormerMapping:
          'Mapped to TajweedFormer’s `attr_qalqalah` head (`p_burst` over frames e+2..e+13 after the consonant span).',
        conceptCheck: {
          unmarkedArabicPhrase: 'لم يلد ولم يولد',
          referenceLabel: 'Al-Ikhlas 112:3 (Unmarked Script)',
          question: 'Where do Qalqalah Sughra and Qalqalah Kubra occur in this verse?',
          triggerOptions: [
            'On the mid-phrase silent د in يلد (Sughra) and the stopping د in يولد (Kubra)',
            'On the Meem Sakinah in لم',
            'On the Lam in ولم',
          ],
          correctTriggerIdx: 0,
          mechanicsOptions: [
            'Total oral closure plus vocal-fold vibration traps air behind د until a jaw-neutral release produces a clear echo.',
            'Passing air continuously through the nose creates a 2-beat buzz on د.',
            'Dropping the lower jaw adds a neutral short Fathah after silent letters.',
          ],
          correctMechanicsIdx: 0,
          teachBackPrompt: 'Explain in one sentence why silent ق ط ب ج د require an echoing release without adding a vowel.',
        },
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
        whyItHappens:
          'Speech physics obeys anatomical proximity: throat letters sit far from the tongue tip so Noon stays crisp (Izhar), while oral neighbors invite co-articulation (Idgham/Ikhfa) directed through Al-Khayshum.',
        anatomicalCue:
          'For Izhar, tap the tongue tip cleanly on the upper gum ridge. For Ikhfa, hover the tongue near the upcoming letter’s makhraj while directing airflow through the nasal passage (Al-Khayshum).',
        vocalZones: ['lisan', 'khayshum', 'halq'],
        minimalPairs: [
          {
            heavy: 'مِن شَرِّ',
            light: 'مِنْ خَوْفٍ',
            heavyName: 'Ikhfa Haqiqi (2B Nasal)',
            lightName: 'Izhar Halqi (Crisp Tip)',
            contrastCue: 'Hover off the gum ridge for ش with 2-beat Ghunnah vs. crisp tip contact before throat خ.',
          },
          {
            heavy: 'مَن يَقُولُ',
            light: 'الدُّنْيَا',
            heavyName: 'Idgham bi-Ghunnah',
            lightName: 'Izhar Mutlaq Exception',
            contrastCue: 'Merge across word boundaries in مَن يَقُولُ, but articulate Noon cleanly inside single-word الدُّنْيَا.',
          },
        ],
        conceptCheck: {
          unmarkedArabicPhrase: 'فصل لربك وانحر',
          referenceLabel: 'Al-Kawthar 108:2 (Unmarked Script)',
          question: 'Which rule governs the Noon Sakinah inside وانحر?',
          triggerOptions: [
            'Izhar Halqi — Noon Sakinah meets throat letter ح, staying 100% clear',
            'Ikhfa Haqiqi — Noon hides with 2-beat Ghunnah',
            'Iqlab — Noon turns into Meem',
          ],
          correctTriggerIdx: 0,
          mechanicsOptions: [
            'Because ح originates in the middle throat far from the alveolar ridge, tapping the tongue tip cleanly keeps articulation distinct without nasalization.',
            'Hovering the tongue near the lips directs air into the nasal passage for 2 beats.',
            'Total overlap between Noon and Ha merges them into one doubled throat consonant.',
          ],
          correctMechanicsIdx: 0,
          teachBackPrompt: 'Explain in one sentence why Noon Sakinah remains clear before throat letters yet hides before mid-mouth letters.',
        },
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
        whyItHappens:
          'Meem shares its bilabial closure with Ba (ب) and itself (م); touching softly into ب lets nasal sound escape for 2 beats instead of creating an awkward double pop, whereas non-labial letters release the lips right away.',
        anatomicalCue:
          'Keep the dry outer-inner lip contact gentle without pressing tightly during Ikhfa Shafawi, and let the nasal cavity (Al-Khayshum) sustain the 2-count hum.',
        vocalZones: ['shafatan', 'khayshum'],
        minimalPairs: [
          {
            heavy: 'تَرْمِيهِم بِحِجَارَةٍ',
            light: 'لَكُمْ دِينُكُمْ',
            heavyName: 'Ikhfa Shafawi (2B Nasal)',
            lightName: 'Izhar Shafawi (Crisp Labial)',
            contrastCue: 'Hold 2 beats softly through Al-Khayshum before ب, but release Meem immediately before د.',
          },
          {
            heavy: 'أَنعَمتَ',
            light: 'فِي مَأْمَنٍ / هُم فِيهَا',
            heavyName: 'Clear Tip + Labial',
            lightName: 'Extra Care Before ف / و',
            contrastCue: 'Keep Meem clean before ف and و—shared lip proximity causes accidental hiding if hurried.',
          },
        ],
        conceptCheck: {
          unmarkedArabicPhrase: 'ترميهم بحجارة من سجيل',
          referenceLabel: 'Al-Fil 105:4 (Unmarked Script)',
          question: 'Which rule applies between ترميهم and بحجارة?',
          triggerOptions: [
            'Ikhfa Shafawi — silent Meem meets ب and sustains a gentle 2-beat Ghunnah',
            'Izhar Shafawi — silent Meem clicks cleanly with zero Ghunnah',
            'Idgham bila-Ghunnah — Meem drops completely',
          ],
          correctTriggerIdx: 0,
          mechanicsOptions: [
            'Soft bilabial contact lets resonance flow through the nasal passage (Al-Khayshum) for 2 beats before releasing ب.',
            'Elevating the back of the tongue turns Meem into heavy Tafkheem.',
            'Pressing the tongue tip behind upper teeth conceals Meem.',
          ],
          correctMechanicsIdx: 0,
          teachBackPrompt: 'Explain in one sentence why silent Meem takes extra care before ف and ب.',
        },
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
        whyItHappens:
          'Hamzah (glottal closure) and doubled consonants (Shaddah) require heavy vocal preparation; lengthening the open Al-Jawf vowel stabilizes pitch and gives the throat room to articulate the upcoming constriction cleanly.',
        anatomicalCue:
          'Keep the jaw, tongue, and lips steady throughout the entire elongation from Al-Jawf (the open oral-pharyngeal space) without wobbling pitch or closing early.',
        vocalZones: ['jawf', 'halq'],
        minimalPairs: [
          {
            heavy: 'جَاءَ (4–5B مَدّ)',
            light: 'جَ (1B قَصْر)',
            heavyName: 'Madd Wajib Muttasil (4–5 beats)',
            lightName: 'Short Fathah (1 beat)',
            contrastCue: 'Hold aa steadily for 4–5 harakat before Hamzah rather than rushing like a short vowel.',
          },
          {
            heavy: 'الضَّالِّينَ (6B)',
            light: 'قَالَ (2B)',
            heavyName: 'Madd Lazim Kalimi (6 beats)',
            lightName: 'Madd Tabi‘i (2 beats)',
            contrastCue: 'Permanent Shaddah on لّ triggers a full 6-beat hold vs. 2 beats in un-hamzated قَالَ.',
          },
        ],
        tajweedFormerMapping:
          'Mapped directly to TajweedFormer’s calibrated `madd` ratios (`short_vowel_median_frames` baseline with context-specific `2|4` and `4|6` cuts across `fixed2`, `free`, `muttasil`, and `lazim`).',
        conceptCheck: {
          unmarkedArabicPhrase: 'إذا جاء نصر الله والفتح',
          referenceLabel: 'An-Nasr 110:1 (Unmarked Script)',
          question: 'Compare the elongation required in إذا vs. جاء:',
          triggerOptions: [
            'إذا takes 2 beats (Madd Tabi‘i); جاء extends 4–5 beats (Madd Wajib Muttasil before Hamzah)',
            'Both take exactly 1 beat so rhythm matches melodic pitch',
            'إذا extends 6 beats while جاء stops at 2 beats',
          ],
          correctTriggerIdx: 0,
          mechanicsOptions: [
            'Holding the open Al-Jawf space for 4–5 beats before the glottal Hamzah in جاء prevents the vowel from collapsing or rushing.',
            'Nasal airflow through Al-Khayshum generates Madd Wajib Muttasil.',
            'Closing the lips tightly creates 4–5 beats of vowel resonance.',
          ],
          correctMechanicsIdx: 0,
          teachBackPrompt: 'Explain in one sentence why you must never stretch a short Harakah vowel just to match a Qari melody note.',
        },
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
        whyItHappens:
          'Low/rounded vowels (Fathah/Dammah) leave the tongue root open to pull Lam and Ra backward into Tafkheem, whereas high front Kasrah raises the front tongue toward the hard palate, keeping Lam and Ra clear and light (Tarqeeq).',
        anatomicalCue:
          'For heavy Lam/Ra, elevate the back of the tongue; for light Lam/Ra, keep the tongue body low and tap the front ridge gently without excessive trilling.',
        vocalZones: ['lisan', 'halq'],
        minimalPairs: [
          {
            heavy: 'اللَّهُ الصَّمَدُ',
            light: 'بِسْمِ اللَّهِ',
            heavyName: 'Heavy Lam Jalalah',
            lightName: 'Light Lam Jalalah (after Kasrah)',
            contrastCue: 'Starting with Fathah gives اللَّهُ full resonance, while preceding Kasrah مِ keeps اللَّهِ light.',
          },
          {
            heavy: 'رَبِّ',
            light: 'فِرْعَوْنَ / خَيْرٍ (وَصْلًا)',
            heavyName: 'Heavy Ra (Fathah)',
            lightName: 'Light Ra (Kasrah / ي)',
            contrastCue: 'Retract tongue root slightly on رَ; flatten tongue behind upper gums on light رِ.',
          },
        ],
        conceptCheck: {
          unmarkedArabicPhrase: 'بسم الله الرحمن الرحيم',
          referenceLabel: 'Al-Fatihah 1:1 (Unmarked Script)',
          question: 'Why is the Laam in الله light in بسم الله yet heavy in نصر الله?',
          triggerOptions: [
            'Preceding Kasrah on بِسْمِ keeps Laam light, while Fathah/Dammah pulls Laam heavy',
            'Every word starting with Alif takes light Laam',
            'Only the final letter determines Lafz al-Jalalah weight',
          ],
          correctTriggerIdx: 0,
          mechanicsOptions: [
            'Front-high Kasrah shifts the tongue forward away from the soft palate, keeping Lafz al-Jalalah crisp and light.',
            'Lowering the soft palate completely nasalizes Laam.',
            'Stopping mid-word on بسم changes the vocal fold tension.',
          ],
          correctMechanicsIdx: 0,
          teachBackPrompt: 'Explain in one sentence what determines whether Lafz al-Jalalah (الله) is pronounced heavy or light.',
        },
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
