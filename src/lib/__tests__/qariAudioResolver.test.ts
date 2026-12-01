import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CANONICAL_QARI_SLUGS,
  normalizeEveryAyahSlug,
  getEveryAyahAyahUrl,
  getIslamicNetworkAyahUrl,
  getAyahAudioCandidateUrls,
} from '../audio/qariAudioResolver';

test('CANONICAL_QARI_SLUGS includes all 10 verified EveryAyah folders and Islamic Network editions', () => {
  assert.equal(CANONICAL_QARI_SLUGS.length, 10);
  const slugs = new Set(CANONICAL_QARI_SLUGS.map((q) => q.everyAyahSlug));
  for (const expected of [
    'Husary_128kbps',
    'Minshawy_Murattal_128kbps',
    'Abdul_Basit_Murattal_192kbps',
    'Alafasy_128kbps',
    'Abdurrahmaan_As-Sudais_192kbps',
    'Saood_ash-Shuraym_128kbps',
    'Ghamadi_40kbps',
    'Ahmed_ibn_Ali_al-Ajamy_128kbps',
    'MaherAlMuaiqly128kbps',
    'Yasser_Ad-Dussary_128kbps',
  ]) {
    assert.ok(slugs.has(expected), `Missing verified Qari slug: ${expected}`);
  }
});

test('normalizeEveryAyahSlug maps legacy folder names cleanly', () => {
  assert.equal(normalizeEveryAyahSlug('Sudais_192kbps'), 'Abdurrahmaan_As-Sudais_192kbps');
  assert.equal(normalizeEveryAyahSlug('Shuraym_128kbps'), 'Saood_ash-Shuraym_128kbps');
  assert.equal(normalizeEveryAyahSlug('Abdul_Basit_Murattal_128kbps'), 'Abdul_Basit_Murattal_192kbps');
  assert.equal(normalizeEveryAyahSlug('Yasser_Ad-Dossari_128kbps'), 'Yasser_Ad-Dussary_128kbps');
});

test('getAyahAudioCandidateUrls builds deterministic multi-CDN failover chain ending in Husary/Alafasy', () => {
  const urls = getAyahAudioCandidateUrls('Ghamadi_40kbps', 1, 1);
  assert.equal(urls[0], getEveryAyahAyahUrl('Ghamadi_40kbps', 1, 1));
  assert.equal(urls[1], getIslamicNetworkAyahUrl('ar.saadalghamdi', 1, 1));
  assert.ok(urls.includes('https://everyayah.com/data/Husary_128kbps/001001.mp3'));
  assert.ok(urls.includes('https://everyayah.com/data/Alafasy_128kbps/001001.mp3'));
  assert.ok(urls.includes('https://cdn.islamic.network/quran/audio/128/ar.alafasy/1.mp3'));
});
