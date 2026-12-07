import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGitHubFallbackUrl,
  checkBugReportRateLimit,
  computeOverallReadiness,
  formatBugReportIssue,
  type SimpleReadinessSnapshot,
} from '../ui/simpleDiagnostics';

const readySnapshot: SimpleReadinessSnapshot = {
  mic: 'ready',
  micDetail: 'Ready to listen',
  tajweed: 'ready',
  tajweedDetail: 'Loaded',
  wordTracker: 'ready',
  wordTrackerDetail: 'Initialized',
  cloudBoost: 'on-device',
  cloudBoostDetail: 'Using On-Device Mode',
};

test('computeOverallReadiness maps ready, loading, and setup_needed states accurately', () => {
  assert.deepEqual(computeOverallReadiness(readySnapshot), {
    status: 'ready',
    label: 'All Systems Ready',
  });

  // Cloud AI Boost offline/on-device never degrades All Systems Ready
  assert.deepEqual(
    computeOverallReadiness({ ...readySnapshot, mic: 'loading' }),
    { status: 'loading', label: 'Loading AI...' }
  );
  assert.deepEqual(
    computeOverallReadiness({ ...readySnapshot, tajweed: 'loading' }),
    { status: 'loading', label: 'Loading AI...' }
  );
  assert.deepEqual(
    computeOverallReadiness({ ...readySnapshot, wordTracker: 'blocked', tajweed: 'loading' }),
    { status: 'setup_needed', label: 'Setup Needed' }
  );
  assert.deepEqual(
    computeOverallReadiness({ ...readySnapshot, mic: 'blocked' }),
    { status: 'setup_needed', label: 'Setup Needed' }
  );
});

test('formatBugReportIssue builds structured issue title/body and fallback URL', () => {
  const formatted = formatBugReportIssue({
    description: 'Mic button did not highlight words on iPad Safari',
    category: 'Audio / Mic',
    surah: 1,
    ayah: 3,
    uiMode: 'simple',
    readiness: readySnapshot,
    userAgent: 'Mozilla/5.0 (iPad)',
    recentLogs: ['[warn] sample warning', '[error] sample error'],
  });

  assert.match(formatted.title, /^\[Simple Mode: Audio \/ Mic\] Mic button did not highlight/);
  assert.match(formatted.body, /\*\*Surah:Ayah:\*\* 1:3/);
  assert.match(formatted.body, /\*\*UI Mode:\*\* simple/);
  assert.match(formatted.body, /\*\*Cloud AI Boost:\*\* on-device \(Using On-Device Mode\)/);
  assert.match(formatted.body, /\[error\] sample error/);

  const url = buildGitHubFallbackUrl(formatted.title, formatted.body);
  assert.match(
    url,
    /^https:\/\/github\.com\/QasimShafi08\/quran-tajweed-studio\/issues\/new\?/
  );
  assert.match(url, /labels=user-report/);
  assert.match(url, /title=/);
  assert.match(url, /body=/);
});

test('checkBugReportRateLimit enforces 5 reports per hour per IP', () => {
  const store = new Map<string, number[]>();
  const base = 1_700_000_000_000;

  for (let i = 0; i < 5; i += 1) {
    const res = checkBugReportRateLimit('203.0.113.10', base + i * 1000, store);
    assert.equal(res.allowed, true);
    assert.equal(res.remaining, 4 - i);
  }

  const blocked = checkBugReportRateLimit('203.0.113.10', base + 10_000, store);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.ok(blocked.retryAfterSeconds > 3500);

  // Different IP is unaffected
  const otherIp = checkBugReportRateLimit('203.0.113.11', base + 10_000, store);
  assert.equal(otherIp.allowed, true);

  // After 1 hour, quota resets
  const afterWindow = checkBugReportRateLimit('203.0.113.10', base + 3_600_001, store);
  assert.equal(afterWindow.allowed, true);
});
