'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  resolveInitialUiMode,
  UI_MODE_STORAGE_KEY,
  type UiMode,
} from '@/lib/ui/uiMode';

interface UiModeContextValue {
  uiMode: UiMode;
  setUiMode: (mode: UiMode) => void;
  toggleUiMode: () => void;
}

const UiModeContext = createContext<UiModeContextValue>({
  uiMode: 'simple',
  setUiMode: () => {},
  toggleUiMode: () => {},
});

export function UiModeProvider({ children }: { children: React.ReactNode }) {
  const [uiMode, setUiModeState] = useState<UiMode>('simple');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const urlMode = params.get('mode');
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem(UI_MODE_STORAGE_KEY);
    } catch {
      stored = null;
    }
    const resolved = resolveInitialUiMode(urlMode, stored);
    setUiModeState(resolved);
    if (urlMode === 'simple' || urlMode === 'studio') {
      try {
        window.localStorage.setItem(UI_MODE_STORAGE_KEY, resolved);
      } catch {
        // ignore
      }
    }
  }, []);

  const setUiMode = useCallback((next: UiMode) => {
    setUiModeState(next);
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(UI_MODE_STORAGE_KEY, next);
      }
    } catch {
      // ignore
    }
  }, []);

  const toggleUiMode = useCallback(() => {
    setUiModeState((prev) => {
      const next: UiMode = prev === 'simple' ? 'studio' : 'simple';
      try {
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(UI_MODE_STORAGE_KEY, next);
        }
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  return (
    <UiModeContext.Provider value={{ uiMode, setUiMode, toggleUiMode }}>
      {children}
    </UiModeContext.Provider>
  );
}

export function useUiMode(): UiModeContextValue {
  return useContext(UiModeContext);
}
