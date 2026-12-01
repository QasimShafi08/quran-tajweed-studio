// ============================================================================
// lib/api/aladhan.ts — Geolocation & Astrometry Client for Prayer Timings
// ============================================================================

import axios, { type AxiosInstance } from 'axios';
import type {
  PrayerTimesResponse,
  PrayerTimings,
  CalculationParameters,
  Coordinates,
  LocationState,
  QiblaData,
  ActivePrayerCycle,
  CanonicalPrayerName,
} from '@/types/prayer';
import { MAKKAH_COORDINATES } from '@/types/prayer';

const ALADHAN_BASE_URL = 'https://api.aladhan.com/v1';

const aladhanClient: AxiosInstance = axios.create({
  baseURL: ALADHAN_BASE_URL,
  timeout: 10000,
  headers: { Accept: 'application/json' },
});

// ─── Default Fallback Timings (Offline / Network Partition Guard) ───────────

export const FALLBACK_TIMINGS: PrayerTimings = {
  Fajr: '05:15',
  Sunrise: '06:35',
  Dhuhr: '12:15',
  Asr: '15:30',
  Sunset: '17:55',
  Maghrib: '17:55',
  Isha: '19:15',
  Imsak: '05:05',
  Midnight: '00:15',
  Firstthird: '21:55',
  Lastthird: '02:35',
};

// ─── Browser Geolocation with Fallback ──────────────────────────────────────

export async function detectDeviceLocation(): Promise<Coordinates> {
  if (typeof window === 'undefined' || !navigator.geolocation) {
    return MAKKAH_COORDINATES;
  }

  return new Promise<Coordinates>((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          altitude: position.coords.altitude || undefined,
        });
      },
      () => {
        // Fallback gracefully on permission denial, timeout, or location unavailable
        resolve(MAKKAH_COORDINATES);
      },
      {
        timeout: 8000,
        maximumAge: 1000 * 60 * 30, // 30 minutes cache
        enableHighAccuracy: false,
      }
    );
  });
}

// ─── Prayer Times by Geographical Coordinates ──────────────────────────────

export async function fetchPrayerTimesByCoordinates(
  coords: Coordinates,
  params: CalculationParameters,
  targetDate: Date = new Date()
): Promise<PrayerTimesResponse> {
  const day = targetDate.getDate();
  const month = targetDate.getMonth() + 1;
  const year = targetDate.getFullYear();
  const formattedDate = `${day}-${month}-${year}`;

  try {
    const response = await aladhanClient.get<{ code: number; status: string; data: PrayerTimesResponse }>(
      `/timings/${formattedDate}`,
      {
        params: {
          latitude: coords.latitude,
          longitude: coords.longitude,
          method: params.method,
          school: params.school,
          latitudeAdjustmentMethod: params.latitudeAdjustmentMethod,
        },
      }
    );

    return response.data.data;
  } catch (error) {
    // Construct safe structured fallback response to prevent client crash
    return {
      timings: FALLBACK_TIMINGS,
      date: {
        readable: targetDate.toDateString(),
        timestamp: String(Math.floor(targetDate.getTime() / 1000)),
        hijri: {
          date: '10-05-1448',
          format: 'DD-MM-YYYY',
          day: '10',
          weekday: { en: 'Tuesday', ar: 'الثلاثاء' },
          month: { number: 5, en: 'Jumada al-awwal', ar: 'جمادى الأولى' },
          year: '1448',
          designation: { abbreviated: 'AH', expanded: 'Anno Hegirae' },
          holidays: [],
        },
        gregorian: {
          date: formattedDate,
          format: 'DD-MM-YYYY',
          day: String(day),
          weekday: { en: targetDate.toLocaleDateString('en-US', { weekday: 'long' }) },
          month: { number: month, en: targetDate.toLocaleDateString('en-US', { month: 'long' }) },
          year: String(year),
          designation: { abbreviated: 'AD', expanded: 'Anno Domini' },
        },
      },
      meta: {
        latitude: coords.latitude,
        longitude: coords.longitude,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        method: {
          id: params.method,
          name: 'Fallback Static Timing',
          params: {},
        },
        latitudeAdjustmentMethod: 'None',
        midnightMode: 'Standard',
        school: params.school === 1 ? 'Hanafi' : 'Shafi',
        offset: {},
      },
    };
  }
}

// ─── Prayer Times by City and Country ───────────────────────────────────────

export async function fetchPrayerTimesByCity(
  city: string,
  country: string,
  params: CalculationParameters,
  targetDate: Date = new Date()
): Promise<PrayerTimesResponse> {
  const day = targetDate.getDate();
  const month = targetDate.getMonth() + 1;
  const year = targetDate.getFullYear();
  const formattedDate = `${day}-${month}-${year}`;

  const response = await aladhanClient.get<{ code: number; status: string; data: PrayerTimesResponse }>(
    `/timingsByCity/${formattedDate}`,
    {
      params: {
        city: city.trim(),
        country: country.trim(),
        method: params.method,
        school: params.school,
        latitudeAdjustmentMethod: params.latitudeAdjustmentMethod,
      },
    }
  );

  return response.data.data;
}

// ─── Spherical Great-Circle Qibla Calculation ───────────────────────────────

export function calculateGreatCircleQibla(coords: Coordinates): QiblaData {
  const phi1 = (coords.latitude * Math.PI) / 180;
  const lambda1 = (coords.longitude * Math.PI) / 180;
  const phi2 = (MAKKAH_COORDINATES.latitude * Math.PI) / 180;
  const lambda2 = (MAKKAH_COORDINATES.longitude * Math.PI) / 180;

  const deltaLambda = lambda2 - lambda1;

  const y = Math.sin(deltaLambda);
  const x = Math.cos(phi1) * Math.tan(phi2) - Math.sin(phi1) * Math.cos(deltaLambda);

  let qiblaBearing = (Math.atan2(y, x) * 180) / Math.PI;
  qiblaBearing = (qiblaBearing + 360) % 360;

  // Haversine formula for distance to the Holy Kaaba
  const earthRadiusKm = 6371;
  const dLat = phi2 - phi1;
  const dLon = lambda2 - lambda1;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distanceKm = Math.round(earthRadiusKm * c);

  return {
    latitude: coords.latitude,
    longitude: coords.longitude,
    direction: Math.round(qiblaBearing * 10) / 10,
    distanceKm,
  };
}

// ─── Active Prayer Cycle & Countdown Estimator ──────────────────────────────

export function getActivePrayerCycle(
  timings: PrayerTimings,
  now: Date = new Date()
): ActivePrayerCycle {
  const sequence: CanonicalPrayerName[] = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

  const parseToMinutes = (timeStr: string): number => {
    const clean = timeStr.split(' ')[0]; // Strip optional "(EST)" suffix
    const [hours, minutes] = clean.split(':').map(Number);
    return hours * 60 + minutes;
  };

  const currentMinutes = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;

  const prayerMinutes = sequence.map((p) => ({
    name: p,
    timeStr: timings[p],
    minutes: parseToMinutes(timings[p]),
  }));

  let currentIdx = sequence.length - 1; // Default to Isha of previous cycle
  let nextIdx = 0; // Default to upcoming Fajr

  for (let i = 0; i < prayerMinutes.length; i++) {
    if (currentMinutes < prayerMinutes[i].minutes) {
      nextIdx = i;
      currentIdx = i === 0 ? prayerMinutes.length - 1 : i - 1;
      break;
    }
  }

  const nextPrayerItem = prayerMinutes[nextIdx];
  const currentPrayerItem = prayerMinutes[currentIdx];

  // Calculate remaining seconds
  let diffMinutes = nextPrayerItem.minutes - currentMinutes;
  if (diffMinutes < 0) {
    diffMinutes += 24 * 60; // Crosses midnight
  }
  const remainingSeconds = Math.max(0, Math.floor(diffMinutes * 60));

  // Cycle span percentage
  let spanMinutes = nextPrayerItem.minutes - currentPrayerItem.minutes;
  if (spanMinutes <= 0) {
    spanMinutes += 24 * 60;
  }
  let elapsedMinutes = currentMinutes - currentPrayerItem.minutes;
  if (elapsedMinutes < 0) {
    elapsedMinutes += 24 * 60;
  }
  const percentageElapsed = Math.min(100, Math.max(0, (elapsedMinutes / spanMinutes) * 100));

  return {
    currentPrayer: currentPrayerItem.name,
    nextPrayer: nextPrayerItem.name,
    nextPrayerTime: nextPrayerItem.timeStr.split(' ')[0],
    remainingSeconds,
    percentageElapsed: Math.round(percentageElapsed),
  };
}
