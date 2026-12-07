import crypto from 'node:crypto';

export const DEV_SESSION_COOKIE_NAME = 'qts_dev_session';
export const DEV_SESSION_MAX_AGE_SEC = 3600;

export interface DevPasswordCheckResult {
  ok: boolean;
  status: 200 | 401 | 403;
  error?: string;
}

/**
 * Constant-time verification against server-only DEV_CONSOLE_PASSWORD.
 * Fails closed (403 Forbidden) whenever DEV_CONSOLE_PASSWORD is unset.
 */
export function timingSafeVerifyDevPassword(
  submitted: string | undefined | null,
  configuredPassword: string | undefined | null
): DevPasswordCheckResult {
  const configured = (configuredPassword ?? '').trim();
  if (!configured) {
    return {
      ok: false,
      status: 403,
      error: 'DEV_CONSOLE_PASSWORD is not configured on this server.',
    };
  }

  const candidate = typeof submitted === 'string' ? submitted : '';
  const a = crypto.createHash('sha256').update(candidate, 'utf8').digest();
  const b = crypto.createHash('sha256').update(configured, 'utf8').digest();

  if (!crypto.timingSafeEqual(a, b)) {
    return {
      ok: false,
      status: 401,
      error: 'Invalid Dev X-Ray password.',
    };
  }

  return { ok: true, status: 200 };
}

function signExp(expSec: number, secret: string): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`qts_dev_session:${expSec}`)
    .digest('hex');
}

export function createDevSessionToken(
  secret: string,
  nowSec = Math.floor(Date.now() / 1000)
): string {
  const expSec = nowSec + DEV_SESSION_MAX_AGE_SEC;
  const sig = signExp(expSec, secret);
  return `${expSec}.${sig}`;
}

export function verifyDevSessionToken(
  token: string | undefined | null,
  secret: string | undefined | null,
  nowSec = Math.floor(Date.now() / 1000)
): boolean {
  const configured = (secret ?? '').trim();
  if (!configured || !token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const expSec = Number(parts[0]);
  if (!Number.isFinite(expSec) || expSec <= nowSec) return false;

  const expectedSig = signExp(expSec, configured);
  const a = Buffer.from(parts[1], 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
