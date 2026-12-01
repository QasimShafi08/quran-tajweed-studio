import { openDB, DBSchema, IDBPDatabase } from 'idb';
import type { Surah, Ayah, Translation } from '../../types/quran';
import type { PrayerTimesResponse } from '../../types/prayer';

export interface MistakeAudioSnippet {
  id: string;
  surah: number;
  ayah: number;
  wordIndex: number;
  wordArabic: string;
  ruleKind: string;
  ruleLabel: string;
  reason: string;
  score: number;
  audioBlob: Blob;
  createdAt: number;
}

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
  mistakeSnippets: {
    key: string;
    value: MistakeAudioSnippet;
  };
  verseMorphology: {
    key: string; // `${surah}:${ayah}`
    value: {
      key: string;
      surah: number;
      ayah: number;
      words: unknown[];
      cachedAt: number;
    };
  };
}

const DB_NAME = 'quran-offline-db';
const DB_VERSION = 3;
const MAX_MISTAKE_SNIPPETS = 30;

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
        if (!db.objectStoreNames.contains('mistakeSnippets')) {
          db.createObjectStore('mistakeSnippets', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('verseMorphology')) {
          db.createObjectStore('verseMorphology', { keyPath: 'key' });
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

// ── 2-Second Mistake Audio Snippets (Capped at 30) ───────
export async function saveMistakeSnippet(snippet: MistakeAudioSnippet): Promise<void> {
  const db = await getDB();
  if (!db) return;
  await db.put('mistakeSnippets', snippet);

  const all = await db.getAll('mistakeSnippets');
  if (all.length > MAX_MISTAKE_SNIPPETS) {
    all.sort((a, b) => b.createdAt - a.createdAt);
    const stale = all.slice(MAX_MISTAKE_SNIPPETS);
    const tx = db.transaction('mistakeSnippets', 'readwrite');
    await Promise.all(stale.map((item) => tx.store.delete(item.id)));
    await tx.done;
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('tajweed:mistake-snippets-updated'));
  }
}

export async function getMistakeSnippets(
  surah?: number,
  ayah?: number
): Promise<MistakeAudioSnippet[]> {
  const db = await getDB();
  if (!db) return [];
  const all = await db.getAll('mistakeSnippets');
  const filtered = all.filter(
    (s) =>
      (surah === undefined || s.surah === surah) &&
      (ayah === undefined || s.ayah === ayah)
  );
  return filtered.sort((a, b) => b.createdAt - a.createdAt);
}

export async function deleteMistakeSnippet(id: string): Promise<void> {
  const db = await getDB();
  if (!db) return;
  await db.delete('mistakeSnippets', id);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('tajweed:mistake-snippets-updated'));
  }
}

// ── Cached Ayah Morphology (Al-Nuqta Offline Store) ──────
export async function cacheVerseMorphology(
  surah: number,
  ayah: number,
  words: unknown[]
): Promise<void> {
  const db = await getDB();
  if (!db) return;
  const key = `${surah}:${ayah}`;
  await db.put('verseMorphology', {
    key,
    surah,
    ayah,
    words,
    cachedAt: Date.now(),
  });
}

export async function getCachedVerseMorphology(surah: number, ayah: number) {
  const db = await getDB();
  if (!db) return null;
  return db.get('verseMorphology', `${surah}:${ayah}`);
}
