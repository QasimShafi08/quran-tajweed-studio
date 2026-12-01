// ============================================================================
// lib/arabic/morphologyService.ts — Offline 300-Root + Al-Nuqta Morphology Engine
// ============================================================================

import {
  QURANIC_ROOTS_BY_COMPACT,
  QURANIC_ROOTS_BY_LEMMA,
  type QuranicRootEntry,
  type SiblingWordExample,
} from '../../data/quranicRoots';
import {
  cacheVerseMorphology,
  getCachedVerseMorphology,
} from '../offline/storage';

export interface CliticSegment {
  arabic: string;
  role: 'prefix' | 'stem' | 'suffix';
  gloss: string;
}

export interface WordMorphologyAnalysis {
  arabicWord: string;
  englishMeaning: string;
  rootSpaced: string | null;
  compactRoot: string | null;
  rootFrequency: number | null;
  grammarLabel: string;
  verbForms: string[];
  segments: CliticSegment[];
  siblings: SiblingWordExample[];
  source: 'al-nuqta-cached' | 'al-nuqta-live' | 'local-lexicon';
}

interface AlNuqtaSegmentPayload {
  tag?: string;
  pos?: string;
  form_arabic?: string;
  lemma_arabic?: string;
  root_arabic?: string;
  features_raw?: string;
  features?: Record<string, string>;
}

interface AlNuqtaWordPayload {
  position: number;
  translation?: string;
  segments?: AlNuqtaSegmentPayload[];
}

const ARABIC_DIACRITICS_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

/** Normalizes any Arabic root string into compact consonant letters (e.g. "ر ح م" -> "رحم"). */
export function normalizeRootString(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(ARABIC_DIACRITICS_RE, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, '')
    .trim();
}

/** Formats compact root into canonical spaced Arabic root letters ("رحم" -> "ر ح م"). */
export function formatSpacedRoot(compact: string): string {
  return Array.from(compact).join(' ');
}

export function normalizeArabicSurface(word: string): string {
  if (!word) return '';
  return word
    .replace(ARABIC_DIACRITICS_RE, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/[^\u0621-\u064A]/g, '')
    .trim();
}

const PREFIX_GLOSSES: Array<{ prefix: string; arabicLabel: string; gloss: string }> = [
  { prefix: 'و', arabicLabel: 'وَ', gloss: 'and' },
  { prefix: 'ف', arabicLabel: 'فَ', gloss: 'then/so' },
  { prefix: 'ب', arabicLabel: 'بِـ', gloss: 'by/in' },
  { prefix: 'ل', arabicLabel: 'لِـ', gloss: 'for/to' },
  { prefix: 'ك', arabicLabel: 'كَـ', gloss: 'like' },
  { prefix: 'س', arabicLabel: 'سَـ', gloss: 'will' },
];

const SUFFIX_GLOSSES: Array<{ suffix: string; arabicLabel: string; gloss: string }> = [
  { suffix: 'هم', arabicLabel: 'ـهُمْ', gloss: 'them/their' },
  { suffix: 'كم', arabicLabel: 'ـكُمْ', gloss: 'you/your (pl.)' },
  { suffix: 'نا', arabicLabel: 'ـنَا', gloss: 'us/our' },
  { suffix: 'ها', arabicLabel: 'ـهَا', gloss: 'her/its' },
  { suffix: 'ني', arabicLabel: 'ـنِي', gloss: 'me' },
  { suffix: 'ه', arabicLabel: 'ـهُ', gloss: 'him/his' },
  { suffix: 'ك', arabicLabel: 'ـكَ', gloss: 'you/your' },
];

// Special orthographic clitic contractions in Uthmani Quran
const SPECIAL_FUSED_WORDS: Record<
  string,
  { segments: CliticSegment[]; rootCompact: string; grammarLabel: string; meaning: string }
> = {
  بسم: {
    segments: [
      { arabic: 'بِـ', role: 'prefix', gloss: 'in/by' },
      { arabic: 'ٱسْمِ', role: 'stem', gloss: 'the name' },
    ],
    rootCompact: 'سمو',
    grammarLabel: 'Preposition + Noun · Genitive (مجرور)',
    meaning: 'In (the) name',
  },
  لله: {
    segments: [
      { arabic: 'لِـ', role: 'prefix', gloss: 'to/for' },
      { arabic: 'ٱللَّهِ', role: 'stem', gloss: 'Allah' },
    ],
    rootCompact: 'اله',
    grammarLabel: 'Preposition + Proper Noun · Genitive (مجرور)',
    meaning: 'to Allah / for Allah',
  },
  بالله: {
    segments: [
      { arabic: 'بِـ', role: 'prefix', gloss: 'in/by' },
      { arabic: 'ٱللَّهِ', role: 'stem', gloss: 'Allah' },
    ],
    rootCompact: 'اله',
    grammarLabel: 'Preposition + Proper Noun · Genitive (مجرور)',
    meaning: 'in Allah / by Allah',
  },
  تالله: {
    segments: [
      { arabic: 'تَـ', role: 'prefix', gloss: 'by (oath)' },
      { arabic: 'ٱللَّهِ', role: 'stem', gloss: 'Allah' },
    ],
    rootCompact: 'اله',
    grammarLabel: 'Oath Particle + Proper Noun · Genitive (مجرور)',
    meaning: 'By Allah',
  },
  اياك: {
    segments: [
      { arabic: 'إِيَّا', role: 'stem', gloss: 'only (object marker)' },
      { arabic: 'كَ', role: 'suffix', gloss: 'You' },
    ],
    rootCompact: 'انت',
    grammarLabel: 'Detached Accusative Pronoun (ضمير نصب)',
    meaning: 'You alone',
  },
  اهدنا: {
    segments: [
      { arabic: 'اِهْدِ', role: 'stem', gloss: 'guide' },
      { arabic: 'نَا', role: 'suffix', gloss: 'us' },
    ],
    rootCompact: 'هدي',
    grammarLabel: 'Form I Verb · Imperative (فعل أمر) + 1p Object',
    meaning: 'Guide us',
  },
  انعمت: {
    segments: [
      { arabic: 'أَنْعَمْ', role: 'stem', gloss: 'bestowed favor' },
      { arabic: 'تَ', role: 'suffix', gloss: 'You' },
    ],
    rootCompact: 'نعم',
    grammarLabel: 'Form IV Verb · Perfect (فعل ماضٍ)',
    meaning: 'You bestowed favor',
  },
  نستعين: {
    segments: [
      { arabic: 'نَـ', role: 'prefix', gloss: 'we' },
      { arabic: 'سْتَعِينُ', role: 'stem', gloss: 'seek help' },
    ],
    rootCompact: 'عون',
    grammarLabel: 'Form X Verb · Imperfect (فعل مضارع)',
    meaning: 'we ask for help',
  },
};

function findBestLexiconEntry(stem: string): QuranicRootEntry | null {
  if (!stem) return null;
  const byLemma = QURANIC_ROOTS_BY_LEMMA.get(stem);
  if (byLemma) return byLemma;
  const byRoot = QURANIC_ROOTS_BY_COMPACT.get(stem);
  if (byRoot) return byRoot;

  // Heuristic consonantal subsequence match for triliteral roots in the 300-root lexicon
  // Strip weak/prefix letters commonly added in verbal/nominal patterns (ت م ا و ي ن س)
  const strippedConsonants = stem.replace(/[اوي]/g, '');
  if (strippedConsonants.length === 3 && QURANIC_ROOTS_BY_COMPACT.has(strippedConsonants)) {
    return QURANIC_ROOTS_BY_COMPACT.get(strippedConsonants) ?? null;
  }

  return null;
}

/**
 * Segments attached prefixes (وَ, فَ, بِـ, لِـ, كَـ, سَـ, الـ) and suffixed pronouns (ـهُ, ـهُمْ, ـنَا, etc.)
 * locally offline and maps the core stem against the 300-root Quranic lexicon.
 */
export function segmentCliticsOffline(arabicWord: string): {
  segments: CliticSegment[];
  stemNormalized: string;
  rootEntry: QuranicRootEntry | null;
  hasDefiniteArticle: boolean;
} {
  const norm = normalizeArabicSurface(arabicWord);
  if (!norm) {
    return { segments: [], stemNormalized: '', rootEntry: null, hasDefiniteArticle: false };
  }

  const fused = SPECIAL_FUSED_WORDS[norm];
  if (fused) {
    return {
      segments: fused.segments,
      stemNormalized: norm,
      rootEntry: QURANIC_ROOTS_BY_COMPACT.get(fused.rootCompact) ?? null,
      hasDefiniteArticle: false,
    };
  }

  // If the word is a short bare 2-3 letter stem or a standalone particle/pronoun, return directly
  const directMatch = findBestLexiconEntry(norm);
  if (
    directMatch &&
    (norm.length <= 3 || directMatch.posCategory === 'particle' || directMatch.posCategory === 'pronoun') &&
    !norm.startsWith('ال')
  ) {
    return {
      segments: [{ arabic: arabicWord, role: 'stem', gloss: directMatch.meaning }],
      stemNormalized: norm,
      rootEntry: directMatch,
      hasDefiniteArticle: false,
    };
  }

  // Fallback check: accusative tanween trailing Alif (e.g. شيئا -> شيء, قولا -> قول, امرا -> امر)
  if (!directMatch && norm.length >= 4 && norm.endsWith('ا')) {
    const withoutTanweenAlif = norm.slice(0, -1);
    const alifMatch = findBestLexiconEntry(withoutTanweenAlif);
    if (alifMatch) {
      return {
        segments: [{ arabic: arabicWord, role: 'stem', gloss: alifMatch.meaning }],
        stemNormalized: withoutTanweenAlif,
        rootEntry: alifMatch,
        hasDefiniteArticle: false,
      };
    }
  }

  // Fallback check: لِـ + ٱلْـ assimilation (e.g. للناس -> لـ + الناس, للمتقين -> لـ + المتقين)
  if (norm.startsWith('لل') && norm.length >= 5) {
    const stemAfterLil = norm.slice(2);
    const lilEntry = findBestLexiconEntry(stemAfterLil);
    if (lilEntry) {
      return {
        segments: [
          { arabic: 'لِـ', role: 'prefix', gloss: 'for/to' },
          { arabic: 'ٱلْـ', role: 'prefix', gloss: 'the' },
          { arabic: stemAfterLil, role: 'stem', gloss: lilEntry.meaning },
        ],
        stemNormalized: stemAfterLil,
        rootEntry: lilEntry,
        hasDefiniteArticle: true,
      };
    }
  }

  const prefixes: CliticSegment[] = [];
  const suffixes: CliticSegment[] = [];
  let remaining = norm;
  let hasDefiniteArticle = false;

  // 1. Check conjunction prefix وَ / فَ followed by another segment or known stem
  if (remaining.length >= 3) {
    for (const p of PREFIX_GLOSSES.slice(0, 2)) {
      if (remaining.startsWith(p.prefix)) {
        const tail = remaining.slice(1);
        if (tail.startsWith('ال') || findBestLexiconEntry(tail) || tail.length >= 3) {
          prefixes.push({ arabic: p.arabicLabel, role: 'prefix', gloss: p.gloss });
          remaining = tail;
          break;
        }
      }
    }
  }

  // 2. Check preposition / future proclitic بِـ / لِـ / كَـ / سَـ
  if (remaining.length >= 3) {
    for (const p of PREFIX_GLOSSES.slice(2)) {
      if (remaining.startsWith(p.prefix)) {
        const tail = remaining.slice(1);
        const tailNoAl = tail.startsWith('ال') ? tail.slice(2) : tail;
        if (tail.startsWith('ال') || findBestLexiconEntry(tail) || findBestLexiconEntry(tailNoAl)) {
          prefixes.push({ arabic: p.arabicLabel, role: 'prefix', gloss: p.gloss });
          remaining = tail;
          break;
        }
      }
    }
  }

  // 3. Check definite article الـ
  if (remaining.startsWith('ال') && remaining.length >= 4) {
    const candidateWithoutAl = remaining.slice(2);
    // Protect words like الله or الذي unless they strip to a clean noun stem
    if (remaining !== 'الله' && remaining !== 'الذي' && remaining !== 'الذين' && remaining !== 'التي') {
      hasDefiniteArticle = true;
      prefixes.push({ arabic: 'ٱلْـ', role: 'prefix', gloss: 'the' });
      remaining = candidateWithoutAl;
    }
  }

  // 4. Check attached object/possessive suffix pronouns (even if inflected word was in lemma table,
  // peel suffix cleanly whenever stripping reveals the underlying valid stem!)
  if (remaining.length >= 4 && directMatch?.posCategory !== 'particle' && directMatch?.posCategory !== 'pronoun') {
    for (const s of SUFFIX_GLOSSES) {
      if (remaining.endsWith(s.suffix) && remaining.length - s.suffix.length >= 2) {
        const base = remaining.slice(0, remaining.length - s.suffix.length);
        const baseEntry = findBestLexiconEntry(base);
        if (baseEntry || (!QURANIC_ROOTS_BY_LEMMA.has(remaining) && base.length >= 3)) {
          suffixes.unshift({ arabic: s.arabicLabel, role: 'suffix', gloss: s.gloss });
          remaining = base;
          break;
        }
      }
    }
  }

  const rootEntry = findBestLexiconEntry(remaining) ?? findBestLexiconEntry(norm);
  const stemGloss = rootEntry?.meaning ?? 'root stem';

  const segments: CliticSegment[] = [
    ...prefixes,
    { arabic: arabicWord, role: 'stem', gloss: stemGloss },
    ...suffixes,
  ];

  // If clitics were peeled cleanly off `norm`, show clean normalized stem label when multi-part
  if ((prefixes.length > 0 || suffixes.length > 0) && remaining) {
    segments[prefixes.length] = {
      arabic: remaining,
      role: 'stem',
      gloss: stemGloss,
    };
  }

  return { segments, stemNormalized: remaining, rootEntry, hasDefiniteArticle };
}

function inferOfflineGrammarLabel(arabicWord: string, entry: QuranicRootEntry | null): string {
  if (entry?.posCategory === 'particle') return 'Particle / Function Word (حرف)';
  if (entry?.posCategory === 'pronoun') return 'Pronoun / Reference (ضمير)';

  const lastChar = arabicWord.slice(-1);
  let caseTag = '';
  if (lastChar === '\u0650' || lastChar === '\u064D') caseTag = 'Genitive (مجرور)';
  else if (lastChar === '\u064F' || lastChar === '\u064C') caseTag = 'Nominative (مرفوع)';
  else if (lastChar === '\u064E' || lastChar === '\u064B') caseTag = 'Accusative (منصوب)';

  if (entry?.posCategory === 'verb') {
    const formPrefix = entry.verbForms[0] ? `${entry.verbForms[0].split(' ')[0]} ${entry.verbForms[0].split(' ')[1] ?? ''}`.trim() : 'Verb';
    return `${formPrefix} · Verbal Morphology`;
  }
  return caseTag ? `Noun · ${caseTag}` : 'Noun (اسم)';
}

/**
 * Pure offline morphological analyzer backed by the 300+ root Quranic lexicon & clitic rules.
 */
export function analyzeWordMorphologyOffline(arabicWord: string): WordMorphologyAnalysis {
  const norm = normalizeArabicSurface(arabicWord);
  const fused = SPECIAL_FUSED_WORDS[norm];
  if (fused) {
    const entry = QURANIC_ROOTS_BY_COMPACT.get(fused.rootCompact) ?? null;
    return {
      arabicWord,
      englishMeaning: fused.meaning,
      rootSpaced: entry?.root ?? formatSpacedRoot(fused.rootCompact),
      compactRoot: fused.rootCompact,
      rootFrequency: entry?.frequency ?? null,
      grammarLabel: fused.grammarLabel,
      verbForms: entry?.verbForms ?? [],
      segments: fused.segments,
      siblings: entry?.siblings ?? [],
      source: 'local-lexicon',
    };
  }

  const { segments, rootEntry } = segmentCliticsOffline(arabicWord);

  return {
    arabicWord,
    englishMeaning: rootEntry?.meaning ?? 'Quranic lexical word',
    rootSpaced: rootEntry?.root ?? null,
    compactRoot: rootEntry?.compactRoot ?? null,
    rootFrequency: rootEntry?.frequency ?? null,
    grammarLabel: inferOfflineGrammarLabel(arabicWord, rootEntry),
    verbForms: rootEntry?.verbForms ?? [],
    segments,
    siblings: rootEntry?.siblings ?? [],
    source: 'local-lexicon',
  };
}

const VERB_FORM_ROMAN: Record<string, string> = {
  '1': 'Form I',
  '2': 'Form II',
  '3': 'Form III',
  '4': 'Form IV',
  '5': 'Form V',
  '6': 'Form VI',
  '7': 'Form VII',
  '8': 'Form VIII',
  '9': 'Form IX',
  '10': 'Form X',
};

function formatNuqtaGrammarTag(stemSeg: AlNuqtaSegmentPayload | undefined): string {
  if (!stemSeg) return 'Word Stem';
  const raw = stemSeg.features_raw ?? '';
  const features = stemSeg.features ?? {};

  const formMatch = raw.match(/\bVF:(\d+)\b/);
  const vf = formMatch ? VERB_FORM_ROMAN[formMatch[1]] : null;

  let basePos = stemSeg.pos || 'Word';
  if (vf && basePos.toLowerCase().includes('verb')) {
    basePos = `${vf} Verb`;
  }

  const parts: string[] = [basePos];
  if (features.aspect) {
    parts.push(features.aspect);
  } else if (raw.includes('|IMPF')) {
    parts.push('Imperfect');
  } else if (raw.includes('|PERF')) {
    parts.push('Perfect');
  } else if (raw.includes('|IMPV')) {
    parts.push('Imperative');
  }

  const caseVal = features.case;
  if (caseVal === 'Genitive') parts.push('Genitive (مجرور)');
  else if (caseVal === 'Nominative') parts.push('Nominative (مرفوع)');
  else if (caseVal === 'Accusative') parts.push('Accusative (منصوب)');
  else if (raw.includes('|GEN')) parts.push('Genitive (مجرور)');
  else if (raw.includes('|NOM')) parts.push('Nominative (مرفوع)');
  else if (raw.includes('|ACC')) parts.push('Accusative (منصوب)');

  return parts.join(' · ');
}

function buildFromNuqtaWord(
  arabicWord: string,
  payload: AlNuqtaWordPayload,
  source: 'al-nuqta-cached' | 'al-nuqta-live'
): WordMorphologyAnalysis {
  const offlineFallback = analyzeWordMorphologyOffline(arabicWord);
  const segs = payload.segments ?? [];
  const stemSeg = segs.find((s) => s.tag !== 'PREFIX' && s.tag !== 'SUFFIX') ?? segs[0];

  const compactRoot = stemSeg?.root_arabic
    ? normalizeRootString(stemSeg.root_arabic)
    : offlineFallback.compactRoot;
  const rootEntry = compactRoot ? QURANIC_ROOTS_BY_COMPACT.get(compactRoot) ?? null : null;

  const parsedSegments: CliticSegment[] =
    segs.length > 0
      ? segs.map((s) => {
          const role: CliticSegment['role'] =
            s.tag === 'PREFIX' ? 'prefix' : s.tag === 'SUFFIX' ? 'suffix' : 'stem';
          let gloss = role === 'stem' ? payload.translation ?? offlineFallback.englishMeaning : '';
          if (role === 'prefix') {
            const raw = s.features_raw ?? '';
            if (raw.includes('bi+')) gloss = 'by/in';
            else if (raw.includes('li+')) gloss = 'for/to';
            else if (raw.includes('wa+')) gloss = 'and';
            else if (raw.includes('fa+')) gloss = 'then';
            else if (raw.includes('Al+')) gloss = 'the';
            else gloss = 'prefix';
          } else if (role === 'suffix') {
            gloss = 'pronoun';
          }
          return {
            arabic: s.form_arabic || s.lemma_arabic || arabicWord,
            role,
            gloss,
          };
        })
      : offlineFallback.segments;

  return {
    arabicWord,
    englishMeaning: payload.translation || offlineFallback.englishMeaning,
    rootSpaced:
      (compactRoot ? rootEntry?.root ?? formatSpacedRoot(compactRoot) : null) ??
      offlineFallback.rootSpaced,
    compactRoot: compactRoot || offlineFallback.compactRoot,
    rootFrequency: rootEntry?.frequency ?? offlineFallback.rootFrequency,
    grammarLabel: stemSeg ? formatNuqtaGrammarTag(stemSeg) : offlineFallback.grammarLabel,
    verbForms: rootEntry?.verbForms ?? offlineFallback.verbForms,
    segments: parsedSegments,
    siblings:
      rootEntry?.siblings && rootEntry.siblings.length > 0
        ? rootEntry.siblings
        : offlineFallback.siblings,
    source,
  };
}

const memVerseCache = new Map<string, AlNuqtaWordPayload[]>();

/**
 * Looks up full word anatomy: checks in-memory/IndexedDB cache + 300-root local lexicon first,
 * falling back cleanly to `https://al-nuqta.com/api/v1/verses/${surah}:${ayah}/morphology`
 * when online and caching the full ayah in IndexedDB for offline reuse.
 */
export async function lookupWordMorphology(
  surah: number,
  ayah: number,
  wordIndex: number,
  arabicWord: string,
  options?: { skipRemote?: boolean }
): Promise<WordMorphologyAnalysis> {
  const key = `${surah}:${ayah}`;
  const targetPos = wordIndex + 1;

  // 1. Check in-memory verse cache
  const memWords = memVerseCache.get(key);
  if (memWords) {
    const match = memWords.find((w) => w.position === targetPos) ?? memWords[wordIndex];
    if (match) return buildFromNuqtaWord(arabicWord, match, 'al-nuqta-cached');
  }

  // 2. Check IndexedDB offline store
  try {
    const cached = await getCachedVerseMorphology(surah, ayah);
    if (cached && Array.isArray(cached.words) && cached.words.length > 0) {
      const typed = cached.words as AlNuqtaWordPayload[];
      memVerseCache.set(key, typed);
      const match = typed.find((w) => w.position === targetPos) ?? typed[wordIndex];
      if (match) return buildFromNuqtaWord(arabicWord, match, 'al-nuqta-cached');
    }
  } catch {
    // Ignore IDB availability errors (e.g. private mode / Node test environment)
  }

  // 3. Fallback to Al-Nuqta API when online, caching parsed ayah for future offline use
  if (!options?.skipRemote && typeof fetch !== 'undefined' && typeof window !== 'undefined') {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2800);
    try {
      const res = await fetch(`https://al-nuqta.com/api/v1/verses/${surah}:${ayah}/morphology`, {
        signal: controller.signal,
      });
      if (res.ok) {
        const json = (await res.json()) as { data?: { words?: AlNuqtaWordPayload[] } };
        const words = json?.data?.words;
        if (Array.isArray(words) && words.length > 0) {
          memVerseCache.set(key, words);
          cacheVerseMorphology(surah, ayah, words).catch(() => {});
          const match = words.find((w) => w.position === targetPos) ?? words[wordIndex];
          if (match) return buildFromNuqtaWord(arabicWord, match, 'al-nuqta-live');
        }
      }
    } catch {
      // Offline or aborted -> instant local fallback below
    } finally {
      clearTimeout(timer);
    }
  }

  return analyzeWordMorphologyOffline(arabicWord);
}
