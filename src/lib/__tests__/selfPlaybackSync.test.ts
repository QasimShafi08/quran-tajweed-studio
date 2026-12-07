import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RecitationSelfRecorder,
  findActiveTimelineWordKey,
  type RecordedWordSpan,
} from '../audio/recitationRecorder';
import {
  projectHydratedMushafWords,
  type WordRecitationState,
} from '../quran/mushafHydration';
import type { MushafWord } from '../quran/mushafLoader';

test('findActiveTimelineWordKey resolves active wordKey at replayTimeMs and null when paused', () => {
  const timeline: RecordedWordSpan[] = [
    { wordKey: '1:1:0', startMs: 100, endMs: 450, status: 'ok' },
    { wordKey: '1:1:1', startMs: 451, endMs: 900, status: 'bad' },
    { wordKey: '1:1:2', startMs: 901, endMs: 1350, status: 'ok' },
  ];

  assert.equal(findActiveTimelineWordKey(timeline, null), null);
  assert.equal(findActiveTimelineWordKey(timeline, 50), null);
  assert.equal(findActiveTimelineWordKey(timeline, 250), '1:1:0');
  assert.equal(findActiveTimelineWordKey(timeline, 620), '1:1:1');
  assert.equal(findActiveTimelineWordKey(timeline, 1100), '1:1:2');
  assert.equal(findActiveTimelineWordKey(timeline, 2000), null);
});

test('projectHydratedMushafWords highlights replaying word while preserving ok/bad grade', () => {
  const words: MushafWord[] = [
    {
      id: '1:1:0',
      ayahKey: '1:1',
      surahNumber: 1,
      ayahNumber: 1,
      wordIndex: 0,
      lineNumber: 1,
      text: 'بِسْمِ',
      plainText: 'بِسْمِ',
      normalizedText: 'بسم',
      isAyahEnd: false,
    },
    {
      id: '1:1:1',
      ayahKey: '1:1',
      surahNumber: 1,
      ayahNumber: 1,
      wordIndex: 1,
      lineNumber: 1,
      text: 'اللَّهِ',
      plainText: 'اللَّهِ',
      normalizedText: 'الله',
      isAyahEnd: true,
    },
  ];

  const wordStateMap = new Map<string, WordRecitationState>([
    ['1:1:0', { status: 'ok', locked: true }],
    ['1:1:1', { status: 'bad', spokenText: 'اللاهي', mistakeReason: 'substituted' }],
  ]);

  const timeline: RecordedWordSpan[] = [
    { wordKey: '1:1:0', startMs: 0, endMs: 400, status: 'ok' },
    { wordKey: '1:1:1', startMs: 401, endMs: 900, status: 'bad' },
  ];

  const replayingSecond = projectHydratedMushafWords(words, {
    wordStateMap,
    mode: 'recite',
    hideLevel: 'show',
    revealedWordIds: new Set(),
    memorizedAyahKeys: new Set(),
    replayTimeMs: 550,
    wordTimeline: timeline,
  });

  assert.equal(replayingSecond[0].isReplaying, false);
  assert.equal(replayingSecond[0].status, 'ok');
  assert.equal(replayingSecond[1].isReplaying, true);
  assert.equal(replayingSecond[1].status, 'replaying');
  assert.equal(replayingSecond[1].recitationStatus, 'bad');

  // Cleared when replayTimeMs is null (paused / ended)
  const paused = projectHydratedMushafWords(words, {
    wordStateMap,
    mode: 'recite',
    hideLevel: 'show',
    revealedWordIds: new Set(),
    memorizedAyahKeys: new Set(),
    replayTimeMs: null,
    wordTimeline: timeline,
  });
  assert.equal(paused[1].isReplaying, false);
  assert.equal(paused[1].status, 'bad');
});

test('RecitationSelfRecorder timeline is empty in SSR and recordWordSpan is safe before start', () => {
  const recorder = new RecitationSelfRecorder();
  recorder.recordWordSpan('1:1:0', 'ok');
  assert.deepEqual(recorder.getWordTimeline(), []);
});
