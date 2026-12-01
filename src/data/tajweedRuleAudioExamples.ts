// ============================================================================
// data/tajweedRuleAudioExamples.ts — Canonical Qari Ayah Coordinates,
// Word-Window Slices & Confusion-Pair Contrast Examples for Every Tajweed Rule
// ============================================================================

export interface RuleContrastExample {
  surah: number;
  ayah: number;
  label: string;
  phraseArabic: string;
  startWordIndex: number;
  endWordIndex: number;
  totalWordsInAyah: number;
}

export interface RuleAudioExample {
  ruleId: string;
  surah: number;
  ayah: number;
  phraseArabic: string;
  startWordIndex: number;
  endWordIndex: number;
  totalWordsInAyah: number;
  contrastAyah?: RuleContrastExample;
}

export const TAJWEED_RULE_AUDIO_EXAMPLES: Record<string, RuleAudioExample> = {
  // ── TajweedTest Stages & Core Syllabus Rules ──────────────────────────────
  'hafs-01-makharij': {
    ruleId: 'hafs-01-makharij',
    surah: 1,
    ayah: 6,
    phraseArabic: 'اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ',
    startWordIndex: 1,
    endWordIndex: 2,
    totalWordsInAyah: 3,
    contrastAyah: {
      surah: 1,
      ayah: 2,
      label: 'Contrast: Light Tarqiq (لِلَّهِ)',
      phraseArabic: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ',
      startWordIndex: 1,
      endWordIndex: 1,
      totalWordsInAyah: 4,
    },
  },
  'hafs-02-izhar': {
    ruleId: 'hafs-02-izhar',
    surah: 108,
    ayah: 2,
    phraseArabic: 'فَصَلِّ لِرَبِّكَ وَانْحَرْ',
    startWordIndex: 2,
    endWordIndex: 2,
    totalWordsInAyah: 3,
    contrastAyah: {
      surah: 113,
      ayah: 2,
      label: 'Contrast: Ikhfa Haqiqi (مِن شَرِّ)',
      phraseArabic: 'مِن شَرِّ مَا خَلَقَ',
      startWordIndex: 0,
      endWordIndex: 1,
      totalWordsInAyah: 4,
    },
  },
  'hafs-03-idgham': {
    ruleId: 'hafs-03-idgham',
    surah: 99,
    ayah: 7,
    phraseArabic: 'فَمَن يَعْمَلْ مِثْقَالَ ذَرَّةٍ خَيْرًا يَرَهُ',
    startWordIndex: 0,
    endWordIndex: 1,
    totalWordsInAyah: 6,
    contrastAyah: {
      surah: 112,
      ayah: 4,
      label: 'Contrast: Idgham Bila Ghunnah (يَكُن لَّهُ)',
      phraseArabic: 'وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ',
      startWordIndex: 2,
      endWordIndex: 3,
      totalWordsInAyah: 6,
    },
  },
  'hafs-04-iqlab-ikhfa': {
    ruleId: 'hafs-04-iqlab-ikhfa',
    surah: 104,
    ayah: 4,
    phraseArabic: 'كَلَّا ۖ لَيُنبَذَنَّ فِي الْحُطَمَةِ',
    startWordIndex: 1,
    endWordIndex: 1,
    totalWordsInAyah: 4,
    contrastAyah: {
      surah: 108,
      ayah: 2,
      label: 'Contrast: Clear Izhar (وَانْحَرْ)',
      phraseArabic: 'فَصَلِّ لِرَبِّكَ وَانْحَرْ',
      startWordIndex: 2,
      endWordIndex: 2,
      totalWordsInAyah: 3,
    },
  },
  'hafs-05-meem-sakinah': {
    ruleId: 'hafs-05-meem-sakinah',
    surah: 105,
    ayah: 4,
    phraseArabic: 'تَرْمِيهِم بِحِجَارَةٍ مِّن سِجِّيلٍ',
    startWordIndex: 0,
    endWordIndex: 1,
    totalWordsInAyah: 4,
    contrastAyah: {
      surah: 105,
      ayah: 1,
      label: 'Contrast: Izhar Shafawi (أَلَمْ تَرَ)',
      phraseArabic: 'أَلَمْ تَرَ كَيْفَ فَعَلَ رَبُّكَ بِأَصْحَابِ الْفِيلِ',
      startWordIndex: 0,
      endWordIndex: 1,
      totalWordsInAyah: 7,
    },
  },
  'hafs-06-mushaddadah': {
    ruleId: 'hafs-06-mushaddadah',
    surah: 114,
    ayah: 1,
    phraseArabic: 'قُلْ أَعُوذُ بِرَبِّ النَّاسِ',
    startWordIndex: 2,
    endWordIndex: 3,
    totalWordsInAyah: 4,
  },
  'hafs-07-qalqalah': {
    ruleId: 'hafs-07-qalqalah',
    surah: 112,
    ayah: 1,
    phraseArabic: 'قُلْ هُوَ اللَّهُ أَحَدٌ',
    startWordIndex: 3,
    endWordIndex: 3,
    totalWordsInAyah: 4,
    contrastAyah: {
      surah: 112,
      ayah: 1,
      label: 'Contrast: Still Sukoon (قُلْ)',
      phraseArabic: 'قُلْ هُوَ اللَّهُ أَحَدٌ',
      startWordIndex: 0,
      endWordIndex: 0,
      totalWordsInAyah: 4,
    },
  },
  'hafs-08-tafkheem-raa': {
    ruleId: 'hafs-08-tafkheem-raa',
    surah: 1,
    ayah: 1,
    phraseArabic: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
    startWordIndex: 1,
    endWordIndex: 3,
    totalWordsInAyah: 4,
    contrastAyah: {
      surah: 1,
      ayah: 2,
      label: 'Contrast: Heavy Lam/Ra vs Light Lam',
      phraseArabic: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ',
      startWordIndex: 1,
      endWordIndex: 2,
      totalWordsInAyah: 4,
    },
  },
  'hafs-09-lam-idgham': {
    ruleId: 'hafs-09-lam-idgham',
    surah: 1,
    ayah: 6,
    phraseArabic: 'اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ',
    startWordIndex: 1,
    endWordIndex: 2,
    totalWordsInAyah: 3,
  },
  'hafs-10-madd-natural': {
    ruleId: 'hafs-10-madd-natural',
    surah: 1,
    ayah: 2,
    phraseArabic: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ',
    startWordIndex: 3,
    endWordIndex: 3,
    totalWordsInAyah: 4,
    contrastAyah: {
      surah: 1,
      ayah: 7,
      label: 'Contrast: 6-Beat Madd Lazim (الضَّالِّينَ)',
      phraseArabic: 'وَلَا الضَّالِّينَ',
      startWordIndex: 8,
      endWordIndex: 8,
      totalWordsInAyah: 9,
    },
  },
  'hafs-11-madd-extended': {
    ruleId: 'hafs-11-madd-extended',
    surah: 1,
    ayah: 7,
    phraseArabic: 'وَلَا الضَّالِّينَ',
    startWordIndex: 7,
    endWordIndex: 8,
    totalWordsInAyah: 9,
    contrastAyah: {
      surah: 1,
      ayah: 2,
      label: 'Contrast: 2-Beat Madd Tabii',
      phraseArabic: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ',
      startWordIndex: 3,
      endWordIndex: 3,
      totalWordsInAyah: 4,
    },
  },
  'hafs-12-mufradat': {
    ruleId: 'hafs-12-mufradat',
    surah: 18,
    ayah: 1,
    phraseArabic: 'وَلَمْ يَجْعَل لَّهُ عِوَجَا',
    startWordIndex: 11,
    endWordIndex: 13,
    totalWordsInAyah: 14,
  },

  // ── TajweedRuleKind & Syllabus Aliases ───────────────────────────────────
  tafkheem_istila: {
    ruleId: 'tafkheem_istila',
    surah: 1,
    ayah: 6,
    phraseArabic: 'الصِّرَاطَ',
    startWordIndex: 1,
    endWordIndex: 1,
    totalWordsInAyah: 3,
    contrastAyah: {
      surah: 1,
      ayah: 2,
      label: 'Contrast: Light Tarqiq (لِلَّهِ)',
      phraseArabic: 'لِلَّهِ',
      startWordIndex: 1,
      endWordIndex: 1,
      totalWordsInAyah: 4,
    },
  },
  izhar_halqi: {
    ruleId: 'izhar_halqi',
    surah: 108,
    ayah: 2,
    phraseArabic: 'وَانْحَرْ',
    startWordIndex: 2,
    endWordIndex: 2,
    totalWordsInAyah: 3,
    contrastAyah: {
      surah: 113,
      ayah: 2,
      label: 'Contrast: Ikhfa Haqiqi (مِن شَرِّ)',
      phraseArabic: 'مِن شَرِّ',
      startWordIndex: 0,
      endWordIndex: 1,
      totalWordsInAyah: 4,
    },
  },
  idgham_bi_ghunnah: {
    ruleId: 'idgham_bi_ghunnah',
    surah: 99,
    ayah: 7,
    phraseArabic: 'فَمَن يَعْمَلْ',
    startWordIndex: 0,
    endWordIndex: 1,
    totalWordsInAyah: 6,
    contrastAyah: {
      surah: 112,
      ayah: 4,
      label: 'Contrast: Idgham Bila Ghunnah (يَكُن لَّهُ)',
      phraseArabic: 'يَكُن لَّهُ',
      startWordIndex: 2,
      endWordIndex: 3,
      totalWordsInAyah: 6,
    },
  },
  idgham_bila_ghunnah: {
    ruleId: 'idgham_bila_ghunnah',
    surah: 112,
    ayah: 4,
    phraseArabic: 'يَكُن لَّهُ',
    startWordIndex: 2,
    endWordIndex: 3,
    totalWordsInAyah: 6,
    contrastAyah: {
      surah: 99,
      ayah: 7,
      label: 'Contrast: Idgham Bi Ghunnah (فَمَن يَعْمَلْ)',
      phraseArabic: 'فَمَن يَعْمَلْ',
      startWordIndex: 0,
      endWordIndex: 1,
      totalWordsInAyah: 6,
    },
  },
  ikhfa_haqiqi: {
    ruleId: 'ikhfa_haqiqi',
    surah: 113,
    ayah: 2,
    phraseArabic: 'مِن شَرِّ',
    startWordIndex: 0,
    endWordIndex: 1,
    totalWordsInAyah: 4,
    contrastAyah: {
      surah: 108,
      ayah: 2,
      label: 'Contrast: Clear Izhar (وَانْحَرْ)',
      phraseArabic: 'وَانْحَرْ',
      startWordIndex: 2,
      endWordIndex: 2,
      totalWordsInAyah: 3,
    },
  },
  iqlab: {
    ruleId: 'iqlab',
    surah: 104,
    ayah: 4,
    phraseArabic: 'لَيُنبَذَنَّ',
    startWordIndex: 1,
    endWordIndex: 1,
    totalWordsInAyah: 4,
  },
  ikhfa_shafawi: {
    ruleId: 'ikhfa_shafawi',
    surah: 105,
    ayah: 4,
    phraseArabic: 'تَرْمِيهِم بِحِجَارَةٍ',
    startWordIndex: 0,
    endWordIndex: 1,
    totalWordsInAyah: 4,
    contrastAyah: {
      surah: 105,
      ayah: 1,
      label: 'Contrast: Izhar Shafawi (أَلَمْ تَرَ)',
      phraseArabic: 'أَلَمْ تَرَ',
      startWordIndex: 0,
      endWordIndex: 1,
      totalWordsInAyah: 7,
    },
  },
  ghunnah_mushaddadah: {
    ruleId: 'ghunnah_mushaddadah',
    surah: 114,
    ayah: 1,
    phraseArabic: 'النَّاسِ',
    startWordIndex: 3,
    endWordIndex: 3,
    totalWordsInAyah: 4,
  },
  qalqalah_sughra: {
    ruleId: 'qalqalah_sughra',
    surah: 112,
    ayah: 3,
    phraseArabic: 'لَمْ يَلِدْ وَلَمْ يُولَدْ',
    startWordIndex: 1,
    endWordIndex: 1,
    totalWordsInAyah: 4,
  },
  qalqalah_kubra: {
    ruleId: 'qalqalah_kubra',
    surah: 112,
    ayah: 1,
    phraseArabic: 'أَحَدٌ',
    startWordIndex: 3,
    endWordIndex: 3,
    totalWordsInAyah: 4,
    contrastAyah: {
      surah: 112,
      ayah: 1,
      label: 'Contrast: Plain Sukoon (قُلْ)',
      phraseArabic: 'قُلْ',
      startWordIndex: 0,
      endWordIndex: 0,
      totalWordsInAyah: 4,
    },
  },
  madd_tabii: {
    ruleId: 'madd_tabii',
    surah: 1,
    ayah: 2,
    phraseArabic: 'الْعَالَمِينَ',
    startWordIndex: 3,
    endWordIndex: 3,
    totalWordsInAyah: 4,
  },
  madd_lazim_kalimi: {
    ruleId: 'madd_lazim_kalimi',
    surah: 1,
    ayah: 7,
    phraseArabic: 'وَلَا الضَّالِّينَ',
    startWordIndex: 7,
    endWordIndex: 8,
    totalWordsInAyah: 9,
  },
  sakt_hafs: {
    ruleId: 'sakt_hafs',
    surah: 18,
    ayah: 1,
    phraseArabic: 'عِوَجَا',
    startWordIndex: 12,
    endWordIndex: 13,
    totalWordsInAyah: 14,
  },
};

/**
 * Resolves a canonical Qari audio example + word-window slice for any stage ID,
 * TajweedRuleKind, or exception entry.
 */
export function getRuleAudioExample(
  ruleKey: string,
  fallbackSurah = 1,
  fallbackAyah = 1
): RuleAudioExample {
  if (TAJWEED_RULE_AUDIO_EXAMPLES[ruleKey]) {
    return TAJWEED_RULE_AUDIO_EXAMPLES[ruleKey];
  }
  return {
    ruleId: ruleKey,
    surah: fallbackSurah,
    ayah: fallbackAyah,
    phraseArabic: '',
    startWordIndex: 0,
    endWordIndex: 0,
    totalWordsInAyah: 4,
  };
}
