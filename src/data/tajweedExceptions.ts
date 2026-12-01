// src/data/tajweedExceptions.ts
// Exhaustive Hafs 'an 'Asim (via Tariq ash-Shatibiyyah) Tajweed & Basmalah Exceptions Lookup

export type TajweedExceptionCategory =
  | 'izhar_mutlaq'
  | 'huruf_muqattaat_izhar'
  | 'sakt_mandatory'
  | 'sakt_optional'
  | 'imalah_kubra'
  | 'tashil'
  | 'ishmam'
  | 'naql'
  | 'idgham_mutajanisayn_mutaqaribayn'
  | 'al_alifat_as_sab'
  | 'sad_seen_orthography'
  | 'ra_exception'
  | 'madd_silah_exception'
  | 'word_nuance_hafs'
  | 'basmalah_exception'
  | 'hamzat_wasl_double_hamzah';

export interface TajweedExceptionEntry {
  id: string;
  category: TajweedExceptionCategory;
  title: string;
  arabicTarget: string;
  normalizedRootKey: string;
  locations: Array<{ surah: number; ayah: number; wordIndex?: number }>;
  isGlobalWord?: boolean;
  waslBehavior: string;
  waqfBehavior: string;
  scholarlyExplanation: string;
  suppressStandardRuleIds: string[];
  allowedVariants?: string[];
}

export const HAFS_TAJWEED_EXCEPTIONS: TajweedExceptionEntry[] = [
  {
    id: 'izhar-mutlaq-dunya',
    category: 'izhar_mutlaq',
    title: 'Izhar Mutlaq — Ad-Dunya',
    arabicTarget: 'الدُّنْيَا',
    normalizedRootKey: 'الدنيا',
    locations: [
      { surah: 2, ayah: 85 },
      { surah: 2, ayah: 86 },
      { surah: 3, ayah: 14 },
      { surah: 87, ayah: 16 },
    ],
    isGlobalWord: true,
    waslBehavior: 'Pronounce Noon Sakinah clearly without nasal merging into Ya.',
    waqfBehavior: 'Pronounce Noon Sakinah clearly; hold final Alif for 2 beats.',
    scholarlyExplanation:
      'Idgham only occurs across two separate words. When Noon Sakinah precedes Ya or Waw inside one word, clear Izhar Mutlaq is mandatory.',
    suppressStandardRuleIds: ['idgham_ghunnah'],
  },
  {
    id: 'izhar-mutlaq-bunyan',
    category: 'izhar_mutlaq',
    title: 'Izhar Mutlaq — Bunyan',
    arabicTarget: 'بُنْيَانٌ',
    normalizedRootKey: 'بنيان',
    locations: [
      { surah: 9, ayah: 109 },
      { surah: 16, ayah: 26 },
      { surah: 18, ayah: 21 },
      { surah: 37, ayah: 97 },
      { surah: 61, ayah: 4 },
    ],
    isGlobalWord: true,
    waslBehavior: 'Clear Noon Sakinah before Ya inside the same word.',
    waqfBehavior: 'Clear Noon Sakinah; stop on final Noon with Sukoon + Madd Arid.',
    scholarlyExplanation:
      'Within-word Noon Sakinah + Ya prohibits Idgham so the root meaning is not obscured.',
    suppressStandardRuleIds: ['idgham_ghunnah'],
  },
  {
    id: 'izhar-mutlaq-qinwan',
    category: 'izhar_mutlaq',
    title: 'Izhar Mutlaq — Qinwan',
    arabicTarget: 'قِنْوَانٌ',
    normalizedRootKey: 'قنوان',
    locations: [{ surah: 6, ayah: 99 }],
    waslBehavior: 'Clear Noon Sakinah before Waw inside the same word.',
    waqfBehavior: 'Clear Noon Sakinah; stop on final Noon with Sukoon.',
    scholarlyExplanation:
      'One of only four words in the Quran where Noon Sakinah precedes Waw or Ya within a single word.',
    suppressStandardRuleIds: ['idgham_ghunnah'],
  },
  {
    id: 'izhar-mutlaq-sinwan',
    category: 'izhar_mutlaq',
    title: 'Izhar Mutlaq — Sinwan',
    arabicTarget: 'صِنْوَانٌ',
    normalizedRootKey: 'صنوان',
    locations: [{ surah: 13, ayah: 4 }],
    waslBehavior: 'Clear Noon Sakinah before Waw inside the same word (both occurrences in 13:4).',
    waqfBehavior: 'Clear Noon Sakinah; stop on final Noon with Sukoon.',
    scholarlyExplanation:
      'Within-word Noon Sakinah + Waw requires complete clarity (Izhar Mutlaq) in Hafs.',
    suppressStandardRuleIds: ['idgham_ghunnah'],
  },
  {
    id: 'muqattaat-yaseen-izhar',
    category: 'huruf_muqattaat_izhar',
    title: 'Huruf Muqattaat Izhar — Yaseen',
    arabicTarget: 'يس  وَالْقُرْآنِ',
    normalizedRootKey: 'يس والقرآن',
    locations: [
      { surah: 36, ayah: 1 },
      { surah: 36, ayah: 2 },
    ],
    waslBehavior: 'Pronounce the terminal Noon of Seen clearly (Izhar) when linking 36:1 into 36:2.',
    waqfBehavior: 'Stop on Seen with 6-beat Madd Lazim Harfi Mukhaffaf.',
    scholarlyExplanation:
      'In Tariq ash-Shatibiyyah, the spelled-out Noon at the end of Seen in Yaseen is read with clear Izhar before Waw, never Idgham.',
    suppressStandardRuleIds: ['idgham_ghunnah'],
  },
  {
    id: 'muqattaat-noon-izhar',
    category: 'huruf_muqattaat_izhar',
    title: 'Huruf Muqattaat Izhar — Noon',
    arabicTarget: 'ن  وَالْقَلَمِ',
    normalizedRootKey: 'ن والقلم',
    locations: [{ surah: 68, ayah: 1 }],
    waslBehavior: 'Pronounce the terminal Noon of the letter Noon clearly (Izhar) before Waw.',
    waqfBehavior: 'Hold Noon for 6 beats (Madd Lazim Harfi Mukhaffaf) and stop cleanly.',
    scholarlyExplanation:
      'Via ash-Shatibiyyah, Hafs reads Noon + Wal-Qalami with clear Izhar rather than Idgham with Ghunnah.',
    suppressStandardRuleIds: ['idgham_ghunnah'],
  },
  {
    id: 'sakt-kahf-iwaja',
    category: 'sakt_mandatory',
    title: 'Mandatory Sakt 1 — Al-Kahf (Iwaja)',
    arabicTarget: 'عِوَجَا ۜ قَيِّمًا',
    normalizedRootKey: 'عوجا قيما',
    locations: [
      { surah: 18, ayah: 1 },
      { surah: 18, ayah: 2 },
    ],
    waslBehavior:
      'Substitute Tanween with 2-beat Madd Iwad (Iwaja), pause ~1-2 beats WITHOUT breathing, then begin Qayyiman.',
    waqfBehavior: 'If stopping with breath at the verse end, read Iwaja (2 beats), breathe, then start 18:2.',
    scholarlyExplanation:
      'Mandatory breathless Sakt when joining 18:1 to 18:2 prevents Qayyiman from sounding like an adjective modifying Iwaja (crookedness).',
    suppressStandardRuleIds: ['ikhfa_haqiqi', 'ibtida_mid_phrase_penalty'],
  },
  {
    id: 'sakt-yaseen-marqadina',
    category: 'sakt_mandatory',
    title: 'Mandatory Sakt 2 — Yaseen (Marqadina)',
    arabicTarget: 'مِن مَّرْقَدِنَا ۜ هَٰذَا',
    normalizedRootKey: 'مرقدنا هذا',
    locations: [{ surah: 36, ayah: 52 }],
    waslBehavior:
      'Hold final Alif of Marqadina for 2 beats, pause ~1-2 beats WITHOUT taking a breath, then resume Hadha.',
    waqfBehavior: 'Stopping with breath on Marqadina is also permissible at the discourse boundary.',
    scholarlyExplanation:
      'Separates the disbelievers’ lament from the angels’/believers’ reply ("This is what the Most Merciful promised").',
    suppressStandardRuleIds: ['ibtida_mid_phrase_penalty'],
  },
  {
    id: 'sakt-qiyamah-man-raq',
    category: 'sakt_mandatory',
    title: 'Mandatory Sakt 3 — Al-Qiyamah (Man Raq)',
    arabicTarget: 'مَنْ ۜ رَاقٍ',
    normalizedRootKey: 'من راق',
    locations: [{ surah: 75, ayah: 27 }],
    waslBehavior:
      'Pronounce clear Noon Sakinah on Man, pause ~1-2 beats WITHOUT breathing, then pronounce heavy Raq (no Idgham).',
    waqfBehavior: 'Do not make an end-of-phrase breath stop on Man alone.',
    scholarlyExplanation:
      'Prevents Idgham of Noon into Ra (which would sound like Marraq, "a seller of broth").',
    suppressStandardRuleIds: ['idgham_bila_ghunnah', 'ibtida_mid_phrase_penalty'],
  },
  {
    id: 'sakt-mutaffifin-bal-ran',
    category: 'sakt_mandatory',
    title: 'Mandatory Sakt 4 — Al-Mutaffifin (Bal Ran)',
    arabicTarget: 'بَلْ ۜ رَانَ',
    normalizedRootKey: 'بل ران',
    locations: [{ surah: 83, ayah: 14 }],
    waslBehavior:
      'Pronounce clear Lam Sakinah on Bal, pause ~1-2 beats WITHOUT breathing, then pronounce heavy Ran (no Idgham).',
    waqfBehavior: 'Do not take a breath between Bal and Ran.',
    scholarlyExplanation:
      'Prevents Lam Sakinah from assimilating into Ra (which would sound like Barran).',
    suppressStandardRuleIds: ['idgham_mutaqaribayn', 'ibtida_mid_phrase_penalty'],
  },
  {
    id: 'sakt-optional-haqqah-maliyah',
    category: 'sakt_optional',
    title: 'Permissible Sakt — Al-Haqqah (Maliyah Halaka)',
    arabicTarget: 'مَالِيَهْ ۜ هَلَكَ',
    normalizedRootKey: 'ماليه هلك',
    locations: [
      { surah: 69, ayah: 28 },
      { surah: 69, ayah: 29 },
    ],
    waslBehavior:
      'Either pause ~1-2 beats without breath (Izhar of Ha Sakt) OR assimilate both Ha letters into one doubled Ha.',
    waqfBehavior: 'Stop on Maliyah with clear Hams on Ha Sakinah.',
    scholarlyExplanation:
      'Hafs allows two valid ways when joining 69:28 to 69:29: a brief breathless Sakt (preferred in Shatibiyyah) or full Idgham Mithlayn.',
    suppressStandardRuleIds: ['idgham_mithlayn', 'ibtida_mid_phrase_penalty'],
    allowedVariants: ['sakt_izhar', 'idgham_mithlayn'],
  },
  {
    id: 'imalah-kubra-majreha',
    category: 'imalah_kubra',
    title: 'Imalah Kubra — Majreha',
    arabicTarget: 'مَجْرَاهَا',
    normalizedRootKey: 'مجراها',
    locations: [{ surah: 11, ayah: 41 }],
    waslBehavior:
      'Tilt the Fathah + Alif after Ra 50% toward Kasrah + Ya (majreha) with light Tarqiq on the Ra.',
    waqfBehavior: 'Same Imalah on the first Alif; hold final Alif for 2 beats.',
    scholarlyExplanation:
      'The sole occurrence of major vowel inclination (Imalah Kubra) in Hafs an Asim.',
    suppressStandardRuleIds: ['tafkheem_ra', 'madd_tabii_pure_alif'],
  },
  {
    id: 'tashil-aaajamiyyun',
    category: 'tashil',
    title: 'Tashil — Aaajamiyyun',
    arabicTarget: 'أَأَعْجَمِيٌّ',
    normalizedRootKey: 'أأعجمي',
    locations: [{ surah: 41, ayah: 44 }],
    waslBehavior:
      'Pronounce the first Hamzah crisply, then soften (Tashil) the second Hamzah midway between Hamzah and Alif.',
    waqfBehavior: 'Same Tashil on the second Hamzah; stop on doubled Ya with Nabr.',
    scholarlyExplanation:
      'The sole mandatory Tashil in Hafs; never pronounce a pure second Hamzah and never stretch it into a pure 2-beat Madd.',
    suppressStandardRuleIds: ['madd_badal', 'hamzat_qat_glottal'],
  },
  {
    id: 'ishmam-la-tamanna',
    category: 'ishmam',
    title: 'Ishmam — La Tamanna',
    arabicTarget: 'لَا تَأْمَنَّا',
    normalizedRootKey: 'لا تأمنا',
    locations: [{ surah: 12, ayah: 11 }],
    waslBehavior:
      'Round lips silently forward (Ishmam) during the 2-beat Ghunnah on Noon Mushaddadah without altering the nasal sound.',
    waqfBehavior: 'Same Ishmam during the doubled Noon.',
    scholarlyExplanation:
      'Signals the underlying elided Dammah (originally taʾmanunā) via visual lip-rounding (or subtle Rawm/Ikhtilas).',
    suppressStandardRuleIds: [],
    allowedVariants: ['ishmam_lip_round', 'rawm_ikhtilas'],
  },
  {
    id: 'naql-bisal-ismu',
    category: 'naql',
    title: 'Naql — Bisal-Ismu',
    arabicTarget: 'بِئْسَ الِاسْمُ',
    normalizedRootKey: 'بئس الاسم',
    locations: [{ surah: 49, ayah: 11 }],
    waslBehavior:
      'Transfer the Kasrah of Hamzat al-Wasl onto the Lam of Al-Ismu: read biʾsal-ismu (never biʾsal-lismu).',
    waqfBehavior: 'If starting directly on الِاسْمُ, two ways allowed: Al-ismu (preferred) or Lismu.',
    scholarlyExplanation:
      'The sole instance of Naql (vowel transfer) in Hafs an Asim, preventing an awkward double-Kasrah cluster.',
    suppressStandardRuleIds: ['hamzat_wasl_drop_error'],
  },
  {
    id: 'idgham-naqis-ahattu',
    category: 'idgham_mutajanisayn_mutaqaribayn',
    title: 'Idgham Mutajanisayn Naqis — Ahattu',
    arabicTarget: 'أَحَطتُ',
    normalizedRootKey: 'أحطت',
    locations: [{ surah: 27, ayah: 22 }],
    waslBehavior:
      'Merge Ta (ط) into Ta (ت) incompletely (Idgham Naqis): retain heavy Isti’la tongue elevation of ط without Qalqalah bounce, releasing into ت.',
    waqfBehavior: 'Same incomplete assimilation; stop on Ta with Hams.',
    scholarlyExplanation:
      'A stronger heavy letter (ط) cannot completely vanish into a lighter letter (ت), so its heaviness remains.',
    suppressStandardRuleIds: ['qalqalah_sughra'],
  },
  {
    id: 'idgham-naqis-basatta',
    category: 'idgham_mutajanisayn_mutaqaribayn',
    title: 'Idgham Mutajanisayn Naqis — Basatta',
    arabicTarget: 'بَسَطتَ',
    normalizedRootKey: 'بسطت',
    locations: [{ surah: 5, ayah: 28 }],
    waslBehavior: 'Retain heavy Isti’la posture of ط without Qalqalah, releasing directly into تَ.',
    waqfBehavior: 'Same Idgham Naqis; stop on Ta with Hams.',
    scholarlyExplanation: 'Incomplete homorganic assimilation preserving the emphatic quality of Ta.',
    suppressStandardRuleIds: ['qalqalah_sughra'],
  },
  {
    id: 'idgham-naqis-farrattu',
    category: 'idgham_mutajanisayn_mutaqaribayn',
    title: 'Idgham Mutajanisayn Naqis — Farrattu / Farrattum',
    arabicTarget: 'فَرَّطتُ',
    normalizedRootKey: 'فرطت',
    locations: [
      { surah: 39, ayah: 56 },
      { surah: 12, ayah: 80 },
    ],
    waslBehavior: 'Heavy ط posture held without Qalqalah bounce before releasing into ت.',
    waqfBehavior: 'Same Idgham Naqis.',
    scholarlyExplanation: 'Applies to both فَرَّطتُ (39:56) and فَرَّطتُمْ (12:80).',
    suppressStandardRuleIds: ['qalqalah_sughra'],
  },
  {
    id: 'idgham-kamil-irkab-maana',
    category: 'idgham_mutajanisayn_mutaqaribayn',
    title: 'Idgham Mutajanisayn Kamil — Irkab Maana',
    arabicTarget: 'ارْكَب مَّعَنَا',
    normalizedRootKey: 'اركب معنا',
    locations: [{ surah: 11, ayah: 42 }],
    waslBehavior:
      'Assimilate Ba Sakinah completely into Meem with a full 2-beat Ghunnah (Irkamma’ana) — zero Qalqalah on Ba.',
    waqfBehavior: 'If stopping on Irkab alone, pronounce Ba Sakinah with Qalqalah.',
    scholarlyExplanation: 'Labial homorganic assimilation of Ba into Meem in continuous reading.',
    suppressStandardRuleIds: ['qalqalah_sughra'],
  },
  {
    id: 'idgham-kamil-yalhath-dhalika',
    category: 'idgham_mutajanisayn_mutaqaribayn',
    title: 'Idgham Mutajanisayn Kamil — Yalhath Dhalika',
    arabicTarget: 'يَلْهَث ذَّٰلِكَ',
    normalizedRootKey: 'يلهث ذلك',
    locations: [{ surah: 7, ayah: 176 }],
    waslBehavior: 'Assimilate Tha Sakinah completely into doubled Dhal (Yalhadh-dhalika).',
    waqfBehavior: 'If stopping on Yalhath alone, pronounce clear Tha with Hams.',
    scholarlyExplanation: 'Interdental homorganic assimilation of Tha into Dhal when joined.',
    suppressStandardRuleIds: [],
  },
  {
    id: 'idgham-mutaqaribayn-nakhluqkum',
    category: 'idgham_mutajanisayn_mutaqaribayn',
    title: 'Idgham Mutaqaribayn — Nakhluqkum',
    arabicTarget: 'أَلَمْ نَخْلُقكُّم',
    normalizedRootKey: 'نخلقكم',
    locations: [{ surah: 77, ayah: 20 }],
    waslBehavior:
      'Assimilate Qaf Sakinah completely into pure doubled Kaf (Nakhlu-kkum — preferred in Hafs; Idgham Naqis also allowed).',
    waqfBehavior: 'Stop on Meem Sakinah with Izhar.',
    scholarlyExplanation: 'Complete assimilation (Idgham Kamil) is the primary Shatibiyyah reading.',
    suppressStandardRuleIds: ['qalqalah_sughra'],
    allowedVariants: ['idgham_kamil', 'idgham_naqis'],
  },
  {
    id: 'alif-sab-ana',
    category: 'al_alifat_as_sab',
    title: 'Al-Alifat as-Sab 1 — Ana (Pronoun "I")',
    arabicTarget: 'أَنَا',
    normalizedRootKey: 'أنا',
    locations: [
      { surah: 2, ayah: 258 },
      { surah: 7, ayah: 12 },
      { surah: 18, ayah: 34 },
      { surah: 109, ayah: 4 },
    ],
    isGlobalWord: true,
    waslBehavior: 'Drop the trailing Alif completely; read short Fathah on Noon (Ana).',
    waqfBehavior: 'Pronounce the trailing Alif as a 2-beat Madd Tabii (Anaa).',
    scholarlyExplanation:
      'Marked with a small rectangular zero (Sifr Mustatil) indicating the Alif exists only when stopping.',
    suppressStandardRuleIds: ['madd_tabii_wasl'],
  },
  {
    id: 'alif-sab-lakinna',
    category: 'al_alifat_as_sab',
    title: 'Al-Alifat as-Sab 2 — Lakinna',
    arabicTarget: 'لَٰكِنَّا هُوَ اللَّهُ',
    normalizedRootKey: 'لكنا',
    locations: [{ surah: 18, ayah: 38 }],
    waslBehavior: 'Drop the trailing Alif; join short Fathah on Noon Mushaddadah directly into Huwa.',
    waqfBehavior: 'Pronounce the trailing Alif for 2 beats (Lakinnaa).',
    scholarlyExplanation: 'Contracted form of Lakin Ana; Sifr Mustatil cancels the Alif in Wasl.',
    suppressStandardRuleIds: ['madd_tabii_wasl'],
  },
  {
    id: 'alif-sab-zununaa',
    category: 'al_alifat_as_sab',
    title: 'Al-Alifat as-Sab 3 — Az-Zununa',
    arabicTarget: 'الظُّنُونَا',
    normalizedRootKey: 'الظنونا',
    locations: [{ surah: 33, ayah: 10 }],
    waslBehavior: 'Drop the trailing Alif if joining 33:10 into 33:11 (short Fathah on Noon).',
    waqfBehavior: 'Pronounce the trailing Alif for 2 beats (Az-Zununaa) when stopping at verse end.',
    scholarlyExplanation: 'One of the 7 special Alifs marked with Sifr Mustatil in the Uthmani Mushaf.',
    suppressStandardRuleIds: ['madd_tabii_wasl'],
  },
  {
    id: 'alif-sab-rasulaa',
    category: 'al_alifat_as_sab',
    title: 'Al-Alifat as-Sab 4 — Ar-Rasula',
    arabicTarget: 'الرَّسُولَا',
    normalizedRootKey: 'الرسولا',
    locations: [{ surah: 33, ayah: 66 }],
    waslBehavior: 'Drop the trailing Alif if joining 33:66 into 33:67.',
    waqfBehavior: 'Pronounce the trailing Alif for 2 beats (Ar-Rasulaa) when stopping at verse end.',
    scholarlyExplanation: 'Sifr Mustatil preserves the Alif only upon Waqf.',
    suppressStandardRuleIds: ['madd_tabii_wasl'],
  },
  {
    id: 'alif-sab-sabilaa',
    category: 'al_alifat_as_sab',
    title: 'Al-Alifat as-Sab 5 — As-Sabila',
    arabicTarget: 'السَّبِيلَا',
    normalizedRootKey: 'السبيلا',
    locations: [{ surah: 33, ayah: 67 }],
    waslBehavior: 'Drop the trailing Alif if joining 33:67 into 33:68.',
    waqfBehavior: 'Pronounce the trailing Alif for 2 beats (As-Sabilaa) when stopping at verse end.',
    scholarlyExplanation: 'Sifr Mustatil preserves the Alif only upon Waqf.',
    suppressStandardRuleIds: ['madd_tabii_wasl'],
  },
  {
    id: 'alif-sab-qawarira-15',
    category: 'al_alifat_as_sab',
    title: 'Al-Alifat as-Sab 6 — Qawarira (76:15 Only)',
    arabicTarget: 'قَوَارِيرَا',
    normalizedRootKey: 'قواريرا',
    locations: [{ surah: 76, ayah: 15 }],
    waslBehavior: 'Drop the trailing Alif when joining 76:15 into 76:16 (Qawarira Qawarira).',
    waqfBehavior: 'Pronounce the trailing Alif for 2 beats (Qawariraa) when stopping at the end of 76:15.',
    scholarlyExplanation:
      'Applies ONLY to the first Qawarira at the end of 76:15; the second Qawarira at the start of 76:16 has Sifr Mustadir and drops its Alif in both Wasl and Waqf.',
    suppressStandardRuleIds: ['madd_tabii_wasl'],
  },
  {
    id: 'alif-sab-salasila',
    category: 'al_alifat_as_sab',
    title: 'Al-Alifat as-Sab 7 — Salasila',
    arabicTarget: 'سَلَاسِلَا',
    normalizedRootKey: 'سلاسلا',
    locations: [{ surah: 76, ayah: 4 }],
    waslBehavior: 'Drop the trailing Alif; read short Fathah on Lam (Salasila wa Aghlala).',
    waqfBehavior: 'Two valid ways on Waqf: stop on Lam with Sukoon (Salasil — preferred) OR 2-beat Alif (Salasilaa).',
    scholarlyExplanation: 'Unique among the 7 Alifs in permitting both Sukoon and 2-beat Alif when stopping.',
    suppressStandardRuleIds: ['madd_tabii_wasl'],
    allowedVariants: ['waqf_sukoon_salasil', 'waqf_alif_salasilaa'],
  },
  {
    id: 'sad-seen-yabsutu',
    category: 'sad_seen_orthography',
    title: 'Mandatory Seen — Wayabsutu',
    arabicTarget: 'وَيَبْصُطُ',
    normalizedRootKey: 'ويبصط',
    locations: [{ surah: 2, ayah: 245 }],
    waslBehavior: 'Pronounce pure light Seen (س), never Sad, despite the Uthmani Sad glyph.',
    waqfBehavior: 'Pronounce pure Seen; stop on Ta with Sukoon + Hams.',
    scholarlyExplanation: 'The miniature Seen placed directly beneath the Sad indicates mandatory Seen in Hafs.',
    suppressStandardRuleIds: ['tafkheem_sad'],
  },
  {
    id: 'sad-seen-bastatan',
    category: 'sad_seen_orthography',
    title: 'Mandatory Seen — Bastatan',
    arabicTarget: 'بَصْطَةً',
    normalizedRootKey: 'بصطة',
    locations: [{ surah: 7, ayah: 69 }],
    waslBehavior: 'Pronounce pure light Seen (س), never Sad.',
    waqfBehavior: 'Pronounce pure Seen; stop on Ta Marbutah as Ha Sakinah.',
    scholarlyExplanation: 'Miniature Seen beneath Sad mandates light Seen in Hafs an Asim.',
    suppressStandardRuleIds: ['tafkheem_sad'],
  },
  {
    id: 'sad-seen-musaytirun',
    category: 'sad_seen_orthography',
    title: 'Dual Sad/Seen Allowed — Al-Musaytirun',
    arabicTarget: 'الْمُصَيْطِرُونَ',
    normalizedRootKey: 'المصيطرون',
    locations: [{ surah: 52, ayah: 37 }],
    waslBehavior: 'Both heavy Sad (preferred) and light Seen are valid in Hafs via Shatibiyyah.',
    waqfBehavior: 'Same Sad/Seen choice; stop on Noon with Madd Arid.',
    scholarlyExplanation: 'Miniature Seen beneath Sad signals dual permissibility, with Sad being more widely recited.',
    suppressStandardRuleIds: [],
    allowedVariants: ['sad_primary', 'seen_secondary'],
  },
  {
    id: 'sad-seen-bimusaytir',
    category: 'sad_seen_orthography',
    title: 'Mandatory Sad — Bimusaytir',
    arabicTarget: 'بِمُصَيْطِرٍ',
    normalizedRootKey: 'بمصيطر',
    locations: [{ surah: 88, ayah: 22 }],
    waslBehavior: 'Pronounce pure heavy Sad (ص) only — Seen is not permitted in Hafs here.',
    waqfBehavior: 'Pure heavy Sad; stop on Ra Sakinah with light Tarqiq (preceded by Ya Sakinah).',
    scholarlyExplanation: 'No miniature Seen appears on this word in the Uthmani Mushaf.',
    suppressStandardRuleIds: [],
  },
  {
    id: 'ra-heavy-same-word-istila',
    category: 'ra_exception',
    title: 'Heavy Ra After Kasrah (Same-Word Istila Letter)',
    arabicTarget: 'قِرْطَاسٍ / فِرْقَةٍ / مِرْصَادًا / لَبِالْمِرْصَادِ / إِرْصَادًا',
    normalizedRootKey: 'قرطاس فرقة مرصادا لبالمـرصاد إرصادا',
    locations: [
      { surah: 6, ayah: 7 },
      { surah: 9, ayah: 107 },
      { surah: 9, ayah: 122 },
      { surah: 78, ayah: 21 },
      { surah: 89, ayah: 14 },
    ],
    waslBehavior:
      'Pronounce Ra Sakinah HEAVY (Tafkheem) despite the preceding original Kasrah because an un-kasrah’d Istila letter follows in the same word.',
    waqfBehavior: 'Same heavy Ra.',
    scholarlyExplanation:
      'Occurs in exactly 5 words in the Quran where Ra Sakinah is followed by ط, ق, or ص in the same word.',
    suppressStandardRuleIds: ['tarqiq_ra_after_kasrah'],
  },
  {
    id: 'ra-dual-firqin',
    category: 'ra_exception',
    title: 'Dual Heavy/Light Ra — Firqin',
    arabicTarget: 'فِرْقٍ',
    normalizedRootKey: 'فرق',
    locations: [{ surah: 26, ayah: 63 }],
    waslBehavior:
      'Both light Tarqiq (preferred in Wasl because Qaf carries Kasrah) and heavy Tafkheem are valid.',
    waqfBehavior: 'Heavy Tafkheem is preferred when stopping on Qaf with Sukoon + Qalqalah.',
    scholarlyExplanation: 'The Kasrah on Qaf weakens its Istila pull in continuous reading, allowing both options.',
    suppressStandardRuleIds: ['tarqiq_ra_after_kasrah', 'tafkheem_ra'],
    allowedVariants: ['tarqiq_preferred', 'tafkheem_allowed'],
  },
  {
    id: 'ra-dual-waqf-misr-qitr',
    category: 'ra_exception',
    title: 'Waqf Ra Exceptions — Misr & Al-Qitr',
    arabicTarget: 'مِصْرَ / الْقِطْرِ',
    normalizedRootKey: 'مصر القطر',
    locations: [
      { surah: 10, ayah: 87 },
      { surah: 12, ayah: 21 },
      { surah: 12, ayah: 99 },
      { surah: 34, ayah: 12 },
      { surah: 43, ayah: 51 },
    ],
    waslBehavior: 'Misra has Fathah (heavy); Al-Qitri has Kasrah (light).',
    waqfBehavior:
      'When stopping, both heavy and light Ra are allowed: heavy is preferred on Misr, light is preferred on Al-Qitr.',
    scholarlyExplanation:
      'An Istila letter (ص or ط) intervenes between the initial Kasrah and the terminal Ra Sakinah.',
    suppressStandardRuleIds: [],
    allowedVariants: ['tafkheem_waqf', 'tarqiq_waqf'],
  },
  {
    id: 'silah-exception-yardahu',
    category: 'madd_silah_exception',
    title: 'No Silah Lengthening — Yardahu Lakum',
    arabicTarget: 'يَرْضَهُ لَكُمْ',
    normalizedRootKey: 'يرضه لكم',
    locations: [{ surah: 39, ayah: 7 }],
    waslBehavior:
      'Pronounce a crisp 1-beat short Dammah on Ha (Yardahu lakum) — DO NOT lengthen 2 beats despite sitting between two voweled letters.',
    waqfBehavior: 'Stop on Ha with Sukoon (Yardah).',
    scholarlyExplanation: 'The sole exception where Ha ad-Damir between two vowels drops Madd Silah Sughra.',
    suppressStandardRuleIds: ['madd_silah_sughra'],
  },
  {
    id: 'silah-exception-fihi-muhana',
    category: 'madd_silah_exception',
    title: 'Unexpected Silah Lengthening — Fihi Muhana',
    arabicTarget: 'فِيهِ مُهَانًا',
    normalizedRootKey: 'فيه مهانا',
    locations: [{ surah: 25, ayah: 69 }],
    waslBehavior:
      'Lengthen the Kasrah of Ha for 2 beats (Fihi Muhana) even though Ha is preceded by Ya Sakinah.',
    waqfBehavior: 'Stop on Ha with Sukoon (Fih).',
    scholarlyExplanation: 'The sole place in Hafs where Ha ad-Damir after a Sukoon receives 2-beat Madd Silah.',
    suppressStandardRuleIds: ['no_silah_after_sukoon'],
  },
  {
    id: 'ha-sukoon-mid-reading-arjih-alqih',
    category: 'madd_silah_exception',
    title: 'Unvoweled Ha Mid-Reading — Arjih & Alqih',
    arabicTarget: 'أَرْجِهْ وَأَخَاهُ / فَأَلْقِهْ إِلَيْهِمْ',
    normalizedRootKey: 'أرجه فألقه',
    locations: [
      { surah: 7, ayah: 111 },
      { surah: 26, ayah: 36 },
      { surah: 27, ayah: 28 },
    ],
    waslBehavior: 'Pronounce Ha with crisp Sukoon (no vowel and no Silah) even when continuing.',
    waqfBehavior: 'Stop on Ha with Sukoon.',
    scholarlyExplanation: 'Read with Sukoon on Ha in both Wasl and Waqf in Hafs an Asim.',
    suppressStandardRuleIds: ['madd_silah_sughra'],
  },
  {
    id: 'madd-al-farq-6-places',
    category: 'madd_silah_exception',
    title: 'Madd al-Farq (6-Beat Lazim or Tashil)',
    arabicTarget: 'ءَآلذَّكَرَيْنِ / ءَآللَّهُ / ءَآلْـَٰنَ',
    normalizedRootKey: 'آلذكرين آلله آلآن',
    locations: [
      { surah: 6, ayah: 143 },
      { surah: 6, ayah: 144 },
      { surah: 10, ayah: 51 },
      { surah: 10, ayah: 59 },
      { surah: 10, ayah: 91 },
      { surah: 27, ayah: 59 },
    ],
    waslBehavior:
      'Either stretch the interrogative Hamzah for 6 beats (Madd Lazim Kalimi — preferred) OR apply Tashil to the second Hamzah without stretching.',
    waqfBehavior: 'Same 6-beat Madd Lazim or Tashil at the start of the word.',
    scholarlyExplanation:
      'Distinguishes a question ("Is it Allah...?") from a declarative statement across 3 words (6 total occurrences).',
    suppressStandardRuleIds: ['madd_badal'],
    allowedVariants: ['madd_lazim_6_beats', 'tashil_no_madd'],
  },
  {
    id: 'nuance-daf-duf-rum',
    category: 'word_nuance_hafs',
    title: 'Dual Fathah/Dammah on Dad — Daf / Duf',
    arabicTarget: 'ضَعْفٍ / ضَعْفًا',
    normalizedRootKey: 'ضعف ضعفا',
    locations: [{ surah: 30, ayah: 54 }],
    waslBehavior:
      'Both Fathah (Daf — preferred) and Dammah (Duf) on the Dad are valid across all 3 occurrences in 30:54.',
    waqfBehavior: 'Keep the same vowel choice consistently across the ayah.',
    scholarlyExplanation: 'Both readings are transmitted in Shatibiyyah for Hafs in Surah Ar-Rum 30:54.',
    suppressStandardRuleIds: [],
    allowedVariants: ['fathah_daf', 'dammah_duf'],
  },
  {
    id: 'nuance-ataniya-naml',
    category: 'word_nuance_hafs',
    title: 'Fathah on Ya in Wasl — Ataniya Allah',
    arabicTarget: 'فَمَا آتَانِيَ اللَّهُ',
    normalizedRootKey: 'آتاني الله',
    locations: [{ surah: 27, ayah: 36 }],
    waslBehavior: 'Pronounce Fathah on Ya (Ataniya-llahu) with heavy Lam in Allah.',
    waqfBehavior:
      'Two valid ways on Waqf: keep 2-beat Ya Maddiyyah (Atanii — preferred) OR drop Ya and stop on Noon with Sukoon (Ataan).',
    scholarlyExplanation: 'Unique Fathah on the first-person Ya in Wasl.',
    suppressStandardRuleIds: [],
    allowedVariants: ['waqf_ya_2_beats', 'waqf_noon_sukoon'],
  },
  {
    id: 'nuance-alayhu-ansanihu',
    category: 'word_nuance_hafs',
    title: 'Dammah on Ha After Ya Sakinah — Alayhu & Ansanihu',
    arabicTarget: 'عَلَيْهُ اللَّهَ / وَمَا أَنسَانِيهُ',
    normalizedRootKey: 'عليه الله أنسانيه',
    locations: [
      { surah: 48, ayah: 10 },
      { surah: 18, ayah: 63 },
    ],
    waslBehavior: 'Pronounce Dammah on Ha (Alayhu-llaha [heavy Lam]; Ansanihu illa) instead of Kasrah.',
    waqfBehavior: 'Stop on Ha with Sukoon.',
    scholarlyExplanation: 'Signature Hafs an Asim transmissions in 48:10 and 18:63.',
    suppressStandardRuleIds: [],
  },
  {
    id: 'nuance-wayattaqih',
    category: 'word_nuance_hafs',
    title: 'Kasrah on Qaf + Sukoon on Ha — Wayattaqih',
    arabicTarget: 'وَيَتَّقْهِ',
    normalizedRootKey: 'ويتقه',
    locations: [{ surah: 24, ayah: 52 }],
    waslBehavior: 'Pronounce Kasrah on Qaf and crisp Sukoon (no Silah) on Ha: Wayattaqih fa-ulaika.',
    waqfBehavior: 'Stop on Ha with Sukoon.',
    scholarlyExplanation: 'No Qalqalah on Qaf (since it carries Kasrah) and no Silah on Ha.',
    suppressStandardRuleIds: ['qalqalah_sughra', 'madd_silah_sughra'],
  },
  {
    id: 'basmalah-fatihah-ayah-1',
    category: 'basmalah_exception',
    title: 'Surah Al-Fatihah (1:1) — Mandatory Ayah 1',
    arabicTarget: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
    normalizedRootKey: 'بسم الله الرحمن الرحيم',
    locations: [{ surah: 1, ayah: 1 }],
    waslBehavior:
      'Basmalah IS Ayah 1 of Al-Fatihah in Hafs; Lam of Allah is light (Tarqiq) after Kasrah in Bismi; both Ra letters are heavy.',
    waqfBehavior: 'Stop on Ar-Rahim with 2, 4, or 6 beats of Madd Arid lis-Sukun.',
    scholarlyExplanation:
      'Never treat 1:1 as an unnumbered header; omitting it reduces Al-Fatihah from 7 ayahs to 6.',
    suppressStandardRuleIds: ['tafkheem_lam_allah'],
  },
  {
    id: 'basmalah-tawbah-omitted',
    category: 'basmalah_exception',
    title: 'Surah At-Tawbah (9:1) — No Basmalah & 3 Link Options (8:75 -> 9:1)',
    arabicTarget: 'عَلِيمٌ  بَرَاءَةٌ مِّنَ اللَّهِ',
    normalizedRootKey: 'عليم براءة',
    locations: [
      { surah: 8, ayah: 75 },
      { surah: 9, ayah: 1 },
    ],
    waslBehavior:
      'Never recite Basmalah at the start of Surah 9. Linking 8:75 to 9:1 allows 3 ways: (1) Waqf with breath, (2) breathless Sakt on Alim, or (3) continuous Wasl with 2-beat Iqlab (Alimum-Bara’ah).',
    waqfBehavior: 'Stop on Alim (2/4/6 Madd Arid), breathe, and start Bara’atun directly.',
    scholarlyExplanation:
      'Surah At-Tawbah is the sole Surah in the Mushaf without an opening Basmalah.',
    suppressStandardRuleIds: ['missing_basmalah_header', 'ibtida_mid_phrase_penalty'],
    allowedVariants: ['waqf_breath', 'sakt_breathless', 'wasl_iqlab'],
  },
  {
    id: 'basmalah-naml-mid-ayah',
    category: 'basmalah_exception',
    title: 'Surah An-Naml (27:30) — Mid-Ayah Basmalah',
    arabicTarget: 'إِنَّهُ مِن سُلَيْمَانَ وَإِنَّهُ بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
    normalizedRootKey: 'إنه من سليمان وإنه بسم الله الرحمن الرحيم',
    locations: [{ surah: 27, ayah: 30 }],
    waslBehavior:
      'Recite the Basmalah naturally as part of Ayah 30 (letter of Prophet Sulayman); do not insert a duplicate Basmalah before starting 27:30.',
    waqfBehavior: 'Stop on Ar-Rahim with 2/4/6 beats of Madd Arid lis-Sukun.',
    scholarlyExplanation: 'Surah An-Naml contains two Basmalahs: the opening Surah header and mid-verse 27:30.',
    suppressStandardRuleIds: ['tafkheem_lam_allah'],
  },
  {
    id: 'hamzat-wasl-double-hamzah',
    category: 'hamzat_wasl_double_hamzah',
    title: 'Hamzat al-Wasl Double-Hamzah Conversion (Ibtida)',
    arabicTarget: 'ائْتُونِي / ائْذَن لِّي / ائْتِ / ائْتِنَا / ائْتِيَا',
    normalizedRootKey: 'ائتوني ائذن ائت ائتنا ائتيا',
    locations: [
      { surah: 7, ayah: 70 },
      { surah: 8, ayah: 32 },
      { surah: 9, ayah: 49 },
      { surah: 10, ayah: 15 },
      { surah: 10, ayah: 79 },
      { surah: 12, ayah: 50 },
      { surah: 29, ayah: 29 },
      { surah: 41, ayah: 11 },
      { surah: 46, ayah: 4 },
    ],
    waslBehavior: 'When joined to the preceding word, Hamzat al-Wasl drops and the second Hamzah remains a crisp glottal stop.',
    waqfBehavior:
      'When starting directly on these verbs (Ibtida), pronounce Hamzat al-Wasl with Kasrah and convert the second Hamzah into a 2-beat Ya Maddiyyah (Iituni, Iidhan li, Iiti, Iitina, Iitiya).',
    scholarlyExplanation:
      'Arabic avoids starting a word with two consecutive Hamzahs, converting the second Hamzah Sakinah into a Madd letter matching the initial Kasrah.',
    suppressStandardRuleIds: ['hamzat_qat_glottal'],
  },
];

export function getExceptionsForAyah(surah: number, ayah: number): TajweedExceptionEntry[] {
  return HAFS_TAJWEED_EXCEPTIONS.filter((entry) =>
    entry.locations.some((loc) => loc.surah === surah && loc.ayah === ayah)
  );
}

export function matchWordTajweedException(
  surah: number,
  ayah: number,
  normalizedWord: string
): TajweedExceptionEntry | undefined {
  const clean = normalizedWord.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '').trim();
  if (!clean) return undefined;
  return HAFS_TAJWEED_EXCEPTIONS.find((entry) => {
    const coordMatch = entry.locations.some((loc) => loc.surah === surah && loc.ayah === ayah);
    if (!coordMatch && !entry.isGlobalWord) return false;
    return entry.normalizedRootKey.split(/\s+/).some((token) => clean.includes(token) || token.includes(clean));
  });
}
