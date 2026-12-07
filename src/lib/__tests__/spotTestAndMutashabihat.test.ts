import test from 'node:test';
import assert from 'node:assert/strict';
import {
  pickRandomHifzSpotTest,
  resolveSurahMeta,
} from '../hifz/hifzReviewEngine';
import {
  getCuratedMutashabihatDrills,
  gradeMutashabihatForkAttempt,
} from '../quran/mutashabihatDrills';

test('pickRandomHifzSpotTest selects non-final ayah within Surah/Juz scope and excludes current', () => {
  const pick1 = pickRandomHifzSpotTest({
    surahs: [112],
    excludeCurrent: { surah: 112, ayah: 1 },
    rng: () => 0.5,
  });
  const meta112 = resolveSurahMeta(112);
  assert.equal(pick1.surah, 112);
  assert.ok(pick1.fromAyah >= 2 && pick1.fromAyah <= meta112.numberOfAyahs - 1);
  assert.equal(pick1.hideWords, true);
  assert.equal(pick1.anchorMode, 'first-word');
  assert.equal(pick1.promptDurationMs, 2000);

  // Juz 30 scope (Surahs 78..114)
  const pickJuz30 = pickRandomHifzSpotTest({
    juz: 30,
    rng: () => 0.1,
  });
  assert.ok(pickJuz30.surah >= 78 && pickJuz30.surah <= 114);
  assert.ok(pickJuz30.fromAyah >= 1);
});

test('Mutashabihat fork drills identify diverging words and grade target vs twin crossover', () => {
  const drills = getCuratedMutashabihatDrills();
  const gardenDrill = drills.find((d) => d.id === 'baqarah-2-35-vs-araf-7-19');
  assert.ok(gardenDrill);
  assert.equal(gardenDrill!.target.surah, 2);
  assert.equal(gardenDrill!.target.ayah, 35);
  assert.equal(gardenDrill!.twin.surah, 7);
  assert.equal(gardenDrill!.twin.ayah, 19);
  assert.ok(gardenDrill!.targetForkWords.length > 0);
  assert.ok(gardenDrill!.sharedWords.length > 0);

  // Target branch pass: "وَكُلَا مِنْهَا رَغَدًا حَيْثُ شِئْتُمَا"
  const passGrade = gradeMutashabihatForkAttempt(
    gardenDrill!,
    'وكلا منها رغدا حيث شئتما ولا تقربا هذه الشجره'
  );
  assert.equal(passGrade.passed, true);
  assert.equal(passGrade.crossedOverToTwin, false);

  // Twin branch crossover: "فَكُلَا مِنْ حَيْثُ شِئْتُمَا"
  const twinGrade = gradeMutashabihatForkAttempt(
    gardenDrill!,
    'فكلا من حيث شئتما ولا تقربا هذه الشجره'
  );
  assert.equal(twinGrade.passed, false);
  assert.equal(twinGrade.crossedOverToTwin, true);
});
