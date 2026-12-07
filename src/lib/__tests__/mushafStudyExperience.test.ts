import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MUSHAF_THEME_STYLES,
  loadMushafTheme,
} from '../mushaf/mushafTheme';
import {
  clearTafsirMemoryCache,
  fetchAyahTafsirAndTranslation,
} from '../api/tafsirService';
import { useMushafStudyStore } from '../stores/mushafStudyStore';

test('mushafTheme provides Sepia parchment palette and defaults to sepia in read mode', () => {
  assert.equal(MUSHAF_THEME_STYLES.sepia.containerBg, '#F7EFE0');
  assert.equal(MUSHAF_THEME_STYLES.sepia.textColor, '#2B2118');
  assert.equal(loadMushafTheme('read'), 'sepia');
});

test('mushafStudyStore supports bookmark toggle and personal note CRUD per (surah, ayah)', () => {
  const st = useMushafStudyStore.getState();
  assert.equal(st.isBookmarked(112, 1), false);

  const added = st.toggleBookmark(112, 1);
  assert.equal(added, true);
  assert.equal(useMushafStudyStore.getState().isBookmarked(112, 1), true);

  const removed = useMushafStudyStore.getState().toggleBookmark(112, 1);
  assert.equal(removed, false);
  assert.equal(useMushafStudyStore.getState().isBookmarked(112, 1), false);

  st.setNote(112, 1, 'Focus on Qalqalah on احد');
  assert.equal(useMushafStudyStore.getState().getNote(112, 1), 'Focus on Qalqalah on احد');

  st.deleteNote(112, 1);
  assert.equal(useMushafStudyStore.getState().getNote(112, 1), '');
});

test('fetchAyahTafsirAndTranslation caches responses in memory and falls back cleanly on error', async () => {
  clearTafsirMemoryCache();
  let fetchCalls = 0;

  const mockFetch = (async () => {
    fetchCalls += 1;
    return {
      ok: true,
      json: async () => ({
        verse: {
          translations: [{ text: '<p>Say, "He is Allah, [who is] One,"</p>' }],
          tafsirs: [{ text: '<div>Concise Al-Mukhtasar explanation.</div>' }],
        },
      }),
    } as unknown as Response;
  }) as unknown as typeof fetch;

  const first = await fetchAyahTafsirAndTranslation(112, 1, {
    fetchImpl: mockFetch,
    skipIdb: true,
  });
  assert.equal(first.source, 'quran.com');
  assert.equal(first.translationText, 'Say, "He is Allah, [who is] One,"');
  assert.equal(first.tafsirText, 'Concise Al-Mukhtasar explanation.');
  assert.equal(fetchCalls, 1);

  // Second call hits memory cache
  const second = await fetchAyahTafsirAndTranslation(112, 1, {
    fetchImpl: mockFetch,
    skipIdb: true,
  });
  assert.equal(second.translationText, first.translationText);
  assert.equal(fetchCalls, 1);

  // Network failure returns fallback without throwing
  const fallback = await fetchAyahTafsirAndTranslation(112, 2, {
    fetchImpl: (async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch,
    skipIdb: true,
  });
  assert.equal(fallback.source, 'fallback');
  assert.match(fallback.translationText, /112:2/);
});
