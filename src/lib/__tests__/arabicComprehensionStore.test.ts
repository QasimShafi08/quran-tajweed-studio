import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mergeFsrsDeckIntoComprehensionState,
  useArabicComprehensionStore,
} from '../study/arabicComprehensionStore';
import {
  applyComprehensionMasteryToCard,
  buildInitialFsrsDeck,
  fsrsCardToComprehensionLevel,
  migrateLegacyComprehensionToFsrs,
  reviewFsrsCard,
} from '../arabic/fsrsEngine';

test('useArabicComprehensionStore manages scaffolding and recall toggles', () => {
  const st = useArabicComprehensionStore.getState();
  assert.equal(st.toggles.showWordGloss, true);
  assert.equal(st.toggles.showRootFamilies, true);
  assert.equal(st.toggles.showPartOfSpeech, true);
  assert.equal(st.toggles.hideTranslationForRecall, false);

  st.toggleSetting('hideTranslationForRecall');
  assert.equal(
    useArabicComprehensionStore.getState().toggles.hideTranslationForRecall,
    true
  );

  st.toggleSetting('showWordGloss');
  assert.equal(useArabicComprehensionStore.getState().toggles.showWordGloss, false);

  // Restore defaults
  st.toggleSetting('hideTranslationForRecall');
  st.toggleSetting('showWordGloss');
});

test('useArabicComprehensionStore updates word/root mastery and summary counts', () => {
  const st = useArabicComprehensionStore.getState();
  st.setWordMastery('root-rhm', 'mastered');
  st.setWordMastery('root-ilm', 'familiar');
  st.setWordMastery('root-hmd', 'needs_review');

  const updated = useArabicComprehensionStore.getState();
  assert.equal(updated.wordMastery['root-rhm'], 'mastered');
  assert.equal(updated.wordMastery['root-ilm'], 'familiar');
  assert.equal(updated.wordMastery['root-hmd'], 'needs_review');
  assert.ok(updated.studiedRootIds.includes('root-rhm'));

  const summary = updated.getMasterySummary();
  assert.ok(summary.mastered >= 1);
  assert.ok(summary.familiar >= 1);
  assert.ok(summary.needsReview >= 1);
});

test('bidirectional FSRS <-> comprehension mastery adapter migrates legacy keys without overwriting reviewed cards', () => {
  const nowMs = 1_700_000_000_000;
  let deck = buildInitialFsrsDeck(nowMs);
  const cardIds = Object.keys(deck.cards);
  assert.ok(cardIds.length >= 3);
  const [idMastered, idFamiliar, idNeedsReview] = cardIds;

  // Pre-review idMastered in FSRS as 'good' (learning) to verify legacy migration does not overwrite it.
  deck.cards[idMastered] = reviewFsrsCard(deck.cards[idMastered], 'good', nowMs);

  const { deck: migrated, migratedCount } = migrateLegacyComprehensionToFsrs(
    deck,
    {
      [idMastered]: 'needs_review', // should NOT overwrite already-reviewed FSRS card
      [idFamiliar]: 'familiar',
      [idNeedsReview]: 'needs_review',
      'non-lexicon-custom-key': 'mastered', // ignored safely by FSRS deck migration
    },
    nowMs
  );

  assert.equal(migratedCount, 2);
  assert.equal(fsrsCardToComprehensionLevel(migrated.cards[idMastered]), 'familiar');
  assert.equal(fsrsCardToComprehensionLevel(migrated.cards[idFamiliar]), 'familiar');
  assert.equal(fsrsCardToComprehensionLevel(migrated.cards[idNeedsReview]), 'needs_review');

  // Apply explicit mastered level via comprehension adapter -> FSRS card becomes mastered.
  migrated.cards[idNeedsReview] = applyComprehensionMasteryToCard(
    migrated.cards[idNeedsReview],
    'mastered',
    nowMs + 1000
  );
  assert.equal(migrated.cards[idNeedsReview].state, 'mastered');
  assert.equal(fsrsCardToComprehensionLevel(migrated.cards[idNeedsReview]), 'mastered');

  // Merge FSRS deck back into comprehension state while preserving custom non-lexicon keys.
  const merged = mergeFsrsDeckIntoComprehensionState(
    {
      wordMastery: { 'non-lexicon-custom-key': 'familiar' },
      studiedRootIds: ['non-lexicon-custom-key'],
      toggles: {
        showWordGloss: true,
        showRootFamilies: true,
        showPartOfSpeech: true,
        hideTranslationForRecall: false,
      },
    },
    migrated
  );

  assert.equal(merged.wordMastery['non-lexicon-custom-key'], 'familiar');
  assert.equal(merged.wordMastery[idNeedsReview], 'mastered');
  assert.equal(merged.wordMastery[idFamiliar], 'familiar');
  assert.ok(merged.studiedRootIds.includes(idNeedsReview));
});
