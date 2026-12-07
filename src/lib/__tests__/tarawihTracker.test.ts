import test from 'node:test';
import assert from 'node:assert/strict';
import {
  stepTarawihAutoFollow,
  useTarawihStore,
} from '../study/tarawihTracker';
import { buildQuranIndexFromSurahs } from '../quran/quranIndex';

test('useTarawihStore tracks Night 1-30, Rakaat rollover, and night progress', () => {
  const st = useTarawihStore.getState();
  st.setActiveNight(15);
  assert.equal(useTarawihStore.getState().activeNight, 15);

  // Clamp out-of-range night
  st.setActiveNight(99);
  assert.equal(useTarawihStore.getState().activeNight, 30);

  st.setRakaatTarget(8);
  st.setActiveNight(3);
  assert.equal(useTarawihStore.getState().currentRakaah, 0);

  st.stepRakaat(2);
  st.stepRakaat(2);
  st.stepRakaat(2);
  st.stepRakaat(2);
  assert.equal(useTarawihStore.getState().currentRakaah, 8);

  // Rollover past 8 resets to 0
  st.stepRakaat(2);
  assert.equal(useTarawihStore.getState().currentRakaah, 0);

  st.recordNightProgress(3, 5, 84);
  st.setLastStoppedLocation({ surah: 4, ayah: 12, page: 84 });
  const updated = useTarawihStore.getState();
  assert.deepEqual(updated.nights[3]?.completedJuz, [5]);
  assert.deepEqual(updated.nights[3]?.completedPages, [84]);
  assert.deepEqual(updated.lastStoppedLocation, { surah: 4, ayah: 12, page: 84 });
});

test('stepTarawihAutoFollow jumps across Surahs when Imam transitions from Al-Fatihah', async () => {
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

  const follow = stepTarawihAutoFollow('قل هو الله احد', 1, 2, index);
  assert.equal(follow.matched, true);
  assert.equal(follow.jumpedSurah, true);
  assert.equal(follow.surah, 112);
  assert.equal(follow.ayah, 1);
  assert.equal(follow.page, 604);
});
