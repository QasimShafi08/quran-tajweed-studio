import type { TajweedChunk, TajweedHead } from '@quran-lab/tajweedformer';
import {
  HAFS_TAJWEED_EXCEPTIONS,
  getExceptionsForAyah,
  matchWordTajweedException,
  type TajweedExceptionEntry,
} from '../data/tajweedExceptions';
import { useDevConsoleStore } from './stores/devConsoleStore';

export type TajweedRuleKind =
  | 'istiadhah_basmalah'
  | 'izhar_halqi'
  | 'idgham_bi_ghunnah'
  | 'idgham_bila_ghunnah'
  | 'iqlab'
  | 'ikhfa_haqiqi'
  | 'ikhfa_shafawi'
  | 'idgham_mithlayn_saghir'
  | 'izhar_shafawi'
  | 'ghunnah_mushaddadah'
  | 'qalqalah_sughra'
  | 'qalqalah_kubra'
  | 'tafkheem_istila'
  | 'lam_jalalah'
  | 'raa_ahkam'
  | 'alif_maddiyah'
  | 'lam_shamsiyyah'
  | 'lam_qamariyyah'
  | 'lam_fiil_ism_harf'
  | 'idgham_relations'
  | 'madd_tabii'
  | 'madd_wajib_muttasil'
  | 'madd_jaiz_munfasil'
  | 'madd_lazim_kalimi'
  | 'madd_lazim_harfi'
  | 'madd_arid_lissukun'
  | 'sakt_hafs'
  | 'imalah_kubra'
  | 'tashil'
  | 'ishmam_rawm'
  | 'naql_qasr_specials';

export type TajweedRuleFamily = 'nasal' | 'madd' | 'heavy' | 'echo' | 'clear';

export const TAJWEED_FAMILY_COLORS: Record<TajweedRuleFamily, string> = {
  nasal: '#236B4E', // Emerald — Ghunnah / Idgham / Ikhfa / Iqlab
  madd: '#B57C24', // Ochre — Madd 2/4/6
  echo: '#A8382B', // Vermilion — Qalqalah
  heavy: '#2B5B84', // Cobalt/Slate — Tafkheem / Isti'la
  clear: '#5B6470', // Slate — Clear articulation / Lam / Hafs markers
};

export type WordMasteryStatus = 'mastered' | 'needs_polish' | 'missed' | 'ungraded';

export interface DetectedTajweedRule {
  kind: TajweedRuleKind;
  family: TajweedRuleFamily;
  atlasId: string;
  nameEn: string;
  nameAr: string;
  subLabel?: string;
  targetBeats: number | null;
  beatsTarget?: string;
  tafkheemRank?: 1 | 2 | 3 | 4 | 5;
  triggerLetter?: string;
  colorHex?: string;
  cue: string;
  exception?: {
    id: string;
    title: string;
    waslBehavior: string;
    waqfBehavior: string;
    scholarlyExplanation: string;
    suppressStandardRuleIds: string[];
  };
  span: {
    wordIndex: number;
    charStart: number;
    charEnd: number;
  };
}

export interface LetterTajweedSpan {
  startChar: number;
  endChar: number;
  colorHex: string;
  triggerLetter: string;
  rule: DetectedTajweedRule;
}

export interface WordTajweedSegment {
  text: string;
  startChar: number;
  endChar: number;
  colorHex: string | null;
  rule: DetectedTajweedRule | null;
}

export interface WordTajweedAnalysis {
  wordIndex: number;
  word: string;
  rules: DetectedTajweedRule[];
  primaryRule: DetectedTajweedRule | null;
  letterSpans: LetterTajweedSpan[];
}

export interface AyahTajweedAnalysis {
  words: WordTajweedAnalysis[];
  countsByKind: Partial<Record<TajweedRuleKind, number>>;
}

export interface AyahContextOptions {
  surahNumber?: number;
  ayahNumber?: number;
}

export interface TelemetryEmaState {
  ghunnah: number | null;
  tafkheem: number | null;
}

export interface FrameTelemetry {
  ghunnahProb: number | null;
  ghunnahPct: number | null;
  tafkheemProb: number | null;
  tafkheemPct: number | null;
  maddBeats: number | null;
  consonantClarityPct: number | null;
  makhrajHint: string | null;
  ghunnahAssessment: 'on_target' | 'needs_nasal' | 'excess_nasal' | 'neutral';
  tafkheemAssessment: 'on_target' | 'too_light' | 'too_heavy' | 'neutral';
  maddAssessment: 'on_target' | 'cut_short' | 'over_held' | 'neutral';
  activeRule: DetectedTajweedRule | null;
  coachingMessage: string | null;
  ema: TelemetryEmaState;
}

export interface CompositeWordScoreInput {
  wordIndex: number;
  rules: DetectedTajweedRule[];
  phonemeSettled: boolean;
  ungraded?: boolean;
  engineWordFlagged: boolean;
  engineSiteReasons: string[];
  engineMaddRatio: number | null;
  engineMaddFlagged: boolean;
  engineQalqalahFlagged: boolean;
  telemetrySnapshot?: FrameTelemetry | null;
}

export interface CompositeWordScore {
  wordIndex: number;
  score: number;
  status: WordMasteryStatus;
  reasons: string[];
}

const SUKOON = '\u0652';
const UTHMANI_SUKOON = '\u06E1';
const SHADDAH = '\u0651';
const FATHAH = '\u064E';
const DAMMAH = '\u064F';
const KASRAH = '\u0650';
const FATHATAN = '\u064B';
const DAMMATAN = '\u064C';
const KASRATAN = '\u064D';
const DAGGER_ALIF = '\u0670';
const MADDAH = '\u0653';
const SMALL_MEEM = '\u06E2';
const SAKTAH_MARK = '\u06DC';
const TANWEEN_RE = /[\u064B\u064C\u064D]/;
const DIACRITICS_RE = /[\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const SUKOON_RE = /[\u0652\u06E1]/;

const ISTILA_LETTERS = new Set(['خ', 'ص', 'ض', 'غ', 'ط', 'ق', 'ظ']);
const ISTILA_RE = /[خصضغطقظ]/;
const QALQALAH_LETTERS = new Set(['ق', 'ط', 'ب', 'ج', 'د']);
const IDGHAM_GHUNNAH_LETTERS = new Set(['ي', 'ن', 'م', 'و']);
const IDGHAM_BILA_GHUNNAH_LETTERS = new Set(['ل', 'ر']);
const IKHFA_LETTERS = new Set([
  'ت', 'ث', 'ج', 'د', 'ذ', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ف', 'ق', 'ك',
]);
const IZHAR_LETTERS = new Set(['ء', 'أ', 'إ', 'ئ', 'ؤ', 'ه', 'ع', 'ح', 'غ', 'خ']);
const SHAMSIYYAH_LETTERS = new Set([
  'ت', 'ث', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ل', 'ن',
]);
const QAMARIYYAH_LETTERS = new Set([
  'ا', 'أ', 'إ', 'ء', 'ب', 'ج', 'ح', 'خ', 'ع', 'غ', 'ف', 'ق', 'ك', 'م', 'ه', 'و', 'ي',
]);
const HAMZAH_RE = /[ءأإئؤ]/;

// 4 Izhar Mutlaq single-word exceptions in Hafs 'an 'Asim
const IZHAR_MUTLAQ_WORDS = new Set(['الدنيا', 'بنيان', 'قنوان', 'صنوان']);

// Muqatta'at openings (stripped of diacritics)
const MUQATTAAT_WORDS = new Set([
  'الم', 'المص', 'الر', 'المر', 'كهيعص', 'طه', 'طسم', 'طس', 'يس', 'ص', 'حم', 'عسق', 'ق', 'ن',
]);

// 6-beat Madd Lazim Harfi letters: ن ق ص ع س ل ك م
const LAZIM_HARFI_LETTERS = new Set(['ن', 'ق', 'ص', 'ع', 'س', 'ل', 'ك', 'م']);

// Hafs Saktat triggers
const HAFS_SAKT_WORDS = new Set(['عوجا', 'مرقدنا', 'مراق', 'ران', 'ماليه']);

// Hafs special lexical forms (stripped)
const HAFS_SPECIAL_WORDS = new Set([
  'الاسم', 'يبصط', 'يبسط', 'بصطة', 'بسطة', 'المصيطرون', 'بمصيطر', 'ضعف', 'سلاسل', 'سلاسلا', 'قوارير', 'قواريرا',
]);

const TOKEN_NAMES = [
  '<blank>', '|',
  'ء', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص',
  'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ك', 'ل', 'م', 'ن', 'ه', 'و', 'ي',
  'N', 'a', 'i', 'u', 'aa', 'ii', 'uu', '<foreign>',
];

const MAKHRAJ_CONFUSION_PAIRS: Array<[string, string, string]> = [
  ['س', 'ص', 'Keep tip behind lower teeth and elevate back of tongue for ص (vs س).'],
  ['ت', 'ط', 'Elevate posterior tongue for heavy ط instead of light ت.'],
  ['د', 'ض', 'Press lateral tongue edge against upper molars for ض (vs د).'],
  ['ذ', 'ظ', 'Raise tongue root for deep resonance on ظ (vs ذ).'],
  ['ك', 'ق', 'Articulate ق deeper at the uvula/soft palate (vs ك).'],
  ['ه', 'ح', 'Constrict middle pharynx cleanly for sharp ح (vs glottal ه).'],
  ['ء', 'ع', 'Engage middle throat constriction for ع rather than a glottal stop ء.'],
];

export function stripArabicDiacritics(str: string): string {
  return str.replace(DIACRITICS_RE, '').replace(/\u0671/g, 'ا');
}

function firstBaseLetter(word?: string): string {
  if (!word) return '';
  const stripped = stripArabicDiacritics(word);
  return stripped[0] ?? '';
}

function lastBaseLetter(word?: string): string {
  if (!word) return '';
  const stripped = stripArabicDiacritics(word);
  return stripped[stripped.length - 1] ?? '';
}

function lastVowelDiacritic(word?: string): string {
  if (!word) return '';
  for (let i = word.length - 1; i >= 0; i--) {
    const ch = word[i];
    if (ch === FATHAH || ch === DAMMAH || ch === KASRAH) return ch;
  }
  return '';
}

function endsWithNoonSakinahOrTanween(word: string): boolean {
  if (TANWEEN_RE.test(word.slice(-3))) return true;
  const stripped = stripArabicDiacritics(word);
  if (!stripped.endsWith('ن')) return false;
  const lastNoonIdx = word.lastIndexOf('ن');
  const afterNoon = word.slice(lastNoonIdx + 1);
  return afterNoon === '' || SUKOON_RE.test(afterNoon) || afterNoon.includes(SMALL_MEEM);
}

function endsWithMeemSakinah(word: string): boolean {
  const stripped = stripArabicDiacritics(word);
  if (!stripped.endsWith('م')) return false;
  const lastMeemIdx = word.lastIndexOf('م');
  const afterMeem = word.slice(lastMeemIdx + 1);
  return afterMeem === '' || SUKOON_RE.test(afterMeem);
}

function getTafkheemRank(word: string): 1 | 2 | 3 | 4 | 5 | null {
  for (let i = 0; i < word.length; i++) {
    if (!ISTILA_LETTERS.has(word[i])) continue;
    const after = word.slice(i + 1, i + 4);
    if (after.includes(FATHAH) && (after.includes('ا') || after.includes(DAGGER_ALIF))) return 1;
    if (after.includes(FATHAH) || after.includes(FATHATAN)) return 2;
    if (after.includes(DAMMAH) || after.includes(DAMMATAN)) return 3;
    if (SUKOON_RE.test(after)) return 4;
    if (after.includes(KASRAH) || after.includes(KASRATAN)) return 5;
    return 2;
  }
  return null;
}

function analyzeRaaHeaviness(word: string, prevWord?: string): 'heavy' | 'light' | null {
  for (let i = 0; i < word.length; i++) {
    if (word[i] !== 'ر') continue;
    const after = word.slice(i + 1, i + 4);
    if (after.includes(FATHAH) || after.includes(DAMMAH) || after.includes(FATHATAN) || after.includes(DAMMATAN)) {
      return 'heavy';
    }
    if (after.includes(KASRAH) || after.includes(KASRATAN)) {
      return 'light';
    }
    if (SUKOON_RE.test(after) || i === word.length - 1) {
      const prevSlice = word.slice(0, i);
      const prevV = lastVowelDiacritic(prevSlice) || (prevWord ? lastVowelDiacritic(prevWord) : '');
      const restStripped = stripArabicDiacritics(word.slice(i + 1));
      // Sukun preceded by Kasrah + followed by Isti'la in same word (قِرْطَاس, فِرْقَة, مِرْصَاد) -> heavy
      if (prevV === KASRAH && restStripped.length > 0 && ISTILA_LETTERS.has(restStripped[0])) {
        return 'heavy';
      }
      // Kasrah 'Aridah (Hamzat al-Wasl e.g. ارْجِعِي or لِمَنِ ارْتَضَى) -> heavy
      if (i <= 2 && (word.startsWith('ا') || word.startsWith('ٱ'))) {
        return 'heavy';
      }
      if (prevV === FATHAH || prevV === DAMMAH) return 'heavy';
      if (prevV === KASRAH) return 'light';
    }
  }
  return null;
}

function analyzeLamJalalah(word: string, prevWord?: string): 'heavy' | 'light' | null {
  const stripped = stripArabicDiacritics(word);
  if (!/الله|لله/.test(stripped)) return null;
  if (stripped.startsWith('لله')) return 'light';
  const prevVowel = prevWord ? lastVowelDiacritic(prevWord) : '';
  if (prevVowel === KASRAH) return 'light';
  return 'heavy';
}

function detectCrossWordIdghamRelation(word: string, nextWord?: string): string | null {
  if (!nextWord) return null;
  const last = lastBaseLetter(word);
  const nextFirst = firstBaseLetter(nextWord);
  if (!last || !nextFirst) return null;

  if (last === nextFirst && word !== nextWord && (SUKOON_RE.test(word.slice(-3)) || !TANWEEN_RE.test(word.slice(-3)))) {
    if (last !== 'م' && last !== 'ن') {
      return `Mutamathilayn (${last} → ${nextFirst})`;
    }
  }
  // Mutajanisayn pairs in Hafs
  const mutajanisaynPairs: Array<[string, string, string]> = [
    ['ب', 'م', 'Idgham Mutajanisayn (ارْكَبْ مَعَنَا)'],
    ['ث', 'ذ', 'Idgham Mutajanisayn (يَلْهَثْ ذَلِكَ)'],
    ['د', 'ت', 'Idgham Mutajanisayn (قَدْ تَبَيَّنَ)'],
    ['ت', 'د', 'Idgham Mutajanisayn (أُجِيبَتْ دَعْوَتُكُمَا)'],
    ['ت', 'ط', 'Idgham Mutajanisayn (هَمَّتْ طَائِفَتَانِ)'],
    ['ط', 'ت', 'Idgham Naqis Mutajanisayn (أَحَطتُ / بَسَطتَ)'],
    ['ذ', 'ظ', 'Idgham Mutajanisayn (إِذْ ظَلَمُوا)'],
  ];
  for (const [a, b, label] of mutajanisaynPairs) {
    if (last === a && nextFirst === b) return label;
  }
  // Mutaqaribayn (ق -> ك in أَلَمْ نَخْلُقْكُمْ, ل -> ر in قُلْ رَبِّ)
  if (last === 'ق' && nextFirst === 'ك') return 'Idgham Mutaqaribayn (ق → ك)';
  if (last === 'ل' && nextFirst === 'ر') return 'Idgham Mutaqaribayn (ل → ر)';
  return null;
}

function isCombiningMark(ch: string | undefined): boolean {
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  return (
    (code >= 0x064b && code <= 0x065f) ||
    code === 0x0670 ||
    (code >= 0x06d6 && code <= 0x06ed)
  );
}

/** Expands a UTF-16 character index to encompass its full Arabic letter + trailing diacritics. */
function expandClusterSpan(word: string, rawStart: number, numLetters = 1): [number, number] {
  const n = word.length;
  if (n === 0) return [0, 0];
  let start = Math.max(0, Math.min(n - 1, rawStart));
  while (start > 0 && isCombiningMark(word[start])) {
    start--;
  }
  let end = start;
  let seenLetters = 0;
  while (end < n && seenLetters < numLetters) {
    if (!isCombiningMark(word[end])) {
      seenLetters++;
    }
    end++;
    while (end < n && isCombiningMark(word[end])) {
      end++;
    }
  }
  return [start, Math.max(start + 1, end)];
}

function findLastLetterCluster(word: string, targetChars: Set<string>): [number, number] {
  for (let i = word.length - 1; i >= 0; i--) {
    if (targetChars.has(word[i])) {
      return expandClusterSpan(word, i, 1);
    }
  }
  return expandClusterSpan(word, Math.max(0, word.length - 1), 1);
}

/**
 * Deterministically detects all canonical Hafs 'an 'Asim (Shatibiyyah) Tajweed rules in a word,
 * recording exact grapheme-safe `[charStart, charEnd]` ranges and traditional Tajweed colors.
 */
export function detectWordTajweedRules(
  word: string,
  wordIndex: number,
  nextWord?: string,
  prevWord?: string,
  isLastWordInAyah = false,
  context?: AyahContextOptions
): DetectedTajweedRule[] {
  const rules: DetectedTajweedRule[] = [];
  const seen = new Set<TajweedRuleKind>();

  const addRule = (
    rule: Omit<DetectedTajweedRule, 'span'>,
    charStart = 0,
    charEnd = word.length
  ) => {
    if (!seen.has(rule.kind)) {
      seen.add(rule.kind);
      const safeStart = Math.max(0, Math.min(word.length, charStart));
      const safeEnd = Math.max(safeStart, Math.min(word.length, charEnd));
      const colorHex = rule.colorHex ?? TAJWEED_FAMILY_COLORS[rule.family];
      const triggerLetter =
        rule.triggerLetter ??
        (safeEnd > safeStart ? word.slice(safeStart, safeEnd) : stripArabicDiacritics(word)[0] ?? word);
      rules.push({
        ...rule,
        colorHex,
        triggerLetter,
        span: { wordIndex, charStart: safeStart, charEnd: safeEnd },
      });
    }
  };

  const stripped = stripArabicDiacritics(word);
  const nextStripped = nextWord ? stripArabicDiacritics(nextWord) : '';
  const prevStripped = prevWord ? stripArabicDiacritics(prevWord) : '';
  const nextFirst = firstBaseLetter(nextWord);
  const noonEnd = endsWithNoonSakinahOrTanween(word);
  const meemEnd = endsWithMeemSakinah(word);

  // 1. Al-Isti'adhah & Al-Basmalah
  if (
    (wordIndex === 0 && (stripped === 'أعوذ' || stripped === 'بسم')) ||
    (stripped === 'بسم' && nextStripped.startsWith('الله'))
  ) {
    addRule({
      kind: 'istiadhah_basmalah',
      family: 'clear',
      atlasId: 'lam-ra-wasl-waqf',
      nameEn: 'Isti‘adhah & Basmalah',
      nameAr: 'الاستعاذة والبسملة',
      targetBeats: null,
      cue:
        context?.surahNumber === 9
          ? 'Surah At-Tawbah begins without Basmalah; join or pause cleanly.'
          : 'Four permitted ways to join Isti‘adhah, Basmalah, and the opening ayah.',
    });
  }

  // 10a. Hafs Special Riwayah: Saktat
  if (
    word.includes(SAKTAH_MARK) ||
    HAFS_SAKT_WORDS.has(stripped) ||
    (stripped === 'من' && nextStripped === 'راق') ||
    (stripped === 'بل' && nextStripped === 'ران')
  ) {
    const saktIdx = word.indexOf(SAKTAH_MARK);
    const [cs, ce] = saktIdx >= 0 ? expandClusterSpan(word, saktIdx, 1) : findLastLetterCluster(word, new Set(Array.from(stripped)));
    addRule(
      {
        kind: 'sakt_hafs',
        family: 'clear',
        atlasId: 'lam-ra-wasl-waqf',
        nameEn: 'Sakt (Hafs)',
        nameAr: 'السكت عند حفص',
        targetBeats: null,
        cue: 'Brief breathless pause (~2 beats) without taking a breath before continuing.',
      },
      cs,
      ce
    );
  }

  // 10b. Hafs Imalah Kubra (Hud 41: مَجْر۪ىٰهَا)
  if (stripped.includes('مجريها') || stripped.includes('مجراها') || word.includes('\u06EA')) {
    const raIdx = word.indexOf('ر');
    const [cs, ce] = raIdx >= 0 ? expandClusterSpan(word, raIdx, 2) : [0, word.length];
    addRule(
      {
        kind: 'imalah_kubra',
        family: 'madd',
        atlasId: 'lam-ra-wasl-waqf',
        nameEn: 'Imalah Kubra',
        nameAr: 'الإمالة الكبرى',
        targetBeats: 2,
        beatsTarget: '2 beats',
        cue: 'Incline Fathah toward Kasrah and Alif toward Yaa on مَجْر۪ىٰهَا (Hud 11:41).',
      },
      cs,
      ce
    );
  }

  // 10c. Hafs Tashil (Fussilat 44: ءَا۬عْجَمِيٌّ)
  if (stripped === 'أأعجمي' || stripped === 'ءاعجمي' || word.includes('\u06EC')) {
    const dotIdx = word.indexOf('\u06EC');
    const [cs, ce] = dotIdx >= 0 ? expandClusterSpan(word, Math.max(0, dotIdx - 1), 1) : expandClusterSpan(word, 0, 2);
    addRule(
      {
        kind: 'tashil',
        family: 'clear',
        atlasId: 'lam-ra-wasl-waqf',
        nameEn: 'Tashil',
        nameAr: 'التسهيل',
        targetBeats: null,
        cue: 'Soften the second Hamzah between Hamzah and Alif (Fussilat 41:44).',
      },
      cs,
      ce
    );
  }

  // 10d. Hafs Ishmam / Rawm (Yusuf 11: تَأْمَنَّا)
  if (stripped.includes('تأمنا')) {
    const nIdx = word.indexOf('ن');
    const [cs, ce] = nIdx >= 0 ? expandClusterSpan(word, nIdx, 1) : [0, word.length];
    addRule(
      {
        kind: 'ishmam_rawm',
        family: 'nasal',
        atlasId: 'meem-sakinah-ghunnah',
        nameEn: 'Ishmam / Rawm',
        nameAr: 'الإشمام والروم',
        targetBeats: 2,
        beatsTarget: '2 beats',
        cue: 'Round lips silently during Noon Ghunnah (Ishmam) or reduce Damma (Rawm).',
      },
      cs,
      ce
    );
  }

  // 10e. Hafs Naql / Qasr / Al-Alifat as-Sab' specials
  if (HAFS_SPECIAL_WORDS.has(stripped)) {
    addRule({
      kind: 'naql_qasr_specials',
      family: 'clear',
      atlasId: 'lam-ra-wasl-waqf',
      nameEn: 'Hafs Special Reading',
      nameAr: 'مفردات حفص',
      targetBeats: null,
      cue: 'Follow Hafs Shatibiyyah articulation (e.g. Sin vs Sad or Al-Alifat as-Sab‘ at stop).',
    });
  }

  // 4. Noon & Meem Mushaddadah
  const ghunnahMatch = word.match(new RegExp(`[نم]${SHADDAH}`));
  if (ghunnahMatch && ghunnahMatch.index !== undefined) {
    const [cs, ce] = expandClusterSpan(word, ghunnahMatch.index, 1);
    addRule(
      {
        kind: 'ghunnah_mushaddadah',
        family: 'nasal',
        atlasId: 'meem-sakinah-ghunnah',
        nameEn: 'Ghunnah Mushaddadah',
        nameAr: 'غنة مشددة',
        targetBeats: 2,
        beatsTarget: '2 beats',
        cue: 'Hold Akmal ma takun nasal resonance from Al-Khayshum for 2 beats.',
      },
      cs,
      ce
    );
  }

  // 2. Noon Sakinah & Tanween (including 4 Izhar Mutlaq single-word exceptions)
  if (IZHAR_MUTLAQ_WORDS.has(stripped)) {
    const [cs, ce] = findLastLetterCluster(word, new Set(['ن']));
    addRule(
      {
        kind: 'izhar_halqi',
        family: 'clear',
        atlasId: 'noon-sakinah-tanween',
        nameEn: 'Izhar Mutlaq',
        nameAr: 'إظهار مطلق',
        subLabel: 'Hafs Exception',
        targetBeats: null,
        cue: `Single-word exception (${stripped}): pronounce Noon clearly without Idgham.`,
      },
      cs,
      ce
    );
  } else {
    // Iqlab
    const intraIqlab = word.match(/ن[\u0652\u06E1\u06E2]?ب/);
    if (intraIqlab || (noonEnd && nextFirst === 'ب')) {
      const [cs, ce] =
        intraIqlab && intraIqlab.index !== undefined
          ? expandClusterSpan(word, intraIqlab.index, 1)
          : findLastLetterCluster(word, new Set(['ن', 'ا', 'ى', 'ة', 'ء', 'ت', 'ب', 'د', 'ر', 'س', 'ق', 'ل', 'م', 'ه', 'و', 'ي']));
      addRule(
        {
          kind: 'iqlab',
          family: 'nasal',
          atlasId: 'noon-sakinah-tanween',
          nameEn: 'Iqlab',
          nameAr: 'إقلاب',
          targetBeats: 2,
          beatsTarget: '2 beats',
          cue: 'Convert Noon/Tanween into a light hidden Meem with 2-beat Ghunnah before ب.',
        },
        cs,
        ce
      );
    }

    // Idgham bi Ghunnah
    if (noonEnd && IDGHAM_GHUNNAH_LETTERS.has(nextFirst)) {
      const noonIdx = word.lastIndexOf('ن');
      const [cs, ce] =
        noonIdx >= Math.max(0, word.length - 4)
          ? expandClusterSpan(word, noonIdx, 1)
          : expandClusterSpan(word, Math.max(0, word.length - 2), 1);
      addRule(
        {
          kind: 'idgham_bi_ghunnah',
          family: 'nasal',
          atlasId: 'noon-sakinah-tanween',
          nameEn: 'Idgham bi Ghunnah',
          nameAr: 'إدغام بغنة',
          targetBeats: 2,
          beatsTarget: '2 beats',
          cue: `Assimilate Noon/Tanween into ${nextFirst} with 2-beat nasal resonance.`,
        },
        cs,
        ce
      );
    }

    // Idgham bila Ghunnah (except Hafs Sakt on مَنْ ۜ رَاقٍ)
    if (noonEnd && IDGHAM_BILA_GHUNNAH_LETTERS.has(nextFirst) && !(stripped === 'من' && nextStripped === 'راق')) {
      const noonIdx = word.lastIndexOf('ن');
      const [cs, ce] =
        noonIdx >= Math.max(0, word.length - 4)
          ? expandClusterSpan(word, noonIdx, 1)
          : expandClusterSpan(word, Math.max(0, word.length - 2), 1);
      addRule(
        {
          kind: 'idgham_bila_ghunnah',
          family: 'clear',
          atlasId: 'noon-sakinah-tanween',
          nameEn: 'Idgham bila Ghunnah',
          nameAr: 'إدغام بلا غنة',
          targetBeats: null,
          cue: `Complete assimilation into ${nextFirst} with zero nasalization.`,
        },
        cs,
        ce
      );
    }

    // Ikhfa Haqiqi (distinguishing heavy vs light Ghunnah)
    let ikhfaTargetLetter: string | null = null;
    let ikhfaNoonIdx: number | null = null;
    for (const m of Array.from(word.matchAll(/ن[\u0652\u06E1]?([^\u064B-\u065F\u0670\u06D6-\u06ED])/g))) {
      if (IKHFA_LETTERS.has(m[1])) {
        ikhfaTargetLetter = m[1];
        ikhfaNoonIdx = m.index ?? null;
        break;
      }
    }
    if (!ikhfaTargetLetter && noonEnd && IKHFA_LETTERS.has(nextFirst)) {
      ikhfaTargetLetter = nextFirst;
    }
    if (ikhfaTargetLetter) {
      const heavyGhunnah = ISTILA_LETTERS.has(ikhfaTargetLetter);
      const [cs, ce] =
        ikhfaNoonIdx !== null
          ? expandClusterSpan(word, ikhfaNoonIdx, 1)
          : word.lastIndexOf('ن') >= Math.max(0, word.length - 4)
          ? expandClusterSpan(word, word.lastIndexOf('ن'), 1)
          : expandClusterSpan(word, Math.max(0, word.length - 2), 1);
      addRule(
        {
          kind: 'ikhfa_haqiqi',
          family: 'nasal',
          atlasId: 'noon-sakinah-tanween',
          nameEn: 'Ikhfa Haqiqi',
          nameAr: 'إخفاء حقيقي',
          subLabel: heavyGhunnah ? 'Heavy Ghunnah' : 'Light Ghunnah',
          targetBeats: 2,
          beatsTarget: '2 beats',
          cue: heavyGhunnah
            ? `Conceal Noon with heavy Ghunnah (2 beats) preparing for Isti‘la ${ikhfaTargetLetter}.`
            : `Conceal Noon with light Ghunnah (2 beats) near ${ikhfaTargetLetter}’s makhraj.`,
        },
        cs,
        ce
      );
    }

    // Izhar Halqi
    let hasIntraIzhar = false;
    let izharNoonIdx: number | null = null;
    for (const m of Array.from(word.matchAll(/ن[\u0652\u06E1]([^\u064B-\u065F\u0670\u06D6-\u06ED])/g))) {
      if (IZHAR_LETTERS.has(m[1])) {
        hasIntraIzhar = true;
        izharNoonIdx = m.index ?? null;
        break;
      }
    }
    if (hasIntraIzhar || (noonEnd && IZHAR_LETTERS.has(nextFirst))) {
      const [cs, ce] =
        izharNoonIdx !== null
          ? expandClusterSpan(word, izharNoonIdx, 1)
          : word.lastIndexOf('ن') >= Math.max(0, word.length - 4)
          ? expandClusterSpan(word, word.lastIndexOf('ن'), 1)
          : expandClusterSpan(word, Math.max(0, word.length - 2), 1);
      addRule(
        {
          kind: 'izhar_halqi',
          family: 'clear',
          atlasId: 'noon-sakinah-tanween',
          nameEn: 'Izhar Halqi',
          nameAr: 'إظهار حلقي',
          targetBeats: null,
          cue: 'Articulate Noon crisply before throat letter with zero extra Ghunnah.',
        },
        cs,
        ce
      );
    }
  }

  // 3. Meem Sakinah Rules
  if (meemEnd && nextFirst) {
    const [mStart, mEnd] = findLastLetterCluster(word, new Set(['م']));
    if (nextFirst === 'ب') {
      addRule(
        {
          kind: 'ikhfa_shafawi',
          family: 'nasal',
          atlasId: 'meem-sakinah-ghunnah',
          nameEn: 'Ikhfa Shafawi',
          nameAr: 'إخفاء شفوي',
          targetBeats: 2,
          beatsTarget: '2 beats',
          cue: 'Lightly conceal Meem Sakinah with 2-beat Ghunnah before ب.',
        },
        mStart,
        mEnd
      );
    } else if (nextFirst === 'م') {
      addRule(
        {
          kind: 'idgham_mithlayn_saghir',
          family: 'nasal',
          atlasId: 'meem-sakinah-ghunnah',
          nameEn: 'Idgham Shafawi',
          nameAr: 'إدغام مثلين صغير',
          targetBeats: 2,
          beatsTarget: '2 beats',
          cue: 'Merge Meem Sakinah into the following Meem with 2-beat Ghunnah.',
        },
        mStart,
        mEnd
      );
    } else {
      const extraCare = nextFirst === 'و' || nextFirst === 'ف';
      addRule(
        {
          kind: 'izhar_shafawi',
          family: 'clear',
          atlasId: 'meem-sakinah-ghunnah',
          nameEn: 'Izhar Shafawi',
          nameAr: 'إظهار شفوي',
          subLabel: extraCare ? `Care before ${nextFirst}` : undefined,
          targetBeats: null,
          cue: extraCare
            ? `Articulate Meem clearly without hiding before ${nextFirst}.`
            : 'Pronounce Meem Sakinah cleanly without lingering.',
        },
        mStart,
        mEnd
      );
    }
  }

  // 5. Qalqalah (Sughra vs Kubra / Akbar)
  let qalqalahKind: 'sughra' | 'kubra' | null = null;
  let qalqalahAkbar = false;
  let qalCharIdx: number | null = null;
  for (let i = 0; i < word.length; i++) {
    if (QALQALAH_LETTERS.has(word[i]) && (word[i + 1] === SUKOON || word[i + 1] === UTHMANI_SUKOON)) {
      qalqalahKind = isLastWordInAyah && i >= word.length - 3 ? 'kubra' : 'sughra';
      qalCharIdx = i;
      break;
    }
  }
  if (!qalqalahKind && isLastWordInAyah && QALQALAH_LETTERS.has(lastBaseLetter(word))) {
    qalqalahKind = 'kubra';
    for (let i = word.length - 1; i >= 0; i--) {
      if (QALQALAH_LETTERS.has(word[i])) {
        qalCharIdx = i;
        break;
      }
    }
    if (word.includes(SHADDAH) && word.lastIndexOf(SHADDAH) >= word.length - 3) {
      qalqalahAkbar = true;
    }
  }
  if (qalqalahKind === 'kubra') {
    const [qs, qe] = qalCharIdx !== null ? expandClusterSpan(word, qalCharIdx, 1) : [0, word.length];
    addRule(
      {
        kind: 'qalqalah_kubra',
        family: 'echo',
        atlasId: 'sifat-qalqalah',
        nameEn: qalqalahAkbar ? 'Qalqalah Akbar' : 'Qalqalah Kubra',
        nameAr: qalqalahAkbar ? 'قلقلة أكبر' : 'قلقلة كبرى',
        targetBeats: null,
        cue: qalqalahAkbar
          ? 'Hold doubled consonant briefly, then release a strong final echoing bounce.'
          : 'Strong echoing release on the final silent consonant at waqf.',
      },
      qs,
      qe
    );
  } else if (qalqalahKind === 'sughra') {
    const [qs, qe] = qalCharIdx !== null ? expandClusterSpan(word, qalCharIdx, 1) : [0, word.length];
    addRule(
      {
        kind: 'qalqalah_sughra',
        family: 'echo',
        atlasId: 'sifat-qalqalah',
        nameEn: 'Qalqalah Sughra',
        nameAr: 'قلقلة صغرى',
        targetBeats: null,
        cue: 'Crisp mid-word echoing release without adding a vowel.',
      },
      qs,
      qe
    );
  }

  // 6. Tafkheem & Tarqeeq
  const lamJalalah = analyzeLamJalalah(word, prevWord);
  if (lamJalalah) {
    const lIdx = word.indexOf('ل');
    const [ls, le] = lIdx >= 0 ? expandClusterSpan(word, lIdx, 2) : [0, word.length];
    addRule(
      {
        kind: 'lam_jalalah',
        family: lamJalalah === 'heavy' ? 'heavy' : 'clear',
        atlasId: 'lam-ra-wasl-waqf',
        nameEn: lamJalalah === 'heavy' ? 'Lam Jalalah (Heavy)' : 'Lam Jalalah (Light)',
        nameAr: lamJalalah === 'heavy' ? 'تفخيم لام الجلالة' : 'ترقيق لام الجلالة',
        targetBeats: null,
        cue:
          lamJalalah === 'heavy'
            ? 'Elevate posterior tongue for full Laam in الله after Fathah/Dammah.'
            : 'Keep Laam in الله light after Kasrah.',
      },
      ls,
      le
    );
  }

  const raaKind = analyzeRaaHeaviness(word, prevWord);
  if (raaKind) {
    const [rs, re] = findLastLetterCluster(word, new Set(['ر']));
    addRule(
      {
        kind: 'raa_ahkam',
        family: raaKind === 'heavy' ? 'heavy' : 'clear',
        atlasId: 'lam-ra-wasl-waqf',
        nameEn: raaKind === 'heavy' ? 'Raa Tafkheem' : 'Raa Tarqeeq',
        nameAr: raaKind === 'heavy' ? 'تفخيم الراء' : 'ترقيق الراء',
        targetBeats: null,
        cue:
          raaKind === 'heavy'
            ? 'Pronounce Raa with heavy pharyngeal fullness without excessive trilling.'
            : 'Keep tongue flat for light Raa (Tarqeeq).',
      },
      rs,
      re
    );
  }

  if (ISTILA_RE.test(stripped)) {
    const rank = getTafkheemRank(word) ?? 2;
    let firstIstilaIdx = -1;
    for (let i = 0; i < word.length; i++) {
      if (ISTILA_LETTERS.has(word[i])) {
        firstIstilaIdx = i;
        break;
      }
    }
    const [isStart, isEnd] = firstIstilaIdx >= 0 ? expandClusterSpan(word, firstIstilaIdx, 1) : [0, word.length];
    addRule(
      {
        kind: 'tafkheem_istila',
        family: 'heavy',
        atlasId: 'makharij-tafkheem',
        nameEn: 'Tafkheem',
        nameAr: 'تفخيم الاستعلاء',
        subLabel: `Rank ${rank}/5`,
        tafkheemRank: rank,
        targetBeats: null,
        cue: `Isti‘la elevation (Rank ${rank}/5): raise the back of the tongue toward the soft palate.`,
      },
      isStart,
      isEnd
    );

    const alifMadMatch = word.match(new RegExp(`[خصضغطقظ]${FATHAH}ا`));
    if (alifMadMatch && alifMadMatch.index !== undefined) {
      const aPos = word.indexOf('ا', alifMadMatch.index);
      const [as, ae] = aPos >= 0 ? expandClusterSpan(word, aPos, 1) : [isStart, isEnd];
      addRule(
        {
          kind: 'alif_maddiyah',
          family: 'heavy',
          atlasId: 'makharij-tafkheem',
          nameEn: 'Alif Maddiyah (Heavy)',
          nameAr: 'تفخيم الألف المدية',
          targetBeats: 2,
          beatsTarget: '2 beats',
          cue: 'Keep Alif resonant (Mufakham) following the preceding Isti‘la letter.',
        },
        as,
        ae
      );
    }
  }

  // 7. Lam Sakinah Rules
  if (stripped.startsWith('ال') && stripped.length > 2) {
    const afterLam = stripped[2];
    const lPos = word.indexOf('ل');
    const [ls, le] = lPos >= 0 ? expandClusterSpan(word, lPos, 1) : [0, 2];
    if (SHAMSIYYAH_LETTERS.has(afterLam)) {
      addRule(
        {
          kind: 'lam_shamsiyyah',
          family: 'clear',
          atlasId: 'lam-ra-wasl-waqf',
          nameEn: 'Lam Shamsiyyah',
          nameAr: 'لام شمسية',
          targetBeats: null,
          cue: `Assimilate the definite Laam completely into sun letter ${afterLam}.`,
        },
        ls,
        le
      );
    } else if (QAMARIYYAH_LETTERS.has(afterLam)) {
      addRule(
        {
          kind: 'lam_qamariyyah',
          family: 'clear',
          atlasId: 'lam-ra-wasl-waqf',
          nameEn: 'Lam Qamariyyah',
          nameAr: 'لام قمرية',
          targetBeats: null,
          cue: `Pronounce the definite Laam clearly before moon letter ${afterLam}.`,
        },
        ls,
        le
      );
    }
  }
  if ((stripped === 'قل' || stripped === 'بل' || stripped === 'هل') && (nextFirst === 'ر' || nextFirst === 'ل')) {
    const [ls, le] = findLastLetterCluster(word, new Set(['ل']));
    addRule(
      {
        kind: 'lam_fiil_ism_harf',
        family: 'clear',
        atlasId: 'lam-ra-wasl-waqf',
        nameEn: 'Lam Sakinah',
        nameAr: 'لام الفعل والحرف',
        targetBeats: null,
        cue:
          stripped === 'بل' && nextStripped === 'ران'
            ? 'Hafs Sakt prevents assimilation between بَلْ and رَانَ.'
            : `Assimilate silent Laam cleanly into ${nextFirst}.`,
      },
      ls,
      le
    );
  }

  // 8. Idgham Relations (Mutamathilayn, Mutajanisayn, Mutaqaribayn)
  const relLabel = detectCrossWordIdghamRelation(word, nextWord);
  if (relLabel) {
    const [rs, re] = expandClusterSpan(word, Math.max(0, word.length - 2), 1);
    addRule(
      {
        kind: 'idgham_relations',
        family: 'clear',
        atlasId: 'noon-sakinah-tanween',
        nameEn: 'Idgham Relation',
        nameAr: 'إدغام متماثلين/متجانسين',
        subLabel: relLabel,
        targetBeats: null,
        cue: `${relLabel}: merge the first consonant into the second smoothly.`,
      },
      rs,
      re
    );
  }

  // 9. Complete Al-Madd Taxonomy
  // 9a. Madd Lazim Harfi (Muqatta'at openings)
  if (MUQATTAAT_WORDS.has(stripped)) {
    const hasSixBeatLetter = Array.from(stripped).some((ch) => LAZIM_HARFI_LETTERS.has(ch));
    if (hasSixBeatLetter) {
      addRule({
        kind: 'madd_lazim_harfi',
        family: 'madd',
        atlasId: 'madd-rules-counts',
        nameEn: 'Madd Lazim Harfi',
        nameAr: 'مد لازم حرفي',
        targetBeats: 6,
        beatsTarget: '6 beats',
        cue: 'Sustain Muqatta‘at letters (ن ق ص ع س ل ك م) for 6 full beats.',
      });
    }
  }

  // 9b. Madd Lazim Kalimi (6 beats)
  const hasMaddah = word.includes(MADDAH);
  const lazimMatch = word.match(
    new RegExp(`(${FATHAH}ا|${DAMMAH}و|${KASRAH}ي|${DAGGER_ALIF})[^\\u064B-\\u065F\\u0670\\u06D6-\\u06ED]${SHADDAH}`)
  );
  if (lazimMatch || (hasMaddah && (word.includes(SHADDAH) || stripped.startsWith('آل')))) {
    const rawIdx =
      lazimMatch && lazimMatch.index !== undefined
        ? lazimMatch.index + (lazimMatch[0].startsWith(DAGGER_ALIF) ? 0 : 1)
        : Math.max(0, word.indexOf(MADDAH) - 1);
    const [ms, me] = expandClusterSpan(word, rawIdx, 1);
    addRule(
      {
        kind: 'madd_lazim_kalimi',
        family: 'madd',
        atlasId: 'madd-rules-counts',
        nameEn: 'Madd Lazim Kalimi',
        nameAr: lazimMatch ? 'مد لازم كلمي مثقل' : 'مد لازم كلمي مخفف',
        targetBeats: 6,
        beatsTarget: '6 beats',
        cue: 'Hold Madd Lazim steadily for 6 full harakat beats.',
      },
      ms,
      me
    );
  }

  // 9c. Madd Wajib Muttasil (4-5 beats)
  const muttasilMatch =
    word.match(
      new RegExp(`[${FATHAH}]ا[${HAMZAH_RE.source}]|[${DAMMAH}]و[${HAMZAH_RE.source}]|[${KASRAH}]ي[${HAMZAH_RE.source}]`)
    ) || word.match(/[اوي][ءأإئؤ]/);
  if (!seen.has('madd_lazim_kalimi') && (muttasilMatch || (hasMaddah && HAMZAH_RE.test(stripped)))) {
    const rawIdx =
      muttasilMatch && muttasilMatch.index !== undefined
        ? muttasilMatch[0].startsWith('ا') || muttasilMatch[0].startsWith('و') || muttasilMatch[0].startsWith('ي')
          ? muttasilMatch.index
          : muttasilMatch.index + 1
        : Math.max(0, word.indexOf(MADDAH) - 1);
    const [ms, me] = expandClusterSpan(word, rawIdx, 1);
    addRule(
      {
        kind: 'madd_wajib_muttasil',
        family: 'madd',
        atlasId: 'madd-rules-counts',
        nameEn: 'Madd Wajib Muttasil',
        nameAr: 'مد واجب متصل',
        targetBeats: 4.5,
        beatsTarget: '4–5 beats',
        cue: 'Obligatory connected elongation: hold 4–5 beats (6 if Hamza is at waqf).',
      },
      ms,
      me
    );
  }

  // 9d. Madd Jaiz Munfasil (4-5 beats via Shatibiyyah)
  const hasMunfasil =
    (stripped.endsWith('ا') || stripped.endsWith('و') || stripped.endsWith('ي') || stripped.endsWith('ى')) &&
    HAMZAH_RE.test(nextFirst) &&
    stripped !== 'أنا';
  if (hasMunfasil) {
    const [ms, me] = findLastLetterCluster(word, new Set(['ا', 'و', 'ي', 'ى']));
    addRule(
      {
        kind: 'madd_jaiz_munfasil',
        family: 'madd',
        atlasId: 'madd-rules-counts',
        nameEn: 'Madd Jaiz Munfasil',
        nameAr: 'مد جائز منفصل',
        targetBeats: 4.5,
        beatsTarget: '4–5 beats',
        cue: 'Separated elongation (Shatibiyyah): sustain 4–5 beats across the word boundary.',
      },
      ms,
      me
    );
  }

  // 9e. Madd 'Arid lis-Sukun & Madd Leen (2, 4, or 6 beats at stop)
  const wordKeepMainVowels = word.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, (m) =>
    m === FATHAH || m === DAMMAH || m === KASRAH || m === DAGGER_ALIF ? m : ''
  );
  const hasAared =
    isLastWordInAyah &&
    new RegExp(
      `(${FATHAH}ا|${DAMMAH}و|${KASRAH}ي|${DAGGER_ALIF})[^\\u064B-\\u065F\\u0670\\u06D6-\\u06EDاويء][\\u064B-\\u065F\\u0670\\u06D6-\\u06ED]*$`
    ).test(wordKeepMainVowels);
  const hasLeen =
    isLastWordInAyah &&
    new RegExp(
      `${FATHAH}[وي][${SUKOON}${UTHMANI_SUKOON}]?[^\\u064B-\\u065F\\u0670\\u06D6-\\u06EDاويء][\\u064B-\\u065F\\u0670\\u06D6-\\u06ED]*$`
    ).test(word);
  if ((hasAared || hasLeen) && !seen.has('madd_lazim_kalimi')) {
    const [ms, me] = findLastLetterCluster(word, new Set(['ا', 'و', 'ي', DAGGER_ALIF]));
    addRule(
      {
        kind: 'madd_arid_lissukun',
        family: 'madd',
        atlasId: 'madd-rules-counts',
        nameEn: hasLeen ? 'Madd Leen' : "Madd 'Arid lis-Sukun",
        nameAr: hasLeen ? 'مد اللين' : 'مد عارض للسكون',
        targetBeats: 4,
        beatsTarget: '2/4/6 beats',
        cue: 'Maintain consistent 2, 4, or 6 beats at waqf across your recitation.',
      },
      ms,
      me
    );
  }

  // 9f. Madd Tabi'i (2 beats: natural, Badal, Iwad, Silah Sughra)
  const tabiiMatch = word.match(new RegExp(`${FATHAH}ا|${DAMMAH}و|${KASRAH}ي`));
  const hasDaggerAlif = word.includes(DAGGER_ALIF);
  const hasIwad = isLastWordInAyah && word.includes(FATHATAN) && stripped.endsWith('ا');
  if (
    !seen.has('madd_lazim_kalimi') &&
    !seen.has('madd_wajib_muttasil') &&
    !seen.has('madd_jaiz_munfasil') &&
    !seen.has('madd_arid_lissukun') &&
    (hasDaggerAlif || tabiiMatch || hasIwad)
  ) {
    let ms = 0;
    let me = word.length;
    if (tabiiMatch && tabiiMatch.index !== undefined) {
      [ms, me] = expandClusterSpan(word, tabiiMatch.index + 1, 1);
    } else if (hasDaggerAlif) {
      const dIdx = word.indexOf(DAGGER_ALIF);
      [ms, me] = expandClusterSpan(word, Math.max(0, dIdx - 1), 1);
    } else if (hasIwad) {
      [ms, me] = findLastLetterCluster(word, new Set(['ا']));
    }
    addRule(
      {
        kind: 'madd_tabii',
        family: 'madd',
        atlasId: 'madd-rules-counts',
        nameEn: "Madd Tabi'i",
        nameAr: 'مد طبيعي',
        targetBeats: 2,
        beatsTarget: '2 beats',
        cue: 'Hold natural elongation steadily for 2 harakat beats.',
      },
      ms,
      me
    );
  }

  const matchedException = matchWordTajweedException(
    context?.surahNumber ?? 0,
    context?.ayahNumber ?? 0,
    word
  );
  if (matchedException) {
    const suppressed = new Set(matchedException.suppressStandardRuleIds);
    const shouldSuppressRule = (kind: TajweedRuleKind): boolean => {
      if (suppressed.has(kind)) return true;
      if (kind === 'idgham_bi_ghunnah' && suppressed.has('idgham_ghunnah')) return true;
      if (kind === 'raa_ahkam' && (suppressed.has('tafkheem_ra') || suppressed.has('tarqiq_ra_after_kasrah'))) return true;
      if (kind === 'lam_jalalah' && suppressed.has('tafkheem_lam_allah')) return true;
      if (kind === 'madd_tabii' && (suppressed.has('madd_tabii_wasl') || suppressed.has('madd_tabii_pure_alif') || suppressed.has('madd_badal'))) return true;
      return false;
    };

    const filteredRules = rules
      .filter((r) => !shouldSuppressRule(r.kind))
      .map((r, idx) =>
        idx === 0
          ? {
              ...r,
              exception: {
                id: matchedException.id,
                title: matchedException.title,
                waslBehavior: matchedException.waslBehavior,
                waqfBehavior: matchedException.waqfBehavior,
                scholarlyExplanation: matchedException.scholarlyExplanation,
                suppressStandardRuleIds: matchedException.suppressStandardRuleIds,
              },
            }
          : r
      );

    if (filteredRules.length === 0) {
      filteredRules.push({
        kind: 'naql_qasr_specials',
        family: 'clear',
        atlasId: 'lam-ra-wasl-waqf',
        nameEn: matchedException.title,
        nameAr: matchedException.arabicTarget,
        targetBeats: null,
        colorHex: TAJWEED_FAMILY_COLORS.clear,
        triggerLetter: word,
        cue: matchedException.waslBehavior,
        exception: {
          id: matchedException.id,
          title: matchedException.title,
          waslBehavior: matchedException.waslBehavior,
          waqfBehavior: matchedException.waqfBehavior,
          scholarlyExplanation: matchedException.scholarlyExplanation,
          suppressStandardRuleIds: matchedException.suppressStandardRuleIds,
        },
        span: { wordIndex, charStart: 0, charEnd: word.length },
      });
    }

    return filteredRules;
  }

  return rules;
}

const FAMILY_VISUAL_PRIORITY: Record<TajweedRuleFamily, number> = {
  echo: 5,
  nasal: 4,
  madd: 3,
  heavy: 2,
  clear: 1,
};

/**
 * Splits a single Arabic word cleanly along non-overlapping Tajweed character spans.
 * Produces pure inline segments with zero mid-grapheme cuts so Arabic cursive ligatures remain intact.
 */
export function segmentWordByTajweedRules(
  word: string,
  rules: DetectedTajweedRule[],
  filterFamily?: TajweedRuleFamily | 'all'
): WordTajweedSegment[] {
  if (!word) return [];
  const filtered =
    filterFamily && filterFamily !== 'all'
      ? rules.filter((r) => r.family === filterFamily)
      : rules;

  if (filtered.length === 0) {
    return [{ text: word, startChar: 0, endChar: word.length, colorHex: null, rule: null }];
  }

  // Assign each UTF-16 code unit its highest-priority rule (preferring tight letter spans over full-word spans)
  const owner: (DetectedTajweedRule | null)[] = new Array(word.length).fill(null);
  const ownerRank: number[] = new Array(word.length).fill(-1);

  for (const rule of filtered) {
    const start = Math.max(0, rule.span.charStart);
    const end = Math.min(word.length, rule.span.charEnd);
    const spanLen = Math.max(1, end - start);
    const isSpecific = spanLen < word.length ? 10 : 0;
    const rank = isSpecific + FAMILY_VISUAL_PRIORITY[rule.family];
    for (let i = start; i < end; i++) {
      if (rank >= ownerRank[i]) {
        ownerRank[i] = rank;
        owner[i] = rule;
      }
    }
  }

  const segments: WordTajweedSegment[] = [];
  let segStart = 0;
  let currentRule = owner[0];

  for (let i = 1; i <= word.length; i++) {
    const nextRule = i < word.length ? owner[i] : undefined;
    if (i === word.length || nextRule !== currentRule) {
      const colorHex = currentRule
        ? currentRule.colorHex ?? TAJWEED_FAMILY_COLORS[currentRule.family]
        : null;
      segments.push({
        text: word.slice(segStart, i),
        startChar: segStart,
        endChar: i,
        colorHex,
        rule: currentRule ?? null,
      });
      segStart = i;
      currentRule = nextRule ?? null;
    }
  }

  return segments;
}

/**
 * Analyzes an entire ayah's words under the complete Hafs 'an 'Asim taxonomy.
 */
export function analyzeAyahTajweed(
  words: string[],
  context?: AyahContextOptions
): AyahTajweedAnalysis {
  const countsByKind: Partial<Record<TajweedRuleKind, number>> = {};

  const wordAnalyses: WordTajweedAnalysis[] = words.map((word, idx) => {
    const rules = detectWordTajweedRules(
      word,
      idx,
      words[idx + 1],
      words[idx - 1],
      idx === words.length - 1,
      context
    );
    for (const r of rules) {
      countsByKind[r.kind] = (countsByKind[r.kind] ?? 0) + 1;
    }
    const letterSpans: LetterTajweedSpan[] = rules.map((r) => ({
      startChar: r.span.charStart,
      endChar: r.span.charEnd,
      colorHex: r.colorHex ?? TAJWEED_FAMILY_COLORS[r.family],
      triggerLetter: r.triggerLetter ?? word.slice(r.span.charStart, r.span.charEnd),
      rule: r,
    }));
    return {
      wordIndex: idx,
      word,
      rules,
      primaryRule: rules[0] ?? null,
      letterSpans,
    };
  });

  return {
    words: wordAnalyses,
    countsByKind,
  };
}

function meanAttributeProb(head: TajweedHead | null): number | null {
  if (!head || head.frames === 0 || head.classes < 2) return null;
  let sum = 0;
  for (let f = 0; f < head.frames; f++) {
    const base = f * head.classes;
    let pos = 0;
    for (let c = 1; c < head.classes; c++) {
      pos += head.values[base + c];
    }
    sum += Math.max(0, Math.min(1, pos));
  }
  return sum / head.frames;
}

function smoothEma(prev: number | null, current: number | null, alpha = 0.45): number | null {
  if (current === null) return prev;
  if (prev === null) return current;
  return alpha * current + (1 - alpha) * prev;
}

function estimateMaddBeats(timingHead: TajweedHead | null): number | null {
  if (!timingHead || timingHead.frames === 0) return null;
  const frameMs = timingHead.frameMs || 20;
  let bestRun = 0;
  let curRun = 0;
  let prevTok = -1;

  for (let f = 0; f < timingHead.frames; f++) {
    const base = f * timingHead.classes;
    let bestTok = 0;
    let bestVal = -Infinity;
    for (let c = 0; c < timingHead.classes; c++) {
      if (timingHead.values[base + c] > bestVal) {
        bestVal = timingHead.values[base + c];
        bestTok = c;
      }
    }
    const isVowel = bestTok >= 31 && bestTok <= 36;
    if (isVowel && bestTok === prevTok) {
      curRun++;
    } else if (isVowel) {
      curRun = 1;
    } else {
      curRun = 0;
    }
    if (curRun > bestRun) bestRun = curRun;
    prevTok = bestTok;
  }

  if (bestRun === 0) return 0;
  return Number(Math.min(6, (bestRun * frameMs) / 120).toFixed(1));
}

function inspectInter1Layer(
  inter1Head: TajweedHead | null
): { clarityPct: number | null; makhrajHint: string | null } {
  if (!inter1Head || inter1Head.frames === 0) {
    return { clarityPct: null, makhrajHint: null };
  }
  let sumProb = 0;
  let count = 0;
  let hint: string | null = null;

  for (let f = 0; f < inter1Head.frames; f++) {
    const base = f * inter1Head.classes;
    let bestTok = 0;
    let bestLp = -Infinity;
    let secondTok = 0;
    let secondLp = -Infinity;

    for (let c = 0; c < inter1Head.classes; c++) {
      const lp = inter1Head.values[base + c];
      if (lp > bestLp) {
        secondLp = bestLp;
        secondTok = bestTok;
        bestLp = lp;
        bestTok = c;
      } else if (lp > secondLp) {
        secondLp = lp;
        secondTok = c;
      }
    }

    if (bestTok >= 2 && bestTok <= 29) {
      sumProb += Math.min(1, Math.exp(bestLp));
      count++;

      if (!hint && secondTok >= 2 && secondTok <= 29 && bestLp - secondLp < 1.2) {
        const a = TOKEN_NAMES[bestTok];
        const b = TOKEN_NAMES[secondTok];
        for (const [l1, l2, tip] of MAKHRAJ_CONFUSION_PAIRS) {
          if ((a === l1 && b === l2) || (a === l2 && b === l1)) {
            hint = tip;
            break;
          }
        }
      }
    }
  }

  return {
    clarityPct: count === 0 ? null : Math.round((sumProb / count) * 100),
    makhrajHint: hint,
  };
}

/**
 * Extracts smoothed 20ms frame-level telemetry across TajweedFormer V4 heads.
 */
export function extract20msFrameTelemetry(
  chunk: TajweedChunk,
  wordRules: DetectedTajweedRule[],
  prevEma?: TelemetryEmaState
): FrameTelemetry {
  const rawGhunnah = meanAttributeProb(chunk.heads.get('attr_ghunna'));
  const rawTafkheem = meanAttributeProb(chunk.heads.get('attr_tafkheem'));
  const smoothedGhunnah = smoothEma(prevEma?.ghunnah ?? null, rawGhunnah);
  const smoothedTafkheem = smoothEma(prevEma?.tafkheem ?? null, rawTafkheem);

  const maddBeats = estimateMaddBeats(chunk.heads.get('timing_log_probs'));
  const { clarityPct: consonantClarityPct, makhrajHint } = inspectInter1Layer(
    chunk.heads.get('inter1_log_probs')
  );

  const requiresGhunnah = wordRules.some(
    (r) =>
      r.kind === 'ghunnah_mushaddadah' ||
      r.kind === 'ikhfa_haqiqi' ||
      r.kind === 'ikhfa_shafawi' ||
      r.kind === 'idgham_bi_ghunnah' ||
      r.kind === 'idgham_mithlayn_saghir' ||
      r.kind === 'iqlab'
  );
  const forbidsGhunnah = wordRules.some(
    (r) => r.kind === 'izhar_halqi' || r.kind === 'izhar_shafawi' || r.kind === 'idgham_bila_ghunnah'
  );

  let ghunnahAssessment: FrameTelemetry['ghunnahAssessment'] = 'neutral';
  if (smoothedGhunnah !== null) {
    if (requiresGhunnah) {
      ghunnahAssessment = smoothedGhunnah >= 0.4 ? 'on_target' : 'needs_nasal';
    } else if (forbidsGhunnah && smoothedGhunnah > 0.55) {
      ghunnahAssessment = 'excess_nasal';
    }
  }

  const requiresTafkheem = wordRules.some((r) => r.family === 'heavy');
  let tafkheemAssessment: FrameTelemetry['tafkheemAssessment'] = 'neutral';
  if (smoothedTafkheem !== null) {
    if (requiresTafkheem) {
      tafkheemAssessment = smoothedTafkheem >= 0.4 ? 'on_target' : 'too_light';
    } else if (smoothedTafkheem > 0.72) {
      tafkheemAssessment = 'too_heavy';
    }
  }

  const maddRule = wordRules.find((r) => r.family === 'madd' && r.targetBeats !== null);
  let maddAssessment: FrameTelemetry['maddAssessment'] = 'neutral';
  if (maddRule && maddBeats !== null && maddBeats > 0) {
    const target = maddRule.targetBeats ?? 2;
    if (maddBeats < target - 0.6) maddAssessment = 'cut_short';
    else if (maddBeats > target + 1.5) maddAssessment = 'over_held';
    else maddAssessment = 'on_target';
  }

  const activeRule = wordRules[0] ?? null;
  let coachingMessage: string | null = activeRule ? activeRule.cue : null;
  if (ghunnahAssessment === 'needs_nasal') {
    coachingMessage = 'Sustain nasal resonance (Ghunnah) for 2 full beats.';
  } else if (ghunnahAssessment === 'excess_nasal') {
    coachingMessage = 'Avoid nasalizing Izhar/Idgham bila Ghunnah—articulate cleanly.';
  } else if (tafkheemAssessment === 'too_light') {
    coachingMessage = 'Elevate the back of the tongue more for heavy Tafkheem.';
  } else if (maddAssessment === 'cut_short' && maddRule) {
    coachingMessage = `Madd cut short (${maddBeats} beats) — target ${maddRule.beatsTarget}.`;
  } else if (makhrajHint) {
    coachingMessage = makhrajHint;
  }

  const devStore = useDevConsoleStore.getState();
  const nowMs = Date.now();
  const targetBeatsRaw = maddRule?.targetBeats ?? 0;
  const targetMaddBeats: 0 | 2 | 4 | 6 =
    targetBeatsRaw === 2 || targetBeatsRaw === 4 || targetBeatsRaw === 6 ? targetBeatsRaw : 0;
  const a1P0NasalRatioDb =
    smoothedGhunnah !== null ? Math.round((1 - smoothedGhunnah * 2) * 35) / 10 : 0;
  const ghunnahActive =
    ghunnahAssessment === 'on_target' || (smoothedGhunnah !== null && smoothedGhunnah >= 0.4);
  const tafkheemDetected =
    tafkheemAssessment === 'on_target' || tafkheemAssessment === 'too_heavy';

  devStore.pulseTajweedDsp({
    lastFormantMs: nowMs,
    activeRule: activeRule?.kind ?? null,
  });
  devStore.pulseTajweedMetrics({
    a1P0NasalRatioDb,
    ghunnahActive,
    tafkheemDetected,
    activeMaddBeatsHeld: maddBeats ?? 0,
    targetMaddBeats,
  });

  if (tafkheemAssessment === 'too_light') {
    devStore.logEvent(
      'TAJWEED',
      'tajweedDsp',
      `Tafkheem slip detected (${Math.round((smoothedTafkheem ?? 0) * 100)}% depth)`
    );
  } else if (maddAssessment === 'cut_short' && maddRule) {
    devStore.logEvent(
      'TAJWEED',
      'tajweedDsp',
      `Short Madd beat count (${maddBeats ?? 0} / ${maddRule.targetBeats ?? 2} beats)`
    );
  } else if (makhrajHint) {
    devStore.logEvent('TAJWEED', 'tajweedDsp', `Makhraj alert: ${makhrajHint}`);
  }

  return {
    ghunnahProb: smoothedGhunnah,
    ghunnahPct: smoothedGhunnah !== null ? Math.round(smoothedGhunnah * 100) : null,
    tafkheemProb: smoothedTafkheem,
    tafkheemPct: smoothedTafkheem !== null ? Math.round(smoothedTafkheem * 100) : null,
    maddBeats,
    consonantClarityPct,
    makhrajHint,
    ghunnahAssessment,
    tafkheemAssessment,
    maddAssessment,
    activeRule,
    coachingMessage,
    ema: {
      ghunnah: smoothedGhunnah,
      tafkheem: smoothedTafkheem,
    },
  };
}

/**
 * Computes weighted composite per-word mastery score & coaching reasons.
 */
export function computeCompositeWordScore(input: CompositeWordScoreInput): CompositeWordScore {
  if (input.ungraded) {
    return {
      wordIndex: input.wordIndex,
      score: 100,
      status: 'ungraded',
      reasons: ['Not yet recited'],
    };
  }

  let score = 100;
  const reasons: string[] = [];

  if (!input.phonemeSettled) {
    score -= 15;
  }

  if (input.engineWordFlagged || input.engineSiteReasons.length > 0) {
    score -= 35;
    for (const r of input.engineSiteReasons) {
      if (!reasons.includes(r)) reasons.push(r);
    }
    if (input.engineSiteReasons.length === 0) {
      reasons.push('Phoneme or vowel deviation detected');
    }
  }

  if (input.engineQalqalahFlagged) {
    score -= 20;
    reasons.push('Qalqalah echo missing on silent consonant');
  }

  const maddRule = input.rules.find((r) => r.family === 'madd' && r.targetBeats !== null);
  if (input.engineMaddFlagged) {
    score -= 25;
    if (input.engineMaddRatio !== null && maddRule) {
      const target = maddRule.targetBeats ?? 2;
      reasons.push(
        `Madd cut short or uneven: ratio ${input.engineMaddRatio.toFixed(1)}x (target ${target} beats)`
      );
    } else {
      reasons.push('Madd duration deviated from target beats');
    }
  } else if (input.telemetrySnapshot?.maddAssessment === 'cut_short' && maddRule) {
    score -= 15;
    reasons.push(
      `Madd cut short: held ${input.telemetrySnapshot.maddBeats?.toFixed(1) ?? '?'} beats instead of ${maddRule.targetBeats ?? 2}`
    );
  }

  if (input.telemetrySnapshot?.ghunnahAssessment === 'needs_nasal') {
    score -= 15;
    const nasalRule = input.rules.find((r) => r.family === 'nasal');
    reasons.push(`Missing Ghunnah on ${nasalRule?.nameEn ?? 'nasal rule'}`);
  } else if (input.telemetrySnapshot?.ghunnahAssessment === 'excess_nasal') {
    score -= 10;
    reasons.push('Excess nasalization during Izhar / clear articulation');
  }

  if (input.telemetrySnapshot?.tafkheemAssessment === 'too_light') {
    score -= 15;
    reasons.push('Tafkheem too light on heavy letter');
  } else if (input.telemetrySnapshot?.tafkheemAssessment === 'too_heavy') {
    score -= 10;
    reasons.push('Over-darkened light (Tarqeeq) letter');
  }

  score = Math.max(0, Math.min(100, score));

  let status: WordMasteryStatus = 'mastered';
  if (score < 60) status = 'missed';
  else if (score < 88 || reasons.length > 0) status = 'needs_polish';

  return {
    wordIndex: input.wordIndex,
    score,
    status,
    reasons,
  };
}


// ============================================================================
// Waqf (Stopping Marks) & Ibtida (Breath Resumption) Engine
// ============================================================================

export type WaqfMarkKind = 'lazim' | 'awla' | 'wasl_awla' | 'jaiz' | 'mamnu' | 'muanaqah';

export interface WordWaqfAnnotation {
  wordIndex: number;
  mark: WaqfMarkKind;
  glyph: string;
  label: string;
  recommendation: 'stop' | 'permissible' | 'continue' | 'forbid_stop';
}

export interface IbtidaRecommendation {
  resumeWordIndex: number;
  waqfWordIndex: number | null;
  usedValidWaqf: boolean;
  reason: string;
}

const WAQF_CHAR_MAP: Record<
  string,
  Omit<WordWaqfAnnotation, 'wordIndex'>
> = {
  '\u06D8': {
    mark: 'lazim',
    glyph: 'مـ',
    label: 'Compulsory Stop (مـ)',
    recommendation: 'stop',
  },
  '\u06D7': {
    mark: 'awla',
    glyph: 'قلى',
    label: 'Preferred Stop (قلى)',
    recommendation: 'stop',
  },
  '\u06D6': {
    mark: 'wasl_awla',
    glyph: 'صلى',
    label: 'Continue Preferred (صلى)',
    recommendation: 'continue',
  },
  '\u06DA': {
    mark: 'jaiz',
    glyph: 'ج',
    label: 'Permissible Stop (ج)',
    recommendation: 'permissible',
  },
  '\u06D9': {
    mark: 'mamnu',
    glyph: 'لا',
    label: 'Prohibited Stop (لا)',
    recommendation: 'forbid_stop',
  },
  '\u06DB': {
    mark: 'muanaqah',
    glyph: '∴',
    label: 'Paired Stop (∴)',
    recommendation: 'permissible',
  },
};

const STANDALONE_WAQF_CHARS_RE = /^[\u06D6-\u06DB]+$/;
const CONTINUATION_PARTICLES = new Set([
  'في', 'من', 'على', 'إلى', 'عن', 'ب', 'ل', 'إن', 'أن', 'و', 'ف', 'ثم', 'الذي', 'الذين', 'التي', 'ما', 'لا',
]);

/**
 * Detects Uthmani Waqf stopping marks attached to words or following punctuation tokens.
 */
export function detectWaqfMarksInAyah(words: string[]): Map<number, WordWaqfAnnotation> {
  const result = new Map<number, WordWaqfAnnotation>();
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    for (const [ch, meta] of Object.entries(WAQF_CHAR_MAP)) {
      if (w.includes(ch)) {
        const targetIdx = STANDALONE_WAQF_CHARS_RE.test(w.trim()) && i > 0 ? i - 1 : i;
        if (!result.has(targetIdx)) {
          result.set(targetIdx, {
            wordIndex: targetIdx,
            ...meta,
          });
        }
        break;
      }
    }
  }
  return result;
}

/**
 * Computes the grammatically sound Ibtida (resumption) word index if a learner runs
 * out of breath or pauses mid-ayah at `pauseWordIdx`.
 */
export function computeIbtidaResumptionIndex(
  words: string[],
  pauseWordIdx: number
): IbtidaRecommendation {
  if (words.length === 0) {
    return {
      resumeWordIndex: 0,
      waqfWordIndex: null,
      usedValidWaqf: false,
      reason: 'Start from the beginning of the ayah.',
    };
  }

  const clampedPause = Math.max(0, Math.min(words.length - 1, pauseWordIdx));
  const effectivePause =
    STANDALONE_WAQF_CHARS_RE.test(words[clampedPause]?.trim() ?? '') && clampedPause > 0
      ? clampedPause - 1
      : clampedPause;
  const waqfMap = detectWaqfMarksInAyah(words);
  const pauseWaqf = waqfMap.get(effectivePause);

  const findNextRealWord = (startIdx: number): number => {
    for (let j = startIdx; j < words.length; j++) {
      if (!STANDALONE_WAQF_CHARS_RE.test(words[j].trim())) return j;
    }
    return Math.min(words.length - 1, startIdx);
  };

  // End-of-ayah is always a valid Waqf
  if (effectivePause >= words.length - 1 || (words.length >= 2 && effectivePause === words.length - 2 && STANDALONE_WAQF_CHARS_RE.test(words[words.length - 1]?.trim() ?? ''))) {
    return {
      resumeWordIndex: effectivePause,
      waqfWordIndex: effectivePause,
      usedValidWaqf: true,
      reason: 'Completed ayah cleanly at end-of-ayah Waqf.',
    };
  }

  // Acceptable mid-ayah Waqf mark on the paused word itself
  if (pauseWaqf && pauseWaqf.recommendation !== 'forbid_stop') {
    const resumeIdx = findNextRealWord(Math.min(words.length - 1, effectivePause + 1));
    return {
      resumeWordIndex: resumeIdx,
      waqfWordIndex: effectivePause,
      usedValidWaqf: true,
      reason: `Stopped cleanly at ${pauseWaqf.label} — resume directly from word ${resumeIdx + 1}.`,
    };
  }

  // Prohibited stop (لا) or breath ran out mid-phrase: check for preceding safe Waqf
  for (let i = clampedPause - 1; i >= 0; i--) {
    const prevWaqf = waqfMap.get(i);
    if (prevWaqf && prevWaqf.recommendation !== 'forbid_stop') {
      const resumeIdx = findNextRealWord(i + 1);
      if (resumeIdx <= clampedPause) {
        return {
          resumeWordIndex: resumeIdx,
          waqfWordIndex: i,
          usedValidWaqf: false,
          reason:
            pauseWaqf?.recommendation === 'forbid_stop'
              ? `Avoid stopping at ${pauseWaqf.label}; resume cleanly after ${prevWaqf.label}.`
              : `Mid-phrase breath pause — resume after ${prevWaqf.label} to preserve meaning.`,
        };
      }
    }
  }

  // Syntactic rewind: back up 1-2 words before particles so meaning stays connected
  let resumeIdx = Math.max(0, clampedPause - 1);
  const strippedPrev = stripArabicDiacritics(words[resumeIdx] ?? '');
  if (resumeIdx > 0 && CONTINUATION_PARTICLES.has(strippedPrev)) {
    resumeIdx = Math.max(0, resumeIdx - 1);
  }
  while (resumeIdx > 0 && STANDALONE_WAQF_CHARS_RE.test(words[resumeIdx].trim())) {
    resumeIdx--;
  }

  return {
    resumeWordIndex: resumeIdx,
    waqfWordIndex: null,
    usedValidWaqf: false,
    reason:
      pauseWaqf?.recommendation === 'forbid_stop'
        ? `Paused at Prohibited Stop (لا) — rewind and resume from “${words[resumeIdx]}”.`
        : `Breath pause mid-phrase — step back for connected Ibtida from “${words[resumeIdx]}”.`,
  };
}

/**
 * Returns Ibtida Guidance ONLY when the learner paused without a valid Waqf sign
 * (or at a prohibited لا stop) AND has not already resumed at the recommended anchor word.
 */
export function shouldShowIbtidaGuidance(
  words: string[],
  pauseWordIdx: number,
  resumedWordIndex?: number
): IbtidaRecommendation | null {
  const rec = computeIbtidaResumptionIndex(words, pauseWordIdx);
  if (rec.usedValidWaqf) return null;
  if (resumedWordIndex !== undefined && resumedWordIndex === rec.resumeWordIndex) {
    return null;
  }
  return rec;
}

// ============================================================================
// Re-export Classical Hafs 'an 'Asim Exceptions Lookup
// ============================================================================

export {
  HAFS_TAJWEED_EXCEPTIONS,
  getExceptionsForAyah,
  matchWordTajweedException,
  type TajweedExceptionEntry,
};

/**
 * Strips the prepended opening Basmalah (بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ) from Ayah 1
 * of Surahs 2-8 and 10-114 so the Surah header Basmalah is never concatenated into Ayah 1's words[].
 * Preserves Surah 1:1 (Al-Fatihah) and mid-ayah Basmalah in 27:30.
 */
export function stripOpeningBasmalahFromAyah(
  surahNumber: number,
  ayahNumber: number,
  text: string
): string {
  if (!text) return text;
  if (surahNumber === 1 || surahNumber === 9 || ayahNumber !== 1) {
    return text;
  }
  const tokens = text.trim().split(/\s+/);
  if (tokens.length <= 4) return text;

  const normToken = (w: string) =>
    w
      .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .trim();

  if (
    normToken(tokens[0]) === 'بسم' &&
    normToken(tokens[1]) === 'الله' &&
    normToken(tokens[2]) === 'الرحمن' &&
    normToken(tokens[3]) === 'الرحيم'
  ) {
    return tokens.slice(4).join(' ');
  }
  return text;
}

export interface WaqfClauseSpan {
  clauseIndex: number;
  startWordIndex: number;
  endWordIndex: number; // inclusive
  words: string[];
}

/**
 * Splits a multi-clause ayah (such as Surah Al-Mulk 67:1-30) at Mushaf Waqf
 * stop signs (قلى, ج, صلى, مـ, ۛ) so syllable-envelope alignment can anchor
 * and reset cleanly after every natural breath pause.
 */
export function splitAyahIntoWaqfClauses(words: string[]): WaqfClauseSpan[] {
  if (words.length === 0) return [];
  const waqfMap = detectWaqfMarksInAyah(words);
  const clauses: WaqfClauseSpan[] = [];
  let start = 0;

  for (let i = 0; i < words.length; i++) {
    const ann = waqfMap.get(i);
    const isBreak = ann && ann.recommendation !== 'forbid_stop' && i < words.length - 1;
    if (isBreak) {
      clauses.push({
        clauseIndex: clauses.length,
        startWordIndex: start,
        endWordIndex: i,
        words: words.slice(start, i + 1),
      });
      start = i + 1;
    }
  }

  if (start < words.length) {
    clauses.push({
      clauseIndex: clauses.length,
      startWordIndex: start,
      endWordIndex: words.length - 1,
      words: words.slice(start),
    });
  }

  return clauses;
}

/**
 * Resolves the active word index using clause-anchored alignment: when a breath
 * pause is detected near a Waqf boundary, snaps to the start of the next clause
 * so cascading word-index drift does not propagate through the rest of the ayah.
 */
export function resolvePhraseAnchoredWordIndex(
  words: string[],
  decodedWordCount: number,
  breathPauseDetected: boolean,
  lastAnchoredIndex: number
): number {
  if (words.length === 0) return 0;
  const rawIdx = Math.max(0, Math.min(words.length - 1, decodedWordCount - 1));
  if (!breathPauseDetected) return rawIdx;

  const clauses = splitAyahIntoWaqfClauses(words);
  for (const c of clauses) {
    if (c.startWordIndex > lastAnchoredIndex && Math.abs(c.startWordIndex - rawIdx) <= 2) {
      return c.startWordIndex;
    }
  }
  return rawIdx;
}

// ============================================================================
// Letter Mispronunciation & Phoneme Substitution Checker (Makhraj / Lahn Jali)
// ============================================================================

export type MakhrajLetterGroup =
  | 'isti_la'
  | 'halq'
  | 'lathawiyyah'
  | 'alveolar_tap'
  | 'labial';

export interface MakhrajSubstitutionRule {
  expectedChar: string;
  confusedWith: string[];
  group: MakhrajLetterGroup;
  makhrajName: string;
  sifahNote: string;
  tip: string;
}

export const MAKHRAJ_SUBSTITUTION_RULES: MakhrajSubstitutionRule[] = [
  // 1. Emphatic vs. Plain Pairs (Isti'la vs. Istifal)
  {
    expectedChar: 'ص',
    confusedWith: ['س', 'ز'],
    group: 'isti_la',
    makhrajName: 'Tip of tongue + lower incisors (Isti‘la + Safir)',
    sifahNote: 'Tafkheem (back-tongue elevation) & Itbaq',
    tip: 'Raise the back of the tongue (Tafkheem) for ص so it does not thin into س.',
  },
  {
    expectedChar: 'ض',
    confusedWith: ['د', 'ذ', 'ظ'],
    group: 'isti_la',
    makhrajName: 'Lateral tongue edge against upper molars (Istitalah)',
    sifahNote: 'Tafkheem + Istitalah (lengthened lateral contact)',
    tip: 'Press the lateral tongue edge against the upper molars for ض instead of thinning into د.',
  },
  {
    expectedChar: 'ط',
    confusedWith: ['ت', 'د'],
    group: 'isti_la',
    makhrajName: 'Tongue tip against upper gum ridge (Itbaq + Qalqalah)',
    sifahNote: 'Strong Tafkheem + Jahr (no breathiness)',
    tip: 'Elevate the back of the tongue (Itbaq/Tafkheem) for ط so it does not soften into ت.',
  },
  {
    expectedChar: 'ظ',
    confusedWith: ['ذ', 'ز'],
    group: 'isti_la',
    makhrajName: 'Tongue tip between upper & lower incisors (Lathawiyyah + Tafkheem)',
    sifahNote: 'Interdental placement + Tafkheem',
    tip: 'Place the tongue tip between the teeth with Tafkheem depth for ظ instead of ذ or ز.',
  },
  {
    expectedChar: 'ق',
    confusedWith: ['ك'],
    group: 'isti_la',
    makhrajName: 'Deep back of tongue against soft palate (Aqsa al-Lisan)',
    sifahNote: 'Tafkheem + Qalqalah when sakin',
    tip: 'Makhraj: Back of tongue against soft palate — add Tafkheem depth so ق does not shift forward into ك.',
  },
  // 2. Throat Letters (Halq)
  {
    expectedChar: 'ح',
    confusedWith: ['ه', 'هـ', 'خ'],
    group: 'halq',
    makhrajName: 'Mid-throat constriction (Wasat al-Halq)',
    sifahNote: 'Crisp voiceless pharyngeal friction (Hams)',
    tip: 'Constrict the mid-throat cleanly for ح instead of dropping to lower-throat هـ.',
  },
  {
    expectedChar: 'ع',
    confusedWith: ['أ', 'ء', 'ا', 'إ', 'آ'],
    group: 'halq',
    makhrajName: 'Mid-throat voiced pharyngeal (Wasat al-Halq)',
    sifahNote: 'Tawassut (moderate flow, not a sharp glottal stop)',
    tip: 'Engage mid-throat voiced pharyngeal constriction for ع instead of a glottal stop أ/ء.',
  },
  {
    expectedChar: 'غ',
    confusedWith: ['خ', 'ر'],
    group: 'halq',
    makhrajName: 'Upper throat / uvular (Adna al-Halq)',
    sifahNote: 'Voiced uvular-throat friction (Jahr + Tafkheem)',
    tip: 'Articulate voiced uvular-throat friction at Adna al-Halq for غ without hardening into خ or tapping ر.',
  },
  // 3. Interdental vs. Sibilant / Dental Pairs (Lathawiyyah)
  {
    expectedChar: 'ث',
    confusedWith: ['س', 'ت'],
    group: 'lathawiyyah',
    makhrajName: 'Tongue tip between front teeth (Lathawiyyah)',
    sifahNote: 'Soft interdental Hams',
    tip: 'Place the tongue tip gently between the front teeth for ث instead of sibilant س or dental ت.',
  },
  {
    expectedChar: 'ذ',
    confusedWith: ['ز', 'د'],
    group: 'lathawiyyah',
    makhrajName: 'Tongue tip between front teeth (Lathawiyyah)',
    sifahNote: 'Voiced interdental (no whistling Safir)',
    tip: 'Place the voiced tongue tip between the front teeth for ذ instead of buzzing ز or stopping د.',
  },
  // 4. Alveolar Tap / Trill & Nasal/Labial Clarity
  {
    expectedChar: 'ر',
    confusedWith: ['و', 'ل'],
    group: 'alveolar_tap',
    makhrajName: 'Alveolar gum ridge tap (Taraf al-Lisan)',
    sifahNote: 'Single light tap without lip rounding or lateralizing',
    tip: 'Use a single light alveolar tap against the upper gum ridge for ر instead of rounding into و or lateralizing into ل.',
  },
  {
    expectedChar: 'ف',
    confusedWith: ['ب'],
    group: 'labial',
    makhrajName: 'Upper incisors on inner lower lip (Shafawiyyah)',
    sifahNote: 'Continuous labiodental Hams',
    tip: 'Rest upper front teeth lightly on the inner lower lip for ف instead of closing both lips into ب.',
  },
  {
    expectedChar: 'م',
    confusedWith: ['ب'],
    group: 'labial',
    makhrajName: 'Closed lips + nasal passage (Khayshum)',
    sifahNote: 'Ghunnah nasal resonance',
    tip: 'Release nasal resonance (Ghunnah) through the nose with closed lips for م instead of oral plosive ب.',
  },
];

function normalizeLookupArabicChar(ch: string): string {
  const clean = ch.replace(/[\u0640\u064B-\u065F\u0670\u06D6-\u06ED]/g, '');
  if (clean === 'هـ') return 'ه';
  if (clean === 'أ' || clean === 'إ' || clean === 'آ' || clean === 'ٱ') return 'ا';
  return clean[0] ?? ch;
}

export function lookupMakhrajSubstitutionTip(
  expectedChar: string,
  observedChar?: string
): MakhrajSubstitutionRule | null {
  const exp = normalizeLookupArabicChar(expectedChar);
  const obs = observedChar ? normalizeLookupArabicChar(observedChar) : '';

  const exact = MAKHRAJ_SUBSTITUTION_RULES.find((r) => {
    if (r.expectedChar !== exp) return false;
    if (!obs) return true;
    return r.confusedWith.some((c) => normalizeLookupArabicChar(c) === obs);
  });
  if (exact) return exact;

  return MAKHRAJ_SUBSTITUTION_RULES.find((r) => r.expectedChar === exp) ?? null;
}

/**
 * Finds the 0-based character index of `targetChar` inside raw Uthmani `arabicWord`
 * so the UI can highlight the exact mispronounced letter inline.
 */
export function findCharIndexInArabicWord(arabicWord: string, targetChar: string): number {
  const target = normalizeLookupArabicChar(targetChar);
  if (!target || target === '∅' || target === '—') return -1;
  for (let i = 0; i < arabicWord.length; i++) {
    const ch = arabicWord[i];
    if (/[\u064B-\u065F\u0670\u06D6-\u06ED]/.test(ch)) continue;
    if (normalizeLookupArabicChar(ch) === target) {
      return i;
    }
  }
  return -1;
}

/**
 * Combines word letters with TajweedFormer V4's 20ms LPC formant & spectral features
 * to detect weakened Makhraj articulations (e.g., thinned Isti'la F2 > 1450 Hz).
 */
export function detectAcousticMakhrajSlip(
  arabicWord: string,
  formants: {
    f1Hz: number | null;
    f2Hz: number | null;
    spectralCentroidHz?: number | null;
    tapModulation?: boolean;
  }
): { expectedChar: string; inferredHeardChar: string; rule: MakhrajSubstitutionRule } | null {
  const clean = arabicWord.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '');

  // Isti'la vs. Istifal (F2 pharyngealization check: emphatic letters drop F2 < 1250 Hz)
  if (formants.f2Hz !== null && formants.f2Hz > 1450) {
    const istiLaMap: Record<string, string> = {
      ص: 'س',
      ض: 'د',
      ط: 'ت',
      ظ: 'ذ',
      ق: 'ك',
    };
    for (const ch of clean) {
      const heard = istiLaMap[ch];
      if (heard) {
        const rule = lookupMakhrajSubstitutionTip(ch, heard);
        if (rule) return { expectedChar: ch, inferredHeardChar: heard, rule };
      }
    }
  }

  // Throat letters (Halq: weakened pharyngeal constriction / high centroid drift)
  if (formants.spectralCentroidHz !== undefined && formants.spectralCentroidHz !== null) {
    if (clean.includes('ح') && formants.spectralCentroidHz < 1100) {
      const rule = lookupMakhrajSubstitutionTip('ح', 'ه');
      if (rule) return { expectedChar: 'ح', inferredHeardChar: 'هـ', rule };
    }
    if (clean.includes('ع') && formants.f1Hz !== null && formants.f1Hz < 420) {
      const rule = lookupMakhrajSubstitutionTip('ع', 'أ');
      if (rule) return { expectedChar: 'ع', inferredHeardChar: 'أ', rule };
    }
  }

  // Alveolar tap modulation check for ر
  if (formants.tapModulation === false && clean.includes('ر')) {
    const rule = lookupMakhrajSubstitutionTip('ر', 'و');
    if (rule) return { expectedChar: 'ر', inferredHeardChar: 'و', rule };
  }

  return null;
}

// ============================================================================
// Speaker-Normalized Bark Formants, Adaptive Harakah Beat Timer & Drill Decks
// ============================================================================

export function hzToBark(hz: number): number {
  if (!Number.isFinite(hz) || hz <= 0) return 0;
  return Math.max(0, (26.81 * hz) / (1960 + hz) - 0.53);
}

export interface BarkFormantAssessment {
  z1: number;
  z2: number;
  z3: number;
  z2MinusZ1: number;
  z3MinusZ2: number;
  classification: 'on_target' | 'too_light' | 'too_heavy' | 'neutral';
}

/**
 * Computes speaker-normalized Bark differences (Z2 - Z1 and Z3 - Z2) so
 * Tafkheem (Isti'la letters) and Halq throat resonance grade accurately across
 * male, female, and younger voices without fundamental pitch bias.
 */
export function assessBarkNormalizedTafkheem(
  arabicWord: string,
  formants: { f1Hz: number | null; f2Hz: number | null; f3Hz?: number | null }
): BarkFormantAssessment | null {
  if (formants.f1Hz === null || formants.f2Hz === null) return null;
  const z1 = hzToBark(formants.f1Hz);
  const z2 = hzToBark(formants.f2Hz);
  const f3 = formants.f3Hz ?? Math.min(3500, formants.f2Hz + 950);
  const z3 = hzToBark(f3);
  const z2MinusZ1 = Math.round((z2 - z1) * 100) / 100;
  const z3MinusZ2 = Math.round((z3 - z2) * 100) / 100;

  const clean = arabicWord.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '');
  const hasIstiLa = /[صضطظقغخ]/.test(clean);

  let classification: BarkFormantAssessment['classification'] = 'neutral';
  if (hasIstiLa) {
    // Emphatic Isti'la compresses Z2 - Z1 <= 4.3 Bark regardless of speaker vocal-tract length
    classification = z2MinusZ1 <= 4.3 ? 'on_target' : 'too_light';
  } else if (z2MinusZ1 < 3.2) {
    classification = 'too_heavy';
  } else {
    classification = 'on_target';
  }

  return { z1, z2, z3, z2MinusZ1, z3MinusZ2, classification };
}

/**
 * Publishes 20ms LPC formant frames (F1, F2, Bark Z2 - Z1) and any detected
 * Makhraj slip into `devConsoleStore` (throttled to 10 Hz inside the store).
 */
export function publishLpcFrameTelemetryToDevConsole(params: {
  f1Hz: number;
  f2Hz: number;
  arabicWord: string;
  calibratedHarakahMs?: number;
}): BarkFormantAssessment | null {
  const bark = assessBarkNormalizedTafkheem(params.arabicWord, {
    f1Hz: params.f1Hz,
    f2Hz: params.f2Hz,
  });
  if (!bark) return null;

  const devStore = useDevConsoleStore.getState();
  const slip = detectAcousticMakhrajSlip(params.arabicWord, {
    f1Hz: params.f1Hz,
    f2Hz: params.f2Hz,
  });

  devStore.pulseTajweedMetrics({
    f1Hz: Math.round(params.f1Hz),
    f2Hz: Math.round(params.f2Hz),
    barkZ2MinusZ1: bark.z2MinusZ1,
    tafkheemDetected: bark.z2MinusZ1 <= 4.3,
    ...(params.calibratedHarakahMs !== undefined
      ? { calibratedHarakahMs: clampHarakahMs(params.calibratedHarakahMs) }
      : {}),
    ...(slip
      ? {
          lastMakhrajAlert: {
            expectedLetter: slip.expectedChar,
            heardLetter: slip.inferredHeardChar,
            rule: slip.rule.group,
            timestampMs: Date.now(),
          },
        }
      : {}),
  });

  if (slip) {
    devStore.logEvent(
      'TAJWEED',
      'tajweedDsp',
      `Makhraj slip: Expected ${slip.expectedChar} · Heard ${slip.inferredHeardChar}`,
      slip.rule.tip
    );
  }

  return bark;
}

export function clampHarakahMs(ms: number): number {
  if (!Number.isFinite(ms)) return 155;
  return Math.max(110, Math.min(220, Math.round(ms)));
}

/**
 * Adaptive Personal Harakah Beat Timer:
 * Measures the reciter's natural short-vowel duration (110ms-220ms per Harakah)
 * during the opening words of a take and scales 2 / 4 / 6-beat Madd and 2-beat
 * Ghunnah targets proportionally to their recitation speed.
 */
export class PersonalHarakahBeatTimer {
  private samplesMs: number[] = [];
  private harakahMs = 155;

  constructor(initialHarakahMs = 155) {
    this.harakahMs = clampHarakahMs(initialHarakahMs);
  }

  observeShortVowelDuration(durationMs: number): number {
    if (!Number.isFinite(durationMs) || durationMs <= 0) return this.harakahMs;
    this.samplesMs.push(clampHarakahMs(durationMs));
    const sum = this.samplesMs.reduce((a, b) => a + b, 0);
    this.harakahMs = clampHarakahMs(sum / this.samplesMs.length);
    return this.harakahMs;
  }

  getHarakahMs(): number {
    return this.harakahMs;
  }

  getProportionalTargetMs(beats: 2 | 4 | 6): number {
    return this.harakahMs * beats;
  }

  scoreSustainedDuration(
    sustainedMs: number,
    targetBeats: 2 | 4 | 6
  ): {
    actualBeats: number;
    targetBeats: 2 | 4 | 6;
    targetMs: number;
    fillPct: number;
    status: 'short' | 'on_target' | 'over_held';
  } {
    const targetMs = this.getProportionalTargetMs(targetBeats);
    const actualBeats = Math.round((Math.max(0, sustainedMs) / this.harakahMs) * 10) / 10;
    const fillPct = Math.max(0, Math.min(100, Math.round((sustainedMs / targetMs) * 100)));
    let status: 'short' | 'on_target' | 'over_held' = 'on_target';
    if (actualBeats < targetBeats - 0.5) status = 'short';
    else if (actualBeats > targetBeats + 1.4) status = 'over_held';
    return { actualBeats, targetBeats, targetMs, fillPct, status };
  }

  reset(): void {
    this.samplesMs = [];
    this.harakahMs = 155;
  }
}

export interface MakhrajMinimalPairDrill {
  id: string;
  title: string;
  targetChar: string;
  contrastChar: string;
  group: MakhrajLetterGroup;
  targetWord: string;
  contrastWord: string;
  surah: number;
  ayah: number;
  contrastSurah: number;
  contrastAyah: number;
  targetZ2MinusZ1Max: number;
  tip: string;
}

export const MAKHRAJ_MINIMAL_PAIR_DRILLS: MakhrajMinimalPairDrill[] = [
  {
    id: 'pair-sad-sin',
    title: 'ص vs س',
    targetChar: 'ص',
    contrastChar: 'س',
    group: 'isti_la',
    targetWord: 'الصِّرَاطَ',
    contrastWord: 'سِرَاجًا',
    surah: 1,
    ayah: 6,
    contrastSurah: 78,
    contrastAyah: 13,
    targetZ2MinusZ1Max: 4.2,
    tip: 'Raise the back of the tongue (Tafkheem) for ص so it does not thin into س.',
  },
  {
    id: 'pair-dad-dal',
    title: 'ض vs د',
    targetChar: 'ض',
    contrastChar: 'د',
    group: 'isti_la',
    targetWord: 'الضَّالِّينَ',
    contrastWord: 'الدِّينِ',
    surah: 1,
    ayah: 7,
    contrastSurah: 1,
    contrastAyah: 4,
    targetZ2MinusZ1Max: 4.2,
    tip: 'Press the lateral tongue edge against upper molars for ض instead of د.',
  },
  {
    id: 'pair-taa-ta',
    title: 'ط vs ت',
    targetChar: 'ط',
    contrastChar: 'ت',
    group: 'isti_la',
    targetWord: 'الطَّامَّةُ',
    contrastWord: 'التَّكَاثُرُ',
    surah: 79,
    ayah: 34,
    contrastSurah: 102,
    contrastAyah: 1,
    targetZ2MinusZ1Max: 4.1,
    tip: 'Elevate the back of the tongue (Itbaq/Tafkheem) for ط so it never softens into ت.',
  },
  {
    id: 'pair-zha-dhal',
    title: 'ظ vs ذ',
    targetChar: 'ظ',
    contrastChar: 'ذ',
    group: 'isti_la',
    targetWord: 'ظُلُمَاتٍ',
    contrastWord: 'ذَٰلِكَ',
    surah: 2,
    ayah: 17,
    contrastSurah: 2,
    contrastAyah: 2,
    targetZ2MinusZ1Max: 4.2,
    tip: 'Keep the tongue tip between the teeth while raising the back of the tongue for ظ.',
  },
  {
    id: 'pair-qaf-kaf',
    title: 'ق vs ك',
    targetChar: 'ق',
    contrastChar: 'ك',
    group: 'isti_la',
    targetWord: 'قُلْ',
    contrastWord: 'كُلًّا',
    surah: 112,
    ayah: 1,
    contrastSurah: 78,
    contrastAyah: 30,
    targetZ2MinusZ1Max: 4.3,
    tip: 'Strike the deep soft palate for ق so it does not shift forward into ك.',
  },
  {
    id: 'pair-ha-haa',
    title: 'ح vs هـ',
    targetChar: 'ح',
    contrastChar: 'هـ',
    group: 'halq',
    targetWord: 'الْحَمْدُ',
    contrastWord: 'هُوَ',
    surah: 1,
    ayah: 2,
    contrastSurah: 112,
    contrastAyah: 1,
    targetZ2MinusZ1Max: 5.2,
    tip: 'Constrict the mid-throat cleanly for ح rather than breathing from lower-throat هـ.',
  },
  {
    id: 'pair-ayn-hamzah',
    title: 'ع vs أ',
    targetChar: 'ع',
    contrastChar: 'أ',
    group: 'halq',
    targetWord: 'نَعْبُدُ',
    contrastWord: 'أَنْعَمْتَ',
    surah: 1,
    ayah: 5,
    contrastSurah: 1,
    contrastAyah: 7,
    targetZ2MinusZ1Max: 5.0,
    tip: 'Sustain smooth mid-throat voiced flow (Tawassut) for ع instead of a glottal stop أ.',
  },
  {
    id: 'pair-tha-sin',
    title: 'ث vs س',
    targetChar: 'ث',
    contrastChar: 'س',
    group: 'lathawiyyah',
    targetWord: 'الْكَوْثَرَ',
    contrastWord: 'الْوَسْوَاسِ',
    surah: 108,
    ayah: 1,
    contrastSurah: 114,
    contrastAyah: 4,
    targetZ2MinusZ1Max: 5.4,
    tip: 'Place the tongue tip gently between the front teeth for ث to avoid whistling س.',
  },
  {
    id: 'pair-ra-lam',
    title: 'ر vs ل',
    targetChar: 'ر',
    contrastChar: 'ل',
    group: 'alveolar_tap',
    targetWord: 'رَبِّ',
    contrastWord: 'لِلَّهِ',
    surah: 1,
    ayah: 2,
    contrastSurah: 1,
    contrastAyah: 2,
    targetZ2MinusZ1Max: 4.8,
    tip: 'Use one crisp alveolar tap on the upper gum ridge for ر without lateralizing into ل.',
  },
];

export type TajweedDrillDeckId =
  | 'noon_sakinah'
  | 'meem_sakinah'
  | 'qalqalah'
  | 'tafkheem_tarqeeq'
  | 'madd';

export interface TajweedDrillDeck {
  id: TajweedDrillDeckId;
  title: string;
  subtitle: string;
  sampleVerses: Array<{
    surah: number;
    ayah: number;
    label: string;
    arabicText: string;
    highlightWord?: string;
  }>;
}

export const TAJWEED_DRILL_DECKS: TajweedDrillDeck[] = [
  {
    id: 'noon_sakinah',
    title: 'Noon Sakinah & Tanween',
    subtitle: 'Izhar, Idgham, Iqlab & Ikhfa contrast verses',
    sampleVerses: [
      {
        surah: 108,
        ayah: 2,
        label: 'Al-Kawthar 108:2 (Izhar)',
        arabicText: 'فَصَلِّ لِرَبِّكَ وَانْحَرْ',
        highlightWord: 'وَانْحَرْ',
      },
      {
        surah: 111,
        ayah: 1,
        label: 'Al-Masad 111:1 (Idgham)',
        arabicText: 'تَبَّتْ يَدَا أَبِي لَهَبٍ وَتَبَّ',
        highlightWord: 'لَهَبٍ وَتَبَّ',
      },
      {
        surah: 104,
        ayah: 4,
        label: 'Al-Humazah 104:4 (Iqlab)',
        arabicText: 'كَلَّا ۖ لَيُنبَذَنَّ فِي الْحُطَمَةِ',
        highlightWord: 'لَيُنبَذَنَّ',
      },
    ],
  },
  {
    id: 'meem_sakinah',
    title: 'Meem Sakinah',
    subtitle: 'Ikhfa Shafawi, Idgham Shafawi & Izhar Shafawi',
    sampleVerses: [
      {
        surah: 105,
        ayah: 4,
        label: 'Al-Fil 105:4 (Ikhfa Shafawi)',
        arabicText: 'تَرْمِيهِم بِحِجَارَةٍ مِّن سِجِّيلٍ',
        highlightWord: 'تَرْمِيهِم بِحِجَارَةٍ',
      },
      {
        surah: 106,
        ayah: 4,
        label: 'Quraysh 106:4 (Idgham Shafawi)',
        arabicText: 'الَّذِي أَطْعَمَهُم مِّن جُوعٍ وَآمَنَهُم مِّنْ خَوْفٍ',
        highlightWord: 'أَطْعَمَهُم مِّن',
      },
    ],
  },
  {
    id: 'qalqalah',
    title: 'Qalqalah',
    subtitle: 'Sughra & Kubra echoing bursts on ق ط ب ج د',
    sampleVerses: [
      {
        surah: 112,
        ayah: 1,
        label: 'Al-Ikhlas 112:1 (Kubra)',
        arabicText: 'قُلْ هُوَ اللَّهُ أَحَدٌ',
        highlightWord: 'أَحَدٌ',
      },
      {
        surah: 113,
        ayah: 1,
        label: 'Al-Falaq 113:1 (Kubra)',
        arabicText: 'قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ',
        highlightWord: 'الْفَلَقِ',
      },
    ],
  },
  {
    id: 'tafkheem_tarqeeq',
    title: 'Tafkheem & Tarqeeq',
    subtitle: 'Isti‘la heavy letters vs. Istifal light letters',
    sampleVerses: [
      {
        surah: 1,
        ayah: 6,
        label: 'Al-Fatihah 1:6 (الصراط)',
        arabicText: 'اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ',
        highlightWord: 'الصِّرَاطَ',
      },
      {
        surah: 1,
        ayah: 7,
        label: 'Al-Fatihah 1:7 (الضالين)',
        arabicText: 'صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ',
        highlightWord: 'الضَّالِّينَ',
      },
    ],
  },
  {
    id: 'madd',
    title: 'Al-Madd (2 / 4 / 6 Beats)',
    subtitle: 'Tabi‘i, Muttasil, Munfasil & Lazim proportional holds',
    sampleVerses: [
      {
        surah: 1,
        ayah: 7,
        label: 'Al-Fatihah 1:7 (6-beat Lazim)',
        arabicText: 'صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ',
        highlightWord: 'الضَّالِّينَ',
      },
      {
        surah: 110,
        ayah: 1,
        label: 'An-Nasr 110:1 (4-beat Muttasil)',
        arabicText: 'إِذَا جَاءَ نَصْرُ اللَّهِ وَالْفَتْحُ',
        highlightWord: 'جَاءَ',
      },
    ],
  },
];

export const TAJWEED_MASTERY_STORAGE_KEY = 'quranlab_tajweed_mastery_v1';

export interface TajweedRuleMasteryStats {
  attempts: number;
  passed: number;
  accuracyPct: number;
}

export type TajweedMasteryMap = Record<TajweedDrillDeckId, TajweedRuleMasteryStats>;

const DEFAULT_MASTERY_MAP: TajweedMasteryMap = {
  noon_sakinah: { attempts: 0, passed: 0, accuracyPct: 0 },
  meem_sakinah: { attempts: 0, passed: 0, accuracyPct: 0 },
  qalqalah: { attempts: 0, passed: 0, accuracyPct: 0 },
  tafkheem_tarqeeq: { attempts: 0, passed: 0, accuracyPct: 0 },
  madd: { attempts: 0, passed: 0, accuracyPct: 0 },
};

export function loadTajweedMasteryTracker(): TajweedMasteryMap {
  if (typeof window === 'undefined') return { ...DEFAULT_MASTERY_MAP };
  try {
    const raw = window.localStorage.getItem(TAJWEED_MASTERY_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_MASTERY_MAP };
    const parsed = JSON.parse(raw) as Partial<TajweedMasteryMap>;
    return { ...DEFAULT_MASTERY_MAP, ...parsed };
  } catch {
    return { ...DEFAULT_MASTERY_MAP };
  }
}

export function recordTajweedDrillResult(
  deckId: TajweedDrillDeckId,
  passed: boolean
): TajweedMasteryMap {
  const current = loadTajweedMasteryTracker();
  const prev = current[deckId] ?? { attempts: 0, passed: 0, accuracyPct: 0 };
  const attempts = prev.attempts + 1;
  const passedCount = prev.passed + (passed ? 1 : 0);
  const next: TajweedMasteryMap = {
    ...current,
    [deckId]: {
      attempts,
      passed: passedCount,
      accuracyPct: Math.round((passedCount / attempts) * 100),
    },
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(TAJWEED_MASTERY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}
