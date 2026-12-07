import type { CompositeWordScore, DetectedTajweedRule, TajweedRuleFamily } from '../../lib/tajweedRules';

export interface StudioAyahPageItem {
  numberInSurah: number;
  text: string;
  textUthmani?: string;
  page: number;
  juz: number;
}

export interface VoiceRecorderProps {
  surahNumber: number;
  ayahNumber: number;
  totalAyahs?: number;
  ayahText: string;
  surahAyahs?: StudioAyahPageItem[];
  masterAudioUrl: string;
  onNavigateAyah?: (nextAyah: number) => void;
}

export interface ReferenceReciter {
  id: string;
  name: string;
  baseUrl: string;
}

export type AyahMasteryLevel = 'unpracticed' | 'needs_review' | 'mastered';

export interface AyahMasteryRecord {
  surah: number;
  ayah: number;
  status: AyahMasteryLevel;
  accuracy: number;
  mistakes: number;
  updatedAt: number;
}

export const DSP_URL = process.env.NEXT_PUBLIC_DSP_URL || 'http://localhost:8000';
export const REVIEW_STORAGE_KEY = 'quranlab_needs_review_v1';
export const MASTERY_STORAGE_KEY = 'quranlab_ayah_mastery_v1';
export const SHOW_RULES_STORAGE_KEY = 'quranlab_show_tajweed_rules_v1';

export const REFERENCE_RECITERS: ReferenceReciter[] = [
  { id: 'husary', name: 'Al-Husary', baseUrl: 'https://everyayah.com/data/Husary_128kbps' },
  { id: 'minshawi', name: 'Al-Minshawi Murattal', baseUrl: 'https://everyayah.com/data/Minshawy_Murattal_128kbps' },
  { id: 'muaiqly', name: 'Maher Al-Muaiqly', baseUrl: 'https://everyayah.com/data/MaherAlMuaiqly128kbps' },
];

export const SITE_CLASS_LABELS: Record<string, string> = {
  vowel_sub: 'Vowel substitution',
  short_to_long: 'Short vowel lengthened',
  long_to_short: 'Long vowel shortened',
  vowel_del: 'Vowel omitted',
  vowel_ins: 'Extra vowel',
  cons_sub: 'Letter substitution',
  cons_del: 'Letter omitted',
};

export const FAMILY_TICK_COLOR: Record<TajweedRuleFamily, string> = {
  nasal: 'bg-[#236B4E]',
  madd: 'bg-[#B57C24]',
  heavy: 'bg-[#3B5278]',
  echo: 'bg-[#9E473B]',
  clear: 'bg-[#635E56]',
};

export const FAMILY_TEXT_COLOR: Record<TajweedRuleFamily, string> = {
  nasal: 'text-[#236B4E]',
  madd: 'text-[#B57C24]',
  heavy: 'text-[#3B5278] dark:text-[#7A94BD]',
  echo: 'text-[#9E473B] dark:text-[#C86E62]',
  clear: 'text-[#635E56] dark:text-[#968E82]',
};

export const RULE_LEGEND_ITEMS: Array<{ family: TajweedRuleFamily | 'all'; label: string; dotColor?: string }> = [
  { family: 'all', label: 'All' },
  { family: 'nasal', label: 'Ghunnah / Ikhfa', dotColor: 'bg-[#236B4E]' },
  { family: 'madd', label: 'Madd', dotColor: 'bg-[#B57C24]' },
  { family: 'heavy', label: 'Tafkheem', dotColor: 'bg-[#3B5278]' },
  { family: 'echo', label: 'Qalqalah', dotColor: 'bg-[#9E473B]' },
  { family: 'clear', label: 'Izhar', dotColor: 'bg-[#635E56]' },
];

export function formatMicroRuleLabel(rule: DetectedTajweedRule): string {
  const shortKind: Record<string, string> = {
    istiadhah_basmalah: 'BASMALAH',
    izhar_halqi: 'IZHAR',
    idgham_bi_ghunnah: 'IDGHAM',
    idgham_bila_ghunnah: 'IDGHAM',
    iqlab: 'IQLAB',
    ikhfa_haqiqi: 'IKHFA',
    ikhfa_shafawi: 'IKHFA SH.',
    idgham_mithlayn_saghir: 'IDGHAM SH.',
    izhar_shafawi: 'IZHAR SH.',
    ghunnah_mushaddadah: 'GHUNNAH',
    qalqalah_sughra: 'QALQALAH',
    qalqalah_kubra: 'QALQALAH',
    tafkheem_istila: 'TAFKHEEM',
    lam_jalalah: 'LAM',
    raa_ahkam: 'RAA',
    alif_maddiyah: 'ALIF',
    lam_shamsiyyah: 'SHAMS',
    lam_qamariyyah: 'QAMAR',
    lam_fiil_ism_harf: 'LAM',
    idgham_relations: 'IDGHAM',
    madd_tabii: 'MADD',
    madd_wajib_muttasil: 'MUTTASIL',
    madd_jaiz_munfasil: 'MUNFASIL',
    madd_lazim_kalimi: 'LAZIM',
    madd_lazim_harfi: 'HARFI',
    madd_arid_lissukun: 'AARED',
    sakt_hafs: 'SAKT',
    imalah_kubra: 'IMALAH',
    tashil: 'TASHIL',
    ishmam_rawm: 'ISHMAM',
    naql_qasr_specials: 'HAFS',
  };
  const base = shortKind[rule.kind] ?? rule.nameEn.toUpperCase();
  if (rule.targetBeats !== null) {
    return `${base} · ${rule.targetBeats === 6 ? '6B' : rule.targetBeats >= 4 ? '4B' : `${rule.targetBeats}B`}`;
  }
  return base;
}

export function buildReferenceUrl(baseUrl: string, surah: number, ayah: number): string {
  const sss = String(surah).padStart(3, '0');
  const aaa = String(ayah).padStart(3, '0');
  return `${baseUrl}/${sss}${aaa}.mp3`;
}

export function stripHarakat(text: string): string {
  return text.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '');
}

export function loadJsonStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveJsonStorage(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
}

export function buildUstadhReportText(params: {
  surahNumber: number;
  ayahNumber: number;
  reciterName: string;
  sessionAccuracy: number | null;
  ghunnahPct?: number | null;
  tafkheemPct?: number | null;
  maddBeatsRounded: number;
  consonantClarityPct?: number | null;
  flaggedComposite: CompositeWordScore[];
}): string {
  const {
    surahNumber,
    ayahNumber,
    reciterName,
    sessionAccuracy,
    ghunnahPct,
    tafkheemPct,
    maddBeatsRounded,
    consonantClarityPct,
    flaggedComposite,
  } = params;

  const lines = [
    `Tajweed Studio — Ustadh Recitation Summary`,
    `Verse: Surah ${surahNumber}, Ayah ${ayahNumber} (${reciterName})`,
    `Accuracy Score: ${sessionAccuracy !== null ? `${sessionAccuracy}%` : 'N/A'}`,
    `Telemetry: Ghunnah ${ghunnahPct ?? '—'}% · Tafkheem ${
      tafkheemPct ?? '—'
    }% · Madd ${maddBeatsRounded.toFixed(1)}b · Clarity ${consonantClarityPct ?? '—'}%`,
    flaggedComposite.length === 0
      ? `Flagged Words: None (All words verified)`
      : `Flagged Words:\n${flaggedComposite
          .map(
            (fc) =>
              `- W${String(fc.wordIndex + 1).padStart(2, '0')} (${fc.score}%): ${fc.reasons.join('; ')}`
          )
          .join('\n')}`,
  ];
  return lines.join('\n');
}
