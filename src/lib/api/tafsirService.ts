export interface AyahStudyContent {
  ayahKey: string;
  translationText: string;
  tafsirText: string;
  source: 'quran.com' | 'fallback';
}

const IDB_NAME = 'itqan_tafsir_cache_v1';
const IDB_STORE = 'ayah_study';
const memoryCache = new Map<string, AyahStudyContent>();

function stripHtml(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function readIdb(key: string): Promise<AyahStudyContent | null> {
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') return null;
  try {
    const { openDB } = await import('idb');
    const db = await openDB(IDB_NAME, 1, {
      upgrade(upgradeDb) {
        if (!upgradeDb.objectStoreNames.contains(IDB_STORE)) {
          upgradeDb.createObjectStore(IDB_STORE);
        }
      },
    });
    const val = (await db.get(IDB_STORE, key)) as AyahStudyContent | undefined;
    return val ?? null;
  } catch {
    return null;
  }
}

async function writeIdb(key: string, val: AyahStudyContent): Promise<void> {
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') return;
  try {
    const { openDB } = await import('idb');
    const db = await openDB(IDB_NAME, 1, {
      upgrade(upgradeDb) {
        if (!upgradeDb.objectStoreNames.contains(IDB_STORE)) {
          upgradeDb.createObjectStore(IDB_STORE);
        }
      },
    });
    await db.put(IDB_STORE, val, key);
  } catch {
    // ignore
  }
}

export function clearTafsirMemoryCache(): void {
  memoryCache.clear();
}

export async function fetchAyahTafsirAndTranslation(
  surah: number,
  ayah: number,
  options: { fetchImpl?: typeof fetch; skipIdb?: boolean } = {}
): Promise<AyahStudyContent> {
  const ayahKey = `${surah}:${ayah}`;
  const cached = memoryCache.get(ayahKey);
  if (cached) return cached;

  if (!options.skipIdb) {
    const idbHit = await readIdb(ayahKey);
    if (idbHit) {
      memoryCache.set(ayahKey, idbHit);
      return idbHit;
    }
  }

  const fetchFn = options.fetchImpl ?? (typeof fetch !== 'undefined' ? fetch : null);
  if (!fetchFn) {
    return {
      ayahKey,
      translationText: `Translation unavailable offline for ${ayahKey}.`,
      tafsirText: `Al-Mukhtasar Tafsir unavailable offline for ${ayahKey}.`,
      source: 'fallback',
    };
  }

  try {
    const url = `https://api.quran.com/api/v4/verses/by_key/${ayahKey}?translations=20&tafsirs=169`;
    const res = await fetchFn(url);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const json = (await res.json()) as {
      verse?: {
        translations?: Array<{ text?: string }>;
        tafsirs?: Array<{ text?: string }>;
      };
    };

    const rawTrans = json.verse?.translations?.[0]?.text ?? '';
    const rawTafsir = json.verse?.tafsirs?.[0]?.text ?? '';
    const result: AyahStudyContent = {
      ayahKey,
      translationText:
        stripHtml(rawTrans) || `Sahih International translation unavailable for ${ayahKey}.`,
      tafsirText:
        stripHtml(rawTafsir) || `Al-Mukhtasar Tafsir summary unavailable for ${ayahKey}.`,
      source: 'quran.com',
    };
    memoryCache.set(ayahKey, result);
    if (!options.skipIdb) {
      void writeIdb(ayahKey, result);
    }
    return result;
  } catch {
    return {
      ayahKey,
      translationText: `Unable to load translation for ${ayahKey}.`,
      tafsirText: `Unable to load Al-Mukhtasar Tafsir for ${ayahKey}.`,
      source: 'fallback',
    };
  }
}
