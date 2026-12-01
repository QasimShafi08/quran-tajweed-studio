import test from 'node:test';
import assert from 'node:assert/strict';
import { RECITATION_MECHANICS_PILLARS } from '../../data/recitationMechanicsCurriculum';
import { MAQAM_CURRICULUM } from '../../data/maqamCurriculum';

test('RECITATION_MECHANICS_PILLARS defines all 5 pillars with complete 4-stage pedagogy', () => {
  assert.equal(RECITATION_MECHANICS_PILLARS.length, 5);
  for (const pillar of RECITATION_MECHANICS_PILLARS) {
    assert.ok(pillar.understand.principle.length > 20);
    assert.ok(pillar.hearQari.surah >= 1 && pillar.hearQari.ayah >= 1);
    assert.ok(pillar.hearQari.qariSlug.length > 0);
    assert.ok(pillar.speakAndVerify.prompt.length > 10);
    assert.ok(pillar.teachBackCheck.options.length >= 3);
    assert.ok(
      pillar.teachBackCheck.correctIndex >= 0 &&
        pillar.teachBackCheck.correctIndex < pillar.teachBackCheck.options.length
    );
  }
});

test('MAQAM_CURRICULUM covers all 8 canonical Maqamat with human Qari anchors and Jins intervals', () => {
  assert.equal(MAQAM_CURRICULUM.length, 8);
  const ids = new Set(MAQAM_CURRICULUM.map((m) => m.id));
  for (const expected of ['bayati', 'rast', 'hijaz', 'nahawand', 'saba', 'sikah', 'ajam', 'kurd']) {
    assert.ok(ids.has(expected as typeof MAQAM_CURRICULUM[number]['id']), `Missing Maqam ${expected}`);
  }
  for (const m of MAQAM_CURRICULUM) {
    assert.ok(m.jinsIntervals.length >= 3);
    assert.ok(m.anchorQariSlug.length > 0);
    assert.ok(m.anchorSurah >= 1 && m.anchorAyah >= 1);
  }
});
