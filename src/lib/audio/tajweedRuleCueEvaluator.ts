import {
  findCharIndexInArabicWord,
  lookupMakhrajSubstitutionTip,
  type FrameTelemetry,
} from '../tajweedRules';
import type { PostTakePronunciationReport } from './postTakePronunciationAnalyzer';
import type {
  TilawaSessionTrackingState,
  TilawaTrackedMistake,
} from './recitationAlignmentScorer';

export const MIN_RULE_CUE_CONFIDENCE = 0.55;

export const RULE_FAMILY_TO_LAB_ID: Record<string, { ruleId: string; label: string }> = {
  ghunnah: { ruleId: 'hafs-01-ghunnah', label: 'Ghunnah & Noon/Meem Mushaddadah' },
  noon_sakinah: { ruleId: 'hafs-02-izhar', label: 'Noon Sakinah & Tanween' },
  meem_sakinah: { ruleId: 'hafs-05-ikhfa-shafawi', label: 'Meem Sakinah' },
  qalqalah: { ruleId: 'hafs-06-qalqalah', label: 'Qalqalah Echo' },
  tafkheem: { ruleId: 'hafs-07-tafkheem', label: 'Tafkheem & Tarqeeq' },
  madd: { ruleId: 'hafs-08-madd-muttasil', label: 'Madd Elongation' },
  makhraj: { ruleId: 'hafs-07-tafkheem', label: 'Makhraj Letter Articulation' },
};

export interface TimedFrameTelemetrySample {
  timeMs: number;
  telemetry: FrameTelemetry;
}

export interface TajweedFormerWordFlags {
  wordFlagged?: boolean;
  qalqalahFlagged?: boolean;
  maddFlagged?: boolean;
  reasons?: string[];
  telemetry?: FrameTelemetry | null;
}

export type TajweedRuleCueCategory = 'ghunnah' | 'madd' | 'qalqalah' | 'tafkheem';

export interface RuleCueFinding {
  category: TajweedRuleCueCategory;
  ruleId: string;
  label: string;
  status: 'verified' | 'needs_attention' | 'insufficient_confidence';
  confidence: number;
  scorePct: number | null;
  message: string;
}

export type CrossReferenceSeverity = 'lahn_jali' | 'lahn_khafi' | 'verified_ok';

export interface CrossReferencedWordFinding {
  wordIndex: number;
  expectedWord: string;
  severity: CrossReferenceSeverity;
  tilawaStatus: 'locked' | 'mistake' | 'resolved' | 'untracked';
  tajweedFormerFlagged: boolean;
  highConfidence: boolean;
  reason: string;
  drillHref: string;
  spanMs?: { startMs: number; endMs: number };
}

export interface TajweedLetterFinding {
  id: string;
  category: 'letter_makhraj';
  badge: 'LETTER SWAP' | 'MAKHRAJ SLIP';
  wordIndex0: number;
  expectedWord: string;
  expectedChar: string;
  heardChar: string;
  charIndexInWord: number;
  makhrajTip: string;
}

export interface WindowedWordTelemetrySummary {
  wordIndex: number;
  spanMs: { startMs: number; endMs: number };
  sampleCount: number;
  avgGhunnahPct: number | null;
  avgTafkheemPct: number | null;
  avgMaddBeats: number | null;
  minConsonantClarityPct: number | null;
  ghunnahAssessment: FrameTelemetry['ghunnahAssessment'];
  tafkheemAssessment: FrameTelemetry['tafkheemAssessment'];
  maddAssessment: FrameTelemetry['maddAssessment'];
  makhrajHints: string[];
}

/**
 * Evaluates confidence-gated Tajweed `ruleCues` strictly separated from word-level
 * alignment so low-confidence acoustic cues never corrupt alignment accuracy.
 */
export function evaluateConfidenceGatedRuleCues(params: {
  isHifzRecall: boolean;
  ruleCueConfidence?: number;
  timedTelemetrySamples?: TimedFrameTelemetrySample[];
  avgGhunnahPct?: number | null;
  avgTafkheemPct?: number | null;
  avgMaddPct?: number | null;
  avgQalqalahPct?: number | null;
  tajweedFormerFlagsByWord?: Record<number, TajweedFormerWordFlags>;
}): { sampleConfidence: number; ruleCues: RuleCueFinding[] } {
  const sampleConfidence =
    typeof params.ruleCueConfidence === 'number'
      ? Math.max(0, Math.min(1, params.ruleCueConfidence))
      : params.timedTelemetrySamples && params.timedTelemetrySamples.length >= 3
      ? 0.8
      : typeof params.avgGhunnahPct === 'number' ||
        typeof params.avgTafkheemPct === 'number' ||
        typeof params.avgMaddPct === 'number' ||
        typeof params.avgQalqalahPct === 'number'
      ? 0.75
      : 0.4;

  if (params.isHifzRecall) {
    return { sampleConfidence, ruleCues: [] };
  }

  const maddFlagCount = Object.values(params.tajweedFormerFlagsByWord ?? {}).filter(
    (f) => f.maddFlagged
  ).length;
  const qalqalahFlagCount = Object.values(params.tajweedFormerFlagsByWord ?? {}).filter(
    (f) => f.qalqalahFlagged
  ).length;

  const buildRuleCue = (
    category: TajweedRuleCueCategory,
    scorePct: number | null | undefined,
    flaggedCount: number,
    lowMsg: string,
    okMsg: string
  ): RuleCueFinding | null => {
    if (typeof scorePct !== 'number' && flaggedCount === 0) return null;
    const mapped = RULE_FAMILY_TO_LAB_ID[category];
    const resolvedScore =
      typeof scorePct === 'number' ? Math.round(scorePct) : flaggedCount > 0 ? 60 : 90;
    const needsAttention = resolvedScore < 75 || flaggedCount > 0;
    const status: RuleCueFinding['status'] =
      sampleConfidence < MIN_RULE_CUE_CONFIDENCE
        ? 'insufficient_confidence'
        : needsAttention
        ? 'needs_attention'
        : 'verified';
    return {
      category,
      ruleId: mapped.ruleId,
      label: mapped.label,
      status,
      confidence: Number(sampleConfidence.toFixed(2)),
      scorePct: typeof scorePct === 'number' ? Math.round(scorePct) : null,
      message:
        status === 'insufficient_confidence'
          ? `${mapped.label} confidence too low to grade (${Math.round(sampleConfidence * 100)}%).`
          : needsAttention
          ? lowMsg
          : okMsg,
    };
  };

  const ruleCues: RuleCueFinding[] = [
    buildRuleCue(
      'ghunnah',
      params.avgGhunnahPct,
      0,
      `Nasal Ghunnah hold averaged ${Math.round(params.avgGhunnahPct ?? 0)}%`,
      'Ghunnah nasalization within target range.'
    ),
    buildRuleCue(
      'tafkheem',
      params.avgTafkheemPct,
      0,
      `Heavy-letter Tafkheem averaged ${Math.round(params.avgTafkheemPct ?? 0)}%`,
      'Tafkheem elevation within target range.'
    ),
    buildRuleCue(
      'madd',
      params.avgMaddPct,
      maddFlagCount,
      maddFlagCount > 0
        ? `Madd elongation flagged on ${maddFlagCount} word(s).`
        : `Madd elongation averaged ${Math.round(params.avgMaddPct ?? 0)}%`,
      'Madd beat counts within target range.'
    ),
    buildRuleCue(
      'qalqalah',
      params.avgQalqalahPct,
      qalqalahFlagCount,
      qalqalahFlagCount > 0
        ? `Qalqalah release burst flagged on ${qalqalahFlagCount} word(s).`
        : `Qalqalah release clarity averaged ${Math.round(params.avgQalqalahPct ?? 0)}%`,
      'Qalqalah echo bursts clear.'
    ),
  ].filter((c): c is RuleCueFinding => c !== null);

  return { sampleConfidence, ruleCues };
}

/**
 * Builds structured `category: 'letter_makhraj'` coaching findings for the Tajweed Checker UI
 * from confirmed Tilawa letter diffs and optional post-take acoustic Makhraj slips.
 */
export function buildTajweedLetterFindings(
  confirmedMistakes: TilawaTrackedMistake[],
  pronunciationReport?: PostTakePronunciationReport | null
): TajweedLetterFinding[] {
  const out: TajweedLetterFinding[] = [];
  const coveredWords = new Set<number>();

  for (const m of confirmedMistakes) {
    const diff = m.letterDiff;
    if (!diff) continue;
    coveredWords.add(m.wordIndex0);
    out.push({
      id: m.id,
      category: 'letter_makhraj',
      badge: diff.badge ?? 'LETTER SWAP',
      wordIndex0: m.wordIndex0,
      expectedWord: m.expectedWord,
      expectedChar: diff.expectedChar,
      heardChar: diff.spokenChar,
      charIndexInWord: diff.charIndexInWord ?? findCharIndexInArabicWord(m.expectedWord, diff.expectedChar),
      makhrajTip:
        diff.makhrajTip ??
        lookupMakhrajSubstitutionTip(diff.expectedChar, diff.spokenChar)?.tip ??
        `Articulate ${diff.expectedChar} from its exact Makhraj.`,
    });
  }

  if (pronunciationReport) {
    for (const w of pronunciationReport.flaggedWords) {
      if (coveredWords.has(w.wordIndex) || !w.makhrajSlip) continue;
      out.push({
        id: `makhraj-${w.wordIndex}`,
        category: 'letter_makhraj',
        badge: 'MAKHRAJ SLIP',
        wordIndex0: w.wordIndex,
        expectedWord: w.arabicWord,
        expectedChar: w.makhrajSlip.expectedChar,
        heardChar: w.makhrajSlip.inferredHeardChar,
        charIndexInWord: w.makhrajSlip.charIndex,
        makhrajTip: w.makhrajSlip.rule.tip,
      });
    }
  }

  return out;
}

/**
 * Slices 20ms TajweedFormer V4 telemetry samples strictly inside each Tilawa
 * `position` word `timeMs` span instead of uniform syllable splits.
 */
export function aggregateWindowedTelemetryFromTilawaSpans(
  wordTimeSpansMs: Record<number, { startMs: number; endMs: number }>,
  samples: TimedFrameTelemetrySample[]
): Record<number, WindowedWordTelemetrySummary> {
  const out: Record<number, WindowedWordTelemetrySummary> = {};
  if (!samples || samples.length === 0) return out;

  for (const [idxStr, span] of Object.entries(wordTimeSpansMs)) {
    const wordIndex = Number(idxStr);
    if (!Number.isFinite(wordIndex)) continue;
    const inWindow = samples.filter(
      (s) => s.timeMs >= span.startMs && s.timeMs <= Math.max(span.endMs, span.startMs + 20)
    );
    if (inWindow.length === 0) continue;

    const ghunnahVals = inWindow.map((s) => s.telemetry.ghunnahPct).filter((v): v is number => v !== null);
    const tafkheemVals = inWindow.map((s) => s.telemetry.tafkheemPct).filter((v): v is number => v !== null);
    const maddVals = inWindow.map((s) => s.telemetry.maddBeats).filter((v): v is number => v !== null);
    const clarityVals = inWindow
      .map((s) => s.telemetry.consonantClarityPct)
      .filter((v): v is number => v !== null);

    const avg = (arr: number[]): number | null =>
      arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : null;

    const pickAssessment = <T extends string>(values: T[], neutral: T): T =>
      values.find((v) => v !== neutral) ?? neutral;

    out[wordIndex] = {
      wordIndex,
      spanMs: span,
      sampleCount: inWindow.length,
      avgGhunnahPct: avg(ghunnahVals),
      avgTafkheemPct: avg(tafkheemVals),
      avgMaddBeats: avg(maddVals),
      minConsonantClarityPct: clarityVals.length > 0 ? Math.min(...clarityVals) : null,
      ghunnahAssessment: pickAssessment(
        inWindow.map((s) => s.telemetry.ghunnahAssessment),
        'neutral'
      ),
      tafkheemAssessment: pickAssessment(
        inWindow.map((s) => s.telemetry.tafkheemAssessment),
        'neutral'
      ),
      maddAssessment: pickAssessment(
        inWindow.map((s) => s.telemetry.maddAssessment),
        'neutral'
      ),
      makhrajHints: Array.from(
        new Set(
          inWindow
            .map((s) => s.telemetry.makhrajHint)
            .filter((h): h is string => typeof h === 'string' && h.length > 0)
        )
      ),
    };
  }
  return out;
}

function resolveTajweedDrillHref(
  flags: TajweedFormerWordFlags | undefined,
  windowed: WindowedWordTelemetrySummary | undefined
): string {
  if (flags?.qalqalahFlagged) return `/tajweed-test?rule=${RULE_FAMILY_TO_LAB_ID.qalqalah.ruleId}`;
  if (flags?.maddFlagged || windowed?.maddAssessment === 'cut_short') {
    return `/tajweed-test?rule=${RULE_FAMILY_TO_LAB_ID.madd.ruleId}`;
  }
  if (
    windowed?.ghunnahAssessment === 'needs_nasal' ||
    windowed?.ghunnahAssessment === 'excess_nasal' ||
    flags?.telemetry?.ghunnahAssessment === 'needs_nasal'
  ) {
    return `/tajweed-test?rule=${RULE_FAMILY_TO_LAB_ID.ghunnah.ruleId}`;
  }
  return `/tajweed-test?rule=${RULE_FAMILY_TO_LAB_ID.tafkheem.ruleId}`;
}

function describeTajweedFormerIssue(
  flags: TajweedFormerWordFlags | undefined,
  windowed: WindowedWordTelemetrySummary | undefined
): string | null {
  const reasons: string[] = [...(flags?.reasons ?? [])];
  if (flags?.qalqalahFlagged && reasons.length === 0) {
    reasons.push('Weak or missing Qalqalah burst');
  }
  if (flags?.maddFlagged && reasons.length === 0) {
    reasons.push('Madd elongation cut short');
  }
  const gh = windowed?.ghunnahAssessment ?? flags?.telemetry?.ghunnahAssessment;
  if (gh === 'needs_nasal') reasons.push('Missing 2-beat Ghunnah nasal hold');
  else if (gh === 'excess_nasal') reasons.push('Excess nasalization on clear letter');

  const tf = windowed?.tafkheemAssessment ?? flags?.telemetry?.tafkheemAssessment;
  if (tf === 'too_light') reasons.push('Flat Tafkheem (elevate tongue dorsum)');
  else if (tf === 'too_heavy') reasons.push('Over-darkened Tarqeeq articulation');

  const md = windowed?.maddAssessment ?? flags?.telemetry?.maddAssessment;
  if (md === 'cut_short') reasons.push('Madd cut short in word window');

  const hint = windowed?.makhrajHints[0] ?? flags?.telemetry?.makhrajHint;
  if (hint) reasons.push(hint);

  if (
    reasons.length === 0 &&
    ((windowed?.minConsonantClarityPct !== null &&
      windowed?.minConsonantClarityPct !== undefined &&
      windowed.minConsonantClarityPct < 65) ||
      flags?.wordFlagged)
  ) {
    reasons.push('Consonant transient or Makhraj clarity drop');
  }
  return reasons.length > 0 ? reasons[0] : null;
}

/**
 * Cross-references Tilawa V2 `position`/`checker` events with TajweedFormer V4
 * acoustic detectors:
 * - Both agree on mismatch -> high-confidence `lahn_jali` (`Expected X · Heard Y`)
 * - Tilawa passes word (`locked`) but TajweedFormer flags articulation -> `lahn_khafi`
 */
export function crossReferenceTilawaAndTajweedFormer(params: {
  expectedWords: string[];
  tilawaState?: TilawaSessionTrackingState;
  timedTelemetrySamples?: TimedFrameTelemetrySample[];
  tajweedFormerFlagsByWord?: Record<number, TajweedFormerWordFlags>;
}): CrossReferencedWordFinding[] {
  const { expectedWords, tilawaState, timedTelemetrySamples, tajweedFormerFlagsByWord } = params;
  if (!tilawaState && !tajweedFormerFlagsByWord) return [];

  const windowedByWord =
    tilawaState && timedTelemetrySamples
      ? aggregateWindowedTelemetryFromTilawaSpans(tilawaState.wordTimeSpansMs, timedTelemetrySamples)
      : {};

  const findings: CrossReferencedWordFinding[] = [];
  for (let wi = 0; wi < expectedWords.length; wi++) {
    const expectedWord = expectedWords[wi] ?? '';
    const confirmedMistake = tilawaState?.confirmedMistakes.find((m) => m.wordIndex0 === wi);
    const isUnlocked = tilawaState?.unlockedWordIndices.includes(wi) ?? false;
    const spanMs = tilawaState?.wordTimeSpansMs[wi];
    const tfFlags = tajweedFormerFlagsByWord?.[wi];
    const windowed = windowedByWord[wi];
    const tfReason = describeTajweedFormerIssue(tfFlags, windowed);
    const tajweedFormerFlagged = Boolean(tfReason);

    if (confirmedMistake) {
      const diff = confirmedMistake.letterDiff;
      const reason = diff
        ? `Expected ${diff.expectedChar} · Heard ${diff.spokenChar}`
        : `${confirmedMistake.errorClass.replace(/_/g, ' ')} (${expectedWord})`;
      findings.push({
        wordIndex: wi,
        expectedWord,
        severity: 'lahn_jali',
        tilawaStatus: 'mistake',
        tajweedFormerFlagged,
        highConfidence: tajweedFormerFlagged,
        reason,
        drillHref: `/tajweed-test?rule=${RULE_FAMILY_TO_LAB_ID.makhraj.ruleId}`,
        spanMs,
      });
    } else if (tajweedFormerFlagged && tfReason) {
      findings.push({
        wordIndex: wi,
        expectedWord,
        severity: 'lahn_khafi',
        tilawaStatus: isUnlocked ? 'locked' : 'untracked',
        tajweedFormerFlagged: true,
        highConfidence: isUnlocked,
        reason: `Lahn Khafi: ${tfReason}`,
        drillHref: resolveTajweedDrillHref(tfFlags, windowed),
        spanMs,
      });
    }
  }
  return findings;
}
