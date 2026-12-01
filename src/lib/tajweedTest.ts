import type { TajweedRuleKind } from './tajweedRules';
import type { DiagnosticAxisId } from './baselineDiagnostic';

export type TajweedTestMode = 'quick' | 'comprehensive';

export interface TajweedTestStage {
  stageNumber: number;
  id: string;
  title: string;
  arabicTitle: string;
  surahLabel: string;
  surah: number;
  ayah: number;
  arabic: string;
  axis: DiagnosticAxisId;
  atlasAnchor: TajweedRuleKind;
  targetRules: string[];
  diagnosticCue: string;
  referenceExamples?: Array<{
    label: string;
    arabic: string;
    surah: number;
    ayah: number;
  }>;
  optionalForBeginners?: boolean;
}

export interface TajweedTestStageResult {
  stageId: string;
  stageNumber: number;
  title: string;
  axis: DiagnosticAxisId;
  atlasAnchor: TajweedRuleKind;
  surah: number;
  ayah: number;
  skipped: boolean;
  score: number;
  ghunnahPct: number | null;
  tafkheemPct: number | null;
  maddBeatsObserved: number | null;
  targetMaddBeats: number | null;
  consonantClarityPct: number | null;
  heardText: string;
  weakPoints: string[];
}

export interface TajweedTestReport {
  id: string;
  mode: TajweedTestMode;
  attemptNumber: number;
  createdAt: number;
  overallScore: number;
  stages: TajweedTestStageResult[];
  weakPointsSummary: Array<{
    stageId: string;
    title: string;
    score: number;
    issue: string;
    surah: number;
    ayah: number;
    atlasAnchor: TajweedRuleKind;
  }>;
  lowestStage: {
    title: string;
    score: number;
    surah: number;
    ayah: number;
  } | null;
}

export interface TajweedTestStorageData {
  history: TajweedTestReport[];
  latest: TajweedTestReport | null;
}

export const TAJWEED_TEST_STORAGE_KEY = 'quranlab_tajweed_test_v1';

export const TAJWEED_TEST_STAGES: TajweedTestStage[] = [
  {
    stageNumber: 1,
    id: 'hafs-01-makharij',
    title: 'Makharij & Throat/Tongue Contrast',
    arabicTitle: 'مخارج الحروف',
    surahLabel: 'Al-Fatihah 001:006',
    surah: 1,
    ayah: 6,
    arabic: 'اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ',
    axis: 'makharij',
    atlasAnchor: 'tafkheem_istila',
    targetRules: ['Makhraj ص vs س', 'Uvular ق vs ك', 'Emphatic ط vs ت'],
    diagnosticCue: 'Separate heavy ص and ط clearly from light س and ت, keeping uvular ق deep.',
  },
  {
    stageNumber: 2,
    id: 'hafs-02-izhar',
    title: 'Noon Sakinah: Izhar Halqi & Izhar Mutlaq',
    arabicTitle: 'الإظهار الحلقي والمطلق',
    surahLabel: "Al-A'la 087:016",
    surah: 87,
    ayah: 16,
    arabic: 'بَلْ تُؤْثِرُونَ الْحَيَاةَ الدُّنْيَا',
    axis: 'makharij',
    atlasAnchor: 'izhar_halqi',
    targetRules: ['Izhar Mutlaq (الدُّنْيَا)', 'Throat Izhar Exception', 'Zero Idgham Blend'],
    diagnosticCue: 'Articulate Noon Sakinah crisply in الدُّنْيَا without merging into ي (Izhar Mutlaq).',
    referenceExamples: [
      { label: 'Izhar Mutlaq (صِنْوَانٌ)', arabic: 'صِنْوَانٌ', surah: 13, ayah: 4 },
      { label: 'Izhar Halqi (وَانْحَرْ)', arabic: 'وَانْحَرْ', surah: 108, ayah: 2 },
    ],
  },
  {
    stageNumber: 3,
    id: 'hafs-03-idgham',
    title: 'Noon Sakinah: Idgham bi-Ghunnah & bila-Ghunnah',
    arabicTitle: 'الإدغام بغنة وبغير غنة',
    surahLabel: 'Al-Baqarah 002:005',
    surah: 2,
    ayah: 5,
    arabic: 'أُولَٰئِكَ عَلَىٰ هُدًى مِّن رَّبِّهِمْ ۖ وَأُولَٰئِكَ هُمُ الْمُفْلِحُونَ',
    axis: 'ghunnah',
    atlasAnchor: 'idgham_bi_ghunnah',
    targetRules: ['Idgham bi-Ghunnah (هُدًى مِّن)', 'Idgham bila-Ghunnah (مِّن رَّبِّهِمْ)', 'Madd Muttasil'],
    diagnosticCue: 'Hold 2-beat Ghunnah on هُدًى مِّن, then merge cleanly into رَّبِّهِمْ with ZERO nasalization.',
  },
  {
    stageNumber: 4,
    id: 'hafs-04-iqlab-ikhfa',
    title: 'Noon Sakinah: Iqlab & Ikhfa Haqiqi (Heavy vs. Light)',
    arabicTitle: 'الإقلاب والإخفاء الحقيقي',
    surahLabel: "Al-'Alaq 096:015",
    surah: 96,
    ayah: 15,
    arabic: 'كَلَّا لَئِن لَّمْ يَنتَهِ لَنَسْفَعًا بِالنَّاصِيَةِ',
    axis: 'ghunnah',
    atlasAnchor: 'ikhfa_haqiqi',
    targetRules: ['Ikhfa Haqiqi (يَنتَهِ)', 'Iqlab (لَنَسْفَعًا بِالنَّاصِيَةِ)', 'Noon Mushaddadah'],
    diagnosticCue: 'Conceal Noon in يَنتَهِ with 2-beat Ghunnah and convert Tanween before ب into soft Meem.',
  },
  {
    stageNumber: 5,
    id: 'hafs-05-meem-sakinah',
    title: 'Meem Sakinah: Ikhfa Shafawi, Idgham & Izhar Shafawi',
    arabicTitle: 'أحكام الميم الساكنة',
    surahLabel: 'Al-Fil 105:004',
    surah: 105,
    ayah: 4,
    arabic: 'تَرْمِيهِم بِحِجَارَةٍ مِّن سِجِّيلٍ',
    axis: 'ghunnah',
    atlasAnchor: 'ikhfa_shafawi',
    targetRules: ['Ikhfa Shafawi (تَرْمِيهِم بِحِجَارَةٍ)', 'Idgham bi-Ghunnah', 'Light Ikhfa س'],
    diagnosticCue: 'Keep gentle lip contact for 2-beat Ghunnah on تَرْمِيهِم بِحِجَارَةٍ without hard popping.',
  },
  {
    stageNumber: 6,
    id: 'hafs-06-mushaddadah',
    title: 'Noon & Meem Mushaddadah (2-Beat Akmal Ghunnah)',
    arabicTitle: 'النون والميم المشددتان',
    surahLabel: 'At-Takathur 102:008',
    surah: 102,
    ayah: 8,
    arabic: 'ثُمَّ لَتُسْأَلُنَّ يَوْمَئِذٍ عَنِ النَّعِيمِ',
    axis: 'ghunnah',
    atlasAnchor: 'ghunnah_mushaddadah',
    targetRules: ['Meem Mushaddadah (ثُمَّ)', 'Noon Mushaddadah (لَتُسْأَلُنَّ / النَّعِيمِ)', 'Izhar Halqi'],
    diagnosticCue: 'Sustain Akmal Ghunnah (fullest 2-beat nasal resonance) on both ثُمَّ and النَّعِيمِ.',
  },
  {
    stageNumber: 7,
    id: 'hafs-07-qalqalah',
    title: 'Qalqalah: Sughra (Mid-word) & Kubra/Akbar (Waqf)',
    arabicTitle: 'القلقلة الصغرى والكبرى',
    surahLabel: 'Al-Ikhlas 112:003',
    surah: 112,
    ayah: 3,
    arabic: 'لَمْ يَلِدْ وَلَمْ يُولَدْ',
    axis: 'qalqalah',
    atlasAnchor: 'qalqalah_kubra',
    targetRules: ['Izhar Shafawi (لَمْ يَلِدْ)', 'Qalqalah Sughra (يَلِدْ)', 'Qalqalah Kubra (يُولَدْ)'],
    diagnosticCue: 'Bounce silent د cleanly mid-phrase on يَلِدْ and release stronger echo at stop on يُولَدْ.',
  },
  {
    stageNumber: 8,
    id: 'hafs-08-tafkheem-raa',
    title: 'Tafkheem & Tarqeeq: Isti‘la Ranks, Jalalah & Raa',
    arabicTitle: 'التفخيم والترقيق وأحكام الراء',
    surahLabel: 'Al-Fatihah 001:007',
    surah: 1,
    ayah: 7,
    arabic: 'صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ',
    axis: 'tafkheem',
    atlasAnchor: 'tafkheem_istila',
    targetRules: ['Isti‘la Rank 1 (صِرَاطَ / الضَّالِّينَ)', 'Light Raa after ي (غَيْرِ)', 'Madd Lazim 6 beats'],
    diagnosticCue: 'Keep back-tongue elevated on ص ض غ ط and switch cleanly to thin light ر on غَيْرِ.',
  },
  {
    stageNumber: 9,
    id: 'hafs-09-lam-idgham',
    title: 'Lam Sakinah (Shamsiyyah/Qamariyyah) & Assimilations',
    arabicTitle: 'اللام الساكنة وعلاقات الحروف',
    surahLabel: 'Al-Kafirun 109:001',
    surah: 109,
    ayah: 1,
    arabic: 'قُلْ يَا أَيُّهَا الْكَافِرُونَ',
    axis: 'makharij',
    atlasAnchor: 'lam_qamariyyah',
    targetRules: ['Lam al-Fi‘l Izhar (قُلْ)', 'Madd Jaiz Munfasil (4–5 beats)', 'Lam Qamariyyah (الْكَافِرُونَ)'],
    diagnosticCue: 'Pronounce silent Laam cleanly on قُلْ and الْكَافِرُونَ without sliding or adding a bounce.',
  },
  {
    stageNumber: 10,
    id: 'hafs-10-madd-natural',
    title: 'Madd Tabi‘i, Badal, ‘Iwad & Silah Sughra (2 Beats)',
    arabicTitle: 'المد الطبيعي وملحقاته',
    surahLabel: "Al-'Adiyat 100:001",
    surah: 100,
    ayah: 1,
    arabic: 'وَالْعَادِيَاتِ ضَبْحًا',
    axis: 'madd',
    atlasAnchor: 'madd_tabii',
    targetRules: ['Madd Tabi‘i (الْعَادِيَاتِ — 2 beats)', 'Madd ‘Iwad at Waqf (ضَبْحًا — 2 beats)', 'Qalqalah ب'],
    diagnosticCue: 'Measure balanced 2-beat natural elongations on الْعَادِيَاتِ and the stop-alif on ضَبْحًا.',
  },
  {
    stageNumber: 11,
    id: 'hafs-11-madd-extended',
    title: 'Madd Wajib Muttasil & Madd Lazim Harfi (6 Beats)',
    arabicTitle: 'المد الواجب والمد اللازم الحرفي',
    surahLabel: 'Al-Baqarah 002:001',
    surah: 2,
    ayah: 1,
    arabic: 'الم',
    axis: 'madd',
    atlasAnchor: 'madd_lazim_harfi',
    targetRules: ['Madd Lazim Harfi (6 beats Laam + 6 beats Meem)', 'Idgham between Laam & Meem'],
    diagnosticCue: 'Recite letter names Alif–Laaaam–Meeeem with full 6-beat holds and 2-beat Meem merge.',
    referenceExamples: [
      {
        label: 'Wajib Muttasil 4–5 beats (جَاءَ)',
        arabic: 'إِذَا جَاءَ نَصْرُ اللَّهِ وَالْفَتْحُ',
        surah: 110,
        ayah: 1,
      },
    ],
  },
  {
    stageNumber: 12,
    id: 'hafs-12-mufradat',
    title: 'Hafs Special Riwayah Rules (Mufradat Hafs)',
    arabicTitle: 'مفردات حفص والسكت',
    surahLabel: 'Al-Mutaffifin 083:014',
    surah: 83,
    ayah: 14,
    arabic: 'كَلَّا ۖ بَلْ ۜ رَانَ عَلَىٰ قُلُوبِهِم مَّا كَانُوا يَكْسِبُونَ',
    axis: 'hafs_special',
    atlasAnchor: 'sakt_hafs',
    targetRules: ['Mandatory Sakt (بَلْ ۜ رَانَ)', 'Idgham Shafawi', 'Hafs Shatibiyyah'],
    diagnosticCue: 'Pause breathlessly (~2 beats) between بَلْ and رَانَ so Laam does not assimilate into Raa.',
    referenceExamples: [
      { label: 'Sakt #1 (Kahf 18:1)', arabic: 'عِوَجَا ۜ قَيِّمًا', surah: 18, ayah: 1 },
      { label: 'Sakt #2 (Ya-Sin 36:52)', arabic: 'مَرْقَدِنَا ۜ هَٰذَا', surah: 36, ayah: 52 },
      { label: 'Sakt #3 (Qiyamah 75:27)', arabic: 'مَنْ ۜ رَاقٍ', surah: 75, ayah: 27 },
      { label: 'Imalah Kubra (Hud 11:41)', arabic: 'مَجْر۪ىٰهَا', surah: 11, ayah: 41 },
      { label: 'Tashil (Fussilat 41:44)', arabic: 'ءَا۬عْجَمِيٌّ', surah: 41, ayah: 44 },
    ],
    optionalForBeginners: true,
  },
];

export const QUICK_STAGE_NUMBERS = new Set([1, 4, 5, 7, 11, 12]);

export function getStagesForMode(mode: TajweedTestMode): TajweedTestStage[] {
  return mode === 'quick'
    ? TAJWEED_TEST_STAGES.filter((s) => QUICK_STAGE_NUMBERS.has(s.stageNumber))
    : TAJWEED_TEST_STAGES;
}

export function loadTajweedTestStorage(): TajweedTestStorageData {
  if (typeof window === 'undefined') return { history: [], latest: null };
  try {
    const raw = window.localStorage.getItem(TAJWEED_TEST_STORAGE_KEY);
    if (!raw) return { history: [], latest: null };
    const parsed = JSON.parse(raw) as TajweedTestStorageData;
    if (!parsed || !Array.isArray(parsed.history)) return { history: [], latest: null };
    return {
      history: parsed.history,
      latest: parsed.latest ?? parsed.history[parsed.history.length - 1] ?? null,
    };
  } catch {
    return { history: [], latest: null };
  }
}

export function saveTajweedTestReport(report: TajweedTestReport): TajweedTestStorageData {
  const current = loadTajweedTestStorage();
  const next: TajweedTestStorageData = {
    history: [...current.history, report].slice(-25),
    latest: report,
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(TAJWEED_TEST_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }
  return next;
}

export function buildTajweedTestReport(
  mode: TajweedTestMode,
  stages: TajweedTestStageResult[],
  attemptNumber: number
): TajweedTestReport {
  const active = stages.filter((s) => !s.skipped);
  const overallScore =
    active.length > 0
      ? Math.round(active.reduce((sum, s) => sum + s.score, 0) / active.length)
      : 0;

  const weakPointsSummary = active
    .filter((s) => s.score < 88 || (s.weakPoints.length > 0 && !s.weakPoints[0].startsWith('Clean')))
    .sort((a, b) => a.score - b.score)
    .map((s) => ({
      stageId: s.stageId,
      title: s.title,
      score: s.score,
      issue: s.weakPoints[0] ?? 'Tighten rule consistency and harakat balance.',
      surah: s.surah,
      ayah: s.ayah,
      atlasAnchor: s.atlasAnchor,
    }));

  const sortedByScore = [...active].sort((a, b) => a.score - b.score);
  const lowestStage =
    sortedByScore.length > 0
      ? {
          title: sortedByScore[0].title,
          score: sortedByScore[0].score,
          surah: sortedByScore[0].surah,
          ayah: sortedByScore[0].ayah,
        }
      : null;

  return {
    id: `tajweed-test-${Date.now()}`,
    mode,
    attemptNumber,
    createdAt: Date.now(),
    overallScore,
    stages,
    weakPointsSummary,
    lowestStage,
  };
}
