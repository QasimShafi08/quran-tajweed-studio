/**
 * Adaptive 18-Question Arabic Diagnostic Placement Test Data
 * Evaluates across 4 progressive pillars aligned with the 3-Stage Academy:
 *   Stage 1 (Q1–Q5):   High-Frequency Particles & Attached Pronouns
 *   Stage 2 (Q6–Q10):  Nahw Status & Ending Combinations (Raf' / Nasb / Jarr)
 *   Stage 3 (Q11–Q14): Sarf 3-Letter Roots & Verb Forms (I–X)
 *   Stage 4 (Q15–Q18): Unvocalized Classical & Quranic Sentence Comprehension
 */

export type DiagnosticStageNumber = 1 | 2 | 3 | 4;

export interface DiagnosticOption {
  id: string;
  label: string;
  arabicLabel?: string;
}

export interface ArabicDiagnosticQuestion {
  id: string;
  stage: DiagnosticStageNumber;
  stageTitle: string;
  targetSkill: string;
  promptEnglish: string;
  promptArabic: string;
  referenceSurahAyah?: string;
  isUnvocalized?: boolean;
  options: DiagnosticOption[];
  correctOptionId: string;
  explanation: string;
  /** Compact root IDs calibrated as mastered in FSRS when answered accurately */
  calibratedRootIds: string[];
  weight: number;
}

export const DIAGNOSTIC_STAGE_METADATA: Record<
  DiagnosticStageNumber,
  {
    stage: DiagnosticStageNumber;
    shortTitle: string;
    fullTitle: string;
    academyTargetTab: 'stage1' | 'stage2' | 'stage3' | 'vocab';
    description: string;
  }
> = {
  1: {
    stage: 1,
    shortTitle: 'Particles & Pronouns',
    fullTitle: 'Stage 1: High-Frequency Glue & Attached Pronouns',
    academyTargetTab: 'stage1',
    description: 'Prepositions (Harf Jarr), Inna sisters, and attached pronouns (~50% of Quranic tokens).',
  },
  2: {
    stage: 2,
    shortTitle: 'Nahw Status & Endings',
    fullTitle: 'Stage 2: Grammatical Status (R / N / J) & Ending Combinations',
    academyTargetTab: 'stage2',
    description: "Distinguishing Doer (Raf'), Detail (Nasb), and After-Of (Jarr) via endings & Idafah.",
  },
  3: {
    stage: 3,
    shortTitle: 'Sarf Roots & Forms I–X',
    fullTitle: 'Stage 3: 3-Letter Roots & Derived Verb Forms (I–X)',
    academyTargetTab: 'stage2',
    description: 'Extracting triliteral consonantal roots and recognizing causative/reflexive patterns.',
  },
  4: {
    stage: 4,
    shortTitle: 'Unvocalized Reading',
    fullTitle: 'Stage 4: Unvocalized Classical & Quranic Comprehension',
    academyTargetTab: 'stage3',
    description: 'Reading unvoweled classical Arabic clauses fluently through syntax and root context.',
  },
};

export const ARABIC_DIAGNOSTIC_QUESTIONS: ArabicDiagnosticQuestion[] = [
  // =========================================================================
  // STAGE 1: HIGH-FREQUENCY PARTICLES & ATTACHED PRONOUNS (Q1–Q5)
  // =========================================================================
  {
    id: 'diag_q1',
    stage: 1,
    stageTitle: 'Stage 1: Particles & Attached Pronouns',
    targetSkill: 'Harf Jarr + 3mp Attached Pronoun',
    promptEnglish: 'Break down the meaning of the combined word below:',
    promptArabic: 'عَلَيْهِمْ',
    referenceSurahAyah: 'Al-Fatihah 1:7',
    options: [
      { id: 'a', label: 'upon them (preposition عَلَىٰ + attached pronoun هُمْ)' },
      { id: 'b', label: 'with you all (preposition مَعَ + pronoun كُمْ)' },
      { id: 'c', label: 'from us (preposition مِنْ + pronoun نَا)' },
      { id: 'd', label: 'before him (noun قَبْلَ + pronoun هُ)' },
    ],
    correctOptionId: 'a',
    explanation: 'عَلَىٰ ("upon") shifts its alif maqsurah to a ي before pronouns, joining هُمْ ("them"): عَلَيْهِمْ = "upon them".',
    calibratedRootIds: ['على', 'هم'],
    weight: 1,
  },
  {
    id: 'diag_q2',
    stage: 1,
    stageTitle: 'Stage 1: Particles & Attached Pronouns',
    targetSkill: 'Emphatic Particle إِنَّ + 1p Pronoun',
    promptEnglish: 'What does إِنَّا signify at the start of an ayah?',
    promptArabic: 'إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ',
    referenceSurahAyah: 'Al-Kawthar 108:1',
    options: [
      { id: 'a', label: 'If only they...' },
      { id: 'b', label: 'Indeed, We... (contraction of إِنَّ + نَا)' },
      { id: 'c', label: 'Did not He...' },
      { id: 'd', label: 'And upon you...' },
    ],
    correctOptionId: 'b',
    explanation: 'إِنَّ ("indeed / verily") merges with نَا ("We") to form إِنَّا — the emphatic royal plural opening.',
    calibratedRootIds: ['ان'],
    weight: 1,
  },
  {
    id: 'diag_q3',
    stage: 1,
    stageTitle: 'Stage 1: Particles & Attached Pronouns',
    targetSkill: 'Temporal Preposition مِنْ قَبْلِ + Pronoun',
    promptEnglish: 'Identify the meaning of this recurring Quranic phrase:',
    promptArabic: 'مِنْ قَبْلِكَ',
    referenceSurahAyah: 'Al-Baqarah 2:4',
    options: [
      { id: 'a', label: 'after them' },
      { id: 'b', label: 'instead of him' },
      { id: 'c', label: 'from before you (singular masculine)' },
      { id: 'd', label: 'behind us' },
    ],
    correctOptionId: 'c',
    explanation: 'مِنْ ("from") + قَبْلِ ("before", put into Jarr status by مِنْ) + ـكَ ("you", 2ms) = "from before you".',
    calibratedRootIds: ['من', 'قبل'],
    weight: 1,
  },
  {
    id: 'diag_q4',
    stage: 1,
    stageTitle: 'Stage 1: Particles & Attached Pronouns',
    targetSkill: 'Sister of Inna لَعَلَّ + 2mp Pronoun',
    promptEnglish: 'At the end of commands in the Quran, لَعَلَّكُمْ expresses purpose. What does it mean?',
    promptArabic: 'لَعَلَّكُمْ تَتَّقُونَ',
    referenceSurahAyah: 'Al-Baqarah 2:21',
    options: [
      { id: 'a', label: 'because they refused' },
      { id: 'b', label: 'until He returns' },
      { id: 'c', label: 'except a few of you' },
      { id: 'd', label: 'so that you (all) may...' },
    ],
    correctOptionId: 'd',
    explanation: 'لَعَلَّ ("perhaps / in order that / so that") paired with attached ـكُمْ ("you all") introduces hopeful divine purpose.',
    calibratedRootIds: ['لعل'],
    weight: 1,
  },
  {
    id: 'diag_q5',
    stage: 1,
    stageTitle: 'Stage 1: Particles & Attached Pronouns',
    targetSkill: 'Attached Harf Jarr بِـ + اِسْم',
    promptEnglish: 'Which preposition begins بِسْمِ and what happens to اِسْم?',
    promptArabic: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
    referenceSurahAyah: 'Al-Fatihah 1:1',
    options: [
      { id: 'a', label: 'In / By (بِـ) + Name (اِسْم), dropping the connecting alif in writing' },
      { id: 'b', label: 'For (لِـ) + Sky (سَمَاء)' },
      { id: 'c', label: 'Like (كَـ) + Peace (سَلَام)' },
      { id: 'd', label: 'With (مَعَ) + Hearing (سَمْع)' },
    ],
    correctOptionId: 'a',
    explanation: 'The inseparable preposition بِـ ("in / by / with") attaches to اِسْمِ ("name"), eliding the hamzatul-wasl in the standard Basmalah spelling.',
    calibratedRootIds: ['سمو'],
    weight: 1,
  },

  // =========================================================================
  // STAGE 2: NAHW STATUS & ENDING COMBINATIONS (Q6–Q10)
  // =========================================================================
  {
    id: 'diag_q6',
    stage: 2,
    stageTitle: 'Stage 2: Nahw Status & Endings',
    targetSkill: "Dual Nominal Ending in Raf' Status",
    promptEnglish: "What grammatical number and status (I'rab) is indicated by the ـَانِ ending?",
    promptArabic: 'رَجُلَانِ',
    referenceSurahAyah: 'Al-Maidah 5:23',
    options: [
      { id: 'a', label: "Plural masculine in Nasb status" },
      { id: 'b', label: "Dual (two men) in Raf' (Doer / Subject) status" },
      { id: 'c', label: 'Singular feminine in Jarr status' },
      { id: 'd', label: 'Past tense dual verb' },
    ],
    correctOptionId: 'b',
    explanation: "The alif-nun (ـَانِ) combination always signals the Dual (two) in Raf' (Doer/Subject) status, versus ـَيْنِ for Nasb/Jarr.",
    calibratedRootIds: ['رجل'],
    weight: 1.25,
  },
  {
    id: 'diag_q7',
    stage: 2,
    stageTitle: 'Stage 2: Nahw Status & Endings',
    targetSkill: "Sound Masculine Plural (Raf' vs Nasb/Jarr)",
    promptEnglish: "Identify the grammatical status and role of الْمُؤْمِنُونَ here:",
    promptArabic: 'قَدْ أَفْلَحَ الْمُؤْمِنُونَ',
    referenceSurahAyah: 'Al-Muminun 23:1',
    options: [
      { id: 'a', label: "Raf' (Doer / Subject of the verb أَفْلَحَ), masculine plural" },
      { id: 'b', label: "Jarr (Object of a preposition), masculine plural" },
      { id: 'c', label: "Nasb (Direct object), dual" },
      { id: 'd', label: 'Passive participle, singular feminine' },
    ],
    correctOptionId: 'a',
    explanation: "The ـُونَ ending on a noun marks Sound Masculine Plural in Raf' status (the Doers who succeeded). Nasb/Jarr would be الْمُؤْمِنِينَ.",
    calibratedRootIds: ['امن'],
    weight: 1.25,
  },
  {
    id: 'diag_q8',
    stage: 2,
    stageTitle: 'Stage 2: Nahw Status & Endings',
    targetSkill: 'Dual Ending ـَيْنِ after Preposition or Verb',
    promptEnglish: 'How do you recognize two gardens in Nasb or Jarr status?',
    promptArabic: 'لَمْ تَجِدْ مِنْ دُونِهِمَا جَنَّتَيْنِ',
    options: [
      { id: 'a', label: 'جَنَّاتٌ (plural feminine)' },
      { id: 'b', label: 'جَنَّتَانِ (dual Raf‘)' },
      { id: 'c', label: 'جَنَّتَيْنِ (dual with ـَيْنِ ending)' },
      { id: 'd', label: 'جِنَانًا (broken plural)' },
    ],
    correctOptionId: 'c',
    explanation: 'Dual nouns take ـَانِ in Raf‘ and ـَيْنِ (fathah + sukun on ya + kasrah on nun) in both Nasb and Jarr.',
    calibratedRootIds: ['جنن'],
    weight: 1.25,
  },
  {
    id: 'diag_q9',
    stage: 2,
    stageTitle: 'Stage 2: Nahw Status & Endings',
    targetSkill: 'Sound Feminine Plural Nasb/Jarr (ـَاتِ)',
    promptEnglish: 'Why does الصَّالِحَاتِ end with a kasrah instead of a fathah after عَمِلُوا?',
    promptArabic: 'وَعَمِلُوا الصَّالِحَاتِ',
    referenceSurahAyah: 'Al-Asr 103:3',
    options: [
      { id: 'a', label: 'Because it is preceded by a hidden preposition' },
      { id: 'b', label: 'Sound Feminine Plural (ـَات) uses kasrah for both Nasb (direct object) and Jarr' },
      { id: 'c', label: 'It is a dual verb conjugated for women' },
      { id: 'd', label: 'It is a copying scribal variant' },
    ],
    correctOptionId: 'b',
    explanation: "Sound Feminine Plurals (ـَات) never take a fathah! In Nasb (direct object of عَمِلُوا, 'righteous deeds') they take a kasrah: الصَّالِحَاتِ.",
    calibratedRootIds: ['عمل', 'صلح'],
    weight: 1.25,
  },
  {
    id: 'diag_q10',
    stage: 2,
    stageTitle: 'Stage 2: Nahw Status & Endings',
    targetSkill: 'Idafah (Possessive Chain) Structure',
    promptEnglish: 'In the Idafah (possessive chain) رَبِّ الْعَالَمِينَ, why does رَبِّ lack both "Al-" and tanwin?',
    promptArabic: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ',
    referenceSurahAyah: 'Al-Fatihah 1:2',
    options: [
      { id: 'a', label: 'Because every noun before a verb drops tanwin' },
      { id: 'b', label: 'Because رَبِّ is the Mudaf (first term of Idafah), which must be light and without ال' },
      { id: 'c', label: 'Because الْعَالَمِينَ is an imperative verb' },
      { id: 'd', label: 'Because words ending in ب never take tanwin' },
    ],
    correctOptionId: 'b',
    explanation: 'In an Idafah ("Lord OF the worlds"), the Mudaf (رَبِّ) drops both ال and tanwin, while the Mudaf Ilayh (الْعَالَمِينَ) sits in Jarr status.',
    calibratedRootIds: ['ربب', 'علم'],
    weight: 1.25,
  },

  // =========================================================================
  // STAGE 3: SARF ROOTS & DERIVED VERB FORMS I–X (Q11–Q14)
  // =========================================================================
  {
    id: 'diag_q11',
    stage: 3,
    stageTitle: 'Stage 3: Sarf Roots & Forms I–X',
    targetSkill: 'Form X (اِسْتَفْعَلَ) — Seeking an Action',
    promptEnglish: 'Identify the root letters and morphological Form of نَسْتَعِينُ:',
    promptArabic: 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ',
    referenceSurahAyah: 'Al-Fatihah 1:5',
    options: [
      { id: 'a', label: 'Root ع-و-ن, Form X (اِسْتَفْعَلَ) — "We seek help / assistance"' },
      { id: 'b', label: 'Root س-ت-ع, Form I — "We listen closely"' },
      { id: 'c', label: 'Root ع-ي-ن, Form II — "We appoint"' },
      { id: 'd', label: 'Root ن-ع-م, Form IV — "We bestow favor"' },
    ],
    correctOptionId: 'a',
    explanation: 'The prefix سْتَ (with present-tense نَـ "we") reveals Form X (اِسْتَفْعَلَ: seeking/asking) on hollow root ع-و-ن ("help"): "We seek help".',
    calibratedRootIds: ['عون'],
    weight: 1.5,
  },
  {
    id: 'diag_q12',
    stage: 3,
    stageTitle: 'Stage 3: Sarf Roots & Forms I–X',
    targetSkill: 'Form IV (أَفْعَلَ) — Causative Transmission',
    promptEnglish: 'How does Form IV أَنْزَلْنَا differ from Form I نَزَلَ (root ن-ز-ل, to descend)?',
    promptArabic: 'إِنَّا أَنْزَلْنَاهُ فِي لَيْلَةِ الْقَدْرِ',
    referenceSurahAyah: 'Al-Qadr 97:1',
    options: [
      { id: 'a', label: 'Form IV makes it passive: "We were visited"' },
      { id: 'b', label: 'Form IV makes it causative/transitive: "We sent (it) down"' },
      { id: 'c', label: 'Form IV makes it reciprocal: "We descended together"' },
      { id: 'd', label: 'Form IV negates the descent' },
    ],
    correctOptionId: 'b',
    explanation: 'Adding hamzah أَـ (Form IV أَفْعَلَ) turns an intransitive action ("came down") into a causative action: أَنْزَلْنَاهُ = "We sent it down".',
    calibratedRootIds: ['نزل'],
    weight: 1.5,
  },
  {
    id: 'diag_q13',
    stage: 3,
    stageTitle: 'Stage 3: Sarf Roots & Forms I–X',
    targetSkill: 'Form V (تَفَعَّلَ) — Reflexive / Deliberate',
    promptEnglish: 'Extract the triliteral root and Form of تَذَكَّرُونَ (from تَتَذَكَّرُونَ):',
    promptArabic: 'لَعَلَّكُمْ تَذَكَّرُونَ',
    referenceSurahAyah: 'Al-Anam 6:152',
    options: [
      { id: 'a', label: 'Root ت-ذ-ك, Form I' },
      { id: 'b', label: 'Root ذ-ك-ر, Form V (تَفَعَّلَ) — "you actively take heed / reflect"' },
      { id: 'c', label: 'Root ك-ر-م, Form III' },
      { id: 'd', label: 'Root ذ-ه-ب, Form VIII' },
    ],
    correctOptionId: 'b',
    explanation: 'Doubling the middle radical (كّ) plus reflexive prefix تَـ identifies Form V (تَفَعَّلَ) on root ذ-ك-ر: actively internalizing the reminder.',
    calibratedRootIds: ['ذكر'],
    weight: 1.5,
  },
  {
    id: 'diag_q14',
    stage: 3,
    stageTitle: 'Stage 3: Sarf Roots & Forms I–X',
    targetSkill: 'Form II (فَعَّلَ) — Intensive / Teaching Causative',
    promptEnglish: 'Compared to عَلِمَ ("he knew"), what does Form II عَلَّمَ mean?',
    promptArabic: 'عَلَّمَ الْإِنسَانَ مَا لَمْ يَعْلَمْ',
    referenceSurahAyah: 'Al-Alaq 96:5',
    options: [
      { id: 'a', label: 'He pretended to know' },
      { id: 'b', label: 'He taught (caused someone else to know thoroughly)' },
      { id: 'c', label: 'He forgot what he learned' },
      { id: 'd', label: 'They argued about knowledge' },
    ],
    correctOptionId: 'b',
    explanation: 'Doubling the middle root letter (عَلَّمَ, Form II) transforms "to know" into "to teach thoroughly".',
    calibratedRootIds: ['علم'],
    weight: 1.5,
  },

  // =========================================================================
  // STAGE 4: UNVOCALIZED CLASSICAL & QURANIC READING (Q15–Q18)
  // =========================================================================
  {
    id: 'diag_q15',
    stage: 4,
    stageTitle: 'Stage 4: Unvocalized Classical Reading',
    targetSkill: 'Nominal Clause with Pronouns (Unvocalized)',
    promptEnglish: 'Read the unvocalized clause below and select its accurate meaning:',
    promptArabic: 'قالوا انا معكم',
    referenceSurahAyah: 'Al-Baqarah 2:14',
    isUnvocalized: true,
    options: [
      { id: 'a', label: 'They said, "Indeed, we are with you"' },
      { id: 'b', label: 'He stood before them quietly' },
      { id: 'c', label: 'We told them to depart from you' },
      { id: 'd', label: 'Say to them what is inside' },
    ],
    correctOptionId: 'a',
    explanation: 'قالوا (Form I plural past "they said") + إنا ("indeed we") + معكم ("with you"): "They said, Indeed we are with you."',
    calibratedRootIds: ['قول', 'مع'],
    weight: 1.75,
  },
  {
    id: 'diag_q16',
    stage: 4,
    stageTitle: 'Stage 4: Unvocalized Classical Reading',
    targetSkill: 'Relative Clause Subject-Verb Chain (Unvocalized)',
    promptEnglish: 'Read the unvocalized phrase and choose its exact translation:',
    promptArabic: 'الذين امنوا وعملوا الصالحات',
    referenceSurahAyah: 'Al-Asr 103:3',
    isUnvocalized: true,
    options: [
      { id: 'a', label: 'Those who turned away and neglected the trust' },
      { id: 'b', label: 'Those who believed and performed righteous deeds' },
      { id: 'c', label: 'He who spoke gently among the scholars' },
      { id: 'd', label: 'The ones seeking shelter in the gardens' },
    ],
    correctOptionId: 'b',
    explanation: 'الذين ("those who") + امنوا ("believed", Form IV) + وعملوا ("and did") + الصالحات ("righteous deeds").',
    calibratedRootIds: ['امن', 'عمل', 'صلح'],
    weight: 1.75,
  },
  {
    id: 'diag_q17',
    stage: 4,
    stageTitle: 'Stage 4: Unvocalized Classical Reading',
    targetSkill: 'Jussive Active vs Passive Voice Contrast (Unvocalized)',
    promptEnglish: 'Distinguish the two verbs sharing root و-ل-د in this unvocalized sentence:',
    promptArabic: 'لم يلد ولم يولد',
    referenceSurahAyah: 'Al-Ikhlas 112:3',
    isUnvocalized: true,
    options: [
      { id: 'a', label: 'He did not remember, nor did He speak' },
      { id: 'b', label: 'He neither begets (active يَلِدْ) nor was He begotten (passive يُولَدْ)' },
      { id: 'c', label: 'He did not inherit, nor will He leave behind' },
      { id: 'd', label: 'He neither created nor was He praised' },
    ],
    correctOptionId: 'b',
    explanation: 'The first verb drops the weak وـ (يَلِدْ, active jussive: "begets"), while passive يُولَدْ restores the dammah+waw ("was born / begotten").',
    calibratedRootIds: ['لم', 'ولد'],
    weight: 1.75,
  },
  {
    id: 'diag_q18',
    stage: 4,
    stageTitle: 'Stage 4: Unvocalized Classical Reading',
    targetSkill: 'Conditional Nominal-Verbal Contrast (Unvocalized)',
    promptEnglish: 'Comprehend this classical/Quranic unvocalized statement:',
    promptArabic: 'ما عندكم ينفد وما عند الله باق',
    referenceSurahAyah: 'An-Nahl 16:96',
    isUnvocalized: true,
    options: [
      { id: 'a', label: 'Whatever you gather remains forever on earth' },
      { id: 'b', label: 'Whatever you have will run out, while what is with Allah endures' },
      { id: 'c', label: 'Whoever visits your home finds abundant provision' },
      { id: 'd', label: 'What is hidden from you returns in the morning' },
    ],
    correctOptionId: 'b',
    explanation: 'ما عندكم ("what is with you") ينفد ("runs out / is exhausted"), contrasting with باقٍ ("abiding / lasting") near Allah.',
    calibratedRootIds: ['ما', 'عند'],
    weight: 1.75,
  },
];
