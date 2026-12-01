import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BASMALAH_RULES_AND_EXCEPTIONS,
  HAFS_TAJWEED_EXCEPTIONS,
  findHafsExceptionsForWord,
  getBasmalahPolicyForSurah,
} from '../../data/tajweedExceptions';
import { analyzeAyahHafsExceptions } from '../tajweedRules';

test('Basmalah policy handles Al-Fatihah 1:1, At-Tawbah 9:1, and An-Naml 27:30 accurately', () => {
  assert.equal(getBasmalahPolicyForSurah(1, 1), 'fatihah_ayah_1');
  assert.equal(getBasmalahPolicyForSurah(9, 1), 'omit_tawbah');
  assert.equal(getBasmalahPolicyForSurah(27, 30), 'embedded_27_30');
  assert.equal(getBasmalahPolicyForSurah(2, 1), 'standard_header');
  assert.ok(BASMALAH_RULES_AND_EXCEPTIONS.length >= 5);
  const tawbahEntry = BASMALAH_RULES_AND_EXCEPTIONS.find((b) => b.id === 'basmalah_tawbah_9_1');
  assert.equal(tawbahEntry?.validPatterns?.length, 3);
  const baynEntry = BASMALAH_RULES_AND_EXCEPTIONS.find((b) => b.id === 'basmalah_bayn_as_suratayn');
  assert.equal(baynEntry?.validPatterns?.length, 3);
  assert.ok(baynEntry?.forbiddenPattern);
});

test('Izhar Mutlaq, Idgham Mutajanisayn/Mutaqaribayn, and 4 Saktat match exact contexts', () => {
  for (const w of ['الدُّنْيَا', 'بُنْيَانٌ', 'قِنْوَانٌ', 'صِنْوَانٌ']) {
    const matches = findHafsExceptionsForWord(w);
    assert.ok(matches.some((m) => m.category === 'izhar_mutlaq'), `Expected Izhar Mutlaq for ${w}`);
  }

  assert.ok(findHafsExceptionsForWord('أَحَطتُ', 27, 22).some((m) => m.category === 'idgham_mutajanisayn'));
  assert.ok(findHafsExceptionsForWord('بَسَطتَ', 5, 28).some((m) => m.category === 'idgham_mutajanisayn'));
  assert.ok(findHafsExceptionsForWord('ارْكَب', 11, 42).some((m) => m.category === 'idgham_mutajanisayn'));
  assert.ok(findHafsExceptionsForWord('نَخْلُقكُّم', 77, 20).some((m) => m.category === 'idgham_mutaqaribayn'));

  assert.ok(findHafsExceptionsForWord('عِوَجًا', 18, 1).some((m) => m.category === 'sakt'));
  assert.ok(findHafsExceptionsForWord('مَّرْقَدِنَا', 36, 52).some((m) => m.category === 'sakt'));
  assert.ok(findHafsExceptionsForWord('مَنْ', 75, 27).some((m) => m.category === 'sakt'));
  assert.ok(findHafsExceptionsForWord('بَلْ', 83, 14).some((m) => m.category === 'sakt'));
});

test('Imalah, Tashil, Ishmam, Naql, Alifat as-Sab, Sad/Seen, Istila Ra, Silah & Muqattaat match', () => {
  assert.ok(findHafsExceptionsForWord('مَجْرَاهَا', 11, 41).some((m) => m.id === 'riwayah_imalah_majraha'));
  assert.ok(findHafsExceptionsForWord('أَأَعْجَمِيٌّ', 41, 44).some((m) => m.id === 'riwayah_tashil_aajamiyyun'));
  assert.ok(findHafsExceptionsForWord('تَأْمَنَّا', 12, 11).some((m) => m.id === 'riwayah_ishmam_tamanna'));
  assert.ok(findHafsExceptionsForWord('الِاسْمُ', 49, 11).some((m) => m.id === 'riwayah_naql_bisalismu'));
  assert.ok(findHafsExceptionsForWord('سَلَاسِلَا', 76, 4).some((m) => m.category === 'alifat_saba'));
  assert.ok(findHafsExceptionsForWord('وَيَبْصُطُ', 2, 245).some((m) => m.category === 'sad_seen'));
  assert.ok(findHafsExceptionsForWord('قِرْطَاسٍ', 6, 7).some((m) => m.category === 'ra_istila'));
  assert.ok(findHafsExceptionsForWord('يَرْضَهُ', 39, 7).some((m) => m.category === 'silah_exception'));
  assert.ok(findHafsExceptionsForWord('يس', 36, 1).some((m) => m.category === 'muqattaat_izhar'));
  assert.ok(HAFS_TAJWEED_EXCEPTIONS.length >= 18);

  const ayahScan = analyzeAyahHafsExceptions(['قُلْ', 'لَا', 'تَأْمَنَّا'], 12, 11);
  assert.equal(ayahScan.length, 1);
  assert.equal(ayahScan[0].exception.id, 'riwayah_ishmam_tamanna');
});
