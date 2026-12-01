'use client';
import { useEffect, useCallback, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { usePrayerStore } from '@/store/prayerStore';
import { fetchPrayerTimesByCoords, fetchQiblaDirection, getNextPrayer, getCurrentCoordinates } from '@/lib/api/prayer';

export function usePrayerTimes() {
  const { settings, setPrayerTimes, setCoordinates, setLoading, setError, setNextPrayer, setCurrentPrayer } = usePrayerStore();
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  // Auto-detect location
  const detectLocation = useCallback(async () => {
    try {
      setLoading(true);
      const coords = await getCurrentCoordinates();
      setCoordinates(coords);
    } catch (err) {
      setError('Could not detect location. Please enter manually.');
    } finally {
      setLoading(false);
    }
  }, [setCoordinates, setError, setLoading]);

  // Fetch prayer times
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['prayerTimes', settings.coordinates, settings.calculationMethod, settings.school],
    queryFn: async () => {
      if (!settings.coordinates) throw new Error('No coordinates');
      return fetchPrayerTimesByCoords(settings.coordinates, settings.calculationMethod, settings.school);
    },
    enabled: !!settings.coordinates,
    staleTime: 1000 * 60 * 60, // 1 hour
    retry: 2,
  });

  useEffect(() => {
    if (data) {
      setPrayerTimes(data);
      updateNextPrayer(data.timings as unknown as Record<string, string>);
    }
  }, [data]);

  const updateNextPrayer = useCallback((timings: Record<string, string>) => {
    const next = getNextPrayer(timings);
    setNextPrayer(next);

    // Determine current active prayer
    const prayers = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
    const now = new Date();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    let current = 'Isha';
    for (let i = 0; i < prayers.length; i++) {
      const timeStr = timings[prayers[i]];
      if (!timeStr) continue;
      const [h, m] = timeStr.split(':').map(Number);
      const prayerMin = h * 60 + m;
      if (nowMinutes >= prayerMin) current = prayers[i];
    }
    setCurrentPrayer(current);
  }, [setNextPrayer, setCurrentPrayer]);

  // Countdown timer
  useEffect(() => {
    if (!data) return;
    intervalRef.current = setInterval(() => {
      updateNextPrayer(data.timings as unknown as Record<string, string>);
    }, 1000);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [data, updateNextPrayer]);

  // Auto-detect on first load
  useEffect(() => {
    if (!settings.coordinates) detectLocation();
  }, []);

  return { isLoading, error, refetch, detectLocation };
}

export function useQibla() {
  const { settings } = usePrayerStore();
  return useQuery({
    queryKey: ['qibla', settings.coordinates],
    queryFn: () => {
      if (!settings.coordinates) throw new Error('No coordinates');
      return fetchQiblaDirection(settings.coordinates);
    },
    enabled: !!settings.coordinates,
    staleTime: Infinity,
  });
}
