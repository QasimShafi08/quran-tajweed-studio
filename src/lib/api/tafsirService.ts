export interface AyahStudyContent {
  ayahKey: string;
  translationText: string;
  tafsirText: string;
  source: 'quran.com' | 'fallback';
  editionLabel?: string;
  cachedOffline?: boolean;
  viaServerCache?: boolean;
}

const IDB_NAME = 'itqan_tafsir_cache_v1';
const IDB_STORE = 'ayah_study';
const TAFSIR_LS_KEY = 'itqan_tafsir_recent_v1';
const MAX_LS_ENTRIES = 60;
const memoryCache = new Map<string, AyahStudyContent>();

function stripHtml(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function readLocalStorageCache(key: string): AyahStudyContent | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(TAFSIR_LS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, AyahStudyContent>;
    const hit = parsed?.[key];
    return hit && typeof hit.tafsirText === 'string' ? { ...hit, cachedOffline: true } : null;
  } catch {
    return null;
  }
}

function writeLocalStorageCache(key: string, val: AyahStudyContent): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(TAFSIR_LS_KEY);
    const parsed: Record<string, AyahStudyContent> = raw ? JSON.parse(raw) : {};
    const entries = Object.entries(parsed).filter(([k]) => k !== key);
    entries.push([key, val]);
    const trimmed = Object.fromEntries(entries.slice(-MAX_LS_ENTRIES));
    window.localStorage.setItem(TAFSIR_LS_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore storage quota errors
  }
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
    return val ? { ...val, cachedOffline: true } : null;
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
  options: {
    fetchImpl?: typeof fetch;
    skipIdb?: boolean;
    serverBaseUrl?: string;
  } = {}
): Promise<AyahStudyContent> {
  const ayahKey = `${surah}:${ayah}`;
  const cached = memoryCache.get(ayahKey);
  if (cached) return cached;

  if (!options.skipIdb) {
    const idbHit = (await readIdb(ayahKey)) ?? readLocalStorageCache(ayahKey);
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
      editionLabel: 'Al-Mukhtasar fi Tafsir · Sahih International',
      cachedOffline: false,
    };
  }

  const envServerBase =
    options.serverBaseUrl ??
    (options.fetchImpl
      ? ''
      : (typeof process !== 'undefined'
          ? process.env.NEXT_PUBLIC_API_BASE_URL ?? process.env.NEXT_PUBLIC_SERVER_API_URL ?? ''
          : ''));

  const candidateUrls: Array<{ url: string; viaServer: boolean }> = [];
  if (envServerBase.trim()) {
    const cleanBase = envServerBase.trim().replace(/\/+$/, '');
    candidateUrls.push({
      url: `${cleanBase}/v1/tafsir/mukhtasar/${surah}/${ayah}?tafsirId=169&translationId=20&lang=ar`,
      viaServer: true,
    });
  }
  candidateUrls.push({
    url: `https://api.quran.com/api/v4/verses/by_key/${ayahKey}?translations=20&tafsirs=169`,
    viaServer: false,
  });

  for (const candidate of candidateUrls) {
    try {
      const res = await fetchFn(candidate.url);
      if (!res.ok) continue;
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
        editionLabel: 'Al-Mukhtasar fi Tafsir · Sahih International',
        cachedOffline: false,
        viaServerCache: candidate.viaServer,
      };
      memoryCache.set(ayahKey, result);
      if (!options.skipIdb) {
        void writeIdb(ayahKey, result);
        writeLocalStorageCache(ayahKey, result);
      }
      return result;
    } catch {
      // try next candidate
    }
  }

  return {
    ayahKey,
    translationText: `Unable to load translation for ${ayahKey}.`,
    tafsirText: `Unable to load Al-Mukhtasar Tafsir for ${ayahKey}.`,
    source: 'fallback',
    editionLabel: 'Al-Mukhtasar fi Tafsir · Sahih International',
    cachedOffline: false,
  };
}
