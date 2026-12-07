import test from 'node:test';
import assert from 'node:assert/strict';
import { useArabicComprehensionStore } from '../study/arabicComprehensionStore';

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
