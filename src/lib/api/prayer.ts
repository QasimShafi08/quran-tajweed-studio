// ============================================================
// lib/api/prayer.ts — Aladhan API client
// ============================================================

import axios from 'axios';
import type { PrayerTimesResponse, QiblaData, Coordinates, CalculationMethodId } from '@/types/prayer';

const BASE_URL = 'https://api.aladhan.com/v1';

const aladhanApi = axios.create({
  baseURL: BASE_URL,
  timeout: 10000,
});

// ─── Prayer Times by Coordinates ──────────────────────────
export async function fetchPrayerTimesByCoords(
  coords: Coordinates,
  method: CalculationMethodId = 2,
  school: 0 | 1 = 0,
  date?: Date
): Promise<PrayerTimesResponse> {
  const targetDate = date || new Date();
  const dateStr = `${targetDate.getDate()}-${targetDate.getMonth() + 1}-${targetDate.getFullYear()}`;
  const { data } = await aladhanApi.get('/timings/' + dateStr, {
    params: {
      latitude: coords.latitude,
      longitude: coords.longitude,
      method,
      school,
    },
  });
  return data.data;
}

// ─── Prayer Times by City ──────────────────────────────────
export async function fetchPrayerTimesByCity(
  city: string,
  country: string,
  method: CalculationMethodId = 2,
  school: 0 | 1 = 0,
  date?: Date
): Promise<PrayerTimesResponse> {
  const targetDate = date || new Date();
  const dateStr = `${targetDate.getDate()}-${targetDate.getMonth() + 1}-${targetDate.getFullYear()}`;
  const { data } = await aladhanApi.get('/timingsByCity/' + dateStr, {
    params: { city, country, method, school },
  });
  return data.data;
}

// ─── Monthly Prayer Times ──────────────────────────────────
export async function fetchMonthlyPrayerTimes(
  coords: Coordinates,
  year: number,
  month: number,
  method: CalculationMethodId = 2
): Promise<PrayerTimesResponse[]> {
  const { data } = await aladhanApi.get(`/calendar/${year}/${month}`, {
    params: { latitude: coords.latitude, longitude: coords.longitude, method },
  });
  return data.data;
}

// ─── Qibla Direction ──────────────────────────────────────
export async function fetchQiblaDirection(coords: Coordinates): Promise<QiblaData> {
  const { data } = await aladhanApi.get(`/qibla/${coords.latitude}/${coords.longitude}`);
  return {
    latitude: data.data.latitude,
    longitude: data.data.longitude,
    direction: data.data.direction,
    bearing: data.data.direction,
    distanceKm: 0,
  };
}

// ─── Hijri Date Conversion ────────────────────────────────
export async function fetchHijriDate(gregorianDate: Date): Promise<any> {
  const dateStr = `${gregorianDate.getDate()}-${gregorianDate.getMonth() + 1}-${gregorianDate.getFullYear()}`;
  const { data } = await aladhanApi.get(`/gToH/${dateStr}`);
  return data.data;
}

// ─── Geolocation Helper ───────────────────────────────────
export function getCurrentCoordinates(): Promise<Coordinates> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      (err) => reject(err),
      { timeout: 10000, enableHighAccuracy: false }
    );
  });
}

// ─── Next Prayer Calculator ───────────────────────────────
export function getNextPrayer(timings: Record<string, string>): { name: string; time: string; countdown: number } {
  const prayerOrder = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  for (const prayer of prayerOrder) {
    const timeStr = timings[prayer];
    if (!timeStr) continue;
    const [hours, minutes] = timeStr.split(':').map(Number);
    const prayerMinutes = hours * 60 + minutes;
    if (prayerMinutes > nowMinutes) {
      const countdown = (prayerMinutes - nowMinutes) * 60;
      return { name: prayer, time: timeStr, countdown };
    }
  }
  // Next day Fajr
  const fajrStr = timings['Fajr'] || '05:00';
  const [fh, fm] = fajrStr.split(':').map(Number);
  const fajrMinutes = fh * 60 + fm;
  const countdown = (24 * 60 - nowMinutes + fajrMinutes) * 60;
  return { name: 'Fajr', time: fajrStr, countdown };
}

export function formatCountdown(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}
