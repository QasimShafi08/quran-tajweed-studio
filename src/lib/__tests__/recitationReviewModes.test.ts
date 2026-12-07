import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  loadEngineSettingsFromStorage,
  useEngineSettingsStore,
} from '../stores/engineSettingsStore';
import {
  computeSessionRecallMetrics,
  exportSanitizedFlaggedAiErrors,
  useMistakeHistoryStore,
} from '../stores/mistakeHistoryStore';
import {
  buildPageContinuousTarget,
  stepContinuousPageRecitation,
} from '../audio/continuousPageRecitation';
import type { MushafWord } from '../quran/mushafLoader';
import type { HydratedMushafWord } from '../quran/mushafHydration';
import { RecitationModeBar } from '../../components/mushaf/RecitationModeBar';
import { WordMistakePopover } from '../../components/mushaf/WordMistakePopover';
import { SessionReviewSummaryModal } from '../../components/mushaf/SessionReviewSummaryModal';

function makeWord(
  surah: number,
  ayah: number,
  wordIndex: number,
  text: string
): MushafWord {
  const ayahKey = `${surah}:${ayah}`;
  return {
    id: `${ayahKey}:${wordIndex}`,
    surahNumber: surah,
    ayahNumber: ayah,
    ayahKey,
    wordIndex,
    text,
    plainText: text,
    normalizedText: text,
    lineNumber: 1,
    isAyahEnd: false,
    status: 'idle',
  };
}

test('engineSettingsStore switches cleanly between hifz_tarteel and acoustic_studio presets', () => {
  const ssrDefaults = loadEngineSettingsFromStorage();
  assert.equal(ssrDefaults.recitationReviewMode, 'acoustic_studio');
  assert.equal(ssrDefaults.hifzTashkeelStrict, true);
  assert.equal(ssrDefaults.hifzHaltOnMistake, false);

  const store = useEngineSettingsStore.getState();
  store.resetEngineSettings();

  store.setRecitationReviewMode('hifz_tarteel');
  let cur = useEngineSettingsStore.getState();
  assert.equal(cur.recitationReviewMode, 'hifz_tarteel');
  assert.equal(cur.hideWords, true);
  assert.equal(cur.sessionScope, 'full_page');
  assert.equal(cur.instantMistakeMode, true);
  assert.equal(cur.tajweedDspEnabled, false);
  assert.equal(cur.postTakeHarakahEnabled, false);
  assert.equal(cur.maqamContourEnabled, false);

  store.setHifzHaltOnMistake(true);
  cur = useEngineSettingsStore.getState();
  assert.equal(cur.hifzHaltOnMistake, true);
  assert.equal(cur.haltOnMistake, true);

  store.setRecitationReviewMode('acoustic_studio');
  cur = useEngineSettingsStore.getState();
  assert.equal(cur.recitationReviewMode, 'acoustic_studio');
  assert.equal(cur.hideWords, false);
  assert.equal(cur.tajweedDspEnabled, true);
  assert.equal(cur.postTakeHarakahEnabled, true);
  assert.equal(cur.maqamContourEnabled, true);
  assert.equal(cur.autoReverifyOnStop, true);

  store.resetEngineSettings();
});

test('mistakeHistoryStore records, dismisses, flags AI errors, and recalculates recall metrics', () => {
  const store = useMistakeHistoryStore.getState();
  store.resetAllMistakes();

  store.recordMistake({
    id: 'm1',
    sessionId: 'sess-1',
    mode: 'hifz_tarteel',
    surah: 1,
    ayah: 1,
    wordKey: '1:1:1',
    wordIndex: 1,
    mistakeType: 'substituted',
    expectedText: 'ٱلْحَمْدُ',
    heardText: 'الشكر',
    timestampMs: 1000,
    wordSpanMs: { startMs: 400, endMs: 900 },
  });
  store.recordMistake({
    id: 'm2',
    sessionId: 'sess-1',
    mode: 'hifz_tarteel',
    surah: 1,
    ayah: 2,
    wordKey: '1:2:0',
    wordIndex: 0,
    mistakeType: 'omitted',
    expectedText: 'رَبِّ',
    heardText: 'Skipped',
    timestampMs: 2000,
  });

  let metrics = computeSessionRecallMetrics({
    totalExpectedWords: 10,
    entries: useMistakeHistoryStore.getState().entries,
    sessionId: 'sess-1',
  });
  assert.equal(metrics.activeMistakeCount, 2);
  assert.equal(metrics.memoryRecallPct, 80);
  assert.deepEqual(metrics.missedAyahKeys, ['1:1', '1:2']);

  store.dismissMistake('m1');
  metrics = computeSessionRecallMetrics({
    totalExpectedWords: 10,
    entries: useMistakeHistoryStore.getState().entries,
    sessionId: 'sess-1',
  });
  assert.equal(metrics.activeMistakeCount, 1);
  assert.equal(metrics.dismissedCount, 1);
  assert.equal(metrics.memoryRecallPct, 90);
  assert.deepEqual(metrics.missedAyahKeys, ['1:2']);

  store.flagAiError('m2', 'Background noise triggered false omission');
  const sanitized = exportSanitizedFlaggedAiErrors(useMistakeHistoryStore.getState().entries);
  assert.equal(sanitized.length, 1);
  assert.equal(sanitized[0].id, 'm2');
  assert.equal(sanitized[0].mistakeType, 'omitted');

  store.resetAllMistakes();
});

test('continuousPageRecitation advances across ayahs, reveals words, and supports halt vs continue', () => {
  const pageWords: MushafWord[] = [
    makeWord(1, 1, 0, 'بسم'),
    makeWord(1, 1, 1, 'الله'),
    makeWord(1, 2, 0, 'الحمد'),
    makeWord(1, 2, 1, 'لله'),
  ];

  const fullTarget = buildPageContinuousTarget(pageWords, { scope: 'full_page' });
  assert.equal(fullTarget.words.length, 4);
  assert.deepEqual(fullTarget.ayahKeys, ['1:1', '1:2']);

  const rangeTarget = buildPageContinuousTarget(pageWords, {
    scope: 'custom_range',
    customRange: { fromAyah: 2, toAyah: 2 },
  });
  assert.equal(rangeTarget.words.length, 2);

  // Non-halting substitution on word 1:2:0 continues to 1:2:1
  const nonHalt = stepContinuousPageRecitation({
    targetWords: fullTarget.words,
    spokenTranscript: 'بسم الله الشكر لله',
    currentWordStateMap: new Map(),
    currentRevealedWordIds: new Set(),
    currentCursorWordId: '1:1:0',
    haltOnMistake: false,
    tashkeelStrict: true,
  });
  assert.equal(nonHalt.haltedWordId, null);
  assert.equal(nonHalt.detectedMistakes.length, 1);
  assert.equal(nonHalt.detectedMistakes[0].wordId, '1:2:0');
  assert.equal(nonHalt.nextWordStateMap.get('1:1:0')?.status, 'ok');
  assert.equal(nonHalt.nextWordStateMap.get('1:2:1')?.status, 'ok');
  assert.equal(nonHalt.nextRevealedWordIds.has('1:2:1'), true);
  assert.equal(nonHalt.pageCompleted, true);

  // Halting on mistake holds cursor at 1:2:0 and does not lock 1:2:1
  const halted = stepContinuousPageRecitation({
    targetWords: fullTarget.words,
    spokenTranscript: 'بسم الله الشكر لله',
    currentWordStateMap: new Map(),
    currentRevealedWordIds: new Set(),
    currentCursorWordId: '1:1:0',
    haltOnMistake: true,
    tashkeelStrict: true,
  });
  assert.equal(halted.haltedWordId, '1:2:0');
  assert.equal(halted.nextCursorWordId, '1:2:0');
  assert.equal(halted.pageCompleted, false);
});

test('RecitationModeBar, 4-action WordMistakePopover, and SessionReviewSummaryModal render cleanly', () => {
  const barHtml = renderToStaticMarkup(
    React.createElement(RecitationModeBar, {
      reviewMode: 'hifz_tarteel',
      sessionScope: 'full_page',
      hifzHaltOnMistake: true,
      hifzTashkeelStrict: true,
      hideWords: true,
      activeMistakeCount: 2,
      onChangeReviewMode: () => {},
      onChangeScope: () => {},
      onToggleHaltOnMistake: () => {},
      onToggleTashkeelStrict: () => {},
      onToggleHideWords: () => {},
      onOpenReviewSummary: () => {},
    })
  );
  assert.ok(barHtml.includes('Hifz Recall'));
  assert.ok(barHtml.includes('Acoustic Studio'));
  assert.ok(barHtml.includes('Full Page'));
  assert.ok(barHtml.includes('Stop on Mistake'));
  assert.ok(barHtml.includes('Mistakes (2)'));

  const word: HydratedMushafWord = {
    ...makeWord(1, 2, 0, 'ٱلْحَمْدُ'),
    status: 'bad',
    spokenText: 'الشكر',
    mistakeReason: 'substituted',
  };
  const popHtml = renderToStaticMarkup(
    React.createElement(WordMistakePopover, {
      word,
      isReciting: false,
      reviewMode: 'hifz_tarteel',
      hasSelfAudio: true,
      onHearMine: () => {},
      onHearQari: () => {},
      onRepeatFromHere: () => {},
      onDismissMistake: () => {},
      onFlagAiError: () => {},
      onClose: () => {},
    })
  );
  assert.ok(popHtml.includes('Hear Mine'));
  assert.ok(popHtml.includes('Hear Qari'));
  assert.ok(popHtml.includes('Dismiss'));
  assert.ok(popHtml.includes('Flag AI'));

  const modalHtml = renderToStaticMarkup(
    React.createElement(SessionReviewSummaryModal, {
      open: true,
      pageNumber: 1,
      ayahsCoveredCount: 7,
      metrics: {
        activeMistakeCount: 1,
        dismissedCount: 0,
        flaggedAiCount: 0,
        memoryRecallPct: 93,
        accuracyPct: 93,
        missedAyahKeys: ['1:2'],
      },
      entries: [
        {
          id: 'm1',
          sessionId: 's1',
          mode: 'hifz_tarteel',
          surah: 1,
          ayah: 2,
          wordKey: '1:2:0',
          wordIndex: 0,
          mistakeType: 'substituted',
          expectedText: 'ٱلْحَمْدُ',
          heardText: 'الشكر',
          timestampMs: 1000,
          dismissed: false,
          aiErrorFlagged: false,
        },
      ],
      hasSelfAudio: true,
      onHearMine: () => {},
      onHearQari: () => {},
      onJumpToWord: () => {},
      onDismissMistake: () => {},
      onDrillMissedAyahs: () => {},
      onClose: () => {},
    })
  );
  assert.ok(modalHtml.includes('93%'));
  assert.ok(modalHtml.includes('Drill Missed Ayahs (1)'));
});
