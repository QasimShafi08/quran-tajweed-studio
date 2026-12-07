import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  SHADOW_PAUSE_MAX_MS,
  SHADOW_PAUSE_MIN_MS,
  advanceRepeatOrAyah,
  computeShadowPauseDurationMs,
  loadListenPrefs,
} from '../audio/rangePlayer';
import { RangePlayerBar } from '../../components/audio/RangePlayerBar';

test('computeShadowPauseDurationMs handles 0, 1x, 1.5x, and clamps to [1500, 25000]ms', () => {
  assert.equal(computeShadowPauseDurationMs(4000, 0), 0);
  assert.equal(computeShadowPauseDurationMs(4000, 1), 4000);
  assert.equal(computeShadowPauseDurationMs(4000, 1.5), 6000);

  // Lower clamp 1500ms
  assert.equal(computeShadowPauseDurationMs(500, 1), SHADOW_PAUSE_MIN_MS);
  assert.equal(computeShadowPauseDurationMs(0, 1.5), SHADOW_PAUSE_MIN_MS);

  // Upper clamp 25000ms
  assert.equal(computeShadowPauseDurationMs(22000, 1.5), SHADOW_PAUSE_MAX_MS);
});

test('loadListenPrefs defaults shadowPauseMultiplier to 0', () => {
  const prefs = loadListenPrefs();
  assert.equal(prefs.shadowPauseMultiplier, 0);
});

test('RangePlayerBar renders Your turn countdown badge and Skip button during shadow_pause', () => {
  let skipped = false;
  const html = renderToStaticMarkup(
    React.createElement(RangePlayerBar, {
      isPlaying: true,
      isPaused: false,
      current: { surah: 1, ayah: 2 },
      currentRepeat: 1,
      repeatCount: 2,
      playbackRate: 1,
      progressIndex: 2,
      totalAyahs: 7,
      playerStatus: 'shadow_pause',
      shadowRemainingMs: 3600,
      onPause: () => {},
      onResume: () => {},
      onStop: () => {},
      onSkipShadowPause: () => {
        skipped = true;
      },
    })
  );

  assert.match(html, /Your turn/);
  assert.match(html, /4s/);
  assert.match(html, /Skip/);
  assert.equal(skipped, false);
});

test('shadow pause advances to next repeat or ayah cleanly when skipped or completed', () => {
  const step1 = advanceRepeatOrAyah({
    current: { surah: 1, ayah: 1 },
    currentRepeat: 1,
    repeatCount: 2,
    to: { surah: 1, ayah: 3 },
  });
  assert.equal(step1.done, false);
  if (!step1.done) {
    assert.equal(step1.current.ayah, 1);
    assert.equal(step1.currentRepeat, 2);
  }

  const step2 = advanceRepeatOrAyah({
    current: { surah: 1, ayah: 1 },
    currentRepeat: 2,
    repeatCount: 2,
    to: { surah: 1, ayah: 3 },
  });
  assert.equal(step2.done, false);
  if (!step2.done) {
    assert.equal(step2.current.ayah, 2);
    assert.equal(step2.currentRepeat, 1);
  }
});
