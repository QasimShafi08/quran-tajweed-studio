// ============================================================================
// lib/api/quran.ts — Production API Client (AlQuran Cloud + Quran.com v4)
// ============================================================================

import axios, { type AxiosInstance } from 'axios';
import type {
  Surah,
  Ayah,
  QuranWord,
  Translation,
  TafsirEntry,
  WordMorphology,
} from '@/types/quran';
import type { TajweedRuleId } from '@/types/tajweed';
import { stripOpeningBasmalahFromAyah } from '@/lib/tajweedRules';

const ALQURAN_BASE_URL = 'https://api.alquran.cloud/v1';
const QURANCOM_BASE_URL = 'https://api.quran.com/api/v4';

const alquranClient: AxiosInstance = axios.create({
  baseURL: ALQURAN_BASE_URL,
  timeout: 12000,
  headers: { Accept: 'application/json' },
});

const quranComClient: AxiosInstance = axios.create({
  baseURL: QURANCOM_BASE_URL,
  timeout: 12000,
  headers: { Accept: 'application/json' },
});

// ─── Interfaces for Raw API Payloads ────────────────────────────────────────

interface AlQuranSurahPayload {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  numberOfAyahs: number;
  revelationType: 'Meccan' | 'Medinan';
}

interface AlQuranAyahPayload {
  number: number;
  numberInSurah: number;
  text: string;
  juz: number;
  manzil: number;
  page: number;
  ruku: number;
  hizbQuarter: number;
  sajda: boolean | { id: number; recommended: boolean; obligatory: boolean };
}

interface QuranComWordPayload {
  id: number;
  position: number;
  line_number?: number;
  text_uthmani?: string;
  text?: string;
  char_type_name: string;
  transliteration?: { text: string };
  translation?: { text: string };
  audio_url?: string;
  location?: string;
  root?: string;
  lemma?: string;
  tajweed_rules?: string[];
}

interface QuranComVersePayload {
  id: number;
  verse_number: number;
  verse_key: string;
  text_uthmani: string;
  words?: QuranComWordPayload[];
}

// ─── Helper: Tajweed Rule Classifier for Raw Words ─────────────────────────

function inferTajweedRulesFromGlyph(glyph: string): TajweedRuleId[] {
  const rules: TajweedRuleId[] = [];
  // Madd signs: dagger alif, superscript alif, wavy maddah mark (U+06E4, U+0653)
  if (/[\u0653\u06E4]/.test(glyph)) {
    rules.push('madd_muttasil');
  } else if (/[\u0670\u06E5\u06E6]/.test(glyph)) {
    rules.push('madd_tabee');
  }

  // Qalqalah consonants: ق ط ب ج د with sukoon
  if (/[قطبجد][\u06E1\u0652]/.test(glyph) || /[قطبجد]$/.test(glyph)) {
    rules.push('qalqalah_sughra');
  }

  // Ghunnah: Noon or Meem with Shaddah
  if (/[نم]\u0651/.test(glyph)) {
    rules.push('ghunnah');
  }

  // Iqlab indicator: small meem (U+06E2) above noon or tanween
  if (/[\u06E2]/.test(glyph)) {
    rules.push('iqlab');
  }

  // Heavy velarized letters (Kh, Sa, Da, Gha, Ta, Qa, Dha)
  if (/[صضطظغفق]/.test(glyph)) {
    rules.push('tafkheem');
  }

  return rules;
}

// ─── Surah Manifest ─────────────────────────────────────────────────────────

export async function fetchSurahList(): Promise<Surah[]> {
  try {
    const response = await alquranClient.get<{ code: number; data: AlQuranSurahPayload[] }>('/surah');
    return response.data.data.map((item) => ({
      number: item.number,
      name: item.name,
      englishName: item.englishName,
      englishNameTranslation: item.englishNameTranslation,
      numberOfAyahs: item.numberOfAyahs,
      revelationType: item.revelationType,
    }));
  } catch (error) {
    throw new Error(`Failed to retrieve surah index: ${error instanceof Error ? error.message : String(error)}`);
  }
}

// ─── Complete Surah with Uthmani & Canonical Metadata ──────────────────────

export async function fetchSurah(
  surahNumber: number,
  edition = 'quran-uthmani'
): Promise<{ surah: Surah; ayahs: Ayah[] }> {
  try {
    const response = await alquranClient.get<{
      code: number;
      data: AlQuranSurahPayload & { ayahs: AlQuranAyahPayload[] };
    }>(`/surah/${surahNumber}/${edition}`);

    const raw = response.data.data;
    const surah: Surah = {
      number: raw.number,
      name: raw.name,
      englishName: raw.englishName,
      englishNameTranslation: raw.englishNameTranslation,
      numberOfAyahs: raw.numberOfAyahs,
      revelationType: raw.revelationType,
    };

    const ayahs: Ayah[] = raw.ayahs.map((a) => {
      const cleanText = stripOpeningBasmalahFromAyah(surahNumber, a.numberInSurah, a.text);
      return {
        number: a.number,
        numberInSurah: a.numberInSurah,
        surah: surahNumber,
        text: cleanText,
        textUthmani: cleanText,
        juz: a.juz,
        manzil: a.manzil,
        page: a.page,
        ruku: a.ruku,
        hizbQuarter: a.hizbQuarter,
        sajda: a.sajda,
      };
    });

    return { surah, ayahs };
  } catch (error) {
    throw new Error(`Failed to fetch Surah ${surahNumber}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

// ─── Single Ayah Detail ─────────────────────────────────────────────────────

export async function fetchAyah(
  surahNumber: number,
  ayahNumber: number,
  edition = 'quran-uthmani'
): Promise<Ayah> {
  try {
    const response = await alquranClient.get<{
      code: number;
      data: AlQuranAyahPayload;
    }>(`/ayah/${surahNumber}:${ayahNumber}/${edition}`);

    const a = response.data.data;
    const cleanText = stripOpeningBasmalahFromAyah(surahNumber, a.numberInSurah, a.text);
    return {
      number: a.number,
      numberInSurah: a.numberInSurah,
      surah: surahNumber,
      text: cleanText,
      textUthmani: cleanText,
      juz: a.juz,
      manzil: a.manzil,
      page: a.page,
      ruku: a.ruku,
      hizbQuarter: a.hizbQuarter,
      sajda: a.sajda,
    };
  } catch (error) {
    throw new Error(`Failed to fetch Ayah ${surahNumber}:${ayahNumber}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

// ─── Ayah Translations ──────────────────────────────────────────────────────

export async function fetchTranslation(
  surahNumber: number,
  editionIdentifier = 'en.sahih'
): Promise<Translation[]> {
  try {
    const response = await alquranClient.get<{
      code: number;
      data: {
        number: number;
        edition: {
          identifier: string;
          language: string;
          name: string;
          englishName: string;
          type: 'translation';
        };
        ayahs: Array<{ number: number; numberInSurah: number; text: string }>;
      };
    }>(`/surah/${surahNumber}/${editionIdentifier}`);

    const data = response.data.data;
    return data.ayahs.map((a) => ({
      ayah: a.number,
      surah: surahNumber,
      numberInSurah: a.numberInSurah,
      text: a.text,
      language: data.edition.language,
      edition: {
        identifier: data.edition.identifier,
        language: data.edition.language,
        name: data.edition.name,
        englishName: data.edition.englishName,
        type: 'translation',
      },
    }));
  } catch (error) {
    throw new Error(`Failed to fetch translation for Surah ${surahNumber}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

// ─── Dual Fetch: Arabic Text & Translation Parallelism ─────────────────────

export async function fetchSurahWithTranslation(
  surahNumber: number,
  translationEdition = 'en.sahih'
): Promise<{ surah: Surah; ayahs: Ayah[]; translations: Translation[] }> {
  const [surahResult, translationResult] = await Promise.all([
    fetchSurah(surahNumber),
    fetchTranslation(surahNumber, translationEdition),
  ]);

  return {
    surah: surahResult.surah,
    ayahs: surahResult.ayahs,
    translations: translationResult,
  };
}

// ─── Tafsir Commentary ──────────────────────────────────────────────────────

export async function fetchTafsir(
  surahNumber: number,
  editionIdentifier = 'en.ibn-kathir'
): Promise<TafsirEntry[]> {
  try {
    const response = await alquranClient.get<{
      code: number;
      data: {
        edition: {
          identifier: string;
          language: string;
          name: string;
          englishName: string;
        };
        ayahs: Array<{ number: number; numberInSurah: number; text: string }>;
      };
    }>(`/surah/${surahNumber}/${editionIdentifier}`);

    const data = response.data.data;
    return data.ayahs.map((a) => ({
      ayah: a.number,
      surah: surahNumber,
      numberInSurah: a.numberInSurah,
      text: a.text,
      edition: {
        identifier: data.edition.identifier,
        language: data.edition.language,
        name: data.edition.name,
        englishName: data.edition.englishName,
        author: data.edition.englishName,
        type: 'tafsir',
      },
    }));
  } catch {
    return [];
  }
}

// ─── Word-by-Word Morphology & Lexicon via Quran.com API v4 ─────────────────

export async function fetchVerseWords(
  chapterNumber: number,
  verseNumber: number
): Promise<QuranWord[]> {
  try {
    const response = await quranComClient.get<{
      verse: QuranComVersePayload;
    }>(`/verses/by_key/${chapterNumber}:${verseNumber}`, {
      params: {
        language: 'en',
        words: true,
        word_fields: 'text_uthmani,transliteration,translation,root,lemma,char_type_name',
      },
    });

    const rawWords = response.data.verse.words || [];

    return rawWords
      .filter((w) => w.char_type_name !== 'end')
      .map((w, index) => {
        const arabicText = w.text_uthmani || w.text || '';
        const derivedRules = inferTajweedRulesFromGlyph(arabicText);

        const morphology: WordMorphology | undefined = w.root
          ? {
              root: w.root,
              lemma: w.lemma || '',
              pos: 'noun/verb/particle',
              features: {},
            }
          : undefined;

        return {
          id: w.id,
          position: w.position || index + 1,
          arabic: arabicText,
          transliteration: w.transliteration?.text || '',
          translation: w.translation?.text || '',
          root: w.root,
          lemma: w.lemma,
          morphology,
          tajweedRules: derivedRules,
          audioUrl: w.audio_url ? `https://audio.qurancdn.com/${w.audio_url}` : undefined,
          charTypeName: 'word',
        };
      });
  } catch {
    return [];
  }
}

// ─── Chapter-wide Word-by-Word Fetcher ──────────────────────────────────────

export async function fetchChapterWords(
  chapterNumber: number
): Promise<Map<number, QuranWord[]>> {
  const wordsByVerseMap = new Map<number, QuranWord[]>();

  try {
    const response = await quranComClient.get<{
      verses: QuranComVersePayload[];
    }>(`/verses/by_chapter/${chapterNumber}`, {
      params: {
        language: 'en',
        words: true,
        per_page: 300,
        word_fields: 'text_uthmani,transliteration,translation,root,lemma,char_type_name',
      },
    });

    for (const v of response.data.verses || []) {
      const parsedWords: QuranWord[] = (v.words || [])
        .filter((w) => w.char_type_name !== 'end')
        .map((w, index) => ({
          id: w.id,
          position: w.position || index + 1,
          arabic: w.text_uthmani || w.text || '',
          transliteration: w.transliteration?.text || '',
          translation: w.translation?.text || '',
          root: w.root,
          lemma: w.lemma,
          morphology: w.root
            ? {
                root: w.root,
                lemma: w.lemma || '',
                pos: 'standard',
                features: {},
              }
            : undefined,
          tajweedRules: inferTajweedRulesFromGlyph(w.text_uthmani || w.text || ''),
          audioUrl: w.audio_url ? `https://audio.qurancdn.com/${w.audio_url}` : undefined,
          charTypeName: 'word',
        }));

      wordsByVerseMap.set(v.verse_number, parsedWords);
    }
  } catch {
    // Graceful fallback to empty map; word-by-word gracefully degrades to string splitting
  }

  return wordsByVerseMap;
}

export interface MadaniPageLineWord {
  id: string;
  surah: number;
  ayah: number;
  position: number;
  lineNumber: number;
  text: string;
  isLastWordInAyah: boolean;
}

export async function fetchMadaniPageLines(
  pageNumber: number
): Promise<MadaniPageLineWord[]> {
  if (!Number.isFinite(pageNumber) || pageNumber < 1 || pageNumber > 604) {
    return [];
  }
  try {
    const res = await quranComClient.get<{ verses: QuranComVersePayload[] }>(
      `/verses/by_page/${Math.floor(pageNumber)}`,
      {
        params: {
          words: true,
          word_fields: 'line_number,text_uthmani',
          per_page: 50,
        },
      }
    );
    const verses = res.data?.verses ?? [];
    const out: MadaniPageLineWord[] = [];
    for (const v of verses) {
      const [sStr] = (v.verse_key || '1:1').split(':');
      const surah = Number(sStr) || 1;
      const wordList = (v.words || []).filter((w) => w.char_type_name !== 'end');
      wordList.forEach((w, idx) => {
        out.push({
          id: `${v.verse_key}:${w.position || idx + 1}`,
          surah,
          ayah: v.verse_number,
          position: w.position || idx + 1,
          lineNumber: w.line_number ?? 0,
          text: w.text_uthmani || w.text || '',
          isLastWordInAyah: idx === wordList.length - 1,
        });
      });
    }
    return out;
  } catch {
    return [];
  }
}

// ─── EveryAyah & Multi-CDN Direct Audio Stream URL Builder ──────────────────
import {
  getEveryAyahAyahUrl,
  getAyahAudioCandidateUrls,
} from '@/lib/audio/qariAudioResolver';

export function getAyahAudioUrl(
  surahNumber: number,
  ayahNumber: number,
  subfolder: string
): string {
  return getEveryAyahAyahUrl(subfolder, surahNumber, ayahNumber);
}

export { getAyahAudioCandidateUrls };

export const buildAyahAudioUrl = getAyahAudioUrl;
