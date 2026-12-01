import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HAFS_TAJWEED_EXCEPTIONS,
  getExceptionsForAyah,
  matchWordTajweedException,
} from '../../data/tajweedExceptions';
import {
  detectWordTajweedRules,
  stripOpeningBasmalahFromAyah,
  computeCompositeWordScore,
} from '../tajweedRules';

test('getExceptionsForAyah returns exact Basmalah, Sakt, and Shatibiyyah entries by surah & ayah', () => {
  const fatihah = getExceptionsForAyah(1, 1);
  assert.ok(fatihah.some((e) => e.id === 'basmalah-fatihah-ayah-1'));

  const tawbah = getExceptionsForAyah(9, 1);
  assert.ok(tawbah.some((e) => e.id === 'basmalah-tawbah-omitted'));

  const naml30 = getExceptionsForAyah(27, 30);
  assert.ok(naml30.some((e) => e.id === 'basmalah-naml-mid-ayah'));

  const kahf = getExceptionsForAyah(18, 1);
  assert.ok(kahf.some((e) => e.id === 'sakt-kahf-iwaja'));
});

test('matchWordTajweedException resolves global and location-specific Hafs exceptions', () => {
  const dunya = matchWordTajweedException(2, 85, 'الدُّنْيَا');
  assert.equal(dunya?.id, 'izhar-mutlaq-dunya');

  const majreha = matchWordTajweedException(11, 41, 'مَجْرَاهَا');
  assert.equal(majreha?.id, 'imalah-kubra-majreha');

  const ahattu = matchWordTajweedException(27, 22, 'أَحَطتُ');
  assert.equal(ahattu?.id, 'idgham-naqis-ahattu');

  const empty = matchWordTajweedException(1, 1, '۞');
  assert.equal(empty, undefined);
  assert.ok(HAFS_TAJWEED_EXCEPTIONS.length >= 30);
});

test('detectWordTajweedRules attaches Hafs exception metadata and applies suppressStandardRuleIds', () => {
  // 27:22 أَحَطتُ suppresses qalqalah_sughra and attaches Idgham Naqis exception
  const ahattuRules = detectWordTajweedRules('أَحَطتُ', 0, undefined, undefined, false, {
    surahNumber: 27,
    ayahNumber: 22,
  });
  assert.ok(!ahattuRules.some((r) => r.kind === 'qalqalah_sughra'));
  assert.equal(ahattuRules[0]?.exception?.id, 'idgham-naqis-ahattu');

  // 11:41 مَجْرَاهَا suppresses raa_ahkam (tafkheem_ra) & madd_tabii (madd_tabii_pure_alif)
  const majrehaRules = detectWordTajweedRules('مَجْرَاهَا', 0, undefined, undefined, false, {
    surahNumber: 11,
    ayahNumber: 41,
  });
  assert.ok(!majrehaRules.some((r) => r.kind === 'raa_ahkam'));
  assert.equal(majrehaRules[0]?.exception?.id, 'imalah-kubra-majreha');
});

test('stripOpeningBasmalahFromAyah separates Surah 2-114 opening Basmalah and ungraded trailing words have zero penalty', () => {
  const ahzab1 = stripOpeningBasmalahFromAyah(
    33,
    1,
    'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ يَا أَيُّهَا النَّبِيُّ'
  );
  assert.equal(ahzab1, 'يَا أَيُّهَا النَّبِيُّ');

  const fatihah1 = stripOpeningBasmalahFromAyah(
    1,
    1,
    'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ'
  );
  assert.equal(fatihah1, 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ');

  const ungraded = computeCompositeWordScore({
    wordIndex: 5,
    rules: [],
    phonemeSettled: false,
    ungraded: true,
    engineWordFlagged: true,
    engineSiteReasons: ['Vowel omitted'],
    engineMaddRatio: null,
    engineMaddFlagged: false,
    engineQalqalahFlagged: false,
  });
  assert.equal(ungraded.status, 'ungraded');
  assert.equal(ungraded.score, 100);
  assert.deepEqual(ungraded.reasons, ['Not yet recited']);
});
