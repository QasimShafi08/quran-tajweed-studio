// ============================================================================
// lib/search/voiceSearch.ts — Fuzzy Arabic Trigram + Levenshtein Verse Matcher
// ============================================================================

export interface QuranSearchEntry {
  surah: number;
  ayah: number;
  surahName: string;
  text: string;
  normalized: string;
}

export interface VoiceSearchMatch {
  surah: number;
  ayah: number;
  surahName: string;
  text: string;
  confidencePct: number;
  href: string;
}

const SEARCH_DIACRITICS_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

/**
 * Normalizes recognized or written Arabic text for Quranic search:
 * - Converts TajweedFormer phonetic markers (`|`, `aa`, `ii`, `uu`, `a/i/u/N`) when present
 * - Strips Arabic harakat/diacritics and tatweel
 * - Unifies Alif variants (أ إ آ ٱ → ا) and Alif Maqsurah (ى → ي)
 */
export function normalizeArabicForSearch(text: string): string {
  if (!text) return '';
  let s = text;

  // Handle TajweedFormer phonetic vowel/separator tokens if mixed in
  if (/[|a-zA-Z]/.test(s)) {
    s = s
      .replace(/\|/g, ' ')
      .replace(/aa/g, 'ا')
      .replace(/ii/g, 'ي')
      .replace(/uu/g, 'و')
      .replace(/[aiuN]/g, '')
      .replace(/\s+/g, ' ');
    // Collapse single-space separated Arabic letters when TajweedFormer outputs character stream
    if (/^([\u0621-\u064A]\s){4,}/.test(s.trim())) {
      s = s.replace(/\s+/g, '');
    }
  }

  return s
    .replace(SEARCH_DIACRITICS_RE, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/[^\u0621-\u064A\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildCharNgrams(s: string, n = 3): Set<string> {
  const compact = s.replace(/\s+/g, '');
  const grams = new Set<string>();
  if (compact.length <= n) {
    if (compact.length > 0) grams.add(compact);
    return grams;
  }
  for (let i = 0; i <= compact.length - n; i++) {
    grams.add(compact.slice(i, i + n));
  }
  return grams;
}

/**
 * Character trigram similarity blending symmetric Dice coefficient and query containment
 * so 3–6 second spoken excerpts match both short and long verses accurately.
 */
export function computeTrigramSimilarity(queryNorm: string, candidateNorm: string): number {
  const qCompact = queryNorm.replace(/\s+/g, '');
  const cCompact = candidateNorm.replace(/\s+/g, '');
  if (!qCompact || !cCompact) return 0;
  if (qCompact === cCompact) return 1;

  const n = qCompact.length < 4 || cCompact.length < 4 ? 2 : 3;
  const qGrams = buildCharNgrams(qCompact, n);
  const cGrams = buildCharNgrams(cCompact, n);
  if (qGrams.size === 0 || cGrams.size === 0) return 0;

  let overlap = 0;
  qGrams.forEach((g) => {
    if (cGrams.has(g)) overlap++;
  });

  const dice = (2 * overlap) / (qGrams.size + cGrams.size);
  const containment = overlap / qGrams.size;
  return 0.55 * dice + 0.45 * containment;
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    const chA = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j++) {
      const cost = chA === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[n];
}

/**
 * Normalized Levenshtein similarity supporting word-window sliding when matching
 * an excerpt inside longer Quranic ayahs.
 */
export function computeLevenshteinSimilarity(queryNorm: string, candidateNorm: string): number {
  if (!queryNorm || !candidateNorm) return 0;
  if (queryNorm === candidateNorm) return 1;

  const qCompact = queryNorm.replace(/\s+/g, '');
  const cWords = candidateNorm.split(' ').filter(Boolean);
  const qWords = queryNorm.split(' ').filter(Boolean);

  // If candidate is comparable in length to query, compare directly
  if (candidateNorm.length <= queryNorm.length * 1.65 || cWords.length <= qWords.length + 1) {
    const cCompact = candidateNorm.replace(/\s+/g, '');
    const dist = levenshteinDistance(qCompact, cCompact);
    return Math.max(0, 1 - dist / Math.max(qCompact.length, cCompact.length));
  }

  // Sliding word window across longer ayahs (e.g. Ayat al-Kursi)
  const winWords = Math.max(1, Math.min(cWords.length, qWords.length + 1));
  let best = 0;
  for (let start = 0; start <= cWords.length - winWords; start++) {
    const slice = cWords.slice(start, start + winWords).join('');
    const dist = levenshteinDistance(qCompact, slice);
    const sim = Math.max(0, 1 - dist / Math.max(qCompact.length, slice.length));
    if (sim > best) best = sim;
  }
  return best;
}

const RAW_STARTER_VERSES: Array<[number, number, string, string]> = [
  [1, 1, 'Al-Faatiha', 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ'],
  [1, 2, 'Al-Faatiha', 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ'],
  [1, 3, 'Al-Faatiha', 'الرَّحْمَٰنِ الرَّحِيمِ'],
  [1, 4, 'Al-Faatiha', 'مَالِكِ يَوْمِ الدِّينِ'],
  [1, 5, 'Al-Faatiha', 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ'],
  [1, 6, 'Al-Faatiha', 'اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ'],
  [1, 7, 'Al-Faatiha', 'صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ'],
  [2, 1, 'Al-Baqara', 'الم'],
  [2, 2, 'Al-Baqara', 'ذَٰلِكَ الْكِتَابُ لَا رَيْبَ فِيهِ هُدًى لِلْمُتَّقِينَ'],
  [2, 255, 'Al-Baqara', 'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ'],
  [2, 286, 'Al-Baqara', 'لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا'],
  [36, 1, 'Yaseen', 'يس'],
  [55, 1, 'Ar-Rahmaan', 'الرَّحْمَٰنُ'],
  [55, 2, 'Ar-Rahmaan', 'عَلَّمَ الْقُرْآنَ'],
  [67, 1, 'Al-Mulk', 'تَبَارَكَ الَّذِي بِيَدِهِ الْمُلْكُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ'],
  [103, 1, 'Al-Asr', 'وَالْعَصْرِ'],
  [103, 2, 'Al-Asr', 'إِنَّ الْإِنْسَانَ لَفِي خُسْرٍ'],
  [108, 1, 'Al-Kawthar', 'إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ'],
  [109, 1, 'Al-Kaafiroon', 'قُلْ يَا أَيُّهَا الْكَافِرُونَ'],
  [110, 1, 'An-Nasr', 'إِذَا جَاءَ نَصْرُ اللَّهِ وَالْفَتْحُ'],
  [112, 1, 'Al-Ikhlaas', 'قُلْ هُوَ اللَّهُ أَحَدٌ'],
  [112, 2, 'Al-Ikhlaas', 'اللَّهُ الصَّمَدُ'],
  [112, 3, 'Al-Ikhlaas', 'لَمْ يَلِدْ وَلَمْ يُولَدْ'],
  [112, 4, 'Al-Ikhlaas', 'وَلَمْ يَكُنْ لَهُ كُفُوًا أَحَدٌ'],
  [113, 1, 'Al-Falaq', 'قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ'],
  [114, 1, 'An-Naas', 'قُلْ أَعُوذُ بِرَبِّ النَّاسِ'],
  [114, 2, 'An-Naas', 'مَلِكِ النَّاسِ'],
  [114, 3, 'An-Naas', 'إِلَٰهِ النَّاسِ'],
];

export const STARTER_QURAN_SEARCH_INDEX: QuranSearchEntry[] = RAW_STARTER_VERSES.map(
  ([surah, ayah, surahName, text]) => ({
    surah,
    ayah,
    surahName,
    text,
    normalized: normalizeArabicForSearch(text),
  })
);

let cachedFullIndex: QuranSearchEntry[] | null = null;
let loadingPromise: Promise<QuranSearchEntry[]> | null = null;

/**
 * Loads the full 6,236-ayah lightweight lookup index from static public JSON
 * and memoizes it in memory for instant browser voice search.
 */
export async function loadQuranSearchIndex(): Promise<QuranSearchEntry[]> {
  if (cachedFullIndex) return cachedFullIndex;
  if (typeof window === 'undefined') return STARTER_QURAN_SEARCH_INDEX;

  if (!loadingPromise) {
    loadingPromise = fetch('/data/quran-search-index.json')
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const rows = (await res.json()) as Array<[number, number, string, string]>;
        const entries: QuranSearchEntry[] = rows.map(([surah, ayah, surahName, text]) => ({
          surah,
          ayah,
          surahName,
          text,
          normalized: normalizeArabicForSearch(text),
        }));
        cachedFullIndex = entries;
        return entries;
      })
      .catch(() => STARTER_QURAN_SEARCH_INDEX)
      .finally(() => {
        loadingPromise = null;
      });
  }

  return loadingPromise;
}

/**
 * Matches recognized Arabic speech/text against the Quranic verse index using
 * trigram similarity + sliding-window Levenshtein scoring.
 */
export function matchRecitedAyah(
  recognizedText: string,
  index: QuranSearchEntry[] = cachedFullIndex ?? STARTER_QURAN_SEARCH_INDEX,
  topK = 3
): VoiceSearchMatch[] {
  const queryNorm = normalizeArabicForSearch(recognizedText);
  if (!queryNorm || queryNorm.replace(/\s+/g, '').length < 2) return [];

  // Stage 1: Fast trigram pass across all entries
  const trigramRanked = index
    .map((entry) => ({
      entry,
      triScore: computeTrigramSimilarity(queryNorm, entry.normalized),
    }))
    .sort((a, b) => b.triScore - a.triScore)
    .slice(0, Math.min(index.length, 40));

  // Stage 2: Exact Levenshtein window scoring on top 40 trigram candidates
  const scored = trigramRanked
    .map(({ entry, triScore }) => {
      const levScore = computeLevenshteinSimilarity(queryNorm, entry.normalized);
      const exactBoost =
        entry.normalized === queryNorm
          ? 0.2
          : entry.normalized.includes(queryNorm)
          ? 0.08
          : 0;
      const combined = Math.min(1, 0.52 * triScore + 0.48 * levScore + exactBoost);
      const confidencePct = Math.round(Math.max(12, Math.min(99, combined * 100)));
      return {
        surah: entry.surah,
        ayah: entry.ayah,
        surahName: entry.surahName,
        text: entry.text,
        confidencePct,
        href: `/surah/${entry.surah}?ayah=${entry.ayah}&studio=1`,
      };
    })
    .filter((m) => m.confidencePct >= 18)
    .sort((a, b) => b.confidencePct - a.confidencePct);

  return scored.slice(0, topK);
}
