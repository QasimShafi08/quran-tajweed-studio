import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildKhutbahSegment,
  formatKhutbahMarkdown,
  interceptQuranQuotation,
  isKhutbahChunkSilent,
  loadKhutbahSessions,
  type KhutbahSession,
} from '../audio/khutbahLiveEngine';
import { buildQuranIndexFromSurahs } from '../quran/quranIndex';

test('isKhutbahChunkSilent gates silent frames and passes voiced frames', () => {
  const silent = new Float32Array(1024);
  assert.equal(isKhutbahChunkSilent(silent, 0.003), true);

  const voiced = new Float32Array(1024);
  for (let i = 0; i < voiced.length; i += 1) {
    voiced[i] = 0.12 * Math.sin((2 * Math.PI * 200 * i) / 16000);
  }
  assert.equal(isKhutbahChunkSilent(voiced, 0.003), false);
});

test('interceptQuranQuotation and buildKhutbahSegment cite >=3 matching Quran words', async () => {
  const index = await buildQuranIndexFromSurahs(
    [
      {
        number: 112,
        ayahs: [
          {
            numberInSurah: 1,
            page: 604,
            text: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ قُلْ هُوَ اللَّهُ أَحَدٌ',
          },
        ],
      },
    ],
    false
  );

  const quranSeg = buildKhutbahSegment({
    arabicText: 'قال الله تعالى قل هو الله احد',
    translatedText: '[EN] Allah says...',
    quranIndex: index,
    quranTranslation: 'Say, "He is Allah, [who is] One,"',
    atMs: 1000,
  });
  assert.equal(quranSeg.isQuranQuote, true);
  assert.equal(quranSeg.citation?.surah, 112);
  assert.equal(quranSeg.citation?.ayah, 1);
  assert.equal(quranSeg.citation?.page, 604);

  const nonQuran = interceptQuranQuotation('أيها الإخوة الكرام اتقوا الله في أعمالكم', index);
  assert.equal(nonQuran.isQuranQuote, false);
});

test('formatKhutbahMarkdown formats quotes and translations and SSR loadKhutbahSessions is safe', () => {
  assert.deepEqual(loadKhutbahSessions(), []);

  const session: KhutbahSession = {
    id: 'khutbah-1',
    date: '2026-12-06',
    title: "Jumu'ah Khutbah (2026-12-06)",
    targetLang: 'en',
    segments: [
      {
        id: 's1',
        atMs: 1000,
        arabicText: 'اتقوا الله حق تقاته',
        translatedText: '[EN] Reminder on Taqwa',
        isQuranQuote: false,
      },
      {
        id: 's2',
        atMs: 2000,
        arabicText: 'قل هو الله احد',
        translatedText: '',
        isQuranQuote: true,
        citation: { surah: 112, ayah: 1, page: 604 },
        quranTranslation: 'Say, He is Allah, One.',
      },
    ],
  };

  const md = formatKhutbahMarkdown(session);
  assert.match(md, /# Jumu'ah Khutbah/);
  assert.match(md, /\[Quran 112:1\]/);
  assert.match(md, /Say, He is Allah, One\./);
});
