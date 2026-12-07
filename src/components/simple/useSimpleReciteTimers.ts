import { useCallback, useEffect, useRef } from 'react';

export type ReciteTimerKey = 'spotCue' | 'peek' | 'autoAdvance';

export interface ReciteTimerRegistry {
  schedule: (key: ReciteTimerKey, callback: () => void, delayMs: number) => void;
  clear: (key: ReciteTimerKey) => void;
  clearAll: () => void;
  isActive: (key: ReciteTimerKey) => boolean;
  activeCount: () => number;
}

/**
 * Pure, deterministic timer registry for SimpleReciteView cue, peek, and auto-advance timers.
 * Ensures re-triggering a timer cancels any pending handle for the same key and clearAll() leaks zero timers.
 */
export function createReciteTimerRegistry(): ReciteTimerRegistry {
  const handles = new Map<ReciteTimerKey, ReturnType<typeof setTimeout>>();

  const clear = (key: ReciteTimerKey) => {
    const existing = handles.get(key);
    if (existing !== undefined) {
      clearTimeout(existing);
      handles.delete(key);
    }
  };

  const schedule = (key: ReciteTimerKey, callback: () => void, delayMs: number) => {
    clear(key);
    const handle = setTimeout(() => {
      handles.delete(key);
      callback();
    }, delayMs);
    handles.set(key, handle);
  };

  const clearAll = () => {
    for (const handle of handles.values()) {
      clearTimeout(handle);
    }
    handles.clear();
  };

  return {
    schedule,
    clear,
    clearAll,
    isActive: (key) => handles.has(key),
    activeCount: () => handles.size,
  };
}

export function useSimpleReciteTimers() {
  const registryRef = useRef<ReciteTimerRegistry | null>(null);
  if (registryRef.current === null) {
    registryRef.current = createReciteTimerRegistry();
  }

  useEffect(() => {
    const registry = registryRef.current;
    return () => {
      registry?.clearAll();
    };
  }, []);

  const scheduleSpotCue = useCallback((callback: () => void, delayMs = 2000) => {
    registryRef.current?.schedule('spotCue', callback, delayMs);
  }, []);

  const clearSpotCue = useCallback(() => {
    registryRef.current?.clear('spotCue');
  }, []);

  const schedulePeekClear = useCallback((callback: () => void, delayMs = 1400) => {
    registryRef.current?.schedule('peek', callback, delayMs);
  }, []);

  const clearPeek = useCallback(() => {
    registryRef.current?.clear('peek');
  }, []);

  const scheduleAutoAdvance = useCallback((callback: () => void, delayMs = 1200) => {
    registryRef.current?.schedule('autoAdvance', callback, delayMs);
  }, []);

  const clearAutoAdvance = useCallback(() => {
    registryRef.current?.clear('autoAdvance');
  }, []);

  const isAutoAdvanceScheduled = useCallback(() => {
    return registryRef.current?.isActive('autoAdvance') ?? false;
  }, []);

  const clearAllTimers = useCallback(() => {
    registryRef.current?.clearAll();
  }, []);

  return {
    scheduleSpotCue,
    clearSpotCue,
    schedulePeekClear,
    clearPeek,
    scheduleAutoAdvance,
    clearAutoAdvance,
    isAutoAdvanceScheduled,
    clearAllTimers,
  };
}
