import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  buildQuranIndexFromSurahs,
  findAnywhereInQuran,
} from '../quran/quranIndex';
import {
  BASMALAH,
  detectSessionDrift,
  evaluateRecitationGate,
  ISTIADHA,
} from '../asr/recitationGate';
import type { MushafPageData } from '../quran/mushafLoader';
import { normalizeArabicSkeleton } from '../asr/reshape';
import { SurahSwitchModal } from '../../components/recitation/SurahSwitchModal';

const SAMPLE_PAGE_112: MushafPageData = {
  pageNumber: 604,
  juzNumber: 30,
  headerSurahName: 'الإخلاص',
  hasExactLines: true,
  words: [],
  reconciliationWarnings: [],
  ayahs: [
    {
      ayahKey: '112:1',
      surahNumber: 112,
      ayahNumber: 1,
      surahNameArabic: 'الإخلاص',
      surahNameEnglish: 'Al-Ikhlas',
      normalizedWords: normalizeArabicSkeleton('قل هو الله احد'),
    },
    {
      ayahKey: '112:2',
      surahNumber: 112,
      ayahNumber: 2,
      surahNameArabic: 'الإخلاص',
      surahNameEnglish: 'Al-Ikhlas',
      normalizedWords: normalizeArabicSkeleton('الله الصمد'),
    },
    {
      ayahKey: '112:3',
      surahNumber: 112,
      ayahNumber: 3,
      surahNameArabic: 'الإخلاص',
      surahNameEnglish: 'Al-Ikhlas',
      normalizedWords: normalizeArabicSkeleton('لم يلد ولم يولد'),
    },
  ],
};

test('evaluateRecitationGate handles Istiadha+Basmalah, Istiadha-only, and direct ayah start', () => {
  // 1. Isti'adha + Basmalah + Ayah 1
  const full = evaluateRecitationGate({
    hypothesis: [...ISTIADHA, ...BASMALAH, 'قل', 'هو', 'الله'],
    pageData: SAMPLE_PAGE_112,
    expectedAyahIndex: 0,
  });
  assert.equal(full.istiMatched, true);
  assert.equal(full.basmMatched, true);
  assert.equal(full.status, 'locked');
  assert.equal(full.lockedAyahIndex, 0);
  assert.equal(full.lockedWordIndex, 0);

  // 2. Isti'adha only + Ayah 1
  const istiOnly = evaluateRecitationGate({
    hypothesis: [...ISTIADHA, 'قل', 'هو', 'الله'],
    pageData: SAMPLE_PAGE_112,
    expectedAyahIndex: 0,
  });
  assert.equal(istiOnly.istiMatched, true);
  assert.equal(istiOnly.basmMatched, false);
  assert.equal(istiOnly.status, 'locked');
  assert.equal(istiOnly.lockedAyahIndex, 0);

  // 3. Direct Ayah start (non-blocking)
  const direct = evaluateRecitationGate({
    hypothesis: ['قل', 'هو', 'الله'],
    pageData: SAMPLE_PAGE_112,
    expectedAyahIndex: 0,
  });
  assert.equal(direct.istiMatched, false);
  assert.equal(direct.basmMatched, false);
  assert.equal(direct.status, 'locked');
  assert.equal(direct.lockedAyahIndex, 0);
});

test('evaluateRecitationGate detects skipped ayahs without advancing lock', () => {
  // Expected ayah is 112:1 (index 0), but user jumped straight to 112:3 ("لم يلد ولم يولد")
  const res = evaluateRecitationGate({
    hypothesis: ['لم', 'يلد', 'ولم'],
    pageData: SAMPLE_PAGE_112,
    expectedAyahIndex: 0,
  });
  assert.equal(res.status, 'skipped_ayahs');
  assert.equal(res.lockedAyahIndex, null);
  assert.deepEqual(res.skippedAyahKeys, ['112:1', '112:2']);
});

test('findAnywhereInQuran matches cross-surah 3-4 word phrases and detectSessionDrift triggers switch', async () => {
  const index = await buildQuranIndexFromSurahs(
    [
      {
        number: 1,
        ayahs: [
          { numberInSurah: 1, page: 1, text: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ' },
          { numberInSurah: 2, page: 1, text: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ' },
        ],
      },
      {
        number: 112,
        ayahs: [
          { numberInSurah: 1, page: 604, text: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ قُلْ هُوَ اللَّهُ أَحَدٌ' },
        ],
      },
    ],
    false
  );

  const match = findAnywhereInQuran(['قل', 'هو', 'الله', 'احد'], 0.78, index);
  assert.ok(match !== null);
  assert.equal(match!.ref.surah, 112);
  assert.equal(match!.ref.ayah, 1);
  assert.equal(match!.ref.page, 604);
  assert.equal(match!.wordIndex, 0);
  assert.ok(match!.score > 0.9);

  // Mid-session drift detection when reciting Surah 112 while on Surah 1
  const drift = detectSessionDrift({
    hypothesis: ['كلام', 'مختلف', 'تماما', 'السوره', 'قل', 'هو', 'الله', 'احد'],
    expectedQueueWords: ['الحمد', 'لله', 'رب', 'العالمين'],
    currentSurah: 1,
    quranIndex: index,
    lastDriftCheckAtMs: 0,
    nowMs: 10_000,
  });
  assert.equal(drift.drifted, true);
  assert.equal(drift.crossSurahMatch?.ref.surah, 112);

  // SurahSwitchModal renders prompt and 4s countdown
  const html = renderToStaticMarkup(
    React.createElement(SurahSwitchModal, {
      match,
      onConfirm: () => {},
      onStay: () => {},
    })
  );
  assert.match(html, /Switch to Al-Ikhlas\?/);
  assert.match(html, /112:1 \(page 604\)/);
  assert.match(html, /Stay here/);
  assert.match(html, /Switch \(4\)/);
});
