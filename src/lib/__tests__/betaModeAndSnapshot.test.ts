import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveConfiguredBetaPasscode,
  useBetaModeStore,
  verifyBetaPasscode,
} from '../beta/betaModeStore';
import { buildBetaSnapshotReport } from '../beta/snapshotReportGenerator';

test('verifyBetaPasscode supports env config, non-prod fallback, and production fail-closed', () => {
  assert.equal(resolveConfiguredBetaPasscode('custom-secret', 'production'), 'custom-secret');
  assert.equal(resolveConfiguredBetaPasscode('', 'development'), 'itqan-beta');
  assert.equal(resolveConfiguredBetaPasscode('', 'production'), null);

  assert.equal(verifyBetaPasscode('custom-secret', 'custom-secret').ok, true);
  assert.equal(verifyBetaPasscode('wrong', 'custom-secret').ok, false);
  assert.equal(verifyBetaPasscode('anything', null).ok, false);
});

test('useBetaModeStore locks, unlocks, and toggles experimental Beta features', () => {
  useBetaModeStore.getState().lockBeta();
  assert.equal(useBetaModeStore.getState().unlocked, false);

  const bad = useBetaModeStore.getState().unlockBeta('wrong-passcode');
  assert.equal(bad.ok, false);
  assert.equal(useBetaModeStore.getState().unlocked, false);

  const ok = useBetaModeStore.getState().unlockBeta('itqan-beta');
  assert.equal(ok.ok, true);
  assert.equal(useBetaModeStore.getState().unlocked, true);

  const prevAb = useBetaModeStore.getState().features.abPhraseLoop;
  useBetaModeStore.getState().toggleBetaFeature('abPhraseLoop');
  assert.equal(useBetaModeStore.getState().features.abPhraseLoop, !prevAb);

  // Restore locked default
  useBetaModeStore.getState().toggleBetaFeature('abPhraseLoop');
  useBetaModeStore.getState().lockBeta();
});

test('buildBetaSnapshotReport generates sanitized JSON and Markdown without PII', () => {
  const report = buildBetaSnapshotReport({
    generatedAtIso: '2026-12-07T00:00:00.000Z',
    online: false,
    betaUnlocked: true,
    betaFeatures: {
      abPhraseLoop: true,
      hideMeaningRecall: true,
      experimentalTafsirControls: false,
    },
    study: {
      masteredRoots: 12,
      learningRoots: 5,
      dueFsrsCards: 3,
      comprehensionSummary: { needsReview: 1, familiar: 4, mastered: 12 },
    },
    weakSpots: {
      byRule: { 'hafs-01-ghunnah': 4 },
      byAyah: { '1:1': 2 },
      totalFlags: 4,
      updatedAt: 1000,
    },
    extraNonPii: {
      userId: 'secret-user',
      email: 'user@example.com',
      transcript: 'should be stripped',
      appMode: 'simple',
    },
  });

  const parsed = JSON.parse(report.jsonReport);
  assert.equal(parsed.schema, 'itqan-non-pii-snapshot-v1');
  assert.equal(parsed.connectivity, 'offline');
  assert.equal(parsed.metadata.appMode, 'simple');
  assert.equal(parsed.metadata.userId, undefined);
  assert.equal(parsed.metadata.email, undefined);
  assert.equal(parsed.metadata.transcript, undefined);

  assert.match(report.markdownReport, /12 mastered · 5 learning · 3 due/);
  assert.match(report.markdownReport, /hafs-01-ghunnah \(4\)/);
  assert.match(report.markdownReport, /Offline/);
});
