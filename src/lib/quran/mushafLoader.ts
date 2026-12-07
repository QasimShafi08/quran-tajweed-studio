import { normalizeArabicSkeleton } from '../asr/reshape';
import { prefetchReciterNetSeconds } from '../audio/pace';
import { getEveryAyahAyahUrl } from '../audio/qariAudioResolver';

export type MushafWordStatus =
  | 'ok'
  | 'near'
  | 'bad'
  | 'missed'
  | 'hidden'
  | 'memorized'
  | 'playing'
  | 'replaying'
  | 'idle';

export interface MushafWord {
  id: string;
  ayahKey: string;
  surahNumber: number;
  ayahNumber: number;
  wordIndex: number;
  lineNumber: number;
  text: string;
  plainText: string;
  normalizedText: string;
  isAyahEnd: boolean;
  status?: MushafWordStatus;
}

export interface MushafAyahMeta {
  ayahKey: string;
  surahNumber: number;
  ayahNumber: number;
  surahNameArabic: string;
  surahNameEnglish: string;
  normalizedWords: string[];
}

export interface MushafPageData {
  pageNumber: number;
  juzNumber?: number;
  headerSurahName: string;
  hasExactLines: boolean;
  words: MushafWord[];
  ayahs: MushafAyahMeta[];
  reconciliationWarnings: string[];
}

export interface AlQuranCloudPageAyah {
  number: number;
  numberInSurah: number;
  text: string;
  juz?: number;
  surah: {
    number: number;
    name: string;
    englishName: string;
  };
}

export interface AlQuranCloudPageResponse {
  data?: {
    number?: number;
    ayahs?: AlQuranCloudPageAyah[];
  };
}

export interface QuranComPageWord {
  id?: number;
  position?: number;
  line_number?: number;
  char_type_name?: string;
  text_uthmani?: string;
}

export interface QuranComPageVerse {
  verse_key: string;
  verse_number: number;
  words?: QuranComPageWord[];
}

export interface QuranComPageResponse {
  verses?: QuranComPageVerse[];
}

const jsonCache = new Map<string, Promise<unknown>>();
const pageCache = new Map<number, Promise<MushafPageData>>();

const RETRY_DELAYS_MS = [400, 800, 1200];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function clearMushafLoaderCaches(): void {
  jsonCache.clear();
  pageCache.clear();
}

export function hasCachedMushafPage(page: number): boolean {
  return pageCache.has(page);
}

/**
 * Deduplicates in-flight/completed JSON requests, enforces AbortController timeout,
 * retries up to 3 times with exponential backoff (400ms, 800ms, 1200ms),
 * and evicts failed entries so later retries succeed.
 */
export function fetchJsonCached<T>(url: string, timeoutMs = 12_000): Promise<T> {
  const existing = jsonCache.get(url);
  if (existing) {
    return existing as Promise<T>;
  }

  const reqPromise = (async (): Promise<T> => {
    let lastError: unknown;
    for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(url, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} for ${url}`);
        }
        return (await res.json()) as T;
      } catch (err) {
        lastError = err;
        if (attempt < RETRY_DELAYS_MS.length) {
          await sleep(RETRY_DELAYS_MS[attempt]);
        }
      } finally {
        clearTimeout(timer);
      }
    }
    jsonCache.delete(url);
    throw lastError instanceof Error ? lastError : new Error(String(lastError));
  })();

  jsonCache.set(url, reqPromise);
  return reqPromise;
}

const TAJWEED_TAG_STRIP_RE = /\[([a-zA-Z_]+)(?::\d+)?\[([^\]]*)\]/g;
const NUMERIC_RULE_INDEX_RE = /\[([a-zA-Z_]+):\d+\[/g;
const STRAY_DIGITS_RE = /[0-9\u0660-\u0669\u06F0-\u06F9]/g;

function stripTajweedMarkup(token: string): string {
  let out = token;
  // Iteratively unwrap nested [rule[...]] tags if any
  for (let pass = 0; pass < 3; pass += 1) {
    const next = out.replace(TAJWEED_TAG_STRIP_RE, '$2');
    if (next === out) break;
    out = next;
  }
  return out.replace(/[\[\]]/g, '');
}

function sanitizeTajweedToken(token: string): string {
  return token
    .replace(NUMERIC_RULE_INDEX_RE, '[$1[')
    .replace(STRAY_DIGITS_RE, '')
    .trim();
}

function isBasmalahPrefix(tokens: string[]): boolean {
  if (tokens.length < 4) return false;
  const firstFour = tokens
    .slice(0, 4)
    .map((t) => normalizeArabicSkeleton(stripTajweedMarkup(t)).join(''))
    .join(' ');
  return firstFour === 'بسم الله الرحمن الرحيم';
}

export function buildMushafPageFromPayloads(
  pageNumber: number,
  alquranPayload: AlQuranCloudPageResponse,
  quranComPayload: QuranComPageResponse | null
): MushafPageData {
  const ayahsRaw = alquranPayload.data?.ayahs ?? [];
  const qcVersesByKey = new Map<string, QuranComPageVerse>();
  for (const v of quranComPayload?.verses ?? []) {
    qcVersesByKey.set(v.verse_key, v);
  }

  const hasExactLines = qcVersesByKey.size > 0;
  const words: MushafWord[] = [];
  const ayahs: MushafAyahMeta[] = [];
  const reconciliationWarnings: string[] = [];

  let fallbackWordCounter = 0;
  let juzNumber: number | undefined;
  let headerSurahName = '';

  for (const ayah of ayahsRaw) {
    const surahNumber = ayah.surah?.number ?? 1;
    const ayahNumber = ayah.numberInSurah ?? 1;
    const ayahKey = `${surahNumber}:${ayahNumber}`;
    if (juzNumber === undefined && typeof ayah.juz === 'number') {
      juzNumber = ayah.juz;
    }
    if (!headerSurahName && ayah.surah?.name) {
      headerSurahName = ayah.surah.name;
    }

    let rawTokens = (ayah.text || '').trim().split(/\s+/).filter(Boolean);
    if (ayahNumber === 1 && surahNumber !== 1 && surahNumber !== 9 && isBasmalahPrefix(rawTokens)) {
      rawTokens = rawTokens.slice(4);
    }

    const validPairs: Array<{ tagged: string; plain: string; normalized: string }> = [];
    for (const tok of rawTokens) {
      const sanitized = sanitizeTajweedToken(tok);
      const plain = stripTajweedMarkup(sanitized).trim();
      const normalized = normalizeArabicSkeleton(plain).join('');
      if (!normalized) {
        continue;
      }
      validPairs.push({ tagged: sanitized, plain, normalized });
    }

    const qcVerse = qcVersesByKey.get(ayahKey);
    const qcAllWords = qcVerse?.words ?? [];
    const qcWords = qcAllWords.filter((w) => (w.char_type_name ?? 'word') === 'word');
    const qcEndMarker = qcAllWords.find((w) => w.char_type_name === 'end');

    const n = validPairs.length;
    const qn = qcWords.length;

    if (hasExactLines && qn > 0 && n !== qn) {
      reconciliationWarnings.push(
        `Ayah ${ayahKey}: AlQuran Cloud (${n} words) vs Quran.com (${qn} words)`
      );
    }

    validPairs.forEach((pair, j) => {
      let lineNumber: number;
      if (hasExactLines && qn > 0) {
        const mappedIdx = n === qn ? j : Math.min(qn - 1, Math.floor((j * qn) / Math.max(1, n)));
        lineNumber = qcWords[mappedIdx]?.line_number ?? 1;
      } else {
        lineNumber = Math.floor(fallbackWordCounter / 10) + 1;
      }

      const isLast = j === n - 1;
      if (isLast && hasExactLines && qcEndMarker?.line_number && qcEndMarker.line_number > lineNumber) {
        lineNumber = qcEndMarker.line_number;
      }

      fallbackWordCounter += 1;

      words.push({
        id: `${ayahKey}:${j}`,
        ayahKey,
        surahNumber,
        ayahNumber,
        wordIndex: j,
        lineNumber,
        text: pair.tagged,
        plainText: pair.plain,
        normalizedText: pair.normalized,
        isAyahEnd: isLast,
        status: 'idle',
      });
    });

    ayahs.push({
      ayahKey,
      surahNumber,
      ayahNumber,
      surahNameArabic: ayah.surah?.name ?? '',
      surahNameEnglish: ayah.surah?.englishName ?? '',
      normalizedWords: validPairs.map((p) => p.normalized),
    });
  }

  return Object.freeze({
    pageNumber,
    juzNumber,
    headerSurahName: headerSurahName || 'سُورَة',
    hasExactLines,
    words: Object.freeze(words.map((w) => Object.freeze(w))) as MushafWord[],
    ayahs: Object.freeze(ayahs.map((a) => Object.freeze(a))) as MushafAyahMeta[],
    reconciliationWarnings: Object.freeze(reconciliationWarnings) as string[],
  });
}

export async function prefetchPageQariAudio(
  ayahs: Pick<MushafAyahMeta, 'surahNumber' | 'ayahNumber'>[],
  reciterIdOrSlug = 'alafasy',
  prefetchFn: (urls: string[]) => Promise<PromiseSettledResult<number>[]> = prefetchReciterNetSeconds
): Promise<PromiseSettledResult<number>[]> {
  const firstTwo = ayahs.slice(0, 2);
  if (firstTwo.length === 0) return [];
  const urls = firstTwo.map((a) =>
    getEveryAyahAyahUrl(reciterIdOrSlug, a.surahNumber, a.ayahNumber)
  );
  return prefetchFn(urls);
}

function scheduleBackgroundPrefetch(
  page: number,
  ayahs: MushafAyahMeta[],
  reciterIdOrSlug: string
): void {
  if (typeof window === 'undefined') return;
  setTimeout(() => {
    if (page < 604) {
      void loadMushafPage(page + 1, { prefetchNext: false }).catch(() => {});
    }
    void prefetchPageQariAudio(ayahs, reciterIdOrSlug).catch(() => {});
  }, 1200);
}

export async function loadMushafPage(
  rawPage: number,
  options: {
    prefetchNext?: boolean;
    reciterIdOrSlug?: string;
    onTelemetry?: (info: {
      pageNumber: number;
      cacheHit: boolean;
      hasExactLines: boolean;
      prefetchScheduled: boolean;
      reconciliationWarnings: string[];
    }) => void;
  } = {}
): Promise<MushafPageData> {
  const page = Math.max(1, Math.min(604, Math.floor(rawPage || 1)));
  const prefetchNext = options.prefetchNext !== false;
  const reciterIdOrSlug = options.reciterIdOrSlug ?? 'alafasy';

  const cacheHit = pageCache.has(page);
  const existing = pageCache.get(page);
  if (existing) {
    const resolved = await existing;
    if (prefetchNext && page < 604) {
      scheduleBackgroundPrefetch(page, resolved.ayahs, reciterIdOrSlug);
    }
    options.onTelemetry?.({
      pageNumber: page,
      cacheHit: true,
      hasExactLines: resolved.hasExactLines,
      prefetchScheduled: prefetchNext && page < 604,
      reconciliationWarnings: resolved.reconciliationWarnings,
    });
    return resolved;
  }

  const loadPromise = (async (): Promise<MushafPageData> => {
    const qcUrl = `https://api.quran.com/api/v4/verses/by_page/${page}?words=true&word_fields=line_number,text_uthmani&per_page=50`;
    const aqTajweedUrl = `https://api.alquran.cloud/v1/page/${page}/quran-tajweed`;
    const aqUthmaniUrl = `https://api.alquran.cloud/v1/page/${page}/quran-uthmani`;

    const qcRacePromise = Promise.race<QuranComPageResponse | null>([
      fetchJsonCached<QuranComPageResponse>(qcUrl, 7000).catch(() => null),
      sleep(7000).then(() => null),
    ]);

    const aqPromise = fetchJsonCached<AlQuranCloudPageResponse>(aqTajweedUrl, 12_000).catch(() =>
      fetchJsonCached<AlQuranCloudPageResponse>(aqUthmaniUrl, 12_000)
    );

    const [qcPayload, aqPayload] = await Promise.all([qcRacePromise, aqPromise]);
    return buildMushafPageFromPayloads(page, aqPayload, qcPayload);
  })();

  pageCache.set(page, loadPromise);

  try {
    const data = await loadPromise;
    if (prefetchNext && page < 604) {
      scheduleBackgroundPrefetch(page, data.ayahs, reciterIdOrSlug);
    }
    options.onTelemetry?.({
      pageNumber: page,
      cacheHit,
      hasExactLines: data.hasExactLines,
      prefetchScheduled: prefetchNext && page < 604,
      reconciliationWarnings: data.reconciliationWarnings,
    });
    return data;
  } catch (err) {
    pageCache.delete(page);
    throw err;
  }
}
