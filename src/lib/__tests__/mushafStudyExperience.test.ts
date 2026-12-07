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

test('fetchAyahTafsirAndTranslation prefers configured server cache and falls back to Quran.com v4', async () => {
  clearTafsirMemoryCache();
  const requestedUrls: string[] = [];

  const mockFetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    requestedUrls.push(url);
    if (url.startsWith('https://api.example.com/v1/tafsir/mukhtasar/1/2')) {
      return { ok: false, status: 502 } as unknown as Response;
    }
    return {
      ok: true,
      json: async () => ({
        verse: {
          translations: [{ text: '<p>[All] praise is [due] to Allah, Lord of the worlds</p>' }],
          tafsirs: [{ text: '<p>Concise Al-Mukhtasar commentary on 1:2.</p>' }],
        },
      }),
    } as unknown as Response;
  }) as unknown as typeof fetch;

  const res = await fetchAyahTafsirAndTranslation(1, 2, {
    fetchImpl: mockFetch,
    skipIdb: true,
    serverBaseUrl: 'https://api.example.com',
  });

  assert.equal(requestedUrls.length, 2);
  assert.ok(requestedUrls[0].includes('/v1/tafsir/mukhtasar/1/2'));
  assert.ok(requestedUrls[1].includes('api.quran.com/api/v4/verses/by_key/1:2'));
  assert.equal(res.source, 'quran.com');
  assert.equal(res.editionLabel, 'Al-Mukhtasar fi Tafsir · Sahih International');
  assert.equal(res.viaServerCache, false);
});
