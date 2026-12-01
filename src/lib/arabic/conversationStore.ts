/**
 * Conversational Arabic Speaking Studio Persistence & Acoustic Clarity Helper (/conversation)
 * Syncs scenario progress, spoken attempts, and saved phrases with the FSRS deck.
 */

import { CONVERSATION_SCENARIOS } from '../../data/conversationScenarios';
import {
  applyFsrsReviewToDeck,
  type FsrsCard,
  type FsrsDeckState,
} from './fsrsEngine';

export const CONVERSATION_STORAGE_KEY = 'quranlab_conversation_progress_v1';
export const CONVERSATION_UPDATED_EVENT = 'quranlab:conversation-updated';

export interface ConversationProgressState {
  version: 1;
  completedScenarioIds: string[];
  practicedTurnsByScenario: Record<string, string[]>;
  spokenAttemptsCount: number;
  savedPhraseIds: string[];
  lastScenarioId: string | null;
  updatedAtMs: number;
}

export interface ConversationalFluencySummary {
  completedScenarios: number;
  totalScenarios: number;
  completedTurns: number;
  totalTurns: number;
  spokenAttemptsCount: number;
  savedPhrasesCount: number;
  fluencyPercent: number;
}

export interface SpokenClarityResult {
  clarityScore: number;
  voicedRatio: number;
  meetsThreshold: boolean;
  feedback: string;
}

export function buildEmptyConversationProgress(
  nowMs: number = Date.now(),
): ConversationProgressState {
  return {
    version: 1,
    completedScenarioIds: [],
    practicedTurnsByScenario: {},
    spokenAttemptsCount: 0,
    savedPhraseIds: [],
    lastScenarioId: null,
    updatedAtMs: nowMs,
  };
}

export function recordConversationTurnPractice(
  state: ConversationProgressState,
  scenarioId: string,
  turnId: string,
  options: {
    completedScenario?: boolean;
    spokeOutLoud?: boolean;
    nowMs?: number;
  } = {},
): ConversationProgressState {
  const nowMs = options.nowMs ?? Date.now();
  const prevTurns = state.practicedTurnsByScenario[scenarioId] ?? [];
  const nextTurns = prevTurns.includes(turnId) ? prevTurns : [...prevTurns, turnId];

  const completedScenarios =
    options.completedScenario && !state.completedScenarioIds.includes(scenarioId)
      ? [...state.completedScenarioIds, scenarioId]
      : state.completedScenarioIds;

  return {
    ...state,
    completedScenarioIds: completedScenarios,
    practicedTurnsByScenario: {
      ...state.practicedTurnsByScenario,
      [scenarioId]: nextTurns,
    },
    spokenAttemptsCount: state.spokenAttemptsCount + (options.spokeOutLoud ? 1 : 0),
    lastScenarioId: scenarioId,
    updatedAtMs: nowMs,
  };
}

export function getConversationalFluencySummary(
  state: ConversationProgressState,
): ConversationalFluencySummary {
  const totalScenarios = CONVERSATION_SCENARIOS.length;
  const totalTurns = CONVERSATION_SCENARIOS.reduce(
    (sum, s) => sum + Object.keys(s.turns).length,
    0,
  );

  let completedTurns = 0;
  for (const scenario of CONVERSATION_SCENARIOS) {
    const validTurnIds = new Set(Object.keys(scenario.turns));
    const practiced = state.practicedTurnsByScenario[scenario.id] ?? [];
    completedTurns += practiced.filter((id) => validTurnIds.has(id)).length;
  }

  const fluencyPercent = totalTurns > 0 ? Math.round((completedTurns / totalTurns) * 100) : 0;

  return {
    completedScenarios: state.completedScenarioIds.length,
    totalScenarios,
    completedTurns,
    totalTurns,
    spokenAttemptsCount: state.spokenAttemptsCount,
    savedPhrasesCount: state.savedPhraseIds.length,
    fluencyPercent,
  };
}

/**
 * Pure Web Audio amplitude-envelope and duration evaluator for spoken Arabic takes.
 * Checks voiced continuity and utterance length relative to target Arabic word count.
 */
export function scoreSpokenArabicTake(params: {
  durationSeconds: number;
  waveformAmplitudes: number[];
  expectedArabicPhrase: string;
}): SpokenClarityResult {
  const { durationSeconds, waveformAmplitudes, expectedArabicPhrase } = params;
  const wordCount = Math.max(
    1,
    expectedArabicPhrase.trim().split(/\s+/).filter(Boolean).length,
  );

  const expectedMinSeconds = Math.max(0.9, wordCount * 0.35);
  const samples = waveformAmplitudes.length > 0 ? waveformAmplitudes : [0];
  const voicedCount = samples.filter((v) => v >= 0.045).length;
  const voicedRatio = Math.min(1, voicedCount / samples.length);

  if (durationSeconds < 0.5 || voicedCount === 0) {
    return {
      clarityScore: 22,
      voicedRatio,
      meetsThreshold: false,
      feedback: 'Hold the mic button while reciting the full Arabic sentence clearly.',
    };
  }

  const durationRatio = Math.min(1, durationSeconds / expectedMinSeconds);
  const stabilityBonus = voicedRatio >= 0.3 ? 1 : voicedRatio / 0.3;
  const rawScore = Math.round(
    durationRatio * 55 + Math.min(1, voicedRatio / 0.45) * 35 + stabilityBonus * 10,
  );
  const clarityScore = Math.max(30, Math.min(98, rawScore));
  const meetsThreshold = clarityScore >= 65;

  let feedback = 'Clear vocal projection and balanced Arabic phrase pacing.';
  if (!meetsThreshold) {
    feedback =
      voicedRatio < 0.25
        ? 'Low mic energy detected — speak closer to the microphone and articulate every syllable.'
        : 'Pacing was slightly brief for all words in this turn; repeat once more cleanly.';
  }

  return {
    clarityScore,
    voicedRatio,
    meetsThreshold,
    feedback,
  };
}

/**
 * Saves or reviews a conversational word/phrase directly inside the persistent FSRS deck.
 */
export function saveConversationPhraseToFsrs(
  deck: FsrsDeckState,
  params: {
    cardId: string;
    arabic: string;
    meaning: string;
    rootSpaced?: string;
    exampleArabic?: string;
    exampleTranslation?: string;
  },
  nowMs: number = Date.now(),
): { updatedDeck: FsrsDeckState; savedCardId: string; wasNewlyAdded: boolean } {
  const cleanId = params.cardId.trim();
  const existing = deck.cards[cleanId];

  if (existing) {
    const nextDeck = applyFsrsReviewToDeck(deck, cleanId, 'good', nowMs);
    return {
      updatedDeck: nextDeck,
      savedCardId: cleanId,
      wasNewlyAdded: false,
    };
  }

  const twoDaysMs = 2 * 24 * 60 * 60 * 1000;
  const customCard: FsrsCard = {
    id: cleanId,
    compactRoot: cleanId,
    tier: 2,
    tierLabel: 'Tier 2: High-Frequency Core',
    arabic: params.arabic,
    rootSpaced: params.rootSpaced ?? 'ح و ر',
    meaning: params.meaning,
    frequency: 1,
    posCategory: 'noun',
    verbForms: ['Conversational Fusha'],
    exampleArabic: params.exampleArabic ?? params.arabic,
    exampleTranslation: params.exampleTranslation ?? params.meaning,
    surah: 1,
    ayah: 1,
    stability: 2.0,
    difficulty: 4.5,
    reps: 1,
    lapses: 0,
    lastReview: nowMs,
    dueAt: nowMs + twoDaysMs,
    intervalDays: 2,
    state: 'learning',
  };

  return {
    updatedDeck: {
      ...deck,
      updatedAt: nowMs,
      cards: {
        ...deck.cards,
        [cleanId]: customCard,
      },
    },
    savedCardId: cleanId,
    wasNewlyAdded: true,
  };
}

export function loadConversationProgress(): ConversationProgressState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return buildEmptyConversationProgress();
  }
  try {
    const raw = window.localStorage.getItem(CONVERSATION_STORAGE_KEY);
    if (!raw) return buildEmptyConversationProgress();
    const parsed = JSON.parse(raw) as ConversationProgressState;
    if (!parsed || parsed.version !== 1 || typeof parsed.practicedTurnsByScenario !== 'object') {
      return buildEmptyConversationProgress();
    }
    return {
      version: 1,
      completedScenarioIds: Array.isArray(parsed.completedScenarioIds)
        ? parsed.completedScenarioIds
        : [],
      practicedTurnsByScenario: parsed.practicedTurnsByScenario ?? {},
      spokenAttemptsCount:
        typeof parsed.spokenAttemptsCount === 'number' ? parsed.spokenAttemptsCount : 0,
      savedPhraseIds: Array.isArray(parsed.savedPhraseIds) ? parsed.savedPhraseIds : [],
      lastScenarioId: parsed.lastScenarioId ?? null,
      updatedAtMs: typeof parsed.updatedAtMs === 'number' ? parsed.updatedAtMs : Date.now(),
    };
  } catch {
    return buildEmptyConversationProgress();
  }
}

export function saveConversationProgress(state: ConversationProgressState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(CONVERSATION_STORAGE_KEY, JSON.stringify(state));
    window.dispatchEvent(new CustomEvent(CONVERSATION_UPDATED_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}
