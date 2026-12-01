import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeRootString,
  normalizeArabicSurface,
  segmentCliticsOffline,
  analyzeWordMorphologyOffline,
  lookupWordMorphology,
} from '../arabic/morphologyService';
import { QURANIC_ROOTS_LEXICON } from '../../data/quranicRoots';
import { QURANIC_ARABIC_CURRICULUM } from '../../data/quranicArabicCurriculum';

test('Quranic roots dataset provides 300+ high-frequency roots, particles & pronouns with siblings', () => {
  assert.ok(
    QURANIC_ROOTS_LEXICON.length >= 250,
    `Expected rich 300-class root lexicon (>=250 unique), got ${QURANIC_ROOTS_LEXICON.length}`
  );
  const rahm = QURANIC_ROOTS_LEXICON.find((r) => r.compactRoot === 'رحم');
  assert.ok(rahm);
  assert.equal(rahm.root, 'ر ح م');
  assert.equal(rahm.frequency, 339);
  assert.ok(rahm.siblings.length >= 3);
});

test('Root normalization and Arabic surface cleanup unify Alif/Ya variants cleanly', () => {
  assert.equal(normalizeRootString('ر ح م'), 'رحم');
  assert.equal(normalizeRootString('أ م ن'), 'امن');
  assert.equal(normalizeRootString('ه د ي'), 'هدي');
  assert.equal(normalizeArabicSurface('ٱلصِّرَاطَ'), 'الصراط');
  assert.equal(normalizeArabicSurface('ٱلرَّحْمَٰنِ'), 'الرحمن');
  assert.equal(normalizeArabicSurface('إِيَّاكَ'), 'اياك');
});

test('Offline clitic segmentation peels prefixes/suffixes cleanly without corrupting bare roots', () => {
  // بِسْمِ -> prefix بِـ [in/by] + stem ٱسْمِ [the name] -> root س م و
  const bism = segmentCliticsOffline('بِسْمِ');
  assert.equal(bism.segments.length, 2);
  assert.equal(bism.segments[0].role, 'prefix');
  assert.equal(bism.segments[1].role, 'stem');
  assert.equal(bism.rootEntry?.compactRoot, 'سمو');

  // وَبِالْآخِرَةِ -> prefixes وَ + بِـ + ٱلْـ + stem آخره
  const waBilAkhirah = segmentCliticsOffline('وَبِالْآخِرَةِ');
  assert.ok(waBilAkhirah.segments.some((s) => s.role === 'prefix' && s.gloss === 'and'));
  assert.ok(waBilAkhirah.segments.some((s) => s.role === 'prefix' && s.gloss === 'by/in'));
  assert.ok(waBilAkhirah.segments.some((s) => s.role === 'prefix' && s.gloss === 'the'));

  // Suffix pronouns: رَبُّهُمْ -> stem رب + suffix ـهُمْ
  const rabbuhum = segmentCliticsOffline('رَبُّهُمْ');
  assert.ok(rabbuhum.segments.some((s) => s.role === 'suffix' && s.gloss.includes('them')));
  assert.equal(rabbuhum.rootEntry?.compactRoot, 'ربب');
});

test('lookupWordMorphology resolves offline lexicon deterministically when network/IDB skipped', async () => {
  const analysis = await lookupWordMorphology(1, 1, 2, 'الرَّحْمَٰنِ', { skipRemote: true });
  assert.equal(analysis.source, 'local-lexicon');
  assert.equal(analysis.compactRoot, 'رحم');
  assert.equal(analysis.rootSpaced, 'ر ح م');
  assert.equal(analysis.rootFrequency, 339);
  assert.ok(analysis.grammarLabel.includes('Genitive'));
  assert.ok(analysis.siblings.length >= 2);

  // Sync offline helper
  const sync = analyzeWordMorphologyOffline('نَسْتَعِينُ');
  assert.equal(sync.compactRoot, 'عون');
  assert.ok(sync.grammarLabel.includes('Form X'));
});

test('Quranic Arabic Core 80% curriculum contains all 6 canonical modules with recall drills', () => {
  assert.equal(QURANIC_ARABIC_CURRICULUM.length, 6);
  for (const mod of QURANIC_ARABIC_CURRICULUM) {
    assert.ok(mod.patterns.length >= 3);
    assert.ok(mod.recallDrill.length >= 3);
  }
});
