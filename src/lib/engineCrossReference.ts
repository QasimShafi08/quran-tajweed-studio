export type CrossRefEngineId =
  | 'tilawaAligner'
  | 'tajweedFormer'
  | 'dspAcoustics'
  | 'cloudWhisper'
  | 'phonemeG2P'
  | 'wav2vec2Ctc';

export interface EngineToggleMap {
  tilawaAligner: boolean;
  tajweedFormer: boolean;
  dspAcoustics?: boolean;
  cloudWhisper: boolean;
  phonemeG2P: boolean;
  wav2vec2Ctc?: boolean;
}

export interface EngineWordPrediction {
  engine: CrossRefEngineId;
  wordIndex0: number;
  expectedWord?: string;
  observedWord?: string;
  expectedPhonemes?: string;
  tajweedRule?: string | null;
  passed: boolean;
  confidence: number;
  latencyMs?: number;
  durationMs?: number;
  f2DropHz?: number;
  nasalRatio?: number;
}

export interface CrossRefDisagreement {
  wordIndex0: number;
  expectedWord?: string;
  reason: string;
  engines: Array<{
    engine: CrossRefEngineId;
    passed: boolean;
    tajweedRule?: string | null;
    observedWord?: string;
    confidence: number;
  }>;
}

export interface CrossReferenceResult {
  consensusScore: number;
  activeEnginesCount: number;
  agreedWordsCount: number;
  evaluatedWordsCount: number;
  disagreements: CrossRefDisagreement[];
  summaryLabel: string;
}

export interface NeuralNodeSummary {
  engine: CrossRefEngineId;
  label: string;
  enabled: boolean;
  latencyMs: number;
  confidencePct: number;
  fusionWeight: number;
}

export interface NeuralWordPrintoutRow {
  wordIndex0: number;
  expectedWord: string;
  expectedPhonemes: string;
  status: 'AGREE' | 'CONFLICT' | 'SINGLE';
  durationMs: number | null;
  f2DropHz: number | null;
  nasalRatio: number | null;
  predictions: Partial<Record<CrossRefEngineId, { passed: boolean; label: string; confidence: number }>>;
}

export interface NeuralPrintoutTrace {
  consensus: CrossReferenceResult;
  nodes: NeuralNodeSummary[];
  rows: NeuralWordPrintoutRow[];
  engineLatencyMs: Partial<Record<CrossRefEngineId, number>>;
  totalWallClockMs: number;
}

export const ENGINE_DISPLAY_NAME: Record<CrossRefEngineId, string> = {
  tilawaAligner: 'Tilawa Aligner',
  tajweedFormer: 'TajweedFormer V4',
  dspAcoustics: 'DSP Acoustics',
  cloudWhisper: 'Cloud Whisper',
  phonemeG2P: 'Phoneme G2P',
  wav2vec2Ctc: 'Wav2Vec2 CTC',
};

const ENGINE_FUSION_WEIGHT: Record<CrossRefEngineId, number> = {
  tilawaAligner: 0.22,
  tajweedFormer: 0.24,
  dspAcoustics: 0.16,
  cloudWhisper: 0.16,
  phonemeG2P: 0.14,
  wav2vec2Ctc: 0.08,
};

function isEngineEnabled(toggles: EngineToggleMap, engine: CrossRefEngineId): boolean {
  if (engine === 'dspAcoustics') return toggles.dspAcoustics ?? false;
  if (engine === 'wav2vec2Ctc') return toggles.wav2vec2Ctc ?? false;
  return Boolean(toggles[engine]);
}

function normalizeRule(rule?: string | null): string {
  return (rule ?? '').trim().toLowerCase();
}

/**
 * Cross-references predictions from enabled AI engines per word to compute
 * an overall consensusScore (0-100%) and flag any engine disagreements.
 */
export function crossReferenceEnginePredictions(
  predictions: EngineWordPrediction[],
  enabledToggles: EngineToggleMap
): CrossReferenceResult {
  const filtered = predictions.filter((p) => isEngineEnabled(enabledToggles, p.engine));
  const activeEngines = new Set(filtered.map((p) => p.engine));

  if (filtered.length === 0) {
    return {
      consensusScore: 0,
      activeEnginesCount: 0,
      agreedWordsCount: 0,
      evaluatedWordsCount: 0,
      disagreements: [],
      summaryLabel: 'Awaiting Engine Predictions',
    };
  }

  const byWord = new Map<number, EngineWordPrediction[]>();
  for (const pred of filtered) {
    const list = byWord.get(pred.wordIndex0);
    if (list) {
      list.push(pred);
    } else {
      byWord.set(pred.wordIndex0, [pred]);
    }
  }

  let multiEngineWords = 0;
  let agreedWordsCount = 0;
  const disagreements: CrossRefDisagreement[] = [];

  for (const [wordIndex0, group] of Array.from(byWord.entries()).sort((a, b) => a[0] - b[0])) {
    if (group.length < 2) {
      continue;
    }

    multiEngineWords += 1;
    const passStates = new Set(group.map((g) => g.passed));
    const nonEmptyRules = new Set(
      group.map((g) => normalizeRule(g.tajweedRule)).filter((r) => r.length > 0 && r !== 'clean')
    );

    const hasPassDisagreement = passStates.size > 1;
    const hasRuleDisagreement = nonEmptyRules.size > 1;

    if (!hasPassDisagreement && !hasRuleDisagreement) {
      agreedWordsCount += 1;
      continue;
    }

    const engineNames = group.map((g) => ENGINE_DISPLAY_NAME[g.engine]).join(' vs. ');
    const reason = hasPassDisagreement
      ? `${engineNames}: pass/slip disagreement`
      : `${engineNames}: rule mismatch (${Array.from(nonEmptyRules).join(' vs. ')})`;

    disagreements.push({
      wordIndex0,
      expectedWord: group.find((g) => g.expectedWord)?.expectedWord,
      reason,
      engines: group.map((g) => ({
        engine: g.engine,
        passed: g.passed,
        tajweedRule: g.tajweedRule,
        observedWord: g.observedWord,
        confidence: g.confidence,
      })),
    });
  }

  const evaluatedWordsCount = byWord.size;

  if (multiEngineWords === 0) {
    const avgConf =
      filtered.reduce((acc, p) => acc + Math.max(0, Math.min(1, p.confidence)), 0) /
      filtered.length;
    const score = Math.round(avgConf * 100);
    return {
      consensusScore: score,
      activeEnginesCount: activeEngines.size,
      agreedWordsCount: evaluatedWordsCount,
      evaluatedWordsCount,
      disagreements: [],
      summaryLabel: `Single-Engine Mode (${score}% conf.)`,
    };
  }

  const consensusScore = Math.max(
    0,
    Math.min(100, Math.round((agreedWordsCount / multiEngineWords) * 100))
  );

  return {
    consensusScore,
    activeEnginesCount: activeEngines.size,
    agreedWordsCount,
    evaluatedWordsCount,
    disagreements,
    summaryLabel: `${consensusScore}% Cross-Engine Consensus`,
  };
}

const ALL_ENGINES: CrossRefEngineId[] = [
  'tilawaAligner',
  'tajweedFormer',
  'dspAcoustics',
  'cloudWhisper',
  'phonemeG2P',
  'wav2vec2Ctc',
];

export function buildNeuralPrintoutTrace(
  predictions: EngineWordPrediction[],
  enabledToggles: EngineToggleMap,
  options?: { totalWallClockMs?: number }
): NeuralPrintoutTrace {
  const consensus = crossReferenceEnginePredictions(predictions, enabledToggles);
  const conflictWords = new Set(consensus.disagreements.map((d) => d.wordIndex0));

  const enabledList = ALL_ENGINES.filter((e) => isEngineEnabled(enabledToggles, e));
  const rawWeightSum =
    enabledList.reduce((acc, e) => acc + ENGINE_FUSION_WEIGHT[e], 0) || 1;

  const nodes: NeuralNodeSummary[] = ALL_ENGINES.map((engine) => {
    const enabled = isEngineEnabled(enabledToggles, engine);
    const enginePreds = predictions.filter((p) => p.engine === engine);
    const avgLatency =
      enginePreds.length > 0
        ? Math.round(enginePreds.reduce((a, p) => a + (p.latencyMs ?? 12), 0) / enginePreds.length)
        : 0;
    const avgConf =
      enginePreds.length > 0
        ? Math.round(
            (enginePreds.reduce((a, p) => a + p.confidence, 0) / enginePreds.length) * 100
          )
        : 0;

    return {
      engine,
      label: ENGINE_DISPLAY_NAME[engine],
      enabled,
      latencyMs: avgLatency,
      confidencePct: avgConf,
      fusionWeight: enabled ? Number((ENGINE_FUSION_WEIGHT[engine] / rawWeightSum).toFixed(2)) : 0,
    };
  });

  const byWord = new Map<number, EngineWordPrediction[]>();
  for (const pred of predictions) {
    if (!isEngineEnabled(enabledToggles, pred.engine)) continue;
    const arr = byWord.get(pred.wordIndex0);
    if (arr) arr.push(pred);
    else byWord.set(pred.wordIndex0, [pred]);
  }

  const rows: NeuralWordPrintoutRow[] = Array.from(byWord.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([wordIndex0, group]) => {
      const dspPred = group.find((g) => g.engine === 'dspAcoustics');
      const predsMap: NeuralWordPrintoutRow['predictions'] = {};
      for (const g of group) {
        predsMap[g.engine] = {
          passed: g.passed,
          label: g.tajweedRule || (g.passed ? 'clean' : 'slip'),
          confidence: Math.round(g.confidence * 100),
        };
      }
      return {
        wordIndex0,
        expectedWord: group.find((g) => g.expectedWord)?.expectedWord ?? `Word ${wordIndex0 + 1}`,
        expectedPhonemes: group.find((g) => g.expectedPhonemes)?.expectedPhonemes ?? '—',
        status:
          group.length < 2
            ? 'SINGLE'
            : conflictWords.has(wordIndex0)
              ? 'CONFLICT'
              : 'AGREE',
        durationMs: dspPred?.durationMs ?? null,
        f2DropHz: dspPred?.f2DropHz ?? null,
        nasalRatio: dspPred?.nasalRatio ?? null,
        predictions: predsMap,
      };
    });

  const engineLatencyMs: Partial<Record<CrossRefEngineId, number>> = {};
  let maxActiveLatencyMs = 0;
  for (const n of nodes) {
    if (n.enabled) {
      engineLatencyMs[n.engine] = n.latencyMs;
      if (n.latencyMs > maxActiveLatencyMs) maxActiveLatencyMs = n.latencyMs;
    }
  }
  const totalWallClockMs =
    typeof options?.totalWallClockMs === 'number'
      ? Math.max(0, Math.round(options.totalWallClockMs))
      : maxActiveLatencyMs;

  return { consensus, nodes, rows, engineLatencyMs, totalWallClockMs };
}
