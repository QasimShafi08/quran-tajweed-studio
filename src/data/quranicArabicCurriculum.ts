// ============================================================================
// data/quranicArabicCurriculum.ts — Core 80% Quranic Arabic 6-Module Curriculum
// ============================================================================

export interface ArabicGrammarPatternRow {
  arabic: string;
  transliteration: string;
  functionLabel: string;
  quranExample: string;
  translation: string;
  surah: number;
  ayah: number;
}

export interface ArabicRecallQuestion {
  id: string;
  prompt: string;
  arabicCue?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface QuranicArabicModule {
  id: string;
  number: number;
  title: string;
  arabicTitle: string;
  frequencyImpact: string;
  coreIntuition: string;
  patterns: ArabicGrammarPatternRow[];
  recallDrill: ArabicRecallQuestion[];
}

export const QURANIC_ARABIC_CURRICULUM: QuranicArabicModule[] = [
  {
    id: 'arabic-01-prefixes-pronouns',
    number: 1,
    title: 'Attached Prefixes & Pronouns',
    arabicTitle: 'السوابق والضمائر المتصلة',
    frequencyImpact: 'Unlocks ~32% of Quranic word boundaries',
    coreIntuition:
      'Arabic attaches short conjunctions, prepositions, and pronouns directly onto nouns and verbs as single words. Learning 7 one-to-two letter clitics lets you peel long phrases down to their 3-letter root immediately.',
    patterns: [
      {
        arabic: 'وَ / فَ',
        transliteration: 'wa- / fa-',
        functionLabel: 'Conjunction prefixes (and / then, so)',
        quranExample: 'وَبِالْآخِرَةِ',
        translation: 'and in the Hereafter',
        surah: 2,
        ayah: 4,
      },
      {
        arabic: 'بِـ / لِـ',
        transliteration: 'bi- / li-',
        functionLabel: 'Preposition prefixes (with, in / for, to)',
        quranExample: 'بِسْمِ اللَّهِ · لِلَّهِ',
        translation: 'In the name of Allah · to Allah',
        surah: 1,
        ayah: 1,
      },
      {
        arabic: 'ـهُ / ـهَا',
        transliteration: '-hu / -ha',
        functionLabel: '3rd person singular attached (his, him / her, its)',
        quranExample: 'أَنْزَلْنَاهُ · بَيْنَهُ',
        translation: 'We sent it down · his sight/hands',
        surah: 97,
        ayah: 1,
      },
      {
        arabic: 'ـهُمْ / ـنَا / ـكُمْ',
        transliteration: '-hum / -na / -kum',
        functionLabel: 'Plural attached pronouns (them / us / you all)',
        quranExample: 'اهْدِنَا · عَلَيْهِمْ · رَبُّكُمْ',
        translation: 'Guide us · upon them · your Lord',
        surah: 1,
        ayah: 6,
      },
    ],
    recallDrill: [
      {
        id: 'm1-q1',
        prompt: 'Segment the clitics in رَزَقْنَاهُمْ to identify who gave and who received:',
        arabicCue: 'رَزَقْنَاهُمْ',
        options: [
          'They provided us',
          'We (نَا) provided them (هُمْ)',
          'He provided you all (كُمْ)',
          'We provided him (هُ)',
        ],
        correctIndex: 1,
        explanation:
          'رَزَقَ (provided) + نَا (We, subject suffix) + هُمْ (them, object suffix) = "We provided them".',
      },
      {
        id: 'm1-q2',
        prompt: 'Which attached prefix expresses an immediate consequence ("then / so")?',
        arabicCue: 'فَـ vs وَ',
        options: ['بِـ (bi-)', 'لِـ (li-)', 'فَـ (fa-)', 'كَـ (ka-)'],
        correctIndex: 2,
        explanation: 'فَـ connects clauses with immediate sequence ("then / therefore"), unlike وَ ("and").',
      },
      {
        id: 'm1-q3',
        prompt: 'In بِسْمِ اللَّهِ, what is the exact role of بِـ before اسْمِ?',
        arabicCue: 'بِسْمِ',
        options: [
          'Past tense marker',
          'Preposition meaning "in / with / by" triggering Genitive (-i)',
          'Plural pronoun suffix',
          'Definite article',
        ],
        correctIndex: 1,
        explanation: 'بِـ is an inseparable preposition ("in/by") that places ٱسْمِ into the genitive case.',
      },
    ],
  },
  {
    id: 'arabic-02-particles-negations',
    number: 2,
    title: 'Prepositions, Negations & Relative Pronouns',
    arabicTitle: 'حروف الجر والنفي والأسماء الموصولة',
    frequencyImpact: 'High-frequency structural glue (~22% of all tokens)',
    coreIntuition:
      'Nearly every sentence in a Juz contains standalone prepositions (فِي، مِنْ، عَلَىٰ، إِلَىٰ), relative pronouns (الَّذِي / الَّذِينَ), and nuanced negation particles (لَا vs مَا vs لَمْ vs لَنْ). Mastering tense-bound negation avoids misreading promises and warnings.',
    patterns: [
      {
        arabic: 'فِي / مِنْ / عَلَىٰ / إِلَىٰ',
        transliteration: 'fi / min / ala / ila',
        functionLabel: 'in / from / upon / toward (each puts following noun in Genitive)',
        quranExample: 'عَلَىٰ هُدًى مِنْ رَبِّهِمْ',
        translation: 'upon guidance from their Lord',
        surah: 2,
        ayah: 5,
      },
      {
        arabic: 'الَّذِي / الَّذِينَ',
        transliteration: 'alladhi / alladhina',
        functionLabel: 'Relative pronoun (the one who / those who)',
        quranExample: 'الَّذِينَ يُؤْمِنُونَ بِالْغَيْبِ',
        translation: 'those who believe in the Unseen',
        surah: 2,
        ayah: 3,
      },
      {
        arabic: 'لَمْ + مضارع',
        transliteration: 'lam + imperfect',
        functionLabel: 'Past-time negation ("did not") with Jussive ending (Sukoon)',
        quranExample: 'لَمْ يَلِدْ وَلَمْ يُولَدْ',
        translation: 'He neither begot nor was He begotten',
        surah: 112,
        ayah: 3,
      },
      {
        arabic: 'لَنْ vs لَا',
        transliteration: 'lan vs la',
        functionLabel: 'لَنْ = emphatic future negation ("never will"); لَا = general "no/do not"',
        quranExample: 'لَا رَيْبَ فِيهِ',
        translation: 'no doubt within it',
        surah: 2,
        ayah: 2,
      },
    ],
    recallDrill: [
      {
        id: 'm2-q1',
        prompt: 'Why does لَمْ يَلِدْ mean "He did NOT beget" (past) despite using the imperfect prefix يَـ?',
        arabicCue: 'لَمْ يَلِدْ',
        options: [
          'Because لَمْ shifts an imperfect verb into the negated past (Jussive)',
          'Because يَلِدْ is a noun',
          'Because لَمْ means "always in the future"',
          'Because it ends in Kasrah',
        ],
        correctIndex: 0,
        explanation:
          'لَمْ places an imperfect verb into Majzum (Jussive) state and reverses its time reference to negated past ("did not").',
      },
      {
        id: 'm2-q2',
        prompt: 'What does الَّذِينَ regularly introduce across Makki and Madani passages?',
        arabicCue: 'صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ',
        options: [
          'A plural masculine relative clause ("those who...")',
          'A singular feminine command',
          'An oath particle',
          'A dual number ending',
        ],
        correctIndex: 0,
        explanation: 'الَّذِينَ means "those who" (plural), contrasting with singular الَّذِي ("he who").',
      },
      {
        id: 'm2-q3',
        prompt: 'Which particle carries emphatic future negation ("will NEVER")?',
        arabicCue: 'لَنْ تَنَالُوا',
        options: ['مَا', 'لَمْ', 'لَنْ', 'عَنْ'],
        correctIndex: 2,
        explanation: 'لَنْ triggers Mansub (Fathah) mood and denotes firm future negation ("will never").',
      },
    ],
  },
  {
    id: 'arabic-03-triliteral-roots',
    number: 3,
    title: 'How 3-Letter Arabic Roots Work',
    arabicTitle: 'جذور الكلمات الثلاثية (ف ع ل)',
    frequencyImpact: 'One root unlocks 10–25 related Quranic words',
    coreIntuition:
      'Almost every Quranic verb and noun grows from a 3-consonant seed called a Root (جذر). Recognizing that ك-ت-ب encodes "writing/prescribing", ع-ل-م encodes "knowing", and ر-ح-م encodes "mercy" connects dozens of ayahs instantly.',
    patterns: [
      {
        arabic: 'ر ح م',
        transliteration: 'r - h - m',
        functionLabel: 'Mercy, tender nourishment & kinship womb (339×)',
        quranExample: 'الرَّحْمَٰنِ الرَّحِيمِ · رَحْمَتِي',
        translation: 'Entirely Merciful, Especially Merciful · My mercy',
        surah: 1,
        ayah: 1,
      },
      {
        arabic: 'ع ل م',
        transliteration: 'a - l - m',
        functionLabel: 'Knowledge, sign, teaching, worlds (854×)',
        quranExample: 'يَعْلَمُونَ · عَلَّمَ · الْعَلِيمُ · الْعَالَمِينَ',
        translation: 'they know · taught · All-Knowing · the worlds',
        surah: 1,
        ayah: 2,
      },
      {
        arabic: 'ك ت ب',
        transliteration: 'k - t - b',
        functionLabel: 'Write, prescribe obligation, Scripture (319×)',
        quranExample: 'الْكِتَابُ · كُتِبَ عَلَيْكُمُ · كَاتِبٌ',
        translation: 'the Book · prescribed upon you · scribe',
        surah: 2,
        ayah: 183,
      },
      {
        arabic: 'ق و ل / أ م ن',
        transliteration: 'q-w-l (1,722×) / a-m-n (879×)',
        functionLabel: 'Hollow & Hamzated roots: say (قَالَ) · safety/faith (آمَنَ)',
        quranExample: 'قُلْ · يَقُولُونَ · آمَنُوا · الْمُؤْمِنِينَ',
        translation: 'Say · they say · believed · the believers',
        surah: 2,
        ayah: 8,
      },
    ],
    recallDrill: [
      {
        id: 'm3-q1',
        prompt: 'Which shared 3-letter root connects الْعَالَمِينَ (worlds), عَلَّمَ (taught), and الْعَلِيمُ (All-Knowing)?',
        arabicCue: 'الْعَلِيمُ / الْعَالَمِينَ',
        options: ['ع م ل (work)', 'ع ل م (know/mark)', 'ع ل و (high)', 'س ل م (peace)'],
        correctIndex: 1,
        explanation: 'All derive from ع ل م — worlds are "markers/signs" by which the Creator is known.',
      },
      {
        id: 'm3-q2',
        prompt: 'Identify the root and meaning behind مَكْتُوبٌ (written) and كُتِبَ (was prescribed):',
        arabicCue: 'كُتِبَ عَلَيْكُمُ الصِّيَامُ',
        options: ['ك س ب (earn)', 'ك ب ر (great)', 'ك ت ب (write/decree)', 'ك ذ ب (deny)'],
        correctIndex: 2,
        explanation: 'ك ت ب forms الْكِتَاب (Scripture), كُتِبَ (prescribed), and كَاتِب (writer).',
      },
      {
        id: 'm3-q3',
        prompt: 'In قُلْ ("Say!") and يَقُولُونَ ("they say"), what happened to the middle root letter و of ق و ل?',
        arabicCue: 'ق و ل → قُلْ',
        options: [
          'Weak middle root letter و compresses to a short vowel when unvocalized (Jussive/Imperative)',
          'The root only has two letters',
          'ق was added as a preposition',
          'ل was dropped completely',
        ],
        correctIndex: 0,
        explanation: 'Hollow roots (أجوف) with middle و/ي shorten to قُلْ in imperative/jussive forms.',
      },
    ],
  },
  {
    id: 'arabic-04-noun-patterns',
    number: 4,
    title: 'Noun Patterns: Doer, Object & Intensive Attributes',
    arabicTitle: 'المشتقات: اسم الفاعل والمفعول وصيغ المبالغة',
    frequencyImpact: 'Decodes Divine Names & character archetypes instantaneously',
    coreIntuition:
      'Arabic shapes a single 3-letter root into predictable rhythmic templates (أوزان): add an Alif after consonant 1 (فَاعِل) to name the Doer; wrap with مَـ...ـو (مَفْعُول) to name the Receiver/Object; use فَعِيل or فَعْلَان for deep, enduring qualities.',
    patterns: [
      {
        arabic: 'فَاعِل (Doer)',
        transliteration: 'Fa-il',
        functionLabel: 'Active Participle (the one performing the action)',
        quranExample: 'مَالِكِ · صَادِقِينَ · الضَّالِّينَ',
        translation: 'Owner/Sovereign · truthful ones · those astray',
        surah: 1,
        ayah: 4,
      },
      {
        arabic: 'مَفْعُول (Object)',
        transliteration: 'Maf-ul',
        functionLabel: 'Passive Participle (the one receiving the action)',
        quranExample: 'الْمَغْضُوبِ · مَشْهُودٌ · مَسْكُوبٍ',
        translation: 'those angered upon · witnessed · poured forth',
        surah: 1,
        ayah: 7,
      },
      {
        arabic: 'فَعْلَان vs فَعِيل',
        transliteration: "Fa'lan vs Fa'il",
        functionLabel: 'Overwhelming immediacy (رَحْمَٰن) vs permanent ongoing trait (رَحِيم)',
        quranExample: 'الرَّحْمَٰنِ الرَّحِيمِ · الْعَزِيزُ الْحَكِيمُ',
        translation: 'All-Merciful, Especially Merciful · Almighty, Wise',
        surah: 1,
        ayah: 1,
      },
      {
        arabic: 'فَعَّال (Hyper-Intensive)',
        transliteration: "Fa''al",
        functionLabel: 'Continuous / habitual doer with Shaddah on middle root letter',
        quranExample: 'التَّوَّابُ · الْوَهَّابُ · فَعَّالٌ لِمَا يُرِيدُ',
        translation: 'Ever-Accepter of Repentance · Bestower',
        surah: 2,
        ayah: 37,
      },
    ],
    recallDrill: [
      {
        id: 'm4-q1',
        prompt: 'Compare الْمَغْضُوبِ (Al-Fatihah 1:7) with مَالِكِ (Al-Fatihah 1:4): which is Doer vs Object?',
        arabicCue: 'مَالِكِ vs الْمَغْضُوبِ',
        options: [
          'مَالِكِ is Doer (فَاعِل); الْمَغْضُوبِ is Object/Recipient (مَفْعُول)',
          'Both are past-tense verbs',
          'الْمَغْضُوبِ is the Doer and مَالِكِ is Passive',
          'Both are prepositions',
        ],
        correctIndex: 0,
        explanation:
          'فَاعِل (مَالِك) marks the active possessor; مَفْعُول (مَغْضُوب) marks the recipient upon whom anger fell.',
      },
      {
        id: 'm4-q2',
        prompt: 'In رَبِّ الْعَالَمِينَ الرَّحْمَٰنِ الرَّحِيمِ, how do رَحْمَٰن (فَعْلَان) and رَحِيم (فَعِيل) complement each other?',
        arabicCue: 'الرَّحْمَٰنِ الرَّحِيمِ',
        options: [
          'فَعْلَان conveys vast overflowing mercy; فَعِيل conveys enduring, constant mercy',
          'They are opposite meanings',
          'One is a verb and one is a preposition',
          'فَعِيل is strictly plural',
        ],
        correctIndex: 0,
        explanation:
          'Classical Arabic distinguishes فَعْلَان (vast intensity covering all creation) from فَعِيل (continuous, abiding attribute).',
      },
      {
        id: 'm4-q3',
        prompt: 'Spot the pattern of الْغَفَّار (Ever-Forgiving) and التَّوَّاب (Ever-Relenting):',
        arabicCue: 'التَّوَّابُ',
        options: ['فَاعِل (Active)', 'فَعَّال (Intensive/Habitual)', 'أَفْعَل (Comparative)', 'فِعْل (Simple Noun)'],
        correctIndex: 1,
        explanation: 'Doubling the middle root letter with Alif (فَعَّال) conveys ceaseless, repeated abundance.',
      },
    ],
  },
  {
    id: 'arabic-05-verb-forms',
    number: 5,
    title: 'Arabic Verb Forms (Forms I–X) & Tense Markers',
    arabicTitle: 'أوزان الأفعال المزيدة وعلامات الزمن',
    frequencyImpact: 'Reveals causation, mutual action, and seeking (~25% of tokens)',
    coreIntuition:
      'Instead of memorizing separate unrelated words, Arabic expands one 3-letter root through 10 standard verb patterns (أوزان) and marks present/imperfect tense with the four "أ ن ي ت" prefixes (أَنَا→أَ, نَحْنُ→نَ, هُوَ→يَ, أَنْتَ/هِيَ→تَ).',
    patterns: [
      {
        arabic: 'Form IV · أَفْعَلَ / يُفْعِلُ',
        transliteration: 'Af-ala / Yuf-ilu',
        functionLabel: 'Causative ("cause to happen" / bestow upon)',
        quranExample: 'أَنْعَمْتَ · أَنْزَلْنَا · يُقِيمُونَ',
        translation: 'You bestowed favor · We sent down · they establish',
        surah: 1,
        ayah: 7,
      },
      {
        arabic: 'Form II · فَعَّلَ / يُفَعِّلُ',
        transliteration: "Fa''ala / Yufa''ilu",
        functionLabel: 'Intensive, repeated, or gradual action (Shaddah on middle letter)',
        quranExample: 'عَلَّمَ · نَزَّلَ · بَشِّرْ',
        translation: 'taught thoroughly · sent down gradually · give glad tidings',
        surah: 55,
        ayah: 2,
      },
      {
        arabic: 'Form VIII · اِفْتَعَلَ',
        transliteration: 'Ifta-ala (ت after 1st root)',
        functionLabel: 'Reflexive / taking for oneself (with inserted ت)',
        quranExample: 'اِتَّقُوا · اِهْتَدَىٰ · اِسْتَبَقَا',
        translation: 'be mindful (protect selves) · took guidance',
        surah: 2,
        ayah: 189,
      },
      {
        arabic: 'Form X · اِسْتَفْعَلَ',
        transliteration: 'Istaf-ala (س ت prefix)',
        functionLabel: 'Seeking or asking for the root action',
        quranExample: 'نَسْتَعِينُ · اِسْتَغْفِرُوا · الْمُسْتَقِيمَ',
        translation: 'we seek help · seek forgiveness · seeking uprightness',
        surah: 1,
        ayah: 5,
      },
    ],
    recallDrill: [
      {
        id: 'm5-q1',
        prompt: 'Notice سْتَـ in نَسْتَعِينُ (Al-Fatihah 1:5). Which Verb Form does this signal, and what nuance does it add?',
        arabicCue: 'نَسْتَعِينُ',
        options: [
          'Form X (اِسْتَفْعَلَ) — seeking or asking for help (ع-و-ن)',
          'Form II — hitting repeatedly',
          'Form I — past passive',
          'Form III — mutual battle',
        ],
        correctIndex: 0,
        explanation: 'The ستـ marker in Form X systematically conveys "seeking/asking for" the root meaning.',
      },
      {
        id: 'm5-q2',
        prompt: 'What shift in meaning turns نَزَلَ ("descended") into أَنْزَلَ (Form IV) and نَزَّلَ (Form II)?',
        arabicCue: 'نَزَّلَ vs أَنْزَلَ',
        options: [
          'أَنْزَلَ = sent down (causative whole); نَزَّلَ = sent down gradually in stages',
          'Both mean "stopped descending"',
          'أَنْزَلَ is plural; نَزَّلَ is feminine',
          'They come from different roots',
        ],
        correctIndex: 0,
        explanation:
          'Classical tafsir highlights Form IV أَنْزَلَ (bestowed whole, e.g., Laylatul-Qadr) vs Form II نَزَّلَ (gradual installment over 23 years).',
      },
      {
        id: 'm5-q3',
        prompt: 'In يَعْلَمُونَ vs تَعْلَمُونَ vs نَعْبُدُ, what do the prefixes يَـ, تَـ, and نَـ indicate?',
        arabicCue: 'أ ن ي ت',
        options: [
          'They indicate tense (Imperfect) & person: يَـ = they/he, تَـ = you/she, نَـ = we',
          'They mark past tense only',
          'They mark Genitive nouns',
          'They are Tajweed pause marks',
        ],
        correctIndex: 0,
        explanation: 'أَنَيْتَ prefixes drive every Imperfect verb: أَ (I), نَ (We), يَ (He/They), تَ (You/She).',
      },
    ],
  },
  {
    id: 'arabic-06-irab-waqf',
    number: 6,
    title: "Case Endings (I'rab) & How Grammar Guides Waqf",
    arabicTitle: 'الإعراب وعلاقته بالوقف والابتداء',
    frequencyImpact: 'Prevents breaking sentence meaning during breath pauses',
    coreIntuition:
      'The final vowel on Arabic nouns tells you who acted (Dammah ُ / ـٌ = Subject), who received (Fathah َ / ـًا = Object), or possession/preposition (Kasrah ِ / ـٍ = Genitive). Understanding I‘rab shows WHY stopping mid-construct breaks meaning and where Waqf/Ibtida belongs.',
    patterns: [
      {
        arabic: 'رَفْع (ـُ / ـٌ)',
        transliteration: "Raf' (Dammah)",
        functionLabel: 'Nominative Subject / Doer / Predicate ("who acts")',
        quranExample: 'الْحَمْدُ لِلَّهِ · الرَّسُولُ',
        translation: 'All Praise (subject) belongs to Allah',
        surah: 1,
        ayah: 2,
      },
      {
        arabic: 'نَصْب (ـَ / ـًا)',
        transliteration: 'Nasb (Fathah)',
        functionLabel: 'Accusative Direct Object / Adverbial State (keep 2-beat Madd Iwad at stop on ـًا)',
        quranExample: 'اهْدِنَا الصِّرَاطَ · قَوْلًا ثَقِيلًا',
        translation: 'Guide us [to] the Path (object) · heavy word',
        surah: 1,
        ayah: 6,
      },
      {
        arabic: 'جَرّ (ـِ / ـٍ)',
        transliteration: 'Jarr (Kasrah)',
        functionLabel: 'Genitive after Preposition or Possession (Idafah — never split construct pair at Waqf!)',
        quranExample: 'بِسْمِ اللَّهِ · مَالِكِ يَوْمِ الدِّينِ',
        translation: 'in [the] name [of] Allah · Master [of] Day [of] Judgment',
        surah: 1,
        ayah: 4,
      },
      {
        arabic: 'الوقف على المضاف والمضاف إليه',
        transliteration: 'Waqf & Idafah Boundary',
        functionLabel: 'Never pause on مَالِكِ (Nominative/Genitive construct head) before يَوْمِ الدِّينِ!',
        quranExample: 'صِرَاطَ الَّذِينَ ...',
        translation: 'Keep construct owner + owned connected in one breath',
        surah: 1,
        ayah: 7,
      },
    ],
    recallDrill: [
      {
        id: 'm6-q1',
        prompt: 'Why is halting (Waqf) on بِسْمِ before اللَّهِ grammatical error in Ibtida?',
        arabicCue: 'بِسْمِ ← اللَّهِ',
        options: [
          'They form a tight Genitive Idafah chain ("in the name OF Allah"); splitting breaks the phrase',
          'Because بِسْمِ is a plural verb',
          'Because اللَّهِ is Accusative',
          'Waqf only applies to Madd letters',
        ],
        correctIndex: 0,
        explanation:
          'Construct chains (مضاف + مضاف إليه) act as one semantic unit; always connect بِسْمِ with اللَّهِ (or rewind to restart together if out of breath).',
      },
      {
        id: 'm6-q2',
        prompt: 'In اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ, why does الصِّرَاطَ end with Fathah (ـَ)?',
        arabicCue: 'الصِّرَاطَ',
        options: [
          'It is Mansub (Accusative) — the direct object being asked for',
          'It is Majrur after a preposition',
          'It is Jussive because of لَمْ',
          'It is plural feminine',
        ],
        correctIndex: 0,
        explanation: 'الصِّرَاطَ receives the action of اهْدِنَا ("Guide us TO the path"), so it takes Fathah.',
      },
      {
        id: 'm6-q3',
        prompt: 'When stopping at a verse ending in Fathatayn like قَوْلًا ثَقِيلًا, how does Hafs Tilawah handle Tanween Nasb?',
        arabicCue: 'ثَقِيلًا ۝',
        options: [
          'Drop the Nun sound and sustain the Alif for 2 beats (Madd al-Iwad)',
          'Double the Nun nasal sound for 4 beats',
          'Pronounce a short Kasrah instead',
          'Omit the final letter completely',
        ],
        correctIndex: 0,
        explanation: 'At Waqf on Fathatayn (ـًا), Tanween converts into a 2-beat Madd al-Iwad (ثَقِيلَا).',
      },
    ],
  },
];

// ============================================================================
// 3-Stage Curriculum Architecture + Muslim R/N/J Drill + Verb Form Decoder
// ============================================================================

export interface ArabicStageMeta {
  stage: 1 | 2 | 3;
  title: string;
  subtitle: string;
  coverageGoal: string;
  moduleIds: string[];
  recommendedTier: 1 | 2 | 3;
}

export const ARABIC_THREE_STAGES: ArabicStageMeta[] = [
  {
    stage: 1,
    title: 'Stage 1 · The 50% Functional Glue',
    subtitle: 'Attached clitics, pronouns, Harf Jarr prepositions, Inna/Kana sisters & particles',
    coverageGoal: '~50% of Quranic word occurrences',
    moduleIds: ['arabic-01-prefixes-pronouns', 'arabic-05-particles-relatives'],
    recommendedTier: 1,
  },
  {
    stage: 2,
    title: 'Stage 2 · Conceptual Nahw & Sarf Lab',
    subtitle: 'Combination-first Muslim Status/Number/Gender (R/N/J) + Verb Form I–X decoder',
    coverageGoal: 'Unlocks grammatical role & word family patterns (~80%)',
    moduleIds: [
      'arabic-02-root-patterns',
      'arabic-03-verb-forms',
      'arabic-04-verb-tenses',
      'arabic-06-irab-waqf-syntax',
    ],
    recommendedTier: 2,
  },
  {
    stage: 3,
    title: 'Stage 3 · High-Volume FSRS Trainer',
    subtitle: 'Spaced-repetition deck across ~1,100 tiered particles, 300 roots & 700 lemmas',
    coverageGoal: '85%+ active Quran comprehension',
    moduleIds: [],
    recommendedTier: 3,
  },
];

export type RnjStatus = 'Raf' | 'Nasb' | 'Jarr' | 'Nasb / Jarr';
export type RnjNumber = 'Singular' | 'Dual' | 'Plural';
export type RnjGender = 'Masculine' | 'Feminine';

export interface RnjClassification {
  status: RnjStatus;
  number: RnjNumber;
  gender: RnjGender;
  ruleKind: 'ending-combination' | 'ending-sound';
  endingCue: string;
}

export interface RnjDrillItem {
  id: string;
  arabic: string;
  transliteration: string;
  meaning: string;
  surah: number;
  ayah: number;
  expected: RnjClassification;
  hint: string;
}

/**
 * Classifies Arabic noun endings using the strict "Combination-First" principle:
 * always inspect two-letter Ending Combinations (ـانِ / ـيْنِ / ـونَ / ـينَ / ـاتٌ / ـاتٍ)
 * BEFORE inspecting single short-vowel Ending Sounds (ـٌ / ـً / ـٍ / ـُ / ـَ / ـِ).
 */
export function classifyMuslimRnjEnding(word: string): RnjClassification {
  const clean = word
    .replace(/[\u0610-\u061A\u06D6-\u06ED\u0640]/g, '')
    .trim();

  // 1. Check Ending Combinations FIRST (Dual, Sound Masc Plural, Sound Fem Plural)
  // Sound Feminine Plural: ـاتٌ / ـاتُ (Raf Plural Fem) vs ـاتٍ / ـاتِ (Nasb/Jarr Plural Fem)
  if (/ات[ٌُ]$/.test(clean)) {
    return {
      status: 'Raf',
      number: 'Plural',
      gender: 'Feminine',
      ruleKind: 'ending-combination',
      endingCue: 'ـاتٌ / ـاتُ (Muslimātun)',
    };
  }
  if (/ات[ٍِ]$/.test(clean)) {
    return {
      status: 'Nasb / Jarr',
      number: 'Plural',
      gender: 'Feminine',
      ruleKind: 'ending-combination',
      endingCue: 'ـاتٍ / ـاتِ (Muslimātin)',
    };
  }

  // Dual Feminine or Masculine: ـَانِ / انِ (Raf Dual) vs ـَيْنِ / ينِ after fatha/sukun (Nasb/Jarr Dual)
  if (/تانِ$|انِ$|تَا$|ان$/.test(clean) && /ا[\u064E-\u0652]*ن[ِ]?$/.test(clean)) {
    return {
      status: 'Raf',
      number: 'Dual',
      gender: /تان[ِ]?$/.test(clean) ? 'Feminine' : 'Masculine',
      ruleKind: 'ending-combination',
      endingCue: 'ـَانِ (āni dual combination)',
    };
  }
  if (/تَيْنِ$|َيْنِ$|يْنِ$/.test(clean)) {
    return {
      status: 'Nasb / Jarr',
      number: 'Dual',
      gender: /تَيْنِ$/.test(clean) ? 'Feminine' : 'Masculine',
      ruleKind: 'ending-combination',
      endingCue: 'ـَيْنِ (ayni dual combination)',
    };
  }

  // Sound Masculine Plural: ـُونَ / ونَ (Raf Plural Masc) vs ـِينَ / ينَ (Nasb/Jarr Plural Masc)
  if (/ُونَ$|ونَ$/.test(clean)) {
    return {
      status: 'Raf',
      number: 'Plural',
      gender: 'Masculine',
      ruleKind: 'ending-combination',
      endingCue: 'ـُونَ (ūna masc. plural combination)',
    };
  }
  if (/ِينَ$|ينَ$/.test(clean)) {
    return {
      status: 'Nasb / Jarr',
      number: 'Plural',
      gender: 'Masculine',
      ruleKind: 'ending-combination',
      endingCue: 'ـِينَ (īna masc. plural combination)',
    };
  }

  // 2. Fallback to Ending Sounds (Singular / Broken Plural)
  const hasTaMarbuta = /ة[\u064B-\u0652]*$/.test(clean);
  const gender: RnjGender = hasTaMarbuta ? 'Feminine' : 'Masculine';

  if (/[ً]$|ًا$|َةً$/.test(clean) || /َ$/.test(clean)) {
    return {
      status: 'Nasb',
      number: 'Singular',
      gender,
      ruleKind: 'ending-sound',
      endingCue: 'ـًا / ـَ ("-a / -an" Nasb sound)',
    };
  }
  if (/[ٍِ]$/.test(clean)) {
    return {
      status: 'Jarr',
      number: 'Singular',
      gender,
      ruleKind: 'ending-sound',
      endingCue: 'ـٍ / ـِ ("-i / -in" Jarr sound)',
    };
  }

  return {
    status: 'Raf',
    number: 'Singular',
    gender,
    ruleKind: 'ending-sound',
    endingCue: 'ـٌ / ـُ ("-u / -un" Raf sound)',
  };
}

export const RNJ_CHART_DRILL_ITEMS: RnjDrillItem[] = [
  {
    id: 'rnj-muminun',
    arabic: 'الْمُؤْمِنُونَ',
    transliteration: 'al-muʾminūna',
    meaning: 'the believers (Subject)',
    surah: 23,
    ayah: 1,
    expected: classifyMuslimRnjEnding('الْمُؤْمِنُونَ'),
    hint: 'Step 1: Spot the ـُونَ ending combination BEFORE checking final vowels -> Raf · Plural · Masculine.',
  },
  {
    id: 'rnj-kafirin',
    arabic: 'الْكَافِرِينَ',
    transliteration: 'al-kāfirīna',
    meaning: 'the disbelievers (Object / Possessed)',
    surah: 2,
    ayah: 19,
    expected: classifyMuslimRnjEnding('الْكَافِرِينَ'),
    hint: 'Step 1: Ending combination is ـِينَ (īna) -> Nasb / Jarr · Plural · Masculine.',
  },
  {
    id: 'rnj-rajulan',
    arabic: 'رَجُلَانِ',
    transliteration: 'rajulāni',
    meaning: 'two men',
    surah: 5,
    ayah: 23,
    expected: classifyMuslimRnjEnding('رَجُلَانِ'),
    hint: 'Do NOT be fooled by the final Kasrah! Check the two-letter ـَانِ combination first -> Raf · Dual · Masculine.',
  },
  {
    id: 'rnj-jannatayn',
    arabic: 'جَنَّتَيْنِ',
    transliteration: 'jannatayni',
    meaning: 'two gardens',
    surah: 18,
    ayah: 32,
    expected: classifyMuslimRnjEnding('جَنَّتَيْنِ'),
    hint: 'Ending combination تَيْنِ (-tayni) -> Nasb / Jarr · Dual · Feminine.',
  },
  {
    id: 'rnj-salihat-jarr',
    arabic: 'الصَّالِحَاتِ',
    transliteration: 'aṣ-ṣāliḥāti',
    meaning: 'righteous deeds',
    surah: 2,
    ayah: 25,
    expected: classifyMuslimRnjEnding('الصَّالِحَاتِ'),
    hint: 'Ending combination ـَاتِ (-āti) shares Nasb & Jarr for Sound Feminine Plurals.',
  },
  {
    id: 'rnj-rasulan',
    arabic: 'رَسُولًا',
    transliteration: 'rasūlan',
    meaning: 'a messenger (Direct Object)',
    surah: 2,
    ayah: 129,
    expected: classifyMuslimRnjEnding('رَسُولًا'),
    hint: 'No plural/dual combination -> read the final "-an" Fathatayn sound: Nasb · Singular.',
  },
  {
    id: 'rnj-rahmatin',
    arabic: 'رَحْمَةٍ',
    transliteration: 'raḥmatin',
    meaning: 'of mercy',
    surah: 6,
    ayah: 12,
    expected: classifyMuslimRnjEnding('رَحْمَةٍ'),
    hint: 'Ta Marbutah (ة) + Kasratayn ending sound ("-in") -> Jarr · Singular · Feminine.',
  },
  {
    id: 'rnj-muslimun',
    arabic: 'مُسْلِمٌ',
    transliteration: 'muslimun',
    meaning: 'one who submits',
    surah: 3,
    ayah: 67,
    expected: classifyMuslimRnjEnding('مُسْلِمٌ'),
    hint: 'No combination suffix -> Dammatayn ("-un") ending sound: Raf · Singular · Masculine.',
  },
];

export interface VerbFormPatternEntry {
  form: string;
  scaleArabic: string;
  imperfectArabic: string;
  masdarArabic: string;
  markerCue: string;
  semanticForce: string;
  quranWord: string;
  quranMeaning: string;
  surah: number;
  ayah: number;
}

export const VERB_FORM_PATTERNS_IX: VerbFormPatternEntry[] = [
  {
    form: 'I',
    scaleArabic: 'فَعَلَ / فَعِلَ',
    imperfectArabic: 'يَفْعُلُ',
    masdarArabic: 'فَعْل',
    markerCue: 'Bare 3 root letters (no extra prefix/infix)',
    semanticForce: 'Base root action',
    quranWord: 'خَلَقَ',
    quranMeaning: 'He created',
    surah: 96,
    ayah: 1,
  },
  {
    form: 'II',
    scaleArabic: 'فَعَّلَ',
    imperfectArabic: 'يُفَعِّلُ',
    masdarArabic: 'تَفْعِيل',
    markerCue: 'Shaddah on middle radical + u-prefix in imperfect (يُـ)',
    semanticForce: 'Intensive, gradual, or causative',
    quranWord: 'عَلَّمَ',
    quranMeaning: 'He taught',
    surah: 96,
    ayah: 4,
  },
  {
    form: 'III',
    scaleArabic: 'فَاعَلَ',
    imperfectArabic: 'يُفَاعِلُ',
    masdarArabic: 'مُفَاعَلَة',
    markerCue: 'Long Alif (ا) after 1st radical + u-prefix',
    semanticForce: 'Reciprocal action with another party',
    quranWord: 'يُخَادِعُونَ',
    quranMeaning: 'they try to deceive',
    surah: 2,
    ayah: 9,
  },
  {
    form: 'IV',
    scaleArabic: 'أَفْعَلَ',
    imperfectArabic: 'يُفْعِلُ',
    masdarArabic: 'إِفْعَال',
    markerCue: 'Hamzah (أَ) prefix in past, يُـ in imperfect',
    semanticForce: 'Direct causative ("make X happen")',
    quranWord: 'أَنْزَلْنَا',
    quranMeaning: 'We sent down',
    surah: 97,
    ayah: 1,
  },
  {
    form: 'V',
    scaleArabic: 'تَفَعَّلَ',
    imperfectArabic: 'يَتَفَعَّلُ',
    masdarArabic: 'تَفَعُّل',
    markerCue: 'تَـ prefix + doubled middle radical (shaddah)',
    semanticForce: 'Reflexive of Form II (deliberate/internal)',
    quranWord: 'تَذَكَّرُونَ',
    quranMeaning: 'you reflect & take heed',
    surah: 2,
    ayah: 221,
  },
  {
    form: 'VI',
    scaleArabic: 'تَفَاعَلَ',
    imperfectArabic: 'يَتَفَاعَلُ',
    masdarArabic: 'تَفَاعُل',
    markerCue: 'تَـ prefix + Alif after 1st radical',
    semanticForce: 'Mutual action among a group',
    quranWord: 'تَعَاوَنُوا',
    quranMeaning: 'cooperate with one another',
    surah: 5,
    ayah: 2,
  },
  {
    form: 'VII',
    scaleArabic: 'اِنْفَعَلَ',
    imperfectArabic: 'يَنْفَعِلُ',
    masdarArabic: 'اِنْفِعَال',
    markerCue: 'اِنْـ / نْ prefix before 1st radical',
    semanticForce: 'Passive / spontaneous splitting or turning',
    quranWord: 'اِنْفَجَرَتْ',
    quranMeaning: 'gushed forth',
    surah: 2,
    ayah: 60,
  },
  {
    form: 'VIII',
    scaleArabic: 'اِفْتَعَلَ',
    imperfectArabic: 'يَفْتَعِلُ',
    masdarArabic: 'اِفْتِعَال',
    markerCue: 'Infixed ت after the 1st radical',
    semanticForce: 'Striving or doing for oneself',
    quranWord: 'اِهْتَدَىٰ',
    quranMeaning: 'accepted guidance',
    surah: 2,
    ayah: 137,
  },
  {
    form: 'IX',
    scaleArabic: 'اِفْعَلَّ',
    imperfectArabic: 'يَفْعَلُّ',
    masdarArabic: 'اِفْعِلَال',
    markerCue: 'Doubled final radical (shaddah on letter 3)',
    semanticForce: 'Intense change of color or state',
    quranWord: 'تَبْيَضُّ',
    quranMeaning: 'turn radiant white',
    surah: 3,
    ayah: 106,
  },
  {
    form: 'X',
    scaleArabic: 'اِسْتَفْعَلَ',
    imperfectArabic: 'يَسْتَفْعِلُ',
    masdarArabic: 'اِسْتِفْعَال',
    markerCue: 'سْتَـ prefix cluster before 1st radical',
    semanticForce: 'Seeking, asking for, or deeming something',
    quranWord: 'نَسْتَعِينُ',
    quranMeaning: 'We seek help',
    surah: 1,
    ayah: 5,
  },
];

