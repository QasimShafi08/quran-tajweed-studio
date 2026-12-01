import { openDB, DBSchema, IDBPDatabase } from 'idb';
import type { Surah, Ayah, Translation } from '@/types/quran';
import type { PrayerTimesResponse } from '@/types/prayer';

interface QuranDB extends DBSchema {
  surahs: {
    key: number;
    value: {
      surah: Surah;
      ayahs: Ayah[];
      translations: Translation[];
      cachedAt: number;
    };
  };
  prayerTimes: {
    key: string; // date key or 'latest'
    value: {
      data: PrayerTimesResponse;
      cachedAt: number;
    };
  };
  audioCacheMeta: {
    key: string; // audio url
    value: {
      url: string;
      blobSize: number;
      cachedAt: number;
    };
  };
}

const DB_NAME = 'quran-offline-db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<QuranDB>> | null = null;

function getDB() {
  if (typeof window === 'undefined') return null;
  if (!dbPromise) {
    dbPromise = openDB<QuranDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('surahs')) {
          db.createObjectStore('surahs', { keyPath: 'surah.number' });
        }
        if (!db.objectStoreNames.contains('prayerTimes')) {
          db.createObjectStore('prayerTimes');
        }
        if (!db.objectStoreNames.contains('audioCacheMeta')) {
          db.createObjectStore('audioCacheMeta', { keyPath: 'url' });
        }
      },
    });
  }
  return dbPromise;
}

// ── Cache Surah Data ─────────────────────────────────────
export async function cacheSurahData(
  surah: Surah,
  ayahs: Ayah[],
  translations: Translation[]
): Promise<void> {
  const db = await getDB();
  if (!db) return;
  await db.put('surahs', {
    surah,
    ayahs,
    translations,
    cachedAt: Date.now(),
  });
}

// ── Get Cached Surah ─────────────────────────────────────
export async function getCachedSurah(surahNumber: number) {
  const db = await getDB();
  if (!db) return null;
  return db.get('surahs', surahNumber);
}

// ── Cache Prayer Times ───────────────────────────────────
export async function cachePrayerTimes(key: string, data: PrayerTimesResponse): Promise<void> {
  const db = await getDB();
  if (!db) return;
  await db.put('prayerTimes', { data, cachedAt: Date.now() }, key);
}

// ── Get Cached Prayer Times ──────────────────────────────
export async function getCachedPrayerTimes(key: string) {
  const db = await getDB();
  if (!db) return null;
  return db.get('prayerTimes', key);
}
