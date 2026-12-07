import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TOTAL_MADANI_PAGES,
  computeKhatmahMetrics,
  createDefaultKhatmahPlan,
  getHizbForMadaniPage,
  getJuzForMadaniPage,
  markKhatmahPageRead,
} from '../study/khatmahPlanner';
import {
  VERSE_CARD_HEIGHT,
  VERSE_CARD_WIDTH,
  computeVerseCardLayout,
  renderVerseCardPngBlob,
} from '../mushaf/verseCardRenderer';

test('khatmahPlanner computes daily quota, remaining pages today, and ahead/behind status', () => {
  const plan = createDefaultKhatmahPlan('2026-12-01');
  assert.equal(plan.targetDays, 30);
  assert.equal(plan.currentPage, 1);

  const day1 = computeKhatmahMetrics(plan, '2026-12-01');
  assert.equal(day1.dailyQuota, 21); // ceil(604 / 30) = 21
  assert.equal(day1.pagesLeftToday, 21);
  assert.equal(day1.status, 'on_track');

  // Mark 5 pages read on day 1
  let updated = plan;
  for (let p = 1; p <= 5; p += 1) {
    updated = markKhatmahPageRead(updated, p);
  }
  assert.equal(updated.currentPage, 6);
  assert.equal(updated.completedPages.length, 5);

  const after5 = computeKhatmahMetrics(updated, '2026-12-01');
  assert.equal(after5.pagesLeftToday, 16);

  // Day 3 with only 5 pages read is behind
  const day3 = computeKhatmahMetrics(updated, '2026-12-03');
  assert.equal(day3.expectedPagesByToday, 63);
  assert.equal(day3.status, 'behind');
});

test('getJuzForMadaniPage and getHizbForMadaniPage map 1..604 accurately', () => {
  assert.equal(getJuzForMadaniPage(1), 1);
  assert.equal(getHizbForMadaniPage(1), 1);

  assert.equal(getJuzForMadaniPage(22), 2);
  assert.equal(getJuzForMadaniPage(582), 30);

  assert.equal(getJuzForMadaniPage(TOTAL_MADANI_PAGES), 30);
  assert.equal(getHizbForMadaniPage(TOTAL_MADANI_PAGES), 60);
});

test('computeVerseCardLayout produces 1080x1350 layout with wrapped Arabic/translation and SSR guard', async () => {
  const layout = computeVerseCardLayout({
    arabicText: 'قُلْ هُوَ اللَّهُ أَحَدٌ اللَّهُ الصَّمَدُ لَمْ يَلِدْ وَلَمْ يُولَدْ',
    translationText:
      'Say, He is Allah, who is One, Allah, the Eternal Refuge. He neither begets nor is born.',
    surahName: 'Al-Ikhlas',
    surahNumber: 112,
    ayahNumber: 1,
    style: 'emerald_dark',
  });

  assert.equal(layout.width, VERSE_CARD_WIDTH);
  assert.equal(layout.height, VERSE_CARD_HEIGHT);
  assert.equal(layout.headerText, 'Al-Ikhlas • Ayah 1');
  assert.match(layout.footerText, /Itqan/);
  assert.ok(layout.arabicLines.length >= 1);
  assert.ok(layout.translationLines.length >= 1);

  // SSR guard returns null cleanly without document
  assert.equal(
    await renderVerseCardPngBlob({
      arabicText: 'قُلْ هُوَ اللَّهُ أَحَدٌ',
      translationText: 'Say, He is Allah, One.',
      surahName: 'Al-Ikhlas',
      surahNumber: 112,
      ayahNumber: 1,
    }),
    null
  );
});
