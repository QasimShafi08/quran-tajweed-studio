import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  authenticateMasterDeveloper,
  authenticateUserAccount,
  createPortalSessionToken,
  getUserProfileBackup,
  hashUserPassword,
  registerUserAccount,
  saveUserProfileBackup,
  verifyPortalSessionToken,
  verifyUserPassword,
} from '../auth/portalAuth';
import { useAuthSessionStore } from '../stores/authSessionStore';
import { AccountHeaderPill } from '../../components/layout/AccountHeaderPill';

test('authSessionStore defaults cleanly to guest with zero login wall', () => {
  const { session } = useAuthSessionStore.getState();
  assert.equal(session.authenticated, false);
  assert.equal(session.role, 'guest');
  assert.equal(session.devUnlocked, false);

  const pillHtml = renderToStaticMarkup(React.createElement(AccountHeaderPill));
  assert.ok(pillHtml.includes('Guest'));
  assert.ok(pillHtml.includes('Sign In'));
});

test('user registration, salted scrypt password hashing, session token, and profile backup', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'itqan-auth-test-'));
  const usersFile = path.join(tmpDir, 'users.json');

  try {
    // Salted scrypt hashing
    const h1 = hashUserPassword('SecretPass123');
    const h2 = hashUserPassword('SecretPass123');
    assert.notEqual(h1, h2); // unique random salt per hash
    assert.equal(verifyUserPassword('SecretPass123', h1), true);
    assert.equal(verifyUserPassword('WrongPass', h1), false);

    // Reject claiming DEV_MASTER_EMAIL via user registration
    const blocked = registerUserAccount({
      email: 'master@itqan.local',
      password: 'Password123',
      dataFilePath: usersFile,
      devMasterEmail: 'master@itqan.local',
    });
    assert.equal(blocked.ok, false);
    if (!blocked.ok) {
      assert.equal(blocked.status, 403);
    }

    // Normal registration & login
    const reg = registerUserAccount({
      email: 'student@example.com',
      password: 'Password123',
      displayName: 'Bilal',
      dataFilePath: usersFile,
      devMasterEmail: 'master@itqan.local',
    });
    assert.equal(reg.ok, true);
    if (!reg.ok) return;
    assert.equal(reg.user.displayName, 'Bilal');

    const auth = authenticateUserAccount({
      email: 'student@example.com',
      password: 'Password123',
      dataFilePath: usersFile,
    });
    assert.equal(auth.ok, true);

    const badAuth = authenticateUserAccount({
      email: 'student@example.com',
      password: 'WrongPassword',
      dataFilePath: usersFile,
    });
    assert.equal(badAuth.ok, false);

    // Signed user session token never grants devUnlocked
    const secret = 'test-hmac-secret';
    const token = createPortalSessionToken(
      { role: 'user', user: reg.user, devUnlocked: false },
      secret,
      1000
    );
    const verified = verifyPortalSessionToken(token, secret, 1005);
    assert.ok(verified !== null);
    assert.equal(verified?.role, 'user');
    assert.equal(verified?.devUnlocked, false);

    // Profile backup & restore
    saveUserProfileBackup(
      reg.user.id,
      {
        fsrsDeck: { version: 1, cards: {} },
        bookmarks: [{ surah: 1, ayah: 1 }],
        updatedAtMs: 123456,
      },
      usersFile
    );
    const restored = getUserProfileBackup(reg.user.id, usersFile);
    assert.equal(restored?.updatedAtMs, 123456);
    assert.deepEqual(restored?.bookmarks, [{ surah: 1, ayah: 1 }]);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('master developer authentication fails closed when unset and issues devUnlocked token when valid', () => {
  const unset = authenticateMasterDeveloper({
    identifier: 'master@itqan.local',
    password: 'anything',
    configuredPassword: '',
    configuredEmail: 'master@itqan.local',
  });
  assert.equal(unset.ok, false);
  assert.equal(unset.status, 403);

  const wrongPwd = authenticateMasterDeveloper({
    identifier: 'master@itqan.local',
    password: 'wrong',
    configuredPassword: 'CorrectDevPassword',
    configuredEmail: 'master@itqan.local',
  });
  assert.equal(wrongPwd.ok, false);
  assert.equal(wrongPwd.status, 401);

  const valid = authenticateMasterDeveloper({
    identifier: 'master@itqan.local',
    password: 'CorrectDevPassword',
    configuredPassword: 'CorrectDevPassword',
    configuredEmail: 'master@itqan.local',
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.status, 200);

  const secret = 'test-hmac-secret';
  const devToken = createPortalSessionToken(
    { role: 'developer', user: valid.user, devUnlocked: true },
    secret,
    2000
  );
  const verifiedDev = verifyPortalSessionToken(devToken, secret, 2010);
  assert.equal(verifiedDev?.role, 'developer');
  assert.equal(verifiedDev?.devUnlocked, true);

  // Tampered or wrong-secret token is rejected
  assert.equal(verifyPortalSessionToken(devToken, 'wrong-secret', 2010), null);
});
