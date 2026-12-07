'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { checkServerHealth } from '@/lib/api/serverComputeClient';
import { setTilawaEnabled } from '@/lib/audio/tilawaEngine';
import { useEngineSettingsStore } from '@/lib/stores/engineSettingsStore';

export const ENGINE_TOGGLES_STORAGE_KEY = 'qts_engine_toggles';

export interface EngineToggles {
  tilawaAligner: boolean;
  tajweedFormer: boolean;
  dspAcoustics: boolean;
  cloudWhisper: boolean;
  phonemeG2P: boolean;
  wav2vec2Ctc: boolean;
}

export type EngineToggleKey = keyof EngineToggles;

export const DEFAULT_ENGINE_TOGGLES: EngineToggles = {
  tilawaAligner: true,
  tajweedFormer: true,
  dspAcoustics: true,
  cloudWhisper: false,
  phonemeG2P: false,
  wav2vec2Ctc: false,
};

interface EngineConfigContextValue {
  toggles: EngineToggles;
  serverReachable: boolean;
  setEngineToggle: (key: EngineToggleKey, value: boolean) => void;
  toggleEngine: (key: EngineToggleKey) => void;
  resetEngineToggles: () => void;
}

const EngineConfigContext = createContext<EngineConfigContextValue | null>(null);

export function EngineConfigProvider({ children }: { children: React.ReactNode }) {
  const [toggles, setToggles] = useState<EngineToggles>(DEFAULT_ENGINE_TOGGLES);
  const [serverReachable, setServerReachable] = useState(false);

  useEffect(() => {
    let hasStoredCloud = false;
    let hasStoredG2P = false;

    try {
      const raw = window.localStorage.getItem(ENGINE_TOGGLES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<EngineToggles>;
        hasStoredCloud = typeof parsed.cloudWhisper === 'boolean';
        hasStoredG2P = typeof parsed.phonemeG2P === 'boolean';
        setToggles((prev) => ({
          ...prev,
          ...(typeof parsed.tilawaAligner === 'boolean'
            ? { tilawaAligner: parsed.tilawaAligner }
            : {}),
          ...(typeof parsed.tajweedFormer === 'boolean'
            ? { tajweedFormer: parsed.tajweedFormer }
            : {}),
          ...(typeof parsed.dspAcoustics === 'boolean'
            ? { dspAcoustics: parsed.dspAcoustics }
            : {}),
          ...(typeof parsed.wav2vec2Ctc === 'boolean'
            ? { wav2vec2Ctc: parsed.wav2vec2Ctc }
            : {}),
          ...(hasStoredCloud ? { cloudWhisper: parsed.cloudWhisper } : {}),
          ...(hasStoredG2P ? { phonemeG2P: parsed.phonemeG2P } : {}),
        }));
      }
    } catch {
      // ignore storage errors
    }

    let active = true;
    checkServerHealth()
      .then((health) => {
        if (!active) return;
        const reachable = Boolean(health);
        setServerReachable(reachable);
        if (reachable && (!hasStoredCloud || !hasStoredG2P)) {
          setToggles((prev) => {
            const next: EngineToggles = {
              ...prev,
              cloudWhisper: hasStoredCloud ? prev.cloudWhisper : true,
              phonemeG2P: hasStoredG2P ? prev.phonemeG2P : true,
            };
            try {
              window.localStorage.setItem(ENGINE_TOGGLES_STORAGE_KEY, JSON.stringify(next));
            } catch {
              // ignore
            }
            return next;
          });
        }
      })
      .catch(() => {
        if (active) setServerReachable(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const persistAndSync = useCallback((next: EngineToggles) => {
    try {
      window.localStorage.setItem(ENGINE_TOGGLES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    setTilawaEnabled(next.tilawaAligner);
    useEngineSettingsStore.getState().setEngineSetting('tajweedDspEnabled', next.tajweedFormer);
  }, []);

  const setEngineToggle = useCallback(
    (key: EngineToggleKey, value: boolean) => {
      setToggles((prev) => {
        const next = { ...prev, [key]: value };
        persistAndSync(next);
        return next;
      });
    },
    [persistAndSync]
  );

  const toggleEngine = useCallback(
    (key: EngineToggleKey) => {
      setToggles((prev) => {
        const next = { ...prev, [key]: !prev[key] };
        persistAndSync(next);
        return next;
      });
    },
    [persistAndSync]
  );

  const resetEngineToggles = useCallback(() => {
    const next: EngineToggles = {
      tilawaAligner: true,
      tajweedFormer: true,
      dspAcoustics: true,
      cloudWhisper: serverReachable,
      phonemeG2P: serverReachable,
      wav2vec2Ctc: false,
    };
    setToggles(next);
    persistAndSync(next);
  }, [persistAndSync, serverReachable]);

  const value = useMemo(
    () => ({
      toggles,
      serverReachable,
      setEngineToggle,
      toggleEngine,
      resetEngineToggles,
    }),
    [toggles, serverReachable, setEngineToggle, toggleEngine, resetEngineToggles]
  );

  return <EngineConfigContext.Provider value={value}>{children}</EngineConfigContext.Provider>;
}

export function useEngineConfig(): EngineConfigContextValue {
  const ctx = useContext(EngineConfigContext);
  if (!ctx) {
    throw new Error('useEngineConfig must be used inside EngineConfigProvider');
  }
  return ctx;
}
