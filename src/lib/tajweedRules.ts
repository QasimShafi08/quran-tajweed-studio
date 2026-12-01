import type { TajweedChunk, TajweedHead } from '@quran-lab/tajweedformer';

export type TajweedRuleKind =
  | 'ghunnah'
  | 'iqlab'
  | 'idgham_ghunnah'
  | 'idgham_bila_ghunnah'
  | 'ikhfa'
  | 'izhar'
  | 'qalqalah'
  | 'tafkheem'
  | 'madd_tabii'
  | 'madd_farai';

export type TajweedRuleFamily = 'nasal' | 'madd' | 'heavy' | 'echo' | 'clear';

export type WordMasteryStatus = 'mastered' | 'needs_polish' | 'missed';

export interface DetectedTajweedRule {
  kind: TajweedRuleKind;
  family: TajweedRuleFamily;
  atlasId: string;
  nameEn: string;
  nameAr: string;
  targetBeats: number | null;
  beatsTarget?: string;
  cue: string;
  span: {
    wordIndex: number;
    charStart: number;
    charEnd: number;
  };
}

export interface WordTajweedAnalysis {
  wordIndex: number;
  word: string;
  rules: DetectedTajweedRule[];
  primaryRule: DetectedTajweedRule | null;
}

export interface AyahTajweedAnalysis {
  words: WordTajweedAnalysis[];
  countsByKind: Record<TajweedRuleKind, number>;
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
  engineWordFlagged: boolean;
  engineSiteReasons: string[];
  engineMaddRatio: number | null;
  engineMaddFlagged: boolean;
  engineQalqalahFlagged: boolean;
  telemetrySnapshot?: FrameTelemetry | null;
}

export interface CompositeWordScore {
  wordIndex: number;
  score: number; // 0..100
  status: WordMasteryStatus;
  reasons: string[];
}

const SUKOON = '\u0652';
const UTHMANI_SUKOON = '\u06E1';
const SHADDAH = '\u0651';
const FATHAH = '\u064E';
const DAMMAH = '\u064F';
const KASRAH = '\u0650';
const DAGGER_ALIF = '\u0670';
const MADDAH = '\u0653';
const TANWEEN_RE = /[\u064B\u064C\u064D]/;
const DIACRITICS_RE = /[\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const SUKOON_RE = /[\u0652\u06E1]/;

const ISTILA_RE = /[خصضغطقظ]/;
const QALQALAH_LETTERS = new Set(['ق', 'ط', 'ب', 'ج', 'د']);
const IDGHAM_GHUNNAH_LETTERS = new Set(['ي', 'ن', 'م', 'و']);
const IDGHAM_BILA_GHUNNAH_LETTERS = new Set(['ل', 'ر']);
const IKHFA_LETTERS = new Set([
  'ت', 'ث', 'ج', 'د', 'ذ', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ف', 'ق', 'ك',
]);
const IZHAR_LETTERS = new Set(['ء', 'أ', 'إ', 'ئ', 'ؤ', 'ه', 'ع', 'ح', 'غ', 'خ']);
const HAMZAH_RE = /[ءأإئؤ]/;

// Makhraj confusion pairs by TajweedFormer token ID (see engine.ts TOKEN_NAMES)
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

function stripDiacritics(str: string): string {
  return str.replace(DIACRITICS_RE, '');
}

function firstBaseLetter(word?: string): string {
  if (!word) return '';
  const stripped = stripDiacritics(word);
  return stripped[0] ?? '';
}

function lastBaseLetter(word?: string): string {
  if (!word) return '';
  const stripped = stripDiacritics(word);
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
  const stripped = stripDiacritics(word);
  if (!stripped.endsWith('ن')) return false;
  const lastNoonIdx = word.lastIndexOf('ن');
  const afterNoon = word.slice(lastNoonIdx + 1);
  return afterNoon === '' || SUKOON_RE.test(afterNoon);
}

function hasHeavyRaa(word: string): boolean {
  for (let i = 0; i < word.length; i++) {
    if (word[i] !== 'ر') continue;
    const next = word[i + 1] ?? '';
    const next2 = word[i + 2] ?? '';
    const diacritics = next + (next2.match(DIACRITICS_RE) ? next2 : '');
    if (diacritics.includes(FATHAH) || diacritics.includes(DAMMAH) || diacritics.includes('\u064B') || diacritics.includes('\u064C')) {
      return true;
    }
    if (SUKOON_RE.test(diacritics)) {
      const prevSlice = word.slice(0, i);
      const prevV = lastVowelDiacritic(prevSlice);
      if (prevV === FATHAH || prevV === DAMMAH) return true;
    }
  }
  return false;
}

function hasHeavyLaamInAllah(word: string, prevWord?: string): boolean {
  const stripped = stripDiacritics(word);
  if (!/الله|لله/.test(stripped)) return false;
  if (stripped.startsWith('لله')) return false; // Bismillah / lillahi preceded by kasrah
  const prevVowel = prevWord ? lastVowelDiacritic(prevWord) : '';
  return prevVowel === '' || prevVowel === FATHAH || prevVowel === DAMMAH;
}

/**
 * Deterministically detects all 10 Tajweed rule families in a word (with cross-word lookahead).
 */
export function detectWordTajweedRules(
  word: string,
  wordIndex: number,
  nextWord?: string,
  prevWord?: string,
  isLastWordInAyah = false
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
      rules.push({
        ...rule,
        span: { wordIndex, charStart, charEnd },
      });
    }
  };

  const stripped = stripDiacritics(word);
  const nextFirst = firstBaseLetter(nextWord);
  const noonEnd = endsWithNoonSakinahOrTanween(word);

  // 1. Ghunnah (Noon or Meem Mushaddadah)
  const ghunnahMatch = word.match(new RegExp(`[نم]${SHADDAH}`));
  if (ghunnahMatch && ghunnahMatch.index !== undefined) {
    addRule(
      {
        kind: 'ghunnah',
        family: 'nasal',
        atlasId: 'meem-sakinah-ghunnah',
        nameEn: 'Ghunnah',
        nameAr: 'غنة مشددة',
        targetBeats: 2,
        beatsTarget: '2 beats',
        cue: 'Hold nasal resonance from Al-Khayshum for 2 beats.',
      },
      ghunnahMatch.index,
      ghunnahMatch.index + 2
    );
  }

  // 2. Iqlab (Noon Sakinah / Tanween before Ba)
  const intraIqlab = word.match(/ن[\u0652\u06E1\u06E2]?ب/);
  if (intraIqlab || (noonEnd && nextFirst === 'ب')) {
    addRule({
      kind: 'iqlab',
      family: 'nasal',
      atlasId: 'noon-sakinah-tanween',
      nameEn: 'Iqlab',
      nameAr: 'إقلاب',
      targetBeats: 2,
      beatsTarget: '2 beats',
      cue: 'Convert Noon into a light Meem with 2-beat nasalization before ب.',
    });
  }

  // 3. Idgham with Ghunnah (Noon Sakinah / Tanween before ي ن م و)
  if (noonEnd && IDGHAM_GHUNNAH_LETTERS.has(nextFirst)) {
    addRule({
      kind: 'idgham_ghunnah',
      family: 'nasal',
      atlasId: 'noon-sakinah-tanween',
      nameEn: 'Idgham Ghunnah',
      nameAr: 'إدغام بغنة',
      targetBeats: 2,
      beatsTarget: '2 beats',
      cue: `Merge Noon/Tanween into ${nextFirst} with 2-beat nasalization.`,
    });
  }

  // 4. Idgham Bila Ghunnah (Noon Sakinah / Tanween before ل ر)
  if (noonEnd && IDGHAM_BILA_GHUNNAH_LETTERS.has(nextFirst)) {
    addRule({
      kind: 'idgham_bila_ghunnah',
      family: 'clear',
      atlasId: 'noon-sakinah-tanween',
      nameEn: 'Idgham Bila Ghunnah',
      nameAr: 'إدغام بلا غنة',
      targetBeats: null,
      cue: `Merge cleanly into ${nextFirst} with zero nasal resonance.`,
    });
  }

  // 5. Ikhfa Haqiqi (Noon Sakinah — bare or explicit sukun — or Tanween before 15 Ikhfa letters)
  let hasIntraIkhfa = false;
  for (const m of Array.from(word.matchAll(/ن[\u0652\u06E1]?([^\u064B-\u065F\u0670\u06D6-\u06ED])/g))) {
    if (IKHFA_LETTERS.has(m[1])) {
      hasIntraIkhfa = true;
      break;
    }
  }
  if (hasIntraIkhfa || (noonEnd && IKHFA_LETTERS.has(nextFirst))) {
    addRule({
      kind: 'ikhfa',
      family: 'nasal',
      atlasId: 'noon-sakinah-tanween',
      nameEn: 'Ikhfa Haqiqi',
      nameAr: 'إخفاء حقيقي',
      targetBeats: 2,
      beatsTarget: '2 beats',
      cue: 'Conceal Noon near the upcoming letter’s makhraj with 2-beat Ghunnah.',
    });
  }

  // 6. Izhar Halqi (Noon Sakinah / Tanween before throat letters ء ه ع ح غ خ)
  let hasIntraIzhar = false;
  for (const m of Array.from(word.matchAll(/ن[\u0652\u06E1]([^\u064B-\u065F\u0670\u06D6-\u06ED])/g))) {
    if (IZHAR_LETTERS.has(m[1])) {
      hasIntraIzhar = true;
      break;
    }
  }
  if (hasIntraIzhar || (noonEnd && IZHAR_LETTERS.has(nextFirst))) {
    addRule({
      kind: 'izhar',
      family: 'clear',
      atlasId: 'noon-sakinah-tanween',
      nameEn: 'Izhar Halqi',
      nameAr: 'إظهار حلقي',
      targetBeats: null,
      cue: 'Articulate Noon crisply from its makhraj with no added Ghunnah.',
    });
  }

  // 7. Qalqalah (ق ط ب ج د with Sukun mid-word = Sughra, or end-of-ayah Waqf = Kubra)
  let qalqalahKind: 'Sughra' | 'Kubra' | null = null;
  for (let i = 0; i < word.length; i++) {
    if (QALQALAH_LETTERS.has(word[i]) && (word[i + 1] === SUKOON || word[i + 1] === UTHMANI_SUKOON)) {
      qalqalahKind = isLastWordInAyah && i >= word.length - 3 ? 'Kubra' : 'Sughra';
      break;
    }
  }
  if (!qalqalahKind && isLastWordInAyah && QALQALAH_LETTERS.has(lastBaseLetter(word))) {
    qalqalahKind = 'Kubra';
  }
  if (qalqalahKind) {
    addRule({
      kind: 'qalqalah',
      family: 'echo',
      atlasId: 'sifat-qalqalah',
      nameEn: `Qalqalah ${qalqalahKind}`,
      nameAr: qalqalahKind === 'Kubra' ? 'قلقلة كبرى' : 'قلقلة صغرى',
      targetBeats: null,
      cue:
        qalqalahKind === 'Kubra'
          ? 'Strong echoing bounce on the final silent consonant at the stop.'
          : 'Crisp mid-word echoing release without adding a vowel.',
    });
  }

  // 8. Tafkheem (Isti'la letters, heavy Raa, heavy Laam in Allah)
  if (ISTILA_RE.test(stripped) || hasHeavyRaa(word) || hasHeavyLaamInAllah(word, prevWord)) {
    addRule({
      kind: 'tafkheem',
      family: 'heavy',
      atlasId: 'makharij-tafkheem',
      nameEn: 'Tafkheem',
      nameAr: 'تفخيم',
      targetBeats: null,
      cue: 'Elevate posterior tongue toward the soft palate for full resonance.',
    });
  }

  // 9. Madd Far'i (4-6 beats: Muttasil, Munfasil, Lazim, 'Arid lis-Sukun)
  const hasMaddah = word.includes(MADDAH);
  const hasLazimShaddah = new RegExp(
    `(${FATHAH}ا|${DAMMAH}و|${KASRAH}ي|${DAGGER_ALIF})[^\\u064B-\\u065F\\u0670\\u06D6-\\u06ED]${SHADDAH}`
  ).test(word);
  const hasMuttasil =
    new RegExp(
      `[${FATHAH}]ا[${HAMZAH_RE.source}]|[${DAMMAH}]و[${HAMZAH_RE.source}]|[${KASRAH}]ي[${HAMZAH_RE.source}]`
    ).test(word) || /[اوي][ءأإئؤ]/.test(stripped);
  const hasMunfasil =
    (stripped.endsWith('ا') || stripped.endsWith('و') || stripped.endsWith('ي') || stripped.endsWith('ى')) &&
    HAMZAH_RE.test(nextFirst);
  const hasAared =
    isLastWordInAyah &&
    new RegExp(`(${FATHAH}ا|${DAMMAH}و|${KASRAH}ي|${DAGGER_ALIF})[^اويء]$`).test(
      word.replace(/[\u064B-\u0652]/g, (m) => (m === FATHAH || m === DAMMAH || m === KASRAH ? m : ''))
    );

  if (hasMaddah || hasLazimShaddah || hasMuttasil || hasMunfasil || hasAared) {
    const isLazim = hasLazimShaddah || (hasMaddah && new RegExp(`${MADDAH}.?${SHADDAH}`).test(word));
    addRule({
      kind: 'madd_farai',
      family: 'madd',
      atlasId: 'madd-rules-counts',
      nameEn: "Madd Far'i",
      nameAr: isLazim ? 'مد لازم' : 'مد فرعي',
      targetBeats: isLazim ? 6 : 4.5,
      beatsTarget: isLazim ? '6 beats' : '4–5 beats',
      cue: isLazim
        ? 'Sustain Madd Lazim steadily for 6 full beats.'
        : 'Sustain extended Madd steadily for 4–5 beats.',
    });
  }

  // 10. Madd Tabi'i (2 beats)
  if (
    !seen.has('madd_farai') &&
    (word.includes(DAGGER_ALIF) ||
      new RegExp(`${FATHAH}ا|${DAMMAH}و|${KASRAH}ي`).test(word))
  ) {
    addRule({
      kind: 'madd_tabii',
      family: 'madd',
      atlasId: 'madd-rules-counts',
      nameEn: "Madd Tabi'i",
      nameAr: 'مد طبيعي',
      targetBeats: 2,
      beatsTarget: '2 beats',
      cue: 'Hold natural vowel elongation cleanly for 2 beats.',
    });
  }

  return rules;
}

/**
 * Analyzes an entire ayah's array of words for all 10 Tajweed rule types.
 */
export function analyzeAyahTajweed(words: string[]): AyahTajweedAnalysis {
  const countsByKind: Record<TajweedRuleKind, number> = {
    ghunnah: 0,
    iqlab: 0,
    idgham_ghunnah: 0,
    idgham_bila_ghunnah: 0,
    ikhfa: 0,
    izhar: 0,
    qalqalah: 0,
    tafkheem: 0,
    madd_tabii: 0,
    madd_farai: 0,
  };

  const wordAnalyses: WordTajweedAnalysis[] = words.map((word, idx) => {
    const rules = detectWordTajweedRules(
      word,
      idx,
      words[idx + 1],
      words[idx - 1],
      idx === words.length - 1
    );
    for (const r of rules) {
      countsByKind[r.kind]++;
    }
    return {
      wordIndex: idx,
      word,
      rules,
      primaryRule: rules[0] ?? null,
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
  // 120ms = 1 harakah beat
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

      // Check subtle consonant confusion if runner-up is close (margin < 1.2 nats)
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
 * Extracts smoothed 20ms frame-level telemetry across TajweedFormer V4 heads
 * and evaluates adherence against the active word's Tajweed rules.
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

  const requiresGhunnah = wordRules.some((r) =>
    r.kind === 'ghunnah' || r.kind === 'ikhfa' || r.kind === 'idgham_ghunnah' || r.kind === 'iqlab'
  );
  const forbidsGhunnah = wordRules.some(
    (r) => r.kind === 'izhar' || r.kind === 'idgham_bila_ghunnah'
  );

  let ghunnahAssessment: FrameTelemetry['ghunnahAssessment'] = 'neutral';
  if (smoothedGhunnah !== null) {
    if (requiresGhunnah) {
      ghunnahAssessment = smoothedGhunnah >= 0.4 ? 'on_target' : 'needs_nasal';
    } else if (forbidsGhunnah && smoothedGhunnah > 0.55) {
      ghunnahAssessment = 'excess_nasal';
    }
  }

  const requiresTafkheem = wordRules.some((r) => r.kind === 'tafkheem');
  let tafkheemAssessment: FrameTelemetry['tafkheemAssessment'] = 'neutral';
  if (smoothedTafkheem !== null) {
    if (requiresTafkheem) {
      tafkheemAssessment = smoothedTafkheem >= 0.4 ? 'on_target' : 'too_light';
    } else if (smoothedTafkheem > 0.72) {
      tafkheemAssessment = 'too_heavy';
    }
  }

  const maddRule = wordRules.find((r) => r.kind === 'madd_farai' || r.kind === 'madd_tabii');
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
 * Combines settled phoneme/vowel accuracy, calibrated engine flags, and 20ms attribute
 * adherence into a composite per-word mastery score and human-readable feedback reasons.
 */
export function computeCompositeWordScore(input: CompositeWordScoreInput): CompositeWordScore {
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

  const maddRule = input.rules.find((r) => r.kind === 'madd_farai' || r.kind === 'madd_tabii');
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
    const nasalRule = input.rules.find(
      (r) => r.kind === 'ghunnah' || r.kind === 'ikhfa' || r.kind === 'idgham_ghunnah' || r.kind === 'iqlab'
    );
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
