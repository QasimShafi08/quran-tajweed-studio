import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDevSessionToken,
  DEV_SESSION_COOKIE_NAME,
  DEV_SESSION_MAX_AGE_SEC,
  timingSafeVerifyDevPassword,
  verifyDevSessionToken,
} from '../auth/devAuth';

test('timingSafeVerifyDevPassword fails closed (403) when DEV_CONSOLE_PASSWORD is unset', () => {
  const unsetRes = timingSafeVerifyDevPassword('anything', undefined);
  assert.equal(unsetRes.ok, false);
  assert.equal(unsetRes.status, 403);

  const emptyRes = timingSafeVerifyDevPassword('anything', '   ');
  assert.equal(emptyRes.ok, false);
  assert.equal(emptyRes.status, 403);
});

test('timingSafeVerifyDevPassword rejects wrong password (401) and accepts exact match (200)', () => {
  const wrong = timingSafeVerifyDevPassword('wrong-pass', 'my-secret-pass');
  assert.equal(wrong.ok, false);
  assert.equal(wrong.status, 401);

  const ok = timingSafeVerifyDevPassword('my-secret-pass', 'my-secret-pass');
  assert.equal(ok.ok, true);
  assert.equal(ok.status, 200);
});

test('Dev X-Ray HMAC session token verifies valid tokens and rejects expired or tampered tokens', () => {
  assert.equal(DEV_SESSION_COOKIE_NAME, 'qts_dev_session');
  assert.equal(DEV_SESSION_MAX_AGE_SEC, 3600);

  const secret = 'server-only-secret-2026';
  const nowSec = 1_700_000_000;
  const token = createDevSessionToken(secret, nowSec);

  assert.equal(verifyDevSessionToken(token, secret, nowSec + 100), true);
  assert.equal(verifyDevSessionToken(token, secret, nowSec + 3601), false);
  assert.equal(verifyDevSessionToken(`${token}tampered`, secret, nowSec + 100), false);
  assert.equal(verifyDevSessionToken(token, 'other-secret', nowSec + 100), false);
  assert.equal(verifyDevSessionToken(token, undefined, nowSec + 100), false);
});
