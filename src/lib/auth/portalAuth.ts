import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { timingSafeVerifyDevPassword, type DevPasswordCheckResult } from './devAuth';

export const AUTH_SESSION_COOKIE_NAME = 'qts_auth_session';
export const AUTH_SESSION_MAX_AGE_SEC = 7 * 24 * 60 * 60; // 7 days

export type AuthRole = 'guest' | 'user' | 'developer';

export interface AuthUserDto {
  id: string;
  email: string;
  displayName: string;
}

export interface AuthSessionDto {
  authenticated: boolean;
  role: AuthRole;
  user?: AuthUserDto;
  devUnlocked: boolean;
}

export interface UserProfileBackup {
  fsrsDeck?: unknown;
  bookmarks?: unknown;
  mistakeHistory?: unknown;
  khatmah?: unknown;
  preferences?: Record<string, unknown>;
  updatedAtMs: number;
}

interface StoredUserRecord {
  id: string;
  email: string;
  displayName: string;
  passwordHash: string;
  createdAtMs: number;
  profile?: UserProfileBackup;
}

interface StoredUsersFile {
  users: StoredUserRecord[];
}

export function resolveAuthSecret(): string {
  const explicit = process.env.AUTH_SESSION_SECRET?.trim();
  if (explicit) return explicit;
  const devPwd = process.env.DEV_CONSOLE_PASSWORD?.trim();
  if (devPwd) return devPwd;
  if (process.env.NODE_ENV !== 'production') {
    return 'itqan-local-dev-auth-secret';
  }
  return '';
}

export function getDefaultUsersFilePath(): string {
  return process.env.AUTH_USERS_FILE?.trim() || path.join(process.cwd(), '.data', 'users.json');
}

export function hashUserPassword(password: string, existingSalt?: string): string {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyUserPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

interface SignedTokenPayload {
  role: 'user' | 'developer';
  user?: AuthUserDto;
  devUnlocked: boolean;
  exp: number;
}

function signPayloadB64(payloadB64: string, secret: string): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`qts_auth_session:${payloadB64}`)
    .digest('base64url');
}

export function createPortalSessionToken(
  input: {
    role: 'user' | 'developer';
    user?: AuthUserDto;
    devUnlocked: boolean;
  },
  secret: string,
  nowSec = Math.floor(Date.now() / 1000)
): string {
  const payload: SignedTokenPayload = {
    role: input.role,
    user: input.user,
    devUnlocked: input.devUnlocked,
    exp: nowSec + AUTH_SESSION_MAX_AGE_SEC,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = signPayloadB64(payloadB64, secret);
  return `${payloadB64}.${sig}`;
}

export function verifyPortalSessionToken(
  token: string | undefined | null,
  secret: string | undefined | null,
  nowSec = Math.floor(Date.now() / 1000)
): AuthSessionDto | null {
  const configured = (secret ?? '').trim();
  if (!configured || !token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig) return null;

  const expectedSig = signPayloadB64(payloadB64, configured);
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const decoded = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as SignedTokenPayload;
    if (!Number.isFinite(decoded.exp) || decoded.exp <= nowSec) return null;
    if (decoded.role !== 'user' && decoded.role !== 'developer') return null;
    return {
      authenticated: true,
      role: decoded.role,
      user: decoded.user,
      devUnlocked: decoded.role === 'developer' && Boolean(decoded.devUnlocked),
    };
  } catch {
    return null;
  }
}

function getFallbackUsersFilePath(): string {
  return path.join(os.tmpdir(), 'itqan-users.json');
}

function readUsersFile(filePath: string): StoredUsersFile {
  const candidates = [filePath, getFallbackUsersFilePath()];
  for (const candidate of candidates) {
    try {
      if (!fs.existsSync(candidate)) continue;
      const raw = fs.readFileSync(candidate, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoredUsersFile>;
      return {
        users: Array.isArray(parsed.users) ? parsed.users : [],
      };
    } catch {
      continue;
    }
  }
  return { users: [] };
}

function writeUsersFile(filePath: string, data: StoredUsersFile): void {
  const writeTarget = (target: string) => {
    const dir = path.dirname(target);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tmp = `${target}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmp, target);
  };

  try {
    writeTarget(filePath);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'EACCES' || code === 'EPERM' || code === 'EROFS') {
      writeTarget(getFallbackUsersFilePath());
      return;
    }
    throw err;
  }
}

export function registerUserAccount(params: {
  email: string;
  password: string;
  displayName?: string;
  dataFilePath?: string;
  devMasterEmail?: string;
}): { ok: true; user: AuthUserDto } | { ok: false; status: number; error: string } {
  const email = params.email.trim().toLowerCase();
  if (!email || !email.includes('@')) {
    return { ok: false, status: 400, error: 'Please enter a valid email address.' };
  }
  if (!params.password || params.password.length < 6) {
    return { ok: false, status: 400, error: 'Password must be at least 6 characters.' };
  }

  const masterEmail = (params.devMasterEmail ?? process.env.DEV_MASTER_EMAIL ?? '')
    .trim()
    .toLowerCase();
  if (masterEmail && email === masterEmail) {
    return {
      ok: false,
      status: 403,
      error: 'This email is reserved for the Master Developer account.',
    };
  }

  const filePath = params.dataFilePath || getDefaultUsersFilePath();
  const db = readUsersFile(filePath);
  if (db.users.some((u) => u.email === email)) {
    return { ok: false, status: 409, error: 'An account with this email already exists.' };
  }

  const displayName =
    (params.displayName ?? '').trim().slice(0, 48) || email.split('@')[0] || 'Student';
  const newUser: StoredUserRecord = {
    id: `usr_${crypto.randomBytes(8).toString('hex')}`,
    email,
    displayName,
    passwordHash: hashUserPassword(params.password),
    createdAtMs: Date.now(),
  };

  db.users.push(newUser);
  writeUsersFile(filePath, db);

  return {
    ok: true,
    user: {
      id: newUser.id,
      email: newUser.email,
      displayName: newUser.displayName,
    },
  };
}

export function authenticateUserAccount(params: {
  email: string;
  password: string;
  dataFilePath?: string;
}): { ok: true; user: AuthUserDto } | { ok: false; status: number; error: string } {
  const email = params.email.trim().toLowerCase();
  if (!email || !params.password) {
    return { ok: false, status: 400, error: 'Email and password are required.' };
  }

  const filePath = params.dataFilePath || getDefaultUsersFilePath();
  const db = readUsersFile(filePath);
  const found = db.users.find((u) => u.email === email);
  if (!found || !verifyUserPassword(params.password, found.passwordHash)) {
    return { ok: false, status: 401, error: 'Invalid email or password.' };
  }

  return {
    ok: true,
    user: {
      id: found.id,
      email: found.email,
      displayName: found.displayName,
    },
  };
}

export function authenticateMasterDeveloper(params: {
  identifier?: string;
  password: string;
  configuredPassword?: string;
  configuredEmail?: string;
}): DevPasswordCheckResult & { user?: AuthUserDto } {
  const pwdCheck = timingSafeVerifyDevPassword(
    params.password,
    params.configuredPassword ?? process.env.DEV_CONSOLE_PASSWORD
  );
  if (!pwdCheck.ok) {
    return pwdCheck;
  }

  const expectedEmail = (params.configuredEmail ?? process.env.DEV_MASTER_EMAIL ?? '')
    .trim()
    .toLowerCase();
  const provided = (params.identifier ?? '').trim().toLowerCase();
  if (expectedEmail && provided && provided !== expectedEmail) {
    return {
      ok: false,
      status: 401,
      error: 'Invalid Master Developer credentials.',
    };
  }

  return {
    ok: true,
    status: 200,
    user: {
      id: 'dev_master',
      email: expectedEmail || provided || 'developer@itqan.local',
      displayName: 'Master Developer',
    },
  };
}

export function getUserProfileBackup(
  userId: string,
  dataFilePath?: string
): UserProfileBackup | null {
  const filePath = dataFilePath || getDefaultUsersFilePath();
  const db = readUsersFile(filePath);
  const user = db.users.find((u) => u.id === userId);
  return user?.profile ?? null;
}

export function saveUserProfileBackup(
  userId: string,
  profile: UserProfileBackup,
  dataFilePath?: string
): UserProfileBackup {
  const filePath = dataFilePath || getDefaultUsersFilePath();
  const db = readUsersFile(filePath);
  const idx = db.users.findIndex((u) => u.id === userId);
  const nextProfile: UserProfileBackup = {
    ...profile,
    updatedAtMs: profile.updatedAtMs || Date.now(),
  };

  if (idx >= 0) {
    db.users[idx].profile = nextProfile;
  } else {
    // Allow developer profile backup without requiring user registration
    db.users.push({
      id: userId,
      email: `${userId}@itqan.local`,
      displayName: userId === 'dev_master' ? 'Master Developer' : 'User',
      passwordHash: '',
      createdAtMs: Date.now(),
      profile: nextProfile,
    });
  }
  writeUsersFile(filePath, db);
  return nextProfile;
}
