import { arabicWordSimilarity, normalizeArabicSkeleton } from '../asr/reshape';

export interface QuranAyahRef {
  surah: number;
  ayah: number;
  page: number;
  wordCount: number;
}

export interface FlattenedQuranIndex {
  words: string[];
  ayahIndices: Uint16Array;
  wordOffsets: Uint16Array;
  ayahs: QuranAyahRef[];
}

export interface QuranMatch {
  ref: QuranAyahRef;
  wordIndex: number;
  score: number;
}

export interface RawQuranSurahPayload {
  number: number;
  ayahs: Array<{
    numberInSurah: number;
    page?: number;
    text: string;
  }>;
}

const IDB_NAME = 'itqan-quran-corpus-v1';
const IDB_STORE = 'corpus';
const IDB_KEY = 'quran-simple-clean';

let cachedIndexPromise: Promise<FlattenedQuranIndex> | null = null;
let resolvedIndex: FlattenedQuranIndex | null = null;

export function getLoadedQuranIndex(): FlattenedQuranIndex | null {
  return resolvedIndex;
}

function isBasmalahPrefix(words: string[]): boolean {
  return (
    words.length >= 4 &&
    words[0] === 'بسم' &&
    words[1] === 'الله' &&
    words[2] === 'الرحمن' &&
    words[3] === 'الرحيم'
  );
}

export async function buildQuranIndexFromSurahs(
  surahs: RawQuranSurahPayload[],
  yieldBetweenSurahs = true
): Promise<FlattenedQuranIndex> {
  const words: string[] = [];
  const ayahIdxList: number[] = [];
  const wordOffsetList: number[] = [];
  const ayahs: QuranAyahRef[] = [];

  for (const surah of surahs) {
    for (const ayah of surah.ayahs) {
      let normWords = normalizeArabicSkeleton(ayah.text);
      if (
        ayah.numberInSurah === 1 &&
        surah.number !== 1 &&
        surah.number !== 9 &&
        isBasmalahPrefix(normWords)
      ) {
        normWords = normWords.slice(4);
      }

      const ayahArrayIdx = ayahs.length;
      ayahs.push({
        surah: surah.number,
        ayah: ayah.numberInSurah,
        page: ayah.page ?? 1,
        wordCount: normWords.length,
      });

      for (let wIdx = 0; wIdx < normWords.length; wIdx += 1) {
        words.push(normWords[wIdx]);
        ayahIdxList.push(ayahArrayIdx);
        wordOffsetList.push(wIdx);
      }
    }

    if (yieldBetweenSurahs && typeof setTimeout !== 'undefined') {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
  }

  return {
    words,
    ayahIndices: Uint16Array.from(ayahIdxList),
    wordOffsets: Uint16Array.from(wordOffsetList),
    ayahs,
  };
}

async function readCorpusFromIdb(): Promise<RawQuranSurahPayload[] | null> {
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
    const val = (await db.get(IDB_STORE, IDB_KEY)) as RawQuranSurahPayload[] | undefined;
    return Array.isArray(val) && val.length > 0 ? val : null;
  } catch {
    return null;
  }
}

async function writeCorpusToIdb(surahs: RawQuranSurahPayload[]): Promise<void> {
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
    await db.put(IDB_STORE, surahs, IDB_KEY);
  } catch {
    // ignore storage errors
  }
}

export async function getQuranIndex(
  onStatus?: (status: {
    state: 'unloaded' | 'building' | 'ready';
    wordCount: number;
    loadTimeMs: number;
  }) => void
): Promise<FlattenedQuranIndex> {
  if (resolvedIndex) {
    onStatus?.({ state: 'ready', wordCount: resolvedIndex.words.length, loadTimeMs: 0 });
    return resolvedIndex;
  }
  if (cachedIndexPromise) {
    return cachedIndexPromise;
  }

  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  onStatus?.({ state: 'building', wordCount: 0, loadTimeMs: 0 });

  cachedIndexPromise = (async () => {
    let surahs = await readCorpusFromIdb();
    if (!surahs) {
      const res = await fetch('https://api.alquran.cloud/v1/quran/quran-simple-clean');
      if (!res.ok) {
        throw new Error(`Failed to fetch Quran corpus: HTTP ${res.status}`);
      }
      const json = (await res.json()) as { data?: { surahs?: RawQuranSurahPayload[] } };
      surahs = json.data?.surahs ?? [];
      if (surahs.length > 0) {
        void writeCorpusToIdb(surahs);
      }
    }

    const index = await buildQuranIndexFromSurahs(surahs, true);
    resolvedIndex = index;
    const elapsed = Math.round(
      (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0
    );
    onStatus?.({ state: 'ready', wordCount: index.words.length, loadTimeMs: elapsed });
    return index;
  })().catch((err) => {
    cachedIndexPromise = null;
    onStatus?.({ state: 'unloaded', wordCount: 0, loadTimeMs: 0 });
    throw err;
  });

  return cachedIndexPromise;
}

/**
 * Fast sliding-window search across all 6,236 ayahs.
 * Takes n = min(4, tokens.length) normalized tokens (requires n >= 3).
 */
export function findAnywhereInQuran(
  tokens: string[],
  threshold = 0.78,
  index: FlattenedQuranIndex | null = resolvedIndex
): QuranMatch | null {
  if (!index || tokens.length < 3) return null;

  const n = Math.min(4, tokens.length);
  const query = tokens.slice(0, n);
  const totalWords = index.words.length;
  if (totalWords < n) return null;

  let best: QuranMatch | null = null;

  for (let i = 0; i <= totalWords - n; i += 1) {
    if (arabicWordSimilarity(query[0], index.words[i]) < 0.6) {
      continue;
    }

    let simSum = 0;
    for (let j = 0; j < n; j += 1) {
      simSum += arabicWordSimilarity(query[j], index.words[i + j]);
    }
    const avgScore = simSum / n;

    if (avgScore > threshold && (!best || avgScore > best.score)) {
      const ayahRef = index.ayahs[index.ayahIndices[i]];
      best = {
        ref: ayahRef,
        wordIndex: index.wordOffsets[i],
        score: Number(avgScore.toFixed(4)),
      };
    }
  }

  return best;
}
