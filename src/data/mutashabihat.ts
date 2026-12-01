export interface MutashabihReference {
  surah: number;
  ayah: number;
  surahName: string;
  arabic: string;
}

export interface MutashabihatEntry {
  id: string;
  topic: string;
  note: string;
  verses: [MutashabihReference, MutashabihReference];
}

export interface MutashabihMatch {
  id: string;
  topic: string;
  note: string;
  current: MutashabihReference;
  twin: MutashabihReference;
}

export const MUTASHABIHAT_ENTRIES: MutashabihatEntry[] = [
  {
    id: 'fatihah-1-vs-3',
    topic: 'Al-Fatihah Opening Praise',
    note: 'Verse 1 opens with بِسْمِ اللَّهِ; Verse 3 repeats only الرَّحْمَٰنِ الرَّحِيمِ without Bismillah.',
    verses: [
      { surah: 1, ayah: 1, surahName: 'Al-Fatihah', arabic: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ' },
      { surah: 1, ayah: 3, surahName: 'Al-Fatihah', arabic: 'الرَّحْمَٰنِ الرَّحِيمِ' },
    ],
  },
  {
    id: 'baqarah-2-35-vs-araf-7-19',
    topic: 'Garden Command (Baqarah vs. A‘raf)',
    note: 'Al-Baqarah uses وَكُلَا مِنْهَا رَغَدًا; Al-A‘raf omits مِنْهَا رَغَدًا and reads فَكُلَا مِنْ حَيْثُ شِئْتُمَا.',
    verses: [
      {
        surah: 2,
        ayah: 35,
        surahName: 'Al-Baqarah',
        arabic: 'وَكُلَا مِنْهَا رَغَدًا حَيْثُ شِئْتُمَا وَلَا تَقْرَبَا هَٰذِهِ الشَّجَرَةَ',
      },
      {
        surah: 7,
        ayah: 19,
        surahName: "Al-A'raf",
        arabic: 'فَكُلَا مِنْ حَيْثُ شِئْتُمَا وَلَا تَقْرَبَا هَٰذِهِ الشَّجَرَةَ',
      },
    ],
  },
  {
    id: 'baqarah-2-58-vs-araf-7-161',
    topic: 'Entry to the Town (Baqarah vs. A‘raf)',
    note: 'Al-Baqarah pairs ادْخُلُوا + فَكُلُوا مِنْهَا + حَيْثُ شِئْتُمْ رَغَدًا; Al-A‘raf says اسْكُنُوا + وَكُلُوا مِنْهَا without رَغَدًا.',
    verses: [
      {
        surah: 2,
        ayah: 58,
        surahName: 'Al-Baqarah',
        arabic: 'وَإِذْ قُلْنَا ادْخُلُوا هَٰذِهِ الْقَرْيَةَ فَكُلُوا مِنْهَا حَيْثُ شِئْتُمْ رَغَدًا',
      },
      {
        surah: 7,
        ayah: 161,
        surahName: "Al-A'raf",
        arabic: 'وَإِذْ قِيلَ لَهُمُ اسْكُنُوا هَٰذِهِ الْقَرْيَةَ وَكُلُوا مِنْهَا حَيْثُ شِئْتُمْ',
      },
    ],
  },
  {
    id: 'baqarah-2-60-vs-araf-7-160',
    topic: 'Twelve Springs (فَانفَجَرَتْ vs. فَانبَجَسَتْ)',
    note: 'Notice فَانفَجَرَتْ (gushed forth) in Al-Baqarah 2:60 vs فَانبَجَسَتْ (welled up) in Al-A‘raf 7:160.',
    verses: [
      {
        surah: 2,
        ayah: 60,
        surahName: 'Al-Baqarah',
        arabic: 'فَانفَجَرَتْ مِنْهُ اثْنَتَا عَشْرَةَ عَيْنًا',
      },
      {
        surah: 7,
        ayah: 160,
        surahName: "Al-A'raf",
        arabic: 'فَانبَجَسَتْ مِنْهُ اثْنَتَا عَشْرَةَ عَيْنًا',
      },
    ],
  },
  {
    id: 'sharh-94-5-vs-6',
    topic: 'Paired Ease After Hardship',
    note: 'Ayah 5 opens with فَإِنَّ (with Fa); Ayah 6 confirms without Fa: إِنَّ مَعَ الْعُسْرِ يُسْرًا.',
    verses: [
      { surah: 94, ayah: 5, surahName: 'Ash-Sharh', arabic: 'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا' },
      { surah: 94, ayah: 6, surahName: 'Ash-Sharh', arabic: 'إِنَّ مَعَ الْعُسْرِ يُسْرًا' },
    ],
  },
  {
    id: 'kafirun-109-3-vs-5',
    topic: 'Al-Kafirun Repeated Refrain',
    note: 'Ayah 3 and Ayah 5 share identical wording (وَلَا أَنتُمْ عَابِدُونَ مَا أَعْبُدُ) flanking Ayah 4 (وَلَا أَنَا عَابِدٌ).',
    verses: [
      { surah: 109, ayah: 3, surahName: 'Al-Kafirun', arabic: 'وَلَا أَنتُمْ عَابِدُونَ مَا أَعْبُدُ' },
      { surah: 109, ayah: 5, surahName: 'Al-Kafirun', arabic: 'وَلَا أَنتُمْ عَابِدُونَ مَا أَعْبُدُ' },
    ],
  },
  {
    id: 'kafirun-109-2-vs-4',
    topic: 'Al-Kafirun Worship Clause (Present vs. Nominal)',
    note: 'Ayah 2 uses verbal negation (لَا أَعْبُدُ مَا تَعْبُدُونَ); Ayah 4 uses nominal participle (وَلَا أَنَا عَابِدٌ مَّا عَبَدتُّمْ).',
    verses: [
      { surah: 109, ayah: 2, surahName: 'Al-Kafirun', arabic: 'لَا أَعْبُدُ مَا تَعْبُدُونَ' },
      { surah: 109, ayah: 4, surahName: 'Al-Kafirun', arabic: 'وَلَا أَنَا عَابِدٌ مَّا عَبَدتُّمْ' },
    ],
  },
  {
    id: 'ikhlas-112-1-vs-kafirun-109-1',
    topic: 'Qul Address Contrast (Single Word Focus)',
    note: 'Compare opening Qul declarations: قُلْ هُوَ اللَّهُ أَحَدٌ vs قُلْ يَا أَيُّهَا الْكَافِرُونَ (notice Ya + Madd Munfasil).',
    verses: [
      { surah: 112, ayah: 1, surahName: 'Al-Ikhlas', arabic: 'قُلْ هُوَ اللَّهُ أَحَدٌ' },
      { surah: 109, ayah: 1, surahName: 'Al-Kafirun', arabic: 'قُلْ يَا أَيُّهَا الْكَافِرُونَ' },
    ],
  },
  {
    id: 'falaq-113-1-vs-nas-114-1',
    topic: 'Al-Mu‘awwidhatan Openings (Al-Falaq vs. An-Nas)',
    note: 'Both share قُلْ أَعُوذُ بِرَبِّ; keep final noun distinct (الْفَلَقِ vs النَّاسِ) and maintain Ghunnah on النَّاسِ.',
    verses: [
      { surah: 113, ayah: 1, surahName: 'Al-Falaq', arabic: 'قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ' },
      { surah: 114, ayah: 1, surahName: 'An-Nas', arabic: 'قُلْ أَعُوذُ بِرَبِّ النَّاسِ' },
    ],
  },
  {
    id: 'falaq-113-2-vs-nas-114-4',
    topic: 'Min Sharri Parallel (Al-Falaq vs. An-Nas)',
    note: 'Keep مِن شَرِّ parallel clear: مَا خَلَقَ in 113:2 vs الْوَسْوَاسِ الْخَنَّاسِ in 114:4.',
    verses: [
      { surah: 113, ayah: 2, surahName: 'Al-Falaq', arabic: 'مِن شَرِّ مَا خَلَقَ' },
      { surah: 114, ayah: 4, surahName: 'An-Nas', arabic: 'مِن شَرِّ الْوَسْوَاسِ الْخَنَّاسِ' },
    ],
  },
];

export function findMutashabihatForAyah(surah: number, ayah: number): MutashabihMatch[] {
  const matches: MutashabihMatch[] = [];
  for (const entry of MUTASHABIHAT_ENTRIES) {
    const [v0, v1] = entry.verses;
    if (v0.surah === surah && v0.ayah === ayah) {
      matches.push({ id: entry.id, topic: entry.topic, note: entry.note, current: v0, twin: v1 });
    } else if (v1.surah === surah && v1.ayah === ayah) {
      matches.push({ id: entry.id, topic: entry.topic, note: entry.note, current: v1, twin: v0 });
    }
  }
  return matches;
}

/**
 * Returns a boolean mask for tokens in `twinText` indicating words not matching `currentText`.
 */
export function computeMutashabihDiffMask(currentText: string, twinText: string): boolean[] {
  const norm = (s: string) => s.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '').replace(/\u0671/g, 'ا');
  const curSet = new Set(
    currentText
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map(norm)
  );
  return twinText
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => !curSet.has(norm(w)));
}
