export type CrossRefEngineId =
  | 'tilawaAligner'
  | 'tajweedFormer'
  | 'cloudWhisper'
  | 'phonemeG2P';

export interface EngineToggleMap {
  tilawaAligner: boolean;
  tajweedFormer: boolean;
  cloudWhisper: boolean;
  phonemeG2P: boolean;
}

export interface EngineWordPrediction {
  engine: CrossRefEngineId;
  wordIndex0: number;
  expectedWord?: string;
  observedWord?: string;
  tajweedRule?: string | null;
  passed: boolean;
  confidence: number;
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

const ENGINE_DISPLAY_NAME: Record<CrossRefEngineId, string> = {
  tilawaAligner: 'Tilawa Aligner',
  tajweedFormer: 'TajweedFormer V4',
  cloudWhisper: 'Cloud Whisper',
  phonemeG2P: 'Phoneme G2P',
};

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
  const filtered = predictions.filter((p) => enabledToggles[p.engine]);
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
