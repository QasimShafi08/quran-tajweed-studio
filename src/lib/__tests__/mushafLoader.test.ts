import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMushafPageFromPayloads,
  type AlQuranCloudPageResponse,
  type QuranComPageResponse,
} from '../quran/mushafLoader';

test('buildMushafPageFromPayloads strips Basmalah on 2:1 and preserves on 1:1 and 9:1', () => {
  const aq: AlQuranCloudPageResponse = {
    data: {
      ayahs: [
        {
          number: 1,
          numberInSurah: 1,
          text: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
          juz: 1,
          surah: { number: 1, name: 'سُورَةُ ٱلْفَاتِحَةِ', englishName: 'Al-Fatihah' },
        },
        {
          number: 8,
          numberInSurah: 1,
          text: '[h[بِسْمِ]] [h[اللَّهِ]] [h[الرَّحْمَٰنِ]] [h[الرَّحِيمِ]] الم',
          juz: 1,
          surah: { number: 2, name: 'سُورَةُ البَقَرَةِ', englishName: 'Al-Baqarah' },
        },
        {
          number: 1236,
          numberInSurah: 1,
          text: 'بَرَاءَةٌ مِنَ اللَّهِ',
          juz: 10,
          surah: { number: 9, name: 'سُورَةُ التَّوْبَةِ', englishName: 'At-Tawbah' },
        },
      ],
    },
  };

  const page = buildMushafPageFromPayloads(2, aq, null);
  const s1 = page.words.filter((w) => w.surahNumber === 1);
  const s2 = page.words.filter((w) => w.surahNumber === 2);
  const s9 = page.words.filter((w) => w.surahNumber === 9);

  assert.equal(s1.length, 4);
  assert.equal(s2.length, 1);
  assert.equal(s2[0].plainText, 'الم');
  assert.equal(s9.length, 3);
});

test('buildMushafPageFromPayloads uses proportional line mapping and respects end-marker line', () => {
  const aq: AlQuranCloudPageResponse = {
    data: {
      ayahs: [
        {
          number: 1,
          numberInSurah: 1,
          text: 'قُلْ هُوَ اللَّهُ ۖ أَحَدٌ',
          juz: 30,
          surah: { number: 112, name: 'الإخلاص', englishName: 'Al-Ikhlas' },
        },
      ],
    },
  };

  // Quran.com has 3 word tokens + 1 end marker on line 5 (count mismatch due to waqf ۖ filtered)
  const qc: QuranComPageResponse = {
    verses: [
      {
        verse_key: '112:1',
        verse_number: 1,
        words: [
          { char_type_name: 'word', line_number: 3 },
          { char_type_name: 'word', line_number: 4 },
          { char_type_name: 'word', line_number: 4 },
          { char_type_name: 'end', line_number: 5 },
        ],
      },
    ],
  };

  const page = buildMushafPageFromPayloads(604, aq, qc);
  assert.equal(page.hasExactLines, true);
  // Standalone waqf mark ۖ is filtered out -> 4 valid words: قُلْ, هُوَ, اللَّهُ, أَحَدٌ
  assert.equal(page.words.length, 4);
  assert.equal(page.words[0].lineNumber, 3);
  assert.equal(page.words[3].isAyahEnd, true);
  // Final word inherits higher end-marker line_number (5) so word & badge stay together
  assert.equal(page.words[3].lineNumber, 5);
  assert.equal(page.reconciliationWarnings.length, 1);
});

test('buildMushafPageFromPayloads falls back cleanly when Quran.com v4 times out (null)', () => {
  const aq: AlQuranCloudPageResponse = {
    data: {
      ayahs: [
        {
          number: 1,
          numberInSurah: 1,
          text: 'وَالْعَصْرِ إِنَّ الْإِنسَانَ لَفِي خُسْرٍ',
          juz: 30,
          surah: { number: 103, name: 'العصر', englishName: 'Al-Asr' },
        },
      ],
    },
  };

  const page = buildMushafPageFromPayloads(601, aq, null);
  assert.equal(page.hasExactLines, false);
  assert.equal(page.words.length, 5);
  assert.equal(page.words[0].lineNumber, 1);
});
