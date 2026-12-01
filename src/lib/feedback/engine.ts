// ============================================================================
// src/lib/feedback/engine.ts
// Documented Quran Lab TajweedFormer feedback engine:
// https://sdk.quranlab.ai/docs/engine
// ============================================================================

export interface HeadData {
  frames: number;
  classes: number;
  values: Float32Array | Float64Array | number[];
}

export interface LengtheningEntry {
  unit: number;
  class: 'lazim' | 'muttasil' | 'free' | 'fixed2';
  scoring: number[];
}

export interface EngineInput {
  units: number[];
  words: number[];
  lengthening?: LengtheningEntry[];
  geminate?: number[];
}

export type SitePreset = 'strict' | 'balanced' | 'sensitive' | 'very_sensitive';
export type LengtheningPreset = 'strict' | 'balanced';
export type WordPreset = 'strict' | 'general' | 'beginner';

export interface EngineOptions {
  heads: {
    log_probs: HeadData;
    inter1_log_probs: HeadData;
    timing_log_probs: HeadData;
    attr_qalqalah?: HeadData | null;
    gem?: HeadData | null;
  };
  calibration: Record<string, unknown>;
  context: string;
  input: EngineInput;
  preset?: SitePreset;
  lengtheningPreset?: LengtheningPreset;
  wordPreset?: WordPreset;
  optIn?: string[];
}

export interface SiteClassResult {
  alternative: number[];
  label: string;
  llr_log_probs: number;
  llr_inter1: number;
  fused: number;
}

export interface SiteResult {
  i: number;
  window: number[];
  word: number;
  classes: Record<string, SiteClassResult>;
  flagged: Record<SitePreset, { classes: string[]; site_class: string | null }>;
}

export interface WordResult {
  word: number;
  fused: number;
  label: string;
  class: string;
  flagged: Record<WordPreset, boolean>;
}

export interface MaddItemResult {
  i: number;
  class: string;
  scoring: number[];
  aared_at_stop: boolean;
  ratio: number | null;
  count: Record<LengtheningPreset, number | null>;
  flagged: Record<LengtheningPreset, boolean>;
}

export interface QalqalahResult {
  i: number;
  p_burst: number | null;
  flagged: Record<LengtheningPreset, boolean>;
}

export interface GeminationResult {
  i: number;
  p_held: number | null;
  flagged: Record<LengtheningPreset, boolean>;
}

export interface EngineResult {
  path: number[];
  path_word: number[];
  sites: SiteResult[];
  words: WordResult[];
  spans: [number, number, number][];
  madd: {
    short_vowel_median_frames: number | null;
    items: MaddItemResult[];
  };
  qalqalah: QalqalahResult[];
  gemination: GeminationResult[];
  must_flag: Record<SitePreset, [number, string][]>;
}

const TOKEN_NAMES = [
  '<blank>', '|',
  'ء', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص',
  'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ك', 'ل', 'م', 'ن', 'ه', 'و', 'ي',
  'N', 'a', 'i', 'u', 'aa', 'ii', 'uu', '<foreign>',
];

const BLANK = 0;
const WORD_BAR = 1;
const QALQALAH_IDS = new Set([3, 6, 9, 17, 22]);
const SITE_PRESETS: SitePreset[] = ['strict', 'balanced', 'sensitive', 'very_sensitive'];
const LENGTHENING_PRESETS: LengtheningPreset[] = ['strict', 'balanced'];
const WORD_PRESETS: WordPreset[] = ['strict', 'general', 'beginner'];

function isConsonant(id: number): boolean {
  return id >= 2 && id <= 29;
}

function isVowel(id: number): boolean {
  return id >= 31 && id <= 36;
}

function isShortVowel(id: number): boolean {
  return id >= 31 && id <= 33;
}

function logSumExp2(a: number, b: number): number {
  if (a === -Infinity) return b;
  if (b === -Infinity) return a;
  return a > b ? a + Math.log1p(Math.exp(b - a)) : b + Math.log1p(Math.exp(a - b));
}

function logSumExp3(a: number, b: number, c: number): number {
  return logSumExp2(logSumExp2(a, b), c);
}

function clip(val: number, lo: number, hi: number): number {
  if (!Number.isFinite(val)) return lo;
  return val < lo ? lo : val > hi ? hi : val;
}

function prepareHeadA(head: HeadData): Float64Array {
  const out = new Float64Array(head.frames * head.classes);
  for (let i = 0; i < out.length; i++) {
    out[i] = head.values[i];
  }
  return out;
}

function prepareHeadB(head: HeadData): Float64Array {
  const T = head.frames;
  const C = head.classes;
  const out = new Float64Array(T * C);
  for (let t = 0; t < T; t++) {
    const base = t * C;
    for (let c = 0; c < C; c++) {
      out[base + c] = head.values[base + c];
    }
    out[base + BLANK] = logSumExp2(head.values[base + BLANK], head.values[base + WORD_BAR]);
    out[base + WORD_BAR] = -Infinity;
  }
  return out;
}

interface CtcCache {
  T: number;
  C: number;
  H: Float64Array;
  P: number[];
  ext: Int32Array;
  S: number;
  alpha: Float64Array;
  beta: Float64Array;
  ll: number;
}

function buildCtcCache(H: Float64Array, T: number, C: number, P: number[]): CtcCache {
  const L = P.length;
  const S = 2 * L + 1;
  const ext = new Int32Array(S);
  for (let i = 0; i < L; i++) {
    ext[2 * i + 1] = P[i];
  }

  const alpha = new Float64Array(T * S);
  alpha.fill(-Infinity);

  if (T > 0) {
    alpha[0] = H[BLANK];
    if (S > 1) {
      alpha[1] = H[ext[1]];
    }
    for (let t = 1; t < T; t++) {
      const prevRow = (t - 1) * S;
      const curRow = t * S;
      const hRow = t * C;
      for (let s = 0; s < S; s++) {
        let best = alpha[prevRow + s];
        if (s > 0) best = logSumExp2(best, alpha[prevRow + s - 1]);
        if (s > 1 && ext[s] !== BLANK && ext[s] !== ext[s - 2]) {
          best = logSumExp2(best, alpha[prevRow + s - 2]);
        }
        alpha[curRow + s] = best + H[hRow + ext[s]];
      }
    }
  }

  const ll =
    T === 0
      ? -Infinity
      : L === 0
      ? alpha[(T - 1) * S]
      : logSumExp2(alpha[(T - 1) * S + (S - 1)], alpha[(T - 1) * S + (S - 2)]);

  const beta = new Float64Array(T * S);
  beta.fill(-Infinity);
  if (T > 0) {
    beta[(T - 1) * S + (S - 1)] = 0;
    if (S > 1) {
      beta[(T - 1) * S + (S - 2)] = 0;
    }
    for (let t = T - 2; t >= 0; t--) {
      const nextRow = (t + 1) * S;
      const curRow = t * S;
      const hNext = (t + 1) * C;
      for (let s = 0; s < S; s++) {
        let sum = beta[nextRow + s] + H[hNext + ext[s]];
        if (s + 1 < S) {
          sum = logSumExp2(sum, beta[nextRow + s + 1] + H[hNext + ext[s + 1]]);
        }
        if (s + 2 < S && ext[s + 2] !== BLANK && ext[s + 2] !== ext[s]) {
          sum = logSumExp2(sum, beta[nextRow + s + 2] + H[hNext + ext[s + 2]]);
        }
        beta[curRow + s] = sum;
      }
    }
  }

  return { T, C, H, P, ext, S, alpha, beta, ll };
}

/**
 * Exact log-likelihood for replacing P[start..end) with W, using precomputed alpha and beta.
 */
function ctcReplaceLL(cache: CtcCache, start: number, end: number, W: number[]): number {
  const { T, C, H, P, alpha, beta } = cache;
  const L = P.length;
  const m = W.length;

  if (T === 0) return -Infinity;

  // Empty whole sequence
  if (start === 0 && end === L && m === 0) {
    let ll = 0;
    for (let t = 0; t < T; t++) ll += H[t * C + BLANK];
    return ll;
  }

  const sw = 2 * m + 1;
  const extW = new Int32Array(sw);
  for (let i = 0; i < m; i++) extW[2 * i + 1] = W[i];

  let dpPrev = new Float64Array(sw);
  let dpCur = new Float64Array(sw);
  dpPrev.fill(-Infinity);

  const bIn = 2 * start;
  const bOut = 2 * end;

  // t = 0
  if (start === 0) {
    dpPrev[0] = H[BLANK];
    if (m > 0) dpPrev[1] = H[extW[1]];
  } else {
    dpPrev[0] = alpha[bIn]; // -Infinity for start > 0 at t = 0
  }

  let ll = -Infinity;
  // If m === 0 and start === 0 and end < L, P[end] can be emitted at t = 0
  if (m === 0 && start === 0 && end < L) {
    ll = logSumExp2(ll, H[P[end]] + beta[bOut + 1]);
  }

  for (let t = 0; t < T; t++) {
    if (t > 0) {
      const prevAlphaRow = (t - 1) * cache.S;
      const curAlphaRow = t * cache.S;
      const hRow = t * C;

      dpCur[0] = alpha[curAlphaRow + bIn];
      for (let k = 1; k < sw; k++) {
        let best = dpPrev[k];
        best = logSumExp2(best, dpPrev[k - 1]);
        if (k === 1) {
          if (start > 0 && extW[1] !== P[start - 1]) {
            best = logSumExp2(best, alpha[prevAlphaRow + bIn - 1]);
          }
        } else if (k > 1 && extW[k] !== BLANK && extW[k] !== extW[k - 2]) {
          best = logSumExp2(best, dpPrev[k - 2]);
        }
        dpCur[k] = best + H[hRow + extW[k]];
      }
      const tmp = dpPrev;
      dpPrev = dpCur;
      dpCur = tmp;
    }

    // Join into suffix P[end..L) by emitting P[end] at frame t + 1
    if (end < L && t + 1 < T) {
      const hNext = (t + 1) * C;
      const betaNext = beta[(t + 1) * cache.S + bOut + 1];
      const nextEmit = H[hNext + P[end]] + betaNext;

      let join = dpPrev[sw - 1];
      if (m > 0 && W[m - 1] !== P[end]) {
        join = logSumExp2(join, dpPrev[sw - 2]);
      } else if (m === 0 && start > 0 && P[start - 1] !== P[end]) {
        join = logSumExp2(join, alpha[t * cache.S + bIn - 1]);
      }
      ll = logSumExp2(ll, join + nextEmit);
    }
  }

  if (end === L) {
    ll = dpPrev[sw - 1];
    if (m > 0) ll = logSumExp2(ll, dpPrev[sw - 2]);
  }

  return ll;
}

function classifyAlternative(orig: number[], alt: number[]): string {
  if (alt.length === orig.length - 1) {
    // Deletion: find deleted element
    let diffIdx = orig.length - 1;
    for (let i = 0; i < alt.length; i++) {
      if (orig[i] !== alt[i]) {
        diffIdx = i;
        break;
      }
    }
    return isVowel(orig[diffIdx]) ? 'vowel_del' : 'cons_del';
  }
  if (alt.length === orig.length + 1) {
    return 'vowel_ins';
  }
  // Substitution
  for (let i = 0; i < orig.length; i++) {
    if (orig[i] !== alt[i]) {
      const a = orig[i];
      const b = alt[i];
      if (isVowel(a) && isVowel(b)) {
        if ((a === 31 && b === 34) || (a === 32 && b === 35) || (a === 33 && b === 36)) {
          return 'short_to_long';
        }
        if ((a === 34 && b === 31) || (a === 35 && b === 32) || (a === 36 && b === 33)) {
          return 'long_to_short';
        }
        return 'vowel_sub';
      }
      return 'cons_sub';
    }
  }
  return 'cons_sub';
}

function generateAlternatives(windowUnits: number[]): { alt: number[]; label: string; cls: string }[] {
  const results: { alt: number[]; label: string; cls: string }[] = [];
  for (let pos = 0; pos < windowUnits.length; pos++) {
    const tok = windowUnits[pos];
    // 1. Substitutions
    if (tok >= 2 && tok <= 30) {
      for (let sub = 2; sub <= 30; sub++) {
        if (sub === tok) continue;
        const alt = windowUnits.slice();
        alt[pos] = sub;
        results.push({
          alt,
          label: `sub${pos}:${TOKEN_NAMES[sub]}`,
          cls: classifyAlternative(windowUnits, alt),
        });
      }
    } else if (tok >= 31 && tok <= 36) {
      for (let sub = 31; sub <= 36; sub++) {
        if (sub === tok) continue;
        const alt = windowUnits.slice();
        alt[pos] = sub;
        results.push({
          alt,
          label: `sub${pos}:${TOKEN_NAMES[sub]}`,
          cls: classifyAlternative(windowUnits, alt),
        });
      }
    }

    // 2. Deletion
    {
      const alt = windowUnits.slice(0, pos).concat(windowUnits.slice(pos + 1));
      results.push({
        alt,
        label: `del${pos}`,
        cls: classifyAlternative(windowUnits, alt),
      });
    }

    // 3. Insertion of vowel after consonant/ikhfa with no vowel after it in the window
    if (tok >= 2 && tok <= 30) {
      const nextIsVowel = pos + 1 < windowUnits.length && isVowel(windowUnits[pos + 1]);
      if (!nextIsVowel) {
        for (let ins = 31; ins <= 36; ins++) {
          const alt = windowUnits.slice(0, pos + 1).concat([ins], windowUnits.slice(pos + 1));
          results.push({
            alt,
            label: `ins${pos}:${TOKEN_NAMES[ins]}`,
            cls: 'vowel_ins',
          });
        }
      }
    }
  }
  return results;
}

function viterbiSpans(
  timingHead: HeadData,
  path: number[],
  pathWord: number[]
): [number, number, number][] {
  const T = timingHead.frames;
  const C = timingHead.classes;
  const H = timingHead.values;
  const L = path.length;

  if (T === 0 || L === 0) return [];

  // Build state sequence: blank, word0 units, blank, word1 units, ..., blank
  const states: number[] = [BLANK];
  const stateUnitIdx: number[] = [-1];
  for (let i = 0; i < L; i++) {
    if (i > 0 && pathWord[i] !== pathWord[i - 1]) {
      states.push(BLANK);
      stateUnitIdx.push(-1);
    }
    states.push(path[i]);
    stateUnitIdx.push(i);
  }
  states.push(BLANK);
  stateUnitIdx.push(-1);

  const S = states.length;
  let dpPrev = new Float64Array(S);
  let dpCur = new Float64Array(S);
  const back = new Int32Array(T * S);
  dpPrev.fill(-Infinity);
  back.fill(-1);

  dpPrev[0] = H[BLANK];
  if (S > 1) dpPrev[1] = H[states[1]];

  for (let t = 1; t < T; t++) {
    dpCur.fill(-Infinity);
    const hRow = t * C;
    for (let s = 0; s < S; s++) {
      // Order of tie-breaking: stay (s), move (s-1), jump over blank (s-2)
      let bestVal = dpPrev[s];
      let bestPrev = s;

      if (s > 0 && dpPrev[s - 1] > bestVal) {
        bestVal = dpPrev[s - 1];
        bestPrev = s - 1;
      }
      if (s > 1 && states[s] !== BLANK && states[s - 1] === BLANK && dpPrev[s - 2] > bestVal) {
        bestVal = dpPrev[s - 2];
        bestPrev = s - 2;
      }

      if (bestVal > -Infinity) {
        dpCur[s] = bestVal + H[hRow + states[s]];
        back[t * S + s] = bestPrev;
      }
    }
    const tmp = dpPrev;
    dpPrev = dpCur;
    dpCur = tmp;
  }

  // End in last blank (S-1) or last unit (S-2); tie goes to last blank
  let curState = S - 1;
  if (S > 1 && dpPrev[S - 2] > dpPrev[S - 1]) {
    curState = S - 2;
  }

  const bestStates = new Int32Array(T);
  for (let t = T - 1; t >= 0; t--) {
    bestStates[t] = curState;
    if (t > 0) curState = back[t * S + curState];
  }

  const spans: [number, number, number][] = [];
  for (let s = 0; s < S; s++) {
    const unitIdx = stateUnitIdx[s];
    if (unitIdx < 0) continue;
    let first = -1;
    let last = -1;
    for (let t = 0; t < T; t++) {
      if (bestStates[t] === s) {
        if (first === -1) first = t;
        last = t;
      }
    }
    if (first !== -1) {
      spans.push([unitIdx, first, last + 1]);
    } else {
      spans.push([unitIdx, 0, 0]);
    }
  }
  return spans;
}

function isCheckAllowed(status: unknown, checkName: string, optInSet: Set<string>): boolean {
  if (status === 'validated') return true;
  if (status === 'experimental' || status === 'unverified') {
    return optInSet.has(checkName);
  }
  return false;
}

export function runFeedbackEngine(options: EngineOptions): EngineResult {
  const { heads, calibration, context, input, optIn = [] } = options;
  const optInSet = new Set(optIn);

  // 1. Path without word bars
  const path: number[] = [];
  const path_word: number[] = [];
  for (let i = 0; i < input.units.length; i++) {
    const u = input.units[i];
    if (u === WORD_BAR) continue;
    path.push(u);
    path_word.push(input.words[i]);
  }
  const L = path.length;

  // 2. Prepare heads A & B
  const T = heads.log_probs.frames;
  const C = heads.log_probs.classes;
  const headA = prepareHeadA(heads.log_probs);
  const headB = prepareHeadB(heads.inter1_log_probs);
  const cacheA = buildCtcCache(headA, T, C, path);
  const cacheB = buildCtcCache(headB, T, C, path);

  const contexts = (calibration.contexts ?? {}) as Record<string, Record<string, unknown>>;
  const ctxCal = contexts[context] ?? {};
  const fusion = (ctxCal.fusion ?? calibration.fusion ?? {}) as Record<string, unknown>;
  const fusionA = (fusion.a ?? {}) as Record<string, number>;
  const defaultFusionA = typeof fusionA.default === 'number' ? fusionA.default : 0.5;
  const clipRange = (fusion.clip as [number, number]) ?? [-30, 30];
  const clipLo = clipRange[0] ?? -30;
  const clipHi = clipRange[1] ?? 30;

  const sitesCal = (ctxCal.sites ?? {}) as Record<string, Record<string, unknown>>;
  const calClasses = (calibration.classes as string[]) ?? [
    'vowel_sub', 'short_to_long', 'long_to_short', 'vowel_del', 'vowel_ins', 'cons_sub', 'cons_del',
  ];

  // 4-9. Sites
  const sites: SiteResult[] = [];
  const must_flag: Record<SitePreset, [number, string][]> = {
    strict: [],
    balanced: [],
    sensitive: [],
    very_sensitive: [],
  };

  for (let i = 0; i < L; i++) {
    if (!isConsonant(path[i])) continue;
    const hasVowelAfter = i + 1 < L && isVowel(path[i + 1]);
    const end = hasVowelAfter ? i + 2 : i + 1;
    const windowUnits = path.slice(i, end);
    const alts = generateAlternatives(windowUnits);

    const bestPerClass: Record<string, SiteClassResult> = {};
    for (const { alt, label, cls } of alts) {
      const llrA = ctcReplaceLL(cacheA, i, end, alt) - cacheA.ll;
      const llrB = ctcReplaceLL(cacheB, i, end, alt) - cacheB.ll;
      const aWeight = typeof fusionA[cls] === 'number' ? fusionA[cls] : defaultFusionA;
      let fused = aWeight * llrA + (1 - aWeight) * llrB;
      if (!Number.isFinite(fused)) fused = clipLo;
      fused = clip(fused, clipLo, clipHi);

      const prev = bestPerClass[cls];
      if (!prev || fused > prev.fused) {
        bestPerClass[cls] = {
          alternative: alt,
          label,
          llr_log_probs: clip(llrA, clipLo, clipHi),
          llr_inter1: clip(llrB, clipLo, clipHi),
          fused,
        };
      }
    }

    const flagged = {} as Record<SitePreset, { classes: string[]; site_class: string | null }>;
    for (const preset of SITE_PRESETS) {
      const flaggedClasses: string[] = [];
      let bestCls: string | null = null;
      let bestFused = -Infinity;

      for (const cls of calClasses) {
        const res = bestPerClass[cls];
        if (!res) continue;
        const clsCal = sitesCal[cls] as Record<string, unknown> | undefined;
        if (!clsCal) continue;
        if (!isCheckAllowed(clsCal.status, cls, optInSet)) continue;
        const thresholds = (clsCal.thresholds ?? {}) as Record<string, number>;
        const tau = thresholds[preset];
        if (typeof tau !== 'number') continue;
        if (res.fused > tau) {
          flaggedClasses.push(cls);
          if (res.fused > bestFused) {
            bestFused = res.fused;
            bestCls = cls;
          }
        }
      }

      flagged[preset] = { classes: flaggedClasses, site_class: bestCls };
      if (bestCls !== null) {
        must_flag[preset].push([i, bestCls]);
      }
    }

    sites.push({
      i,
      window: windowUnits,
      word: path_word[i],
      classes: bestPerClass,
      flagged,
    });
  }

  // 14. Per-word readout
  const words: WordResult[] = [];
  const wordCal = ctxCal.word as Record<string, unknown> | undefined;
  if (wordCal && L > 0) {
    const wordAllowed = isCheckAllowed(wordCal.status, 'word', optInSet);
    const wordFloor = typeof wordCal.floor === 'number' ? wordCal.floor : -Infinity;
    const wordPresets = (wordCal.presets ?? {}) as Record<string, { tau?: number }>;

    let wStart = 0;
    while (wStart < L) {
      const wId = path_word[wStart];
      let wEnd = wStart + 1;
      while (wEnd < L && path_word[wEnd] === wId) wEnd++;

      const wUnits = path.slice(wStart, wEnd);
      const alts = generateAlternatives(wUnits).filter((a) => a.alt.length > 0);
      let bestFused = -Infinity;
      let bestLabel = '';
      let bestCls = '';

      for (const { alt, label, cls } of alts) {
        const llrA = ctcReplaceLL(cacheA, wStart, wEnd, alt) - cacheA.ll;
        const llrB = ctcReplaceLL(cacheB, wStart, wEnd, alt) - cacheB.ll;
        const aWeight = typeof fusionA[cls] === 'number' ? fusionA[cls] : defaultFusionA;
        let fused = aWeight * llrA + (1 - aWeight) * llrB;
        if (!Number.isFinite(fused)) fused = clipLo;
        fused = clip(fused, clipLo, clipHi);

        if (fused > bestFused) {
          bestFused = fused;
          bestLabel = label;
          bestCls = cls;
        }
      }

      const wFlagged = {} as Record<WordPreset, boolean>;
      for (const wp of WORD_PRESETS) {
        const tau = wordPresets[wp]?.tau;
        const effTau = typeof tau === 'number' ? Math.max(tau, wordFloor) : Infinity;
        wFlagged[wp] = wordAllowed && bestFused >= effTau;
      }

      words.push({
        word: wId,
        fused: bestFused,
        label: bestLabel,
        class: bestCls,
        flagged: wFlagged,
      });

      wStart = wEnd;
    }
  }

  // 10. Spans
  const spans = viterbiSpans(heads.timing_log_probs, path, path_word);
  const spanMap = new Map<number, [number, number]>();
  for (const [idx, first, end] of spans) {
    spanMap.set(idx, [first, end]);
  }

  // 11. Lengthening (madd)
  const maddCal = (ctxCal.madd ?? {}) as Record<string, unknown>;
  const minShortVowels = typeof maddCal.min_short_vowels === 'number' ? maddCal.min_short_vowels : 3;
  const shortLengths: number[] = [];
  for (let i = 0; i < L; i++) {
    if (isShortVowel(path[i])) {
      const sp = spanMap.get(i);
      if (sp) shortLengths.push(sp[1] - sp[0]);
    }
  }
  shortLengths.sort((a, b) => a - b);
  let short_vowel_median_frames: number | null = null;
  if (shortLengths.length >= minShortVowels && shortLengths.length > 0) {
    const mid = Math.floor(shortLengths.length / 2);
    short_vowel_median_frames =
      shortLengths.length % 2 === 1
        ? shortLengths[mid]
        : (shortLengths[mid - 1] + shortLengths[mid]) / 2;
  }

  const maddItems: MaddItemResult[] = [];
  const maddAllowed = isCheckAllowed(maddCal.status, 'madd', optInSet);
  const maddCuts = (maddCal.cuts ?? {}) as Record<string, Record<string, unknown>>;
  const maddPresetCuts = (maddCal.preset_cuts ?? {}) as Record<string, Record<string, Record<string, number>>>;

  const entryByUnit = new Map<number, LengtheningEntry>();
  for (const entry of input.lengthening ?? []) {
    entryByUnit.set(entry.unit, entry);
  }

  const lastWordId = L > 0 ? path_word[L - 1] : -1;
  // Find long vowels (34, 35, 36) in lengthening or at stop
  for (let i = 0; i < L; i++) {
    const entry = entryByUnit.get(i);
    const isLongV = path[i] >= 34 && path[i] <= 36;
    const isAtStop =
      isLongV &&
      path_word[i] === lastWordId &&
      i === L - 2 &&
      isConsonant(path[i + 1]);

    if (!entry && !isAtStop) continue;

    let cls = entry ? entry.class : 'fixed2';
    let scoring = entry ? entry.scoring : [2];
    let aared_at_stop = false;

    if (isAtStop && (!entry || entry.class === 'fixed2')) {
      cls = 'free';
      scoring = [2, 4, 6];
      aared_at_stop = true;
    }

    const sp = spanMap.get(i);
    const len = sp ? sp[1] - sp[0] : 0;
    const ratio =
      short_vowel_median_frames !== null && short_vowel_median_frames > 0
        ? len / short_vowel_median_frames
        : null;

    const count = {} as Record<LengtheningPreset, number | null>;
    const flagged = {} as Record<LengtheningPreset, boolean>;

    const lazimStatus = maddCuts.lazim?.status;
    const classAllowed =
      maddAllowed && (cls !== 'lazim' || isCheckAllowed(lazimStatus, 'lazim', optInSet));

    for (const lp of LENGTHENING_PRESETS) {
      if (ratio === null) {
        count[lp] = null;
        flagged[lp] = false;
        continue;
      }
      const presetForCls = maddPresetCuts[lp]?.[cls] ?? maddPresetCuts[lp]?.free;
      const baseCuts = (maddCuts[cls] ?? maddCuts.free ?? {}) as Record<string, number>;
      const cut24 = presetForCls?.['2|4'] ?? baseCuts['2|4'];
      const raw46 = presetForCls?.['4|6'] ?? baseCuts['4|6'];
      const cut46 = raw46 > cut24 ? raw46 : cut24;

      const cVal = ratio < cut24 ? 2 : ratio < cut46 ? 4 : 6;
      count[lp] = cVal;
      flagged[lp] = classAllowed && !scoring.includes(cVal);
    }

    maddItems.push({
      i,
      class: cls,
      scoring,
      aared_at_stop,
      ratio,
      count,
      flagged,
    });
  }

  // 12. Qalqalah
  const qalqalah: QalqalahResult[] = [];
  const qalCal = (ctxCal.qalqalah ?? {}) as Record<string, unknown>;
  const qalAllowed = isCheckAllowed(qalCal.status, 'qalqalah', optInSet);
  const qalPresetTau = (qalCal.preset_tau ?? {}) as Record<string, number>;
  const qalDefaultTau = typeof qalCal.tau === 'number' ? qalCal.tau : 0;
  const qalHead = heads.attr_qalqalah;

  for (let i = 0; i < L; i++) {
    if (!QALQALAH_IDS.has(path[i])) continue;
    if (i + 1 < L && isVowel(path[i + 1])) continue;

    const sp = spanMap.get(i);
    const e = sp ? sp[1] : 0;
    let p_burst: number | null = null;

    if (qalHead && e + 2 < qalHead.frames) {
      const endFrame = Math.min(e + 13, qalHead.frames - 1);
      let sum = 0;
      let cnt = 0;
      for (let f = e + 2; f <= endFrame; f++) {
        const base = f * qalHead.classes;
        sum += qalHead.values[base + 1] + qalHead.values[base + 2];
        cnt++;
      }
      p_burst = cnt > 0 ? sum / cnt : null;
    }

    const flagged = {} as Record<LengtheningPreset, boolean>;
    for (const lp of LENGTHENING_PRESETS) {
      const tau = typeof qalPresetTau[lp] === 'number' ? qalPresetTau[lp] : qalDefaultTau;
      flagged[lp] = qalAllowed && p_burst !== null && p_burst < tau;
    }

    qalqalah.push({ i, p_burst, flagged });
  }

  // 13. Gemination
  const gemination: GeminationResult[] = [];
  const gemCal = (ctxCal.gemination ?? {}) as Record<string, unknown>;
  const gemAllowed = isCheckAllowed(gemCal.status, 'gemination', optInSet);
  const gemPresetTau = (gemCal.preset_tau ?? {}) as Record<string, number>;
  const gemDefaultTau = typeof gemCal.tau === 'number' ? gemCal.tau : 0;
  const gemHead = heads.gem;

  for (const i of input.geminate ?? []) {
    const sp = spanMap.get(i);
    let p_held: number | null = null;
    if (gemHead && sp && sp[0] < gemHead.frames) {
      const startFrame = sp[0];
      const endFrame = Math.max(startFrame + 1, Math.min(sp[1], gemHead.frames));
      let sum = 0;
      let cnt = 0;
      for (let f = startFrame; f < endFrame; f++) {
        sum += gemHead.values[f * gemHead.classes + 1];
        cnt++;
      }
      p_held = cnt > 0 ? sum / cnt : null;
    }

    const flagged = {} as Record<LengtheningPreset, boolean>;
    for (const lp of LENGTHENING_PRESETS) {
      const tau = typeof gemPresetTau[lp] === 'number' ? gemPresetTau[lp] : gemDefaultTau;
      flagged[lp] = gemAllowed && p_held !== null && p_held < tau;
    }

    gemination.push({ i, p_held, flagged });
  }

  return {
    path,
    path_word,
    sites,
    words,
    spans,
    madd: {
      short_vowel_median_frames,
      items: maddItems,
    },
    qalqalah,
    gemination,
    must_flag,
  };
}
