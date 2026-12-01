// ============================================================================
// data/tajweedExceptions.ts — Complete Hafs 'an 'Asim (Shatibiyyah)
// Classical Exceptions, Basmalah Transitions, Al-Alifat as-Sab', and
// False-Positive Penalty Guardrails
// ============================================================================

export type HafsExceptionCategory =
  | 'basmalah'
  | 'izhar_mutlaq'
  | 'idgham_mutajanisayn'
  | 'idgham_mutaqaribayn'
  | 'sakt'
  | 'riwayah_special'
  | 'alifat_saba'
  | 'sad_seen'
  | 'ra_istila'
  | 'silah_exception'
  | 'madd_al_farq'
  | 'muqattaat_izhar';

export interface HafsTajweedException {
  id: string;
  category: HafsExceptionCategory;
  title: string;
  arabicTitle: string;
  /** Diacritic-stripped tokens/roots matched against ayah words */
  matchTokens: string[];
  /** Optional location filter (e.g. [18, 1]) so context-bound rules don't over-fire */
  locations?: Array<{ surah: number; ayah: number }>;
  displayArabic: string;
  riwayahRule: string;
  falsePositiveGuard: string;
  reference: string;
}

export interface BasmalahRuleEntry {
  id: string;
  title: string;
  arabicTitle: string;
  summary: string;
  validPatterns?: string[];
  forbiddenPattern?: string;
  microAuditChecks?: string[];
  surahs?: number[];
}

export const BASMALAH_RULES_AND_EXCEPTIONS: BasmalahRuleEntry[] = [
  {
    id: 'basmalah_fatihah_1_1',
    title: 'Surah Al-Fatihah (1:1) — Mandatory Ayah 1',
    arabicTitle: 'البسملة في الفاتحة آيةً مستقلة',
    summary:
      'In Hafs ’an ’Asim, بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ is counted as mandatory Ayah 1 (001001) of Surah Al-Fatihah, never an unnumbered chapter header.',
    surahs: [1],
  },
  {
    id: 'basmalah_tawbah_9_1',
    title: 'Surah At-Tawbah (9:1) — No Basmalah & 3 Valid 8:75 → 9:1 Transitions',
    arabicTitle: 'انعدام البسملة في سورة التوبة',
    summary:
      'Surah At-Tawbah has no Basmalah header or audio. When transitioning from Al-Anfal 8:75 (إِنَّ اللَّهَ بِكُلِّ شَيْءٍ عَلِيمٌ) into At-Tawbah 9:1 (بَرَاءَةٌ), all 3 classical transitions are valid:',
    validPatterns: [
      '1. Waqf (Stop with breath after عَلِيمٌ, then begin بَرَاءَةٌ)',
      '2. Sakt (Breathless ~2-beat pause on عَلِيمٌ without dropping Tanween, then بَرَاءَةٌ)',
      '3. Wasl (Continuous join applying 2-beat Iqlab on عَلِيمٌ بَرَاءَةٌ)',
    ],
    surahs: [9],
  },
  {
    id: 'basmalah_bayn_as_suratayn',
    title: 'Bayn as-Suratayn (Inter-Surah Transitions) — 3 Valid, 1 Forbidden',
    arabicTitle: 'أوجه الاستعاذة والبسملة بين السور',
    summary:
      'When joining the end of any Surah into the Basmalah and start of the next Surah, three patterns are valid and one is strictly forbidden:',
    validPatterns: [
      '1. Qat’ al-Kull: Stop after Surah → Stop after Basmalah → Begin next Surah',
      '2. Wasl al-Kull: Join end of Surah + Basmalah + start of next Surah in one breath',
      '3. Stop after Surah → Join Basmalah directly into the start of the next Surah',
    ],
    forbiddenPattern:
      'Forbidden: Joining the end of the previous Surah into the Basmalah and then stopping on الرَّحِيمِ before starting the next Surah (makes Basmalah appear as the closing ayah of the previous Surah).',
  },
  {
    id: 'basmalah_naml_27_30',
    title: 'Surah An-Naml (27:30) — Embedded Mid-Ayah Basmalah',
    arabicTitle: 'بسملة سورة النمل في الآية ٣٠',
    summary:
      'The Basmalah inside 27:30 (إِنَّهُ مِن سُلَيْمَانَ وَإِنَّهُ بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ) is part of the Quranic text itself; do not treat it as a Surah divider or duplicate mid-Surah Basmalah prompt.',
    surahs: [27],
  },
  {
    id: 'basmalah_micro_audit',
    title: 'Basmalah Micro-Audit (Tarqiq, Tafkheem & Calibrated Madd)',
    arabicTitle: 'التدقيق الصوتي للبسملة',
    summary:
      'Every recitation of بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ must uphold four articulatory invariants:',
    microAuditChecks: [
      'Light Tarqiq on Lam al-Jalalah in اللَّهِ because it is preceded by Kasrah in بِسْمِ',
      'Heavy Tafkheem on both Ra letters in الرَّحْمَٰنِ and الرَّحِيمِ (Fathah + Kasrah-after-shaddah-Ra)',
      '2-beat Madd Tabi’i on the dagger Alif of الرَّحْمَٰنِ (avoid over-stretching or clipping)',
      'Consistent 2, 4, or 6-beat Madd ’Arid lis-Sukun on الرَّحِيمِ matching your session cadence',
    ],
  },
];

export const HAFS_TAJWEED_EXCEPTIONS: HafsTajweedException[] = [
  // ── 2. Izhar Mutlaq ──────────────────────────────────────────────────────
  {
    id: 'izhar_mutlaq_4',
    category: 'izhar_mutlaq',
    title: 'Izhar Mutlaq (Within-Word Noon Sakinah)',
    arabicTitle: 'الإظهار المطلق',
    matchTokens: ['الدنيا', 'بنيان', 'قنوان', 'صنوان'],
    displayArabic: 'الدُّنْيَا · بُنْيَانٌ · قِنْوَانٌ · صِنْوَانٌ',
    riwayahRule:
      'When Noon Sakinah is followed by Ya or Waw inside the SAME word (only 4 words in the Quran), pronounce a crisp clear Izhar without Idgham or nasal merging.',
    falsePositiveGuard:
      'Prevents false Idgham-with-Ghunnah alerts on single-word Noon + Ya/Waw clusters.',
    reference: '6:99, 13:4, 61:4, 2:85',
  },

  // ── 3. Idgham Mutajanisayn & Mutaqaribayn ────────────────────────────────
  {
    id: 'idgham_mutajanisayn_ahat_basat',
    category: 'idgham_mutajanisayn',
    title: 'Idgham Mutajanisayn Naqis (ط → ت)',
    arabicTitle: 'إدغام المتجانسين الناقص',
    matchTokens: ['احطت', 'بسطت', 'فرطتم', 'فرطت'],
    locations: [
      { surah: 27, ayah: 22 },
      { surah: 5, ayah: 28 },
      { surah: 12, ayah: 80 },
      { surah: 39, ayah: 56 },
    ],
    displayArabic: 'أَحَطتُ · بَسَطتَ',
    riwayahRule:
      'Incomplete assimilation: preserve the heavy Isti’la / Itbaq posture of الطاء without Qalqalah, then release into التاء.',
    falsePositiveGuard: 'Suppresses false Qalqalah-missing alerts on silent ط before ت.',
    reference: '27:22, 5:28',
  },
  {
    id: 'idgham_mutajanisayn_irkab_yalhath',
    category: 'idgham_mutajanisayn',
    title: 'Idgham Mutajanisayn Kamil (ب→م & ث→ذ)',
    arabicTitle: 'إدغام المتجانسين الكامل',
    matchTokens: ['اركب', 'يلهث'],
    locations: [
      { surah: 11, ayah: 42 },
      { surah: 7, ayah: 176 },
    ],
    displayArabic: 'ارْكَب مَّعَنَا · يَلْهَث ذَّٰلِكَ',
    riwayahRule:
      'Complete assimilation: Ba merges completely into Meem with 2-beat Ghunnah (ارْكَمَّعَنَا); Tha merges completely into Dhal (يَلْهَذَّٰلِكَ).',
    falsePositiveGuard: 'Suppresses false Qalqalah alerts on silent ب in ارْكَب مَّعَنَا.',
    reference: '11:42, 7:176',
  },
  {
    id: 'idgham_mutaqaribayn_nakhluqkum',
    category: 'idgham_mutaqaribayn',
    title: 'Idgham Mutaqaribayn (ق → ك)',
    arabicTitle: 'إدغام المتقاربين',
    matchTokens: ['نخلقكم'],
    locations: [{ surah: 77, ayah: 20 }],
    displayArabic: 'أَلَمْ نَخْلُقكُّم',
    riwayahRule:
      'Qaf assimilates completely into Kaf (preferred Kamil reading in Hafs via Shatibiyyah) — pronounce as a doubled Kaf without Qalqalah on Qaf.',
    falsePositiveGuard: 'Suppresses false Qalqalah alerts on Qaf Sakinah inside نَخْلُقكُّم.',
    reference: '77:20',
  },

  // ── 4. The 4 Mandatory Saktat ────────────────────────────────────────────
  {
    id: 'sakt_kahf_18_1',
    category: 'sakt',
    title: 'Mandatory Sakt 1/4 — Al-Kahf (18:1–2)',
    arabicTitle: 'السكت الواجب — الكهف',
    matchTokens: ['عوجا'],
    locations: [{ surah: 18, ayah: 1 }],
    displayArabic: 'عِوَجًا ۜ قَيِّمًا',
    riwayahRule:
      'Pause ~2 beats without taking a breath when joining 18:1 into 18:2 (reading عِوَجَا with Alif Iwad before silent pause, then قَيِّمًا).',
    falsePositiveGuard: 'Does not penalize the breathless Sakt gap as broken Ibtida.',
    reference: '18:1–2',
  },
  {
    id: 'sakt_yasin_36_52',
    category: 'sakt',
    title: 'Mandatory Sakt 2/4 — Ya-Sin (36:52)',
    arabicTitle: 'السكت الواجب — يس',
    matchTokens: ['مرقدنا'],
    locations: [{ surah: 36, ayah: 52 }],
    displayArabic: 'مِن مَّرْقَدِنَا ۜ هَٰذَا',
    riwayahRule:
      'Brief breathless pause (~2 beats) after مَّرْقَدِنَا before هَٰذَا to separate the disbelievers’ question from the angels’ reply.',
    falsePositiveGuard: 'Does not penalize the breathless Sakt gap as broken Ibtida.',
    reference: '36:52',
  },
  {
    id: 'sakt_qiyamah_75_27',
    category: 'sakt',
    title: 'Mandatory Sakt 3/4 — Al-Qiyamah (75:27)',
    arabicTitle: 'السكت الواجب — القيامة',
    matchTokens: ['من'],
    locations: [{ surah: 75, ayah: 27 }],
    displayArabic: 'مَنْ ۜ رَاقٍ',
    riwayahRule:
      'Breathless Sakt on مَنْ prevents Idgham Bila Ghunnah into رَاقٍ — pronounce clear Noon Sakinah, pause ~2 beats without breath, then رَاقٍ.',
    falsePositiveGuard: 'Suppresses Idgham-bila-Ghunnah expectations across ن + ر.',
    reference: '75:27',
  },
  {
    id: 'sakt_mutaffifin_83_14',
    category: 'sakt',
    title: 'Mandatory Sakt 4/4 — Al-Mutaffifin (83:14)',
    arabicTitle: 'السكت الواجب — المطففين',
    matchTokens: ['بل'],
    locations: [{ surah: 83, ayah: 14 }],
    displayArabic: 'بَلْ ۜ رَانَ',
    riwayahRule:
      'Breathless Sakt on بَلْ prevents Lam→Ra assimilation — pronounce clear Lam Sakinah, pause ~2 beats without breath, then رَانَ.',
    falsePositiveGuard: 'Suppresses Lam→Ra assimilation expectations across بَلْ + رَانَ.',
    reference: '83:14',
  },

  // ── 5. Imalah, Tashil, Ishmam, Naql ──────────────────────────────────────
  {
    id: 'riwayah_imalah_majraha',
    category: 'riwayah_special',
    title: 'Imalah Kubra (Major Vowel Inclination)',
    arabicTitle: 'الإمالة الكبرى',
    matchTokens: ['مجراها', 'مجرىها'],
    locations: [{ surah: 11, ayah: 41 }],
    displayArabic: 'مَجْرَاهَا',
    riwayahRule:
      'The ONLY Imalah in Hafs ’an ’Asim: incline the Fathah + Alif of الرَّاء halfway toward Kasrah/Ya (sounding like maj-ray-ha with light Ra).',
    falsePositiveGuard: 'Allows inclined F1/F2 vowel formants instead of flagging standard Fathah mismatch.',
    reference: '11:41',
  },
  {
    id: 'riwayah_tashil_aajamiyyun',
    category: 'riwayah_special',
    title: 'Tashil (Softened Second Hamzah)',
    arabicTitle: 'التسهيل',
    matchTokens: ['اعجمي', 'ءاعجمي', 'أأعجمي'],
    locations: [{ surah: 41, ayah: 44 }],
    displayArabic: 'أَأَعْجَمِيٌّ',
    riwayahRule:
      'Pronounce the first Hamzah clearly, then soften the second Hamzah halfway between Hamzah and Alif (no glottal stop or Madd).',
    falsePositiveGuard: 'Does not require a hard glottal stop on the second Hamzah.',
    reference: '41:44',
  },
  {
    id: 'riwayah_ishmam_tamanna',
    category: 'riwayah_special',
    title: 'Ishmam / Rawm — Yusuf (12:11)',
    arabicTitle: 'الإشمام / الروم',
    matchTokens: ['تامنا', 'تأمنا'],
    locations: [{ surah: 12, ayah: 11 }],
    displayArabic: 'لَا تَأْمَنَّا',
    riwayahRule:
      'Round the lips silently toward Dammah mid-way through the 2-beat Noon Mushaddadah Ghunnah (Ishmam), or lightly hint the Dammah (Rawm).',
    falsePositiveGuard: 'Accepts 2-beat Ghunnah with subtle lip-rounding acoustic shift.',
    reference: '12:11',
  },
  {
    id: 'riwayah_naql_bisalismu',
    category: 'riwayah_special',
    title: 'Iltiqa’ as-Sakinayn (Kasrah Link) — Al-Hujurat (49:11)',
    arabicTitle: 'التقاء الساكنين / النقل',
    matchTokens: ['الاسم', 'لسم'],
    locations: [{ surah: 49, ayah: 11 }],
    displayArabic: 'بِئْسَ الِاسْمُ',
    riwayahRule:
      'Drop the Hamzat al-Wasl and read the Lam with a clear Kasrah (bi’sal-ismu), avoiding any pause or extra vowel.',
    falsePositiveGuard: 'Does not flag missing Hamzah articulation on الِاسْمُ.',
    reference: '49:11',
  },

  // ── 6. Al-Alifat as-Sab' (The 7 Special Alifs) ───────────────────────────
  {
    id: 'alifat_saba_ana',
    category: 'alifat_saba',
    title: 'Al-Alifat as-Sab’ — أَنَا (Pronounced on Waqf Only)',
    arabicTitle: 'الألفات السبع — أَنَا',
    matchTokens: ['انا'],
    displayArabic: 'أَنَا',
    riwayahRule:
      'Drop the final Alif in continuous Wasl (read short Fathah ana); stretch 2 beats ONLY when stopping (Waqf) on أَنَا.',
    falsePositiveGuard: 'Prevents false "clipped Madd Tabi’i" errors on أَنَا in Wasl.',
    reference: 'Throughout Quran',
  },
  {
    id: 'alifat_saba_special_6',
    category: 'alifat_saba',
    title: 'Al-Alifat as-Sab’ — Six Contextual Words (2-beat on Waqf, Dropped on Wasl)',
    arabicTitle: 'الألفات السبع — لَٰكِنَّا والظُّنُونَا وأخواتها',
    matchTokens: ['لكنا', 'الظنونا', 'الرسولا', 'السبيلا', 'قواريرا', 'سلاسلا'],
    locations: [
      { surah: 18, ayah: 38 },
      { surah: 33, ayah: 10 },
      { surah: 33, ayah: 66 },
      { surah: 33, ayah: 67 },
      { surah: 76, ayah: 4 },
      { surah: 76, ayah: 15 },
    ],
    displayArabic: 'لَٰكِنَّا · الظُّنُونَا · الرَّسُولَا · السَّبِيلَا · قَوَارِيرَا · سَلَاسِلَا',
    riwayahRule:
      'Keep the final Alif silent (short Fathah) when continuing in Wasl; lengthen 2 beats when stopping (Waqf). Note: on سَلَاسِلَا (76:4) stopping with either Sukoon or 2-beat Alif is valid.',
    falsePositiveGuard: 'Suppresses false Madd Tabi’i penalties when read short in Wasl.',
    reference: '18:38, 33:10/66/67, 76:4, 76:15',
  },

  // ── 7. Sad/Seen, Isti'la Ra, Silah Exception, Madd al-Farq & Muqatta'at ──
  {
    id: 'sad_seen_yabsutu_bastatan',
    category: 'sad_seen',
    title: 'Orthographic Sad Read Strictly as Seen',
    arabicTitle: 'السين المرسومة صاداً وجوباً',
    matchTokens: ['يبصط', 'ويبصط', 'بصطة'],
    locations: [
      { surah: 2, ayah: 245 },
      { surah: 7, ayah: 69 },
    ],
    displayArabic: 'وَيَبْصُطُ · بَصْطَةً',
    riwayahRule:
      'Although written with ص (with a small س above), Hafs ’an ’Asim reads both strictly with a pure light Seen (س).',
    falsePositiveGuard: 'Avoids false Tafkheem expectations on ص orthography.',
    reference: '2:245, 7:69',
  },
  {
    id: 'sad_seen_musaytirun',
    category: 'sad_seen',
    title: 'Permissible Sad or Seen — Al-Musaytirun (52:37)',
    arabicTitle: 'جواز الصاد والسين',
    matchTokens: ['المصيطرون'],
    locations: [{ surah: 52, ayah: 37 }],
    displayArabic: 'الْمُصَيْطِرُونَ',
    riwayahRule:
      'Both pure Sad (ص) and pure Seen (س) are authentic in Hafs ’an ’Asim (Sad is slightly more prevalent in Shatibiyyah).',
    falsePositiveGuard: 'Accepts either Sad or Seen acoustic signature.',
    reference: '52:37',
  },
  {
    id: 'sad_seen_bimusaytir',
    category: 'sad_seen',
    title: 'Orthographic Sad Read Strictly as Sad — Al-Ghashiyah (88:22)',
    arabicTitle: 'وجوب الصاد',
    matchTokens: ['بمصيطر'],
    locations: [{ surah: 88, ayah: 22 }],
    displayArabic: 'بِمُصَيْطِرٍ',
    riwayahRule:
      'Read strictly with heavy Sad (ص) in Hafs ’an ’Asim (never Seen).',
    falsePositiveGuard: 'Enforces Sad Tafkheem rather than Seen.',
    reference: '88:22',
  },
  {
    id: 'ra_istila_same_word',
    category: 'ra_istila',
    title: 'Same-Word Isti’la Ra (Mandatory Heavy Tafkheem)',
    arabicTitle: 'تفخيم الراء الساكنة بعد كسر قبل حرف استعلاء',
    matchTokens: ['قرطاس', 'فرقة', 'مرصادا', 'لبالمرصاد', 'ارصادا'],
    displayArabic: 'قِرْطَاسٍ · فِرْقَةٍ · مِرْصَادًا · لَبِالْمِرْصَادِ',
    riwayahRule:
      'Even though Ra Sakinah is preceded by Kasrah, it is followed immediately in the SAME word by an un-kasra’d Isti’la letter (ط / ق / ص), forcing heavy Tafkheem.',
    falsePositiveGuard: 'Overrides naive "Kasrah-before-Ra = Tarqiq" checks.',
    reference: '6:7, 9:122, 78:21, 89:14',
  },
  {
    id: 'ra_istila_firqin',
    category: 'ra_istila',
    title: 'Both Tafkheem & Tarqiq Valid — Ash-Shu’ara (26:63)',
    arabicTitle: 'جواز الوجهين في فِرْقٍ',
    matchTokens: ['فرق'],
    locations: [{ surah: 26, ayah: 63 }],
    displayArabic: 'فِرْقٍ',
    riwayahRule:
      'Because the Qaf following Ra Sakinah carries a Kasrah, both Tarqiq (light — preferred in Wasl) and Tafkheem (heavy) are valid.',
    falsePositiveGuard: 'Accepts both light and heavy Ra formant profiles on 26:63.',
    reference: '26:63',
  },
  {
    id: 'silah_exception_yardahu',
    category: 'silah_exception',
    title: 'No Madd Silah Exception — Az-Zumar (39:7)',
    arabicTitle: 'قصر هاء الضمير في يَرْضَهُ لَكُمْ',
    matchTokens: ['يرضه'],
    locations: [{ surah: 39, ayah: 7 }],
    displayArabic: 'يَرْضَهُ لَكُمْ',
    riwayahRule:
      'Even though Ha ad-Damir sits between two voweled letters, Hafs omits Madd Silah Sughra here — pronounce with a crisp short Dammah (yardahu lakum).',
    falsePositiveGuard: 'Suppresses false "clipped Silah Sughra" alerts on 39:7.',
    reference: '39:7',
  },
  {
    id: 'madd_al_farq_3',
    category: 'madd_al_farq',
    title: 'Madd al-Farq (6-Beat Interrogative Lazim or Tashil)',
    arabicTitle: 'مد الفرق',
    matchTokens: ['الذكرين', 'ءالذكرين', 'الله', 'ءالله', 'الان', 'ءالان', 'آلآن'],
    locations: [
      { surah: 6, ayah: 143 },
      { surah: 6, ayah: 144 },
      { surah: 10, ayah: 51 },
      { surah: 10, ayah: 59 },
      { surah: 10, ayah: 91 },
      { surah: 27, ayah: 59 },
    ],
    displayArabic: 'ءَآلذَّكَرَيْنِ · ءَآللَّهُ · ءَآلْـَٰنَ',
    riwayahRule:
      'Interrogative Hamzah before Hamzat al-Wasl: stretch 6 beats (Madd Lazim Kalimi) OR apply Tashil on the second Hamzah.',
    falsePositiveGuard: 'Accepts both 6-beat Ibdaal and Tashil readings.',
    reference: '6:143–144, 10:51/59/91, 27:59',
  },
  {
    id: 'muqattaat_izhar_yasin_nun',
    category: 'muqattaat_izhar',
    title: 'Muqatta’at Wasl Izhar (يس وَالْقُرْآنِ & ن وَالْقَلَمِ)',
    arabicTitle: 'إظهار النون عند الواو في يس ون',
    matchTokens: ['يس', 'ن'],
    locations: [
      { surah: 36, ayah: 1 },
      { surah: 68, ayah: 1 },
    ],
    displayArabic: 'يسٓ ۚ وَالْقُرْآنِ · نٓ ۚ وَالْقَلَمِ',
    riwayahRule:
      'In Hafs ’an ’Asim via Shatibiyyah, when joining يس (36:1) or ن (68:1) to the following Waw, pronounce the final Noon clearly (Izhar) with NO Idgham.',
    falsePositiveGuard: 'Suppresses false Idgham-with-Ghunnah expectations across ن + و.',
    reference: '36:1–2, 68:1',
  },
];

function normalizeForExceptionMatch(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u0610-\u061A]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .trim();
}

/**
 * Finds all classical Hafs 'an 'Asim exceptions matching a given Arabic word
 * and optional (surah, ayah) context.
 */
export function findHafsExceptionsForWord(
  arabicWord: string,
  surahNumber?: number,
  ayahNumber?: number
): HafsTajweedException[] {
  const norm = normalizeForExceptionMatch(arabicWord);
  if (!norm) return [];

  return HAFS_TAJWEED_EXCEPTIONS.filter((exc) => {
    if (exc.locations && surahNumber !== undefined && ayahNumber !== undefined) {
      const locMatch = exc.locations.some(
        (loc) => loc.surah === surahNumber && loc.ayah === ayahNumber
      );
      if (!locMatch) return false;
    }
    return exc.matchTokens.some((tok) => {
      const normTok = normalizeForExceptionMatch(tok);
      return norm === normTok || norm.includes(normTok);
    });
  });
}

export type SurahBasmalahPolicy = 'fatihah_ayah_1' | 'omit_tawbah' | 'embedded_27_30' | 'standard_header';

export function getBasmalahPolicyForSurah(
  surahNumber: number,
  ayahNumber?: number
): SurahBasmalahPolicy {
  if (surahNumber === 1) return 'fatihah_ayah_1';
  if (surahNumber === 9) return 'omit_tawbah';
  if (surahNumber === 27 && ayahNumber === 30) return 'embedded_27_30';
  return 'standard_header';
}
