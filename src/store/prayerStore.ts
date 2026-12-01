'use client';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { PrayerTimesResponse, PrayerSettings, Coordinates, CalculationMethodId } from '@/types/prayer';

interface PrayerState {
  prayerTimes: PrayerTimesResponse | null;
  settings: PrayerSettings;
  isLoading: boolean;
  error: string | null;
  currentPrayer: string | null;
  nextPrayer: { name: string; time: string; countdown: number } | null;
  hijriDate: string | null;

  setPrayerTimes: (data: PrayerTimesResponse) => void;
  updateSettings: (settings: Partial<PrayerSettings>) => void;
  setCoordinates: (coords: Coordinates) => void;
  setCalculationMethod: (method: CalculationMethodId) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setCurrentPrayer: (prayer: string | null) => void;
  setNextPrayer: (data: { name: string; time: string; countdown: number } | null) => void;
  setHijriDate: (date: string | null) => void;
}

export const usePrayerStore = create<PrayerState>()(
  persist(
    (set) => ({
      prayerTimes: null,
      settings: {
        calculationMethod: 2,
        school: 0,
        coordinates: null,
        notifications: [],
        selectedAdhan: 'makkah',
        use24Hour: false,
      },
      isLoading: false,
      error: null,
      currentPrayer: null,
      nextPrayer: null,
      hijriDate: null,

      setPrayerTimes: (data) => set({ prayerTimes: data }),
      updateSettings: (settings) => set((s) => ({ settings: { ...s.settings, ...settings } })),
      setCoordinates: (coords) => set((s) => ({ settings: { ...s.settings, coordinates: coords } })),
      setCalculationMethod: (method) => set((s) => ({ settings: { ...s.settings, calculationMethod: method } })),
      setLoading: (loading) => set({ isLoading: loading }),
      setError: (error) => set({ error }),
      setCurrentPrayer: (prayer) => set({ currentPrayer: prayer }),
      setNextPrayer: (data) => set({ nextPrayer: data }),
      setHijriDate: (date) => set({ hijriDate: date }),
    }),
    {
      name: 'prayer-store',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ settings: state.settings }),
    }
  )
);
