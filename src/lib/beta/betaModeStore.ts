import { create } from 'zustand';

export const BETA_MODE_STORAGE_KEY = 'qts_beta_mode_v1';

export interface BetaFeatureFlags {
  abPhraseLoop: boolean;
  hideMeaningRecall: boolean;
  experimentalTafsirControls: boolean;
}

export interface PersistedBetaState {
  unlocked: boolean;
  features: BetaFeatureFlags;
}

const DEFAULT_FEATURES: BetaFeatureFlags = {
  abPhraseLoop: true,
  hideMeaningRecall: true,
  experimentalTafsirControls: true,
};

export interface BetaPasscodeCheck {
  ok: boolean;
  reason?: string;
}

export function resolveConfiguredBetaPasscode(
  envPasscode: string | undefined = typeof process !== 'undefined'
    ? process.env.NEXT_PUBLIC_BETA_PASSCODE
    : undefined,
  nodeEnv: string | undefined = typeof process !== 'undefined'
    ? process.env.NODE_ENV
    : undefined
): string | null {
  const configured = (envPasscode ?? '').trim();
  if (configured.length > 0) return configured;
  if (nodeEnv !== 'production') {
    return 'itqan-beta';
  }
  return null;
}

export function verifyBetaPasscode(
  submitted: string,
  configuredPasscode: string | null = resolveConfiguredBetaPasscode()
): BetaPasscodeCheck {
  if (!configuredPasscode) {
    return {
      ok: false,
      reason: 'NEXT_PUBLIC_BETA_PASSCODE is not configured for production.',
    };
  }
  if (submitted.trim() === configuredPasscode) {
    return { ok: true };
  }
  return { ok: false, reason: 'Incorrect Beta passcode.' };
}

export function loadPersistedBetaState(): PersistedBetaState {
  if (typeof window === 'undefined') {
    return { unlocked: false, features: { ...DEFAULT_FEATURES } };
  }
  try {
    const raw = window.localStorage.getItem(BETA_MODE_STORAGE_KEY);
    if (!raw) return { unlocked: false, features: { ...DEFAULT_FEATURES } };
    const parsed = JSON.parse(raw) as Partial<PersistedBetaState>;
    return {
      unlocked: Boolean(parsed.unlocked),
      features: { ...DEFAULT_FEATURES, ...(parsed.features ?? {}) },
    };
  } catch {
    return { unlocked: false, features: { ...DEFAULT_FEATURES } };
  }
}

function savePersistedBetaState(state: PersistedBetaState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(BETA_MODE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export interface BetaModeStore extends PersistedBetaState {
  hydrateFromStorage: () => void;
  unlockBeta: (passcode: string) => BetaPasscodeCheck;
  lockBeta: () => void;
  toggleBetaFeature: (key: keyof BetaFeatureFlags) => void;
}

export const useBetaModeStore = create<BetaModeStore>((set) => ({
  unlocked: false,
  features: { ...DEFAULT_FEATURES },

  hydrateFromStorage: () => {
    const loaded = loadPersistedBetaState();
    set(loaded);
  },

  unlockBeta: (passcode) => {
    const check = verifyBetaPasscode(passcode);
    if (!check.ok) return check;
    set((s) => {
      const next: PersistedBetaState = { unlocked: true, features: s.features };
      savePersistedBetaState(next);
      return next;
    });
    return { ok: true };
  },

  lockBeta: () =>
    set((s) => {
      const next: PersistedBetaState = { unlocked: false, features: s.features };
      savePersistedBetaState(next);
      return next;
    }),

  toggleBetaFeature: (key) =>
    set((s) => {
      const nextFeatures: BetaFeatureFlags = {
        ...s.features,
        [key]: !s.features[key],
      };
      savePersistedBetaState({ unlocked: s.unlocked, features: nextFeatures });
      return { features: nextFeatures };
    }),
}));
