import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { alignSpokenWordsToTarget } from '../audio/quranWordAligner';
import { buildMushafPageFromPayloads } from '../quran/mushafLoader';
import {
  projectHydratedMushafWords,
  type HydratedMushafWord,
  type WordRecitationState,
} from '../quran/mushafHydration';
import {
  WordMistakePopover,
  resolveHeardLabel,
} from '../../components/mushaf/WordMistakePopover';

test('alignQuranWords attaches spokenText and mistakeReason for substituted and skipped tokens', () => {
  const res = alignSpokenWordsToTarget(
    'قل هي أحد',
    ['قُلْ', 'هُوَ', 'اللَّهُ', 'أَحَدٌ']
  );

  const sub = res.tokens.find((t) => t.expectedIndex === 1);
  assert.equal(sub?.status, 'substituted');
  assert.equal(sub?.spokenText, 'هي');
  assert.equal(sub?.mistakeReason, 'substituted');

  const skip = res.tokens.find((t) => t.expectedIndex === 2);
  assert.equal(skip?.status, 'skipped');
  assert.equal(skip?.mistakeReason, 'skipped');
});

test('buildMushafPageFromPayloads freezes pageCache words and projectHydratedMushafWords preserves immutability', () => {
  const pageData = buildMushafPageFromPayloads(
    112,
    {
      data: {
        ayahs: [
          {
            number: 6222,
            numberInSurah: 1,
            juz: 30,
            text: 'قُلْ هُوَ اللَّهُ أَحَدٌ',
            surah: { number: 112, name: 'سُورَةُ الإِخْلَاصِ', englishName: 'Al-Ikhlas' },
          },
        ],
      },
    },
    null
  );

  assert.equal(Object.isFrozen(pageData), true);
  assert.equal(Object.isFrozen(pageData.words), true);
  assert.equal(Object.isFrozen(pageData.words[0]), true);

  const stateMap = new Map<string, WordRecitationState>([
    ['112:1:1', { status: 'bad', spokenText: 'هي', mistakeReason: 'substituted' }],
    ['112:1:2', { status: 'missed', mistakeReason: 'skipped' }],
    ['112:1:3', { status: 'bad', tajweedHint: 'Qalqalah', mistakeReason: 'tajweed' }],
  ]);

  const hydrated = projectHydratedMushafWords(pageData.words, {
    wordStateMap: stateMap,
    mode: 'recite',
    hideLevel: 'show',
    revealedWordIds: new Set(),
    memorizedAyahKeys: new Set(),
  });

  // Source cached words remain untouched
  assert.equal(pageData.words[1].status, 'idle');
  assert.equal(hydrated[1].status, 'bad');
  assert.equal(hydrated[1].spokenText, 'هي');
  assert.equal(hydrated[1].mistakeReason, 'substituted');
  assert.equal(hydrated[2].status, 'missed');
  assert.equal(hydrated[2].mistakeReason, 'skipped');
  assert.equal(hydrated[3].mistakeReason, 'tajweed');
  assert.equal(hydrated[3].tajweedHint, 'Qalqalah');
});

test('WordMistakePopover renders Expected vs Heard, Hear Qari, Repeat from Here, and hides while reciting', () => {
  const word: HydratedMushafWord = {
    id: '112:1:1',
    ayahKey: '112:1',
    surahNumber: 112,
    ayahNumber: 1,
    wordIndex: 1,
    lineNumber: 1,
    text: 'هُوَ',
    plainText: 'هُوَ',
    normalizedText: 'هو',
    isAyahEnd: false,
    status: 'bad',
    spokenText: 'هي',
    mistakeReason: 'substituted',
  };

  assert.equal(resolveHeardLabel(word), 'هي');
  assert.equal(resolveHeardLabel({ status: 'missed', mistakeReason: 'skipped' }), 'Skipped');
  assert.equal(
    resolveHeardLabel({ status: 'bad', mistakeReason: 'tajweed', tajweedHint: 'Qalqalah' }),
    'Qalqalah'
  );

  const html = renderToStaticMarkup(
    React.createElement(WordMistakePopover, {
      word,
      isReciting: false,
      onHearQari: () => {},
      onRepeatFromHere: () => {},
      onClose: () => {},
    })
  );
  assert.match(html, /Expected/);
  assert.match(html, /Heard/);
  assert.match(html, /هُوَ/);
  assert.match(html, /هي/);
  assert.match(html, /Hear Qari/);
  assert.match(html, /Repeat from Here/);

  // Auto-hidden when reciting resumes
  const recitingHtml = renderToStaticMarkup(
    React.createElement(WordMistakePopover, {
      word,
      isReciting: true,
      onHearQari: () => {},
      onRepeatFromHere: () => {},
      onClose: () => {},
    })
  );
  assert.equal(recitingHtml, '');
});
