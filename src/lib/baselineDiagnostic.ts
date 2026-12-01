import type { TajweedRuleKind } from './tajweedRules';

export type DiagnosticAxisId =
  | 'makharij'
  | 'ghunnah'
  | 'madd'
  | 'tafkheem'
  | 'qalqalah'
  | 'hafs_special';

export interface DiagnosticStage {
  stageNumber: number;
  id: string;
  title: string;
  surahLabel: string;
  surah: number;
  ayah: number;
  arabic: string;
  targetAxes: DiagnosticAxisId[];
  focusRules: string[];
  optionalForBeginners?: boolean;
}

export interface StageCaptureResult {
  stageId: string;
  skipped: boolean;
  overallScore: number;
  makharijScore: number | null;
  ghunnahScore: number | null;
  maddScore: number | null;
  tafkheemScore: number | null;
  qalqalahScore: number | null;
  hafsSpecialScore: number | null;
  heardText: string;
  notes: string[];
}

export interface AxisScoreSummary {
  axis: DiagnosticAxisId;
  label: string;
  score: number | null;
  atlasAnchor: TajweedRuleKind;
  drillSurah: number;
  drillAyah: number;
  recommendation: string;
}

export interface BaselineReport {
  id: string;
  attemptNumber: number;
  createdAt: number;
  overallScore: number;
  axes: AxisScoreSummary[];
  stages: StageCaptureResult[];
  weakestAxis: DiagnosticAxisId | null;
}

export interface BaselineStorageData {
  history: BaselineReport[];
  latest: BaselineReport | null;
}

export const BASELINE_STORAGE_KEY = 'quranlab_baseline_v1';

export const DIAGNOSTIC_STAGES: DiagnosticStage[] = [
  {
    stageNumber: 1,
    id: 'stage-makharij-tafkheem',
    title: 'Makharij & Heavy / Light Contrast',
    surahLabel: 'Al-Fatihah 001:007',
    surah: 1,
    ayah: 7,
    arabic: 'صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ',
    targetAxes: ['makharij', 'tafkheem', 'madd'],
    focusRules: ['Isti‘la (ص ض غ)', 'Izhar Halqi', 'Madd Lazim (6 beats)'],
  },
  {
    stageNumber: 2,
    id: 'stage-noon-qalqalah',
    title: 'Noon Sakinah, Tanween & Qalqalah',
    surahLabel: 'Al-Ikhlas 112:003',
    surah: 112,
    ayah: 3,
    arabic: 'لَمْ يَلِدْ وَلَمْ يُولَدْ',
    targetAxes: ['qalqalah', 'makharij'],
    focusRules: ['Qalqalah Sughra (يَلِدْ)', 'Qalqalah Kubra (يُولَدْ)', 'Izhar Shafawi'],
  },
  {
    stageNumber: 3,
    id: 'stage-meem-ghunnah-iqlab',
    title: 'Meem Sakinah, Ghunnah & Iqlab',
    surahLabel: 'Al-Fil 105:004',
    surah: 105,
    ayah: 4,
    arabic: 'تَرْمِيهِم بِحِجَارَةٍ مِّن سِجِّيلٍ',
    targetAxes: ['ghunnah', 'makharij'],
    focusRules: ['Ikhfa Shafawi', 'Idgham bi Ghunnah', 'Ikhfa Haqiqi'],
  },
  {
    stageNumber: 4,
    id: 'stage-extended-madd',
    title: 'Extended Madd Durations',
    surahLabel: 'An-Nasr 110:001',
    surah: 110,
    ayah: 1,
    arabic: 'إِذَا جَاءَ نَصْرُ اللَّهِ وَالْفَتْحُ',
    targetAxes: ['madd', 'tafkheem'],
    focusRules: ['Madd Wajib Muttasil (4–5 beats)', 'Madd Tabi‘i (2 beats)', 'Lam Jalalah'],
  },
  {
    stageNumber: 5,
    id: 'stage-muqattaat-harfi',
    title: "Muqatta'at & Madd Lazim Harfi",
    surahLabel: 'Al-Baqarah 002:001',
    surah: 2,
    ayah: 1,
    arabic: 'الم',
    targetAxes: ['madd', 'ghunnah'],
    focusRules: ['Madd Lazim Harfi (6 beats)', 'Idgham between Laam & Meem'],
  },
  {
    stageNumber: 6,
    id: 'stage-hafs-specials',
    title: 'Hafs Special Riwayah Check (Sakt)',
    surahLabel: 'Al-Mutaffifin 083:014',
    surah: 83,
    ayah: 14,
    arabic: 'كَلَّا ۖ بَلْ ۜ رَانَ عَلَىٰ قُلُوبِهِم مَّا كَانُوا يَكْسِبُونَ',
    targetAxes: ['hafs_special', 'ghunnah'],
    focusRules: ['Sakt (بَلْ ۜ رَانَ)', 'Idgham Shafawi', 'Madd Tabi‘i'],
    optionalForBeginners: true,
  },
];

const AXIS_META: Record<
  DiagnosticAxisId,
  {
    label: string;
    atlasAnchor: TajweedRuleKind;
    drillSurah: number;
    drillAyah: number;
    recommendation: string;
  }
> = {
  makharij: {
    label: 'Makharij & Consonant Clarity',
    atlasAnchor: 'izhar_halqi',
    drillSurah: 1,
    drillAyah: 6,
    recommendation: 'Drill heavy vs. light minimal pairs (ص/س, ط/ت, ق/ك) in the Atlas and Al-Fatihah 1:6.',
  },
  ghunnah: {
    label: 'Ghunnah & Nasal Rules (Noon/Meem)',
    atlasAnchor: 'ikhfa_haqiqi',
    drillSurah: 105,
    drillAyah: 4,
    recommendation: 'Practice holding 2-beat nasal resonance on Ikhfa and Noon/Meem Mushaddadah.',
  },
  madd: {
    label: 'Madd Duration Precision (2 / 4–5 / 6 beats)',
    atlasAnchor: 'madd_wajib_muttasil',
    drillSurah: 110,
    drillAyah: 1,
    recommendation: 'Use the 6-segment Madd beat meter to steady 2-beat Tabi‘i and 4–5 beat Muttasil holds.',
  },
  tafkheem: {
    label: 'Tafkheem & Tarqeeq Balance',
    atlasAnchor: 'tafkheem_istila',
    drillSurah: 1,
    drillAyah: 7,
    recommendation: 'Maintain posterior tongue elevation on Isti‘la letters (خ ص ض غ ط ق ظ) and heavy Raa.',
  },
  qalqalah: {
    label: 'Qalqalah Release',
    atlasAnchor: 'qalqalah_kubra',
    drillSurah: 112,
    drillAyah: 1,
    recommendation: 'Practice crisp, un-voweled bouncing releases on silent ق ط ب ج د in Al-Ikhlas.',
  },
  hafs_special: {
    label: 'Hafs Special Rules (Sakt / Waqf)',
    atlasAnchor: 'sakt_hafs',
    drillSurah: 83,
    drillAyah: 14,
    recommendation: 'Practice the breathless Sakt pause on بَلْ ۜ رَانَ without assimilating Laam into Raa.',
  },
};

export function loadBaselineStorage(): BaselineStorageData {
  if (typeof window === 'undefined') return { history: [], latest: null };
  try {
    const raw = window.localStorage.getItem(BASELINE_STORAGE_KEY);
    if (!raw) return { history: [], latest: null };
    const parsed = JSON.parse(raw) as BaselineStorageData;
    if (!parsed || !Array.isArray(parsed.history)) return { history: [], latest: null };
    return {
      history: parsed.history,
      latest: parsed.latest ?? parsed.history[parsed.history.length - 1] ?? null,
    };
  } catch {
    return { history: [], latest: null };
  }
}

export function saveBaselineReport(report: BaselineReport): BaselineStorageData {
  const current = loadBaselineStorage();
  const next: BaselineStorageData = {
    history: [...current.history, report].slice(-20),
    latest: report,
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(BASELINE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

function averageNullable(nums: Array<number | null>): number | null {
  const valid = nums.filter((n): n is number => n !== null && Number.isFinite(n));
  if (valid.length === 0) return null;
  return Math.round(valid.reduce((a, b) => a + b, 0) / valid.length);
}

export function buildBaselineReport(
  stages: StageCaptureResult[],
  attemptNumber: number
): BaselineReport {
  const active = stages.filter((s) => !s.skipped);

  const axisScores: Record<DiagnosticAxisId, number | null> = {
    makharij: averageNullable(active.map((s) => s.makharijScore)),
    ghunnah: averageNullable(active.map((s) => s.ghunnahScore)),
    madd: averageNullable(active.map((s) => s.maddScore)),
    tafkheem: averageNullable(active.map((s) => s.tafkheemScore)),
    qalqalah: averageNullable(active.map((s) => s.qalqalahScore)),
    hafs_special: averageNullable(active.map((s) => s.hafsSpecialScore)),
  };

  const axes: AxisScoreSummary[] = (Object.keys(AXIS_META) as DiagnosticAxisId[]).map((axis) => ({
    axis,
    label: AXIS_META[axis].label,
    score: axisScores[axis],
    atlasAnchor: AXIS_META[axis].atlasAnchor,
    drillSurah: AXIS_META[axis].drillSurah,
    drillAyah: AXIS_META[axis].drillAyah,
    recommendation: AXIS_META[axis].recommendation,
  }));

  const validAxes = axes.filter((a): a is AxisScoreSummary & { score: number } => a.score !== null);
  const overallScore =
    validAxes.length > 0
      ? Math.round(validAxes.reduce((acc, a) => acc + a.score, 0) / validAxes.length)
      : 0;

  let weakestAxis: DiagnosticAxisId | null = null;
  if (validAxes.length > 0) {
    const sorted = [...validAxes].sort((a, b) => a.score - b.score);
    weakestAxis = sorted[0].axis;
  }

  return {
    id: `baseline-${Date.now()}`,
    attemptNumber,
    createdAt: Date.now(),
    overallScore,
    axes,
    stages,
    weakestAxis,
  };
}
