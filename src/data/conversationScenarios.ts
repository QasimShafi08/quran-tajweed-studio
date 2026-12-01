/**
 * Offline-First Conversational Classical / Fusha Arabic Roleplay Scenarios (/conversation)
 * 6 progressive scenarios bridging Quranic roots (s-l-m, '-l-m, q-r-', dh-k-r, h-m-d)
 * into natural spoken Arabic dialogue.
 */

export type ConversationLevel = 'Foundation' | 'Structural' | 'Classical Fluency';

export interface ScaffoldChip {
  arabic: string;
  meaning: string;
  pos: string;
}

export interface ConversationVocabItem {
  id: string;
  arabic: string;
  meaning: string;
  quranRoot?: string;
  /** Compact ID in QURANIC_ROOTS_BY_COMPACT / FSRS deck if shared with Quranic vocabulary */
  fsrsCardId?: string;
}

export interface ConversationReplyOption {
  id: string;
  arabic: string;
  translit: string;
  english: string;
  scaffoldChips: ScaffoldChip[];
  nextTurnId: string | null;
  ustadhFeedback: string;
}

export interface ConversationTurn {
  id: string;
  stepLabel: string;
  speakerArabic: string;
  speakerTranslit: string;
  speakerEnglish: string;
  grammarNote: string;
  keyVocabulary: ConversationVocabItem[];
  replyOptions: ConversationReplyOption[];
}

export interface ConversationScenario {
  id: string;
  order: number;
  titleEn: string;
  titleArabic: string;
  level: ConversationLevel;
  estimatedMinutes: number;
  settingEn: string;
  partnerRole: string;
  startTurnId: string;
  turns: Record<string, ConversationTurn>;
}

/**
 * Strips diacritical tashkeel/harakat marks for the Reading Challenge mode
 * while preserving base Arabic letters and spaces intact for cursive joining.
 */
export function stripArabicHarakat(text: string): string {
  return text.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '');
}

export const CONVERSATION_SCENARIOS: ConversationScenario[] = [
  // =========================================================================
  // 1. GREETINGS & INTRODUCTIONS
  // =========================================================================
  {
    id: 'greetings_intro',
    order: 1,
    titleEn: 'Greetings & Introductions',
    titleArabic: 'التَّعَارُفُ وَالتَّحِيَّاتُ',
    level: 'Foundation',
    estimatedMinutes: 4,
    settingEn: 'Meeting a fellow student in the courtyard before Fajr study circle.',
    partnerRole: 'Tariq (Fellow Student)',
    startTurnId: 't1',
    turns: {
      t1: {
        id: 't1',
        stepLabel: 'Turn 1 of 3',
        speakerArabic: 'السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ! أَنَا طَارِقٌ. كَيْفَ حَالُكَ الْيَوْمَ؟',
        speakerTranslit: 'As-salamu alaykum wa rahmatullah! Ana Tariq. Kayfa haluka al-yawm?',
        speakerEnglish: 'Peace be upon you and the mercy of Allah! I am Tariq. How is your state today?',
        grammarNote:
          'عَلَيْكُمْ combines preposition عَلَى ("upon") + pronoun كُمْ ("you all"). حَالُكَ ("your condition") is an Idafah with attached pronoun ـكَ.',
        keyVocabulary: [
          { id: 'سلم', arabic: 'السَّلَامُ', meaning: 'Peace / Soundness', quranRoot: 'س ل م', fsrsCardId: 'سلم' },
          { id: 'رحم', arabic: 'رَحْمَةُ', meaning: 'Mercy', quranRoot: 'ر ح م', fsrsCardId: 'رحم' },
          { id: 'يوم', arabic: 'الْيَوْمَ', meaning: 'Today', quranRoot: 'ي و م', fsrsCardId: 'يوم' },
        ],
        replyOptions: [
          {
            id: 'r1_a',
            arabic: 'وَعَلَيْكُمُ السَّلَامُ! أَنَا بِخَيْرٍ وَالْحَمْدُ لِلَّهِ.',
            translit: 'Wa alaykumus-salam! Ana bi-khayrin wal-hamdulillahi.',
            english: 'And upon you be peace! I am well, and all praise belongs to Allah.',
            scaffoldChips: [
              { arabic: 'وَعَلَيْكُمُ', meaning: 'and upon you', pos: 'Prep + Pronoun' },
              { arabic: 'بِخَيْرٍ', meaning: 'with goodness / well', pos: 'Jarr Phrase' },
              { arabic: 'وَالْحَمْدُ لِلَّهِ', meaning: 'praise is for Allah', pos: 'Nominal' },
            ],
            nextTurnId: 't2',
            ustadhFeedback: 'Classic prophetic response with clean Jarr status in بِخَيْرٍ (kasratayn after بِـ).',
          },
          {
            id: 'r1_b',
            arabic: 'أَهْلًا يَا طَارِقُ! حَالِي طَيِّبٌ بِفَضْلِ اللَّهِ.',
            translit: 'Ahlan ya Tariq! Hali tayyibun bi-fadlillah.',
            english: 'Welcome, Tariq! My state is good by the grace of Allah.',
            scaffoldChips: [
              { arabic: 'يَا طَارِقُ', meaning: 'O Tariq', pos: 'Vocative' },
              { arabic: 'حَالِي', meaning: 'my state', pos: 'Idafah (1s)' },
              { arabic: 'طَيِّبٌ', meaning: 'good / pure', pos: 'Predicate (Raf‘)' },
            ],
            nextTurnId: 't2',
            ustadhFeedback: 'Notice how يَا ("O") puts a single dammah on طَارِقُ instead of tanwin.',
          },
        ],
      },
      t2: {
        id: 't2',
        stepLabel: 'Turn 2 of 3',
        speakerArabic: 'تَشَرَّفْنَا! مَا اسْمُكَ، وَمِنْ أَيْنَ جِئْتَ؟',
        speakerTranslit: 'Tasharrafna! Masmuka, wa min ayna ji’ta?',
        speakerEnglish: 'We are honored! What is your name, and from where did you come?',
        grammarNote:
          'مِنْ أَيْنَ ("from where") pairs Harf Jarr مِنْ with interrogative أَيْنَ. جِئْتَ is hollow past verb جَاءَ ("came") conjugated for "you" (ـتَ).',
        keyVocabulary: [
          { id: 'سمو', arabic: 'اسْمُكَ', meaning: 'your name', quranRoot: 'س م و', fsrsCardId: 'سمو' },
          { id: 'من', arabic: 'مِنْ', meaning: 'from', quranRoot: 'م ن', fsrsCardId: 'من' },
          { id: 'جيء', arabic: 'جِئْتَ', meaning: 'you came', quranRoot: 'ج ي أ', fsrsCardId: 'جيء' },
        ],
        replyOptions: [
          {
            id: 'r2_a',
            arabic: 'اسْمِي عَبْدُ اللَّهِ، وَأَنَا طَالِبٌ جَدِيدٌ فِي الْمَدِينَةِ.',
            translit: 'Ismi Abdullah, wa ana talibun jadidun fil-madinah.',
            english: 'My name is Abdullah, and I am a new student in the city.',
            scaffoldChips: [
              { arabic: 'اسْمِي', meaning: 'my name', pos: 'Idafah (1s)' },
              { arabic: 'طَالِبٌ جَدِيدٌ', meaning: 'new student', pos: 'Noun + Adj' },
              { arabic: 'فِي الْمَدِينَةِ', meaning: 'in the city', pos: 'Jarr Phrase' },
            ],
            nextTurnId: 't3',
            ustadhFeedback: 'Excellent noun-adjective agreement: both طَالِبٌ and جَدِيدٌ carry tanwin dammah (Raf‘).',
          },
          {
            id: 'r2_b',
            arabic: 'اسْمِي قَاسِمٌ، وَجِئْتُ لِتَعَلُّمِ اللُّغَةِ الْعَرَبِيَّةِ وَالْقُرْآنِ.',
            translit: 'Ismi Qasim, wa ji’tu li-ta‘allumil-lughatil-arabiyyah wal-Qur’an.',
            english: 'My name is Qasim, and I came to learn the Arabic language and the Quran.',
            scaffoldChips: [
              { arabic: 'جِئْتُ', meaning: 'I came', pos: 'Past Verb (1s)' },
              { arabic: 'لِتَعَلُّمِ', meaning: 'for learning', pos: 'Prep + Verbal Noun' },
              { arabic: 'اللُّغَةِ الْعَرَبِيَّةِ', meaning: 'the Arabic language', pos: 'Jarr Chain' },
            ],
            nextTurnId: 't3',
            ustadhFeedback: 'Great Form V verbal noun تَعَلُّم ("learning/studying") matching Quranic root ع-ل-م.',
          },
        ],
      },
      t3: {
        id: 't3',
        stepLabel: 'Turn 3 of 3',
        speakerArabic: 'بَارَكَ اللَّهُ فِيكَ وَفِي طَلَبِكَ! هَلْ نَذْهَبُ إِلَى الْمَسْجِدِ مَعًا؟',
        speakerTranslit: 'Barakallahu fika wa fi talabika! Hal nadhhabu ilal-masjidi ma‘an?',
        speakerEnglish: 'May Allah bless you and your seeking! Shall we go to the masjid together?',
        grammarNote:
          'بَارَكَ is Form III past tense ("blessed"), used in Arabic as a sincere supplication. نَذْهَبُ begins with نَـ meaning "we go".',
        keyVocabulary: [
          { id: 'برك', arabic: 'بَارَكَ', meaning: 'blessed', quranRoot: 'ب ر ك', fsrsCardId: 'برك' },
          { id: 'ذهب', arabic: 'نَذْهَبُ', meaning: 'we go', quranRoot: 'ذ ه ب', fsrsCardId: 'ذهب' },
          { id: 'مع', arabic: 'مَعًا', meaning: 'together', quranRoot: 'م ع', fsrsCardId: 'مع' },
        ],
        replyOptions: [
          {
            id: 'r3_a',
            arabic: 'نَعَمْ، بِكُلِّ سُرُورٍ! هَيَّا بِنَا إِلَى الصَّلَاةِ.',
            translit: 'Na‘am, bi-kulli surur! Hayya bina ilas-salah.',
            english: 'Yes, with all joy! Let us head to prayer.',
            scaffoldChips: [
              { arabic: 'بِكُلِّ سُرُورٍ', meaning: 'with all joy', pos: 'Idafah' },
              { arabic: 'هَيَّا بِنَا', meaning: 'let us go', pos: 'Idiomatic Call' },
              { arabic: 'إِلَى الصَّلَاةِ', meaning: 'to the prayer', pos: 'Jarr Phrase' },
            ],
            nextTurnId: null,
            ustadhFeedback: 'Natural, idiomatic Fusha closure! You completed Greetings & Introductions.',
          },
        ],
      },
    },
  },

  // =========================================================================
  // 2. AT THE MASJID
  // =========================================================================
  {
    id: 'at_masjid',
    order: 2,
    titleEn: 'At the Masjid',
    titleArabic: 'فِي الْمَسْجِدِ',
    level: 'Foundation',
    estimatedMinutes: 4,
    settingEn: 'Entering the masjid courtyard and coordinating prayer & Qur’an recitation.',
    partnerRole: 'Bilal (Masjid Volunteer)',
    startTurnId: 't1',
    turns: {
      t1: {
        id: 't1',
        stepLabel: 'Turn 1 of 3',
        speakerArabic: 'مَرْحَبًا بِكَ فِي بَيْتِ اللَّهِ! هَلْ تَوَضَّأْتَ لِلصَّلَاةِ أَمْ تَبْحَثُ عَنِ الْمِيضَأَةِ؟',
        speakerTranslit: 'Marhaban bika fi baytillah! Hal tawadda’ta lis-salati am tabhathu anil-mida’ah?',
        speakerEnglish: 'Welcome to the House of Allah! Did you make wudu for prayer or are you looking for the ablution area?',
        grammarNote:
          'بَيْتِ اللَّهِ is a classic Idafah ("House of Allah"). تَبْحَثُ عَنْ always pairs the verb بَحَثَ ("to search") with preposition عَنْ.',
        keyVocabulary: [
          { id: 'بيت', arabic: 'بَيْتِ', meaning: 'house', quranRoot: 'ب ي ت', fsrsCardId: 'بيت' },
          { id: 'صلو', arabic: 'الصَّلَاةِ', meaning: 'the prayer', quranRoot: 'ص ل و', fsrsCardId: 'صلو' },
        ],
        replyOptions: [
          {
            id: 'r1_a',
            arabic: 'الْحَمْدُ لِلَّهِ، تَوَضَّأْتُ فِي الْبَيْتِ قَبْلَ أَنْ آتِيَ.',
            translit: 'Al-hamdulillah, tawadda’tu fil-bayti qabla an atiya.',
            english: 'Praise be to Allah, I made wudu at home before coming.',
            scaffoldChips: [
              { arabic: 'تَوَضَّأْتُ', meaning: 'I made wudu', pos: 'Form V Past' },
              { arabic: 'فِي الْبَيْتِ', meaning: 'in the home', pos: 'Jarr Phrase' },
              { arabic: 'قَبْلَ', meaning: 'before', pos: 'Adverb' },
            ],
            nextTurnId: 't2',
            ustadhFeedback: 'Notice أَنْ makes the following present verb (آتِيَ) take a fathah (Nasb mood)!',
          },
          {
            id: 'r1_b',
            arabic: 'مِنْ فَضْلِكَ، أَيْنَ مَكَانُ الْوُضُوءِ وَأَيْنَ الْمَصَاحِفُ؟',
            translit: 'Min fadlika, ayna makanul-wudu’i wa aynal-masahif?',
            english: 'Please, where is the wudu area and where are the mushafs?',
            scaffoldChips: [
              { arabic: 'مِنْ فَضْلِكَ', meaning: 'please / from your grace', pos: 'Polite Jarr' },
              { arabic: 'مَكَانُ الْوُضُوءِ', meaning: 'place of wudu', pos: 'Idafah' },
              { arabic: 'الْمَصَاحِفُ', meaning: 'the mushafs', pos: 'Broken Plural' },
            ],
            nextTurnId: 't2',
            ustadhFeedback: 'Clean Idafah (مَكَانُ الْوُضُوءِ) and accurate broken plural الْمَصَاحِفُ (plural of مُصْحَف).',
          },
        ],
      },
      t2: {
        id: 't2',
        stepLabel: 'Turn 2 of 3',
        speakerArabic: 'تَفَضَّلْ، رَفُّ الْمَصَاحِفِ عَنْ يَمِينِكَ. كَمْ بَقِيَ عَلَى الْإِقَامَةِ؟',
        speakerTranslit: 'Tafaddal, rafful-masahifi an yaminika. Kam baqiya alal-iqamah?',
        speakerEnglish: 'Here you go, the mushaf shelf is on your right. How much time remains until the Iqamah?',
        grammarNote:
          'تَفَضَّلْ is a polite Form V imperative ("please proceed / go ahead"). كَمْ بَقِيَ asks "how much remained?".',
        keyVocabulary: [
          { id: 'يمين', arabic: 'يَمِينِكَ', meaning: 'your right side', quranRoot: 'ي م ن', fsrsCardId: 'يمن' },
          { id: 'بقي', arabic: 'بَقِيَ', meaning: 'remained', quranRoot: 'ب ق ي', fsrsCardId: 'بقي' },
        ],
        replyOptions: [
          {
            id: 'r2_a',
            arabic: 'بَقِيَتْ عَشْرُ دَقَائِقَ، فَسَأَقْرَأُ صَفْحَتَيْنِ مِنَ الْقُرْآنِ.',
            translit: 'Baqiyat ashru daqa’iq, fa-sa’aqra’u safhatayni minal-Qur’an.',
            english: 'Ten minutes remain, so I will read two pages from the Quran.',
            scaffoldChips: [
              { arabic: 'عَشْرُ دَقَائِقَ', meaning: 'ten minutes', pos: 'Number + Pl' },
              { arabic: 'فَسَأَقْرَأُ', meaning: 'so I will read', pos: 'Future Prefix سَـ' },
              { arabic: 'صَفْحَتَيْنِ', meaning: 'two pages', pos: 'Dual Nasb' },
            ],
            nextTurnId: 't3',
            ustadhFeedback: 'Superb use of the Dual Nasb ending ـَيْنِ in صَفْحَتَيْنِ as the direct object of أَقْرَأُ!',
          },
        ],
      },
      t3: {
        id: 't3',
        stepLabel: 'Turn 3 of 3',
        speakerArabic: 'مَا شَاءَ اللَّهُ! تَقَبَّلَ اللَّهُ مِنَّا وَمِنْكُمْ صَالِحَ الْأَعْمَالِ.',
        speakerTranslit: 'Ma sha’a Allah! Taqabbalallahu minna wa minkum salihal-a‘mal.',
        speakerEnglish: 'As Allah willed! May Allah accept righteous deeds from us and from you.',
        grammarNote:
          'تَقَبَّلَ (Form V, root ق-ب-ل) connects directly with Quran 2:127 رَبَّنَا تَقَبَّلْ مِنَّا ("Our Lord, accept from us").',
        keyVocabulary: [
          { id: 'قبل', arabic: 'تَقَبَّلَ', meaning: 'accepted', quranRoot: 'ق ب ل', fsrsCardId: 'قبل' },
          { id: 'صلح', arabic: 'صَالِحَ', meaning: 'righteous', quranRoot: 'ص ل ح', fsrsCardId: 'صلح' },
          { id: 'عمل', arabic: 'الْأَعْمَالِ', meaning: 'the deeds', quranRoot: 'ع م ل', fsrsCardId: 'عمل' },
        ],
        replyOptions: [
          {
            id: 'r3_a',
            arabic: 'آمِينَ يَا رَبَّ الْعَالَمِينَ! جَزَاكَ اللَّهُ خَيْرًا.',
            translit: 'Amin ya Rabbal-Alamin! Jazakallahu khayran.',
            english: 'Amen, O Lord of the Worlds! May Allah reward you with goodness.',
            scaffoldChips: [
              { arabic: 'رَبَّ الْعَالَمِينَ', meaning: 'Lord of all worlds', pos: 'Vocative Idafah' },
              { arabic: 'جَزَاكَ اللَّهُ خَيْرًا', meaning: 'may Allah reward you good', pos: 'Dua' },
            ],
            nextTurnId: null,
            ustadhFeedback: 'Notice vocative رَبَّ الْعَالَمِينَ takes Nasb fathah because it is a Mudaf after يَا!',
          },
        ],
      },
    },
  },

  // =========================================================================
  // 3. SEEKING KNOWLEDGE WITH AN USTADH
  // =========================================================================
  {
    id: 'seeking_knowledge',
    order: 3,
    titleEn: 'Seeking Knowledge with an Ustadh',
    titleArabic: 'طَلَبُ الْعِلْمِ مَعَ الأُسْتَاذِ',
    level: 'Structural',
    estimatedMinutes: 5,
    settingEn: 'Consulting your teacher after Tajweed and Arabic Sarf class.',
    partnerRole: 'Ustadh Ahmad',
    startTurnId: 't1',
    turns: {
      t1: {
        id: 't1',
        stepLabel: 'Turn 1 of 3',
        speakerArabic: 'أَهْلًا يَا بُنَيَّ! مَا الصُّعُوبَةُ الَّتِي وَاجَهْتَهَا فِي دَرْسِ الصَّرْفِ وَالتَّجْوِيدِ؟',
        speakerTranslit: 'Ahlan ya bunayya! Mas-su‘ubatu-llati wajahtaha fi darsis-sarf wat-tajwid?',
        speakerEnglish: 'Welcome, my dear student! What difficulty did you face in the Sarf and Tajweed lesson?',
        grammarNote:
          'الَّتِي ("which", feminine singular) agrees with الصُّعُوبَةُ. وَاجَهْتَهَا combines Form III verb + subject ـتَ + object ـهَا.',
        keyVocabulary: [
          { id: 'علم', arabic: 'الْعِلْمِ', meaning: 'the knowledge', quranRoot: 'ع ل م', fsrsCardId: 'علم' },
          { id: 'ذكر', arabic: 'دَرْسِ', meaning: 'lesson / study', quranRoot: 'د ر س', fsrsCardId: 'درس' },
        ],
        replyOptions: [
          {
            id: 'r1_a',
            arabic: 'يَا أُسْتَاذُ، أُرِيدُ أَنْ أُمَيِّزَ بَيْنَ الْفِعْلِ الْمَاضِي وَالْمُضَارِعِ بِسُرْعَةٍ.',
            translit: 'Ya Ustadh, uridu an umayyiza baynal-fi‘lil-madi wal-mudari‘ bi-sur‘ah.',
            english: 'Ustadh, I want to distinguish quickly between the past and present verbs.',
            scaffoldChips: [
              { arabic: 'أُرِيدُ أَنْ', meaning: 'I want to', pos: 'Form IV + Particle' },
              { arabic: 'أُمَيِّزَ', meaning: 'distinguish', pos: 'Form II Nasb' },
              { arabic: 'بَيْنَ', meaning: 'between', pos: 'Spatial Adverb' },
            ],
            nextTurnId: 't2',
            ustadhFeedback: 'Excellent Form II verb أُمَيِّزَ ("I distinguish clearly") in Nasb after أَنْ.',
          },
          {
            id: 'r1_b',
            arabic: 'عِنْدِي سُؤَالٌ عَنْ حُرُوفِ الْإِدْغَامِ وَأَوْزَانِ الْأَفْعَالِ الْمَزِيدَةِ.',
            translit: 'Indi su’alun an hurufil-idghami wa awzanil-af‘alil-mazidah.',
            english: 'I have a question about the letters of Idgham and the patterns of derived verbs.',
            scaffoldChips: [
              { arabic: 'عِنْدِي سُؤَالٌ', meaning: 'I have a question', pos: 'Locative Nominal' },
              { arabic: 'حُرُوفِ الْإِدْغَامِ', meaning: 'letters of Idgham', pos: 'Idafah' },
              { arabic: 'الْأَفْعَالِ الْمَزِيدَةِ', meaning: 'derived verbs', pos: 'Noun + Adj' },
            ],
            nextTurnId: 't2',
            ustadhFeedback: 'Notice عِنْدِي ("near/with me") stands in for "I have", followed by Raf‘ subject سُؤَالٌ.',
          },
        ],
      },
      t2: {
        id: 't2',
        stepLabel: 'Turn 2 of 3',
        speakerArabic: 'سُؤَالٌ مُفِيدٌ جِدًّا! اُنْظُرْ إِلَى جَذْرِ الْكَلِمَةِ أَوَّلًا، ثُمَّ تَأَمَّلْ سِيَاقَ الْآيَةِ.',
        speakerTranslit: 'Su’alun mufidun jiddan! Unzur ila jadhril-kalimati awwalan, thumma ta’ammal siyaqal-ayah.',
        speakerEnglish: 'A very beneficial question! Look at the root of the word first, then ponder the context of the ayah.',
        grammarNote:
          'اُنْظُرْ ("Look!") and تَأَمَّلْ ("Ponder!") are both Imperative (أَمْر) verbs ending in sukun (or lightened status).',
        keyVocabulary: [
          { id: 'نظر', arabic: 'اُنْظُرْ', meaning: 'Look! (Imperative)', quranRoot: 'ن ظ ر', fsrsCardId: 'نظر' },
          { id: 'كلم', arabic: 'الْكَلِمَةِ', meaning: 'the word', quranRoot: 'ك ل م', fsrsCardId: 'كلم' },
          { id: 'ايه', arabic: 'الْآيَةِ', meaning: 'the verse / sign', quranRoot: 'أ ي ي', fsrsCardId: 'ايه' },
        ],
        replyOptions: [
          {
            id: 'r2_a',
            arabic: 'فَهِمْتُ الْآنَ! مَعْرِفَةُ الْجَذْرِ تَفْتَحُ لِي مَعَانِيَ كَثِيرَةً.',
            translit: 'Fahimtul-an! Ma‘rifatul-jadhri taftahu li ma‘aniya kathirah.',
            english: 'I understand now! Knowing the root opens many meanings for me.',
            scaffoldChips: [
              { arabic: 'فَهِمْتُ', meaning: 'I understood', pos: 'Past Verb (1s)' },
              { arabic: 'تَفْتَحُ لِي', meaning: 'opens for me', pos: 'Present Verb' },
              { arabic: 'مَعَانِيَ كَثِيرَةً', meaning: 'many meanings', pos: 'Diptote Object' },
            ],
            nextTurnId: 't3',
            ustadhFeedback: 'Notice Arabic expresses "I understand now" using past tense فَهِمْتُ to show sudden realization.',
          },
        ],
      },
      t3: {
        id: 't3',
        stepLabel: 'Turn 3 of 3',
        speakerArabic: 'أَحْسَنْتَ! دَاوِمْ عَلَى الْمُرَاجَعَةِ كُلَّ يَوْمٍ وَلَوْ خَمْسَ عَشْرَةَ دَقِيقَةً.',
        speakerTranslit: 'Ahsanta! Dawim alal-muraja‘ati kulla yawmin wa law khamsa ashrata daqiqah.',
        speakerEnglish: 'Well done! Persevere in review every day, even for fifteen minutes.',
        grammarNote:
          'أَحْسَنْتَ (Form IV: "you excelled") + دَاوِمْ (Form III imperative: "keep consistently at").',
        keyVocabulary: [
          { id: 'حسن', arabic: 'أَحْسَنْتَ', meaning: 'you excelled', quranRoot: 'ح س ن', fsrsCardId: 'حسن' },
          { id: 'كل', arabic: 'كُلَّ يَوْمٍ', meaning: 'every day', quranRoot: 'ك ل ل', fsrsCardId: 'كل' },
        ],
        replyOptions: [
          {
            id: 'r3_a',
            arabic: 'بِإِذْنِ اللَّهِ سَأُدَاوِمُ عَلَى الدَّرْسِ وَالْحِفْظِ. شُكْرًا يَا أُسْتَاذُ!',
            translit: 'Bi-idhnillahi sa’udawimu alad-darsi wal-hifz. Shukran ya Ustadh!',
            english: 'By Allah’s permission I will stay consistent in study and memorization. Thank you, Ustadh!',
            scaffoldChips: [
              { arabic: 'بِإِذْنِ اللَّهِ', meaning: 'by Allah’s permission', pos: 'Idafah' },
              { arabic: 'سَأُدَاوِمُ', meaning: 'I will persist', pos: 'Form III Future' },
              { arabic: 'وَالْحِفْظِ', meaning: 'and memorization', pos: 'Jarr' },
            ],
            nextTurnId: null,
            ustadhFeedback: 'Precise future tense conjugation (سَأُدَاوِمُ) — clean completion of Scenario 3!',
          },
        ],
      },
    },
  },

  // =========================================================================
  // 4. VISITING MAKKAH & MADINAH
  // =========================================================================
  {
    id: 'makkah_madinah',
    order: 4,
    titleEn: 'Visiting Makkah & Madinah',
    titleArabic: 'زِيَارَةُ مَكَّةَ وَالْمَدِينَةِ',
    level: 'Structural',
    estimatedMinutes: 5,
    settingEn: 'Speaking politely near Al-Masjid al-Haram and arranging Zamzam & ziyarah.',
    partnerRole: 'Saeed (Local Resident)',
    startTurnId: 't1',
    turns: {
      t1: {
        id: 't1',
        stepLabel: 'Turn 1 of 3',
        speakerArabic: 'عُمْرَةً مَقْبُولَةً إِنْ شَاءَ اللَّهُ! هَلْ هَذِهِ أَوَّلُ زِيَارَةٍ لَكَ إِلَى مَكَّةَ الْمُكَرَّمَةِ؟',
        speakerTranslit: 'Umratan maqbulatan in sha’a Allah! Hal hadhihi awwalu ziyaratin laka ila Makkat al-Mukarramah?',
        speakerEnglish: 'May your Umrah be accepted, Allah willing! Is this your first visit to Makkah al-Mukarramah?',
        grammarNote:
          'مَكَّةَ takes fathah despite preposition إِلَى because feminine proper nouns are diptotes (مَمْنُوعٌ مِنَ الصَّرْفِ).',
        keyVocabulary: [
          { id: 'اول', arabic: 'أَوَّلُ', meaning: 'first', quranRoot: 'أ و ل', fsrsCardId: 'اول' },
          { id: 'كرم', arabic: 'الْمُكَرَّمَةِ', meaning: 'the honored', quranRoot: 'ك ر م', fsrsCardId: 'كرم' },
        ],
        replyOptions: [
          {
            id: 'r1_a',
            arabic: 'جَزَاكَ اللَّهُ خَيْرًا! نَعَمْ، هَذِهِ الزِّيَارَةُ الْأُولَى وَقَلْبِي مَسْرُورٌ جِدًّا.',
            translit: 'Jazakallahu khayran! Na‘am, hadhihiz-ziyaratul-ula wa qalbi masrurun jiddan.',
            english: 'May Allah reward you with good! Yes, this is the first visit and my heart is very joyful.',
            scaffoldChips: [
              { arabic: 'الزِّيَارَةُ الْأُولَى', meaning: 'the first visit', pos: 'Fem. Adj' },
              { arabic: 'قَلْبِي', meaning: 'my heart', pos: 'Idafah (1s)' },
              { arabic: 'مَسْرُورٌ', meaning: 'joyful / pleased', pos: 'Maf‘ul Participle' },
            ],
            nextTurnId: 't2',
            ustadhFeedback: 'Notice الْأُولَى is the feminine superlative paired cleanly with الزِّيَارَةُ.',
          },
          {
            id: 'r1_b',
            arabic: 'زُرْتُ الْمَدِينَةَ الْمُنَوَّرَةَ قَبْلَ يَوْمَيْنِ، ثُمَّ سَافَرْتُ إِلَى مَكَّةَ.',
            translit: 'Zurtul-Madinatal-Munawwarah qabla yawmayni, thumma safartu ila Makkah.',
            english: 'I visited Madinah two days ago, then traveled to Makkah.',
            scaffoldChips: [
              { arabic: 'زُرْتُ', meaning: 'I visited', pos: 'Hollow Past' },
              { arabic: 'قَبْلَ يَوْمَيْنِ', meaning: 'two days ago', pos: 'Idafah Dual Jarr' },
              { arabic: 'سَافَرْتُ', meaning: 'I traveled', pos: 'Form III Past' },
            ],
            nextTurnId: 't2',
            ustadhFeedback: 'Spot-on dual Jarr يَوْمَيْنِ after time adverb قَبْلَ!',
          },
        ],
      },
      t2: {
        id: 't2',
        stepLabel: 'Turn 2 of 3',
        speakerArabic: 'هَلْ شَرِبْتَ مِنْ مَاءِ زَمْزَمَ؟ وَأَيْنَ تَقِفُ لِلدُّعَاءِ؟',
        speakerTranslit: 'Hal sharibta min ma’i Zamzam? Wa ayna taqifu lid-du‘a’?',
        speakerEnglish: 'Have you drunk from Zamzam water? And where do you stand for supplication?',
        grammarNote:
          'تَقِفُ ("you stand") drops its first root letter و (from وَقَفَ) in the present tense — exact same pattern as يَلِدْ in Surah Al-Ikhlas!',
        keyVocabulary: [
          { id: 'ماء', arabic: 'مَاءِ', meaning: 'water', quranRoot: 'م و ه', fsrsCardId: 'ماء' },
          { id: 'دعو', arabic: 'لِلدُّعَاءِ', meaning: 'for supplication', quranRoot: 'د ع و', fsrsCardId: 'دعو' },
        ],
        replyOptions: [
          {
            id: 'r2_a',
            arabic: 'نَعَمْ، شَرِبْتُ مَاءَ زَمْزَمَ وَدَعَوْتُ اللَّهَ بِالْهِدَايَةِ وَالثَّبَاتِ.',
            translit: 'Na‘am, sharibtu ma’a Zamzam wa da‘awtullaha bil-hidayati wath-thabat.',
            english: 'Yes, I drank Zamzam water and supplicated to Allah for guidance and steadfastness.',
            scaffoldChips: [
              { arabic: 'شَرِبْتُ', meaning: 'I drank', pos: 'Form I Past' },
              { arabic: 'دَعَوْتُ اللَّهَ', meaning: 'I called upon Allah', pos: 'Past Verb + Obj' },
              { arabic: 'بِالْهِدَايَةِ', meaning: 'for guidance', pos: 'Jarr Phrase' },
            ],
            nextTurnId: null,
            ustadhFeedback: 'You restored the weak third radical و in دَعَوْتُ and paired هَدَى (root ه-د-ي) cleanly!',
          },
        ],
      },
    },
  },

  // =========================================================================
  // 5. DISCUSSING A SURAH
  // =========================================================================
  {
    id: 'discussing_surah',
    order: 5,
    titleEn: 'Discussing a Surah',
    titleArabic: 'مُدَارَسَةُ سُورَةٍ مِنَ الْقُرْآنِ',
    level: 'Classical Fluency',
    estimatedMinutes: 5,
    settingEn: 'Reflecting with a study partner on key meanings and roots in Surah Al-Asr and Al-Fatihah.',
    partnerRole: 'Yusuf (Halaqah Partner)',
    startTurnId: 't1',
    turns: {
      t1: {
        id: 't1',
        stepLabel: 'Turn 1 of 3',
        speakerArabic: 'أَيُّ سُورَةٍ تَتَدَبَّرُهَا هَذَا الْأُسْبُوعَ، وَمَا أَبْرَزُ هِدَايَاتِهَا؟',
        speakerTranslit: 'Ayyu suratin tatadabbaruha hadhal-usbu‘, wa ma abrazu hidayatiha?',
        speakerEnglish: 'Which surah are you pondering this week, and what are its most prominent teachings?',
        grammarNote:
          'تَتَدَبَّرُهَا is Form V ("actively reflect upon") + feminine pronoun ـهَا referring back to سُورَةٍ.',
        keyVocabulary: [
          { id: 'دبر', arabic: 'تَتَدَبَّرُهَا', meaning: 'you ponder it', quranRoot: 'د ب ر', fsrsCardId: 'دبر' },
          { id: 'هدي', arabic: 'هِدَايَاتِهَا', meaning: 'its guidances', quranRoot: 'ه د ي', fsrsCardId: 'هدي' },
        ],
        replyOptions: [
          {
            id: 'r1_a',
            arabic: 'أَتَدَبَّرُ سُورَةَ الْعَصْرِ؛ إِنَّهَا تَجْمَعُ أَرْبَعَةَ شُرُوطٍ لِلنَّجَاةِ.',
            translit: 'Atadabbaru Suratal-Asr; innaha tajma‘u arba‘ata shurutin lin-najah.',
            english: 'I am pondering Surah Al-Asr; indeed it gathers four conditions for salvation.',
            scaffoldChips: [
              { arabic: 'أَتَدَبَّرُ', meaning: 'I ponder', pos: 'Form V Present' },
              { arabic: 'إِنَّهَا تَجْمَعُ', meaning: 'indeed it gathers', pos: 'Inna Clause' },
              { arabic: 'لِلنَّجَاةِ', meaning: 'for salvation', pos: 'Jarr' },
            ],
            nextTurnId: 't2',
            ustadhFeedback: 'Notice how سُورَةَ takes fathah as object of أَتَدَبَّرُ and الْعَصْرِ takes kasrah in Idafah.',
          },
        ],
      },
      t2: {
        id: 't2',
        stepLabel: 'Turn 2 of 3',
        speakerArabic: 'جَمِيلٌ! مَا وَجْهُ الْمُشَارَكَةِ فِي تَوَاصَوْا بِالْحَقِّ وَتَوَاصَوْا بِالصَّبْرِ؟',
        speakerTranslit: 'Jamil! Ma wajhul-musharakati fi tawasaw bil-haqqi wa tawasaw bis-sabr?',
        speakerEnglish: 'Beautiful! What is the reciprocal nuance in "tawasaw bil-haqq wa tawasaw bis-sabr"?',
        grammarNote:
          'تَوَاصَوْا uses Form VI (تَفَاعَلَ), whose core morphological shade is mutual reciprocity: counseling ONE ANOTHER.',
        keyVocabulary: [
          { id: 'حقق', arabic: 'بِالْحَقِّ', meaning: 'to the truth', quranRoot: 'ح ق ق', fsrsCardId: 'حقق' },
          { id: 'صبر', arabic: 'بِالصَّبْرِ', meaning: 'to patience', quranRoot: 'ص ب ر', fsrsCardId: 'صبر' },
        ],
        replyOptions: [
          {
            id: 'r2_a',
            arabic: 'وَزْنُ تَفَاعَلَ يَدُلُّ عَلَى أَنَّ كُلَّ مُؤْمِنٍ يُوصِي أَخَاهُ وَيَقْبَلُ النَّصِيحَةَ مِنْهُ.',
            translit: 'Waznu tafa‘ala yadullu ala anna kulla mu’minin yusi akhahu wa yaqbalun-nasihat minhu.',
            english: 'The Form VI pattern indicates that every believer advises his brother and accepts counsel from him.',
            scaffoldChips: [
              { arabic: 'يَدُلُّ عَلَى', meaning: 'points toward', pos: 'Geminate Verb' },
              { arabic: 'أَنَّ كُلَّ', meaning: 'that every', pos: 'Inna Sister Nasb' },
              { arabic: 'يُوصِي أَخَاهُ', meaning: 'counsels his brother', pos: 'Form IV + Special Noun' },
            ],
            nextTurnId: null,
            ustadhFeedback: 'High-level classical Arabic precision: using أَخَاهُ ("his brother") with long ا in Nasb status!',
          },
        ],
      },
    },
  },

  // =========================================================================
  // 6. DAILY LIFE & FAMILY
  // =========================================================================
  {
    id: 'daily_family',
    order: 6,
    titleEn: 'Daily Life & Family',
    titleArabic: 'الْحَيَاةُ الْيَوْمِيَّةُ وَالأُسْرَةُ',
    level: 'Foundation',
    estimatedMinutes: 4,
    settingEn: 'Sharing daily household routines, meal blessings, and parents’ dua.',
    partnerRole: 'Kareem (Neighbor)',
    startTurnId: 't1',
    turns: {
      t1: {
        id: 't1',
        stepLabel: 'Turn 1 of 2',
        speakerArabic: 'كَيْفَ حَالُ وَالِدَيْكَ وَأُسْرَتِكَ؟ مَتَى تَجْتَمِعُونَ عَلَى الطَّعَامِ؟',
        speakerTranslit: 'Kayfa halu walidayka wa usratika? Mata tajtami‘una alat-ta‘am?',
        speakerEnglish: 'How are your parents and your family? When do you gather for a meal?',
        grammarNote:
          'وَالِدَيْكَ ("your two parents") is dual وَالِدَيْنِ dropping its final ن because it is Mudaf before ـكَ!',
        keyVocabulary: [
          { id: 'ولد', arabic: 'وَالِدَيْكَ', meaning: 'your two parents', quranRoot: 'و ل د', fsrsCardId: 'ولد' },
          { id: 'جمع', arabic: 'تَجْتَمِعُونَ', meaning: 'you all gather', quranRoot: 'ج م ع', fsrsCardId: 'جمع' },
        ],
        replyOptions: [
          {
            id: 'r1_a',
            arabic: 'هُمَا بِخَيْرٍ، وَنَجْتَمِعُ مَسَاءً لِلذِّكْرِ وَالطَّعَامِ وَصِلَةِ الرَّحِمِ.',
            translit: 'Huma bi-khayr, wa najtami‘u masa’an lidh-dhikri wat-ta‘ami wa silatir-rahim.',
            english: 'They are both well, and we gather in the evening for remembrance, food, and maintaining family ties.',
            scaffoldChips: [
              { arabic: 'هُمَا بِخَيْرٍ', meaning: 'they two are well', pos: 'Dual Pronoun' },
              { arabic: 'نَجْتَمِعُ', meaning: 'we gather', pos: 'Form VIII Present' },
              { arabic: 'صِلَةِ الرَّحِمِ', meaning: 'upholding kinship', pos: 'Idafah' },
            ],
            nextTurnId: 't2',
            ustadhFeedback: 'Beautiful dual pronoun هُمَا matching وَالِدَيْكَ, plus accurate Form VIII نَجْتَمِعُ!',
          },
        ],
      },
      t2: {
        id: 't2',
        stepLabel: 'Turn 2 of 2',
        speakerArabic: 'حَفِظَكُمُ اللَّهُ وَبَارَكَ فِي أَهْلِ بَيْتِكَ! أَرَاكَ غَدًا فِي الْفَجْرِ.',
        speakerTranslit: 'Hafizakumullahu wa baraka fi ahli baytika! Araka ghadan fil-Fajr.',
        speakerEnglish: 'May Allah protect you all and bless your household! I will see you tomorrow at Fajr.',
        grammarNote:
          'حَفِظَكُمُ takes a helper dammah on ـكُمُ before the silent hamzatul-wasl in اللَّهُ for smooth recitation flow.',
        keyVocabulary: [
          { id: 'حفظ', arabic: 'حَفِظَكُمُ', meaning: 'protected you all', quranRoot: 'ح ف ظ', fsrsCardId: 'حفظ' },
          { id: 'اهل', arabic: 'أَهْلِ', meaning: 'family / people of', quranRoot: 'أ ه ل', fsrsCardId: 'اهل' },
        ],
        replyOptions: [
          {
            id: 'r2_a',
            arabic: 'فِي أَمَانِ اللَّهِ! السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ.',
            translit: 'Fi amanillah! As-salamu alaykum wa rahmatullah.',
            english: 'In the protection of Allah! Peace be upon you and Allah’s mercy.',
            scaffoldChips: [
              { arabic: 'فِي أَمَانِ اللَّهِ', meaning: 'in Allah’s protection', pos: 'Idafah' },
              { arabic: 'وَرَحْمَةُ اللَّهِ', meaning: 'and mercy of Allah', pos: 'Closing Dua' },
            ],
            nextTurnId: null,
            ustadhFeedback: 'Warm, classical farewell anchored in Quranic roots أ-م-ن and ر-ح-م!',
          },
        ],
      },
    },
  },
];
