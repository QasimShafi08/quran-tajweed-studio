import { NextRequest, NextResponse } from 'next/server';
import {
  AUTH_SESSION_COOKIE_NAME,
  AUTH_SESSION_MAX_AGE_SEC,
  createPortalSessionToken,
  registerUserAccount,
  resolveAuthSecret,
} from '@/lib/auth/portalAuth';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  let body: {
    email?: unknown;
    password?: unknown;
    displayName?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { authenticated: false, error: 'Invalid JSON request body.' },
      { status: 400 }
    );
  }

  const secret = resolveAuthSecret();
  if (!secret) {
    return NextResponse.json(
      { authenticated: false, error: 'AUTH_SESSION_SECRET is not configured on this server.' },
      { status: 403 }
    );
  }

  const email = typeof body.email === 'string' ? body.email : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const displayName = typeof body.displayName === 'string' ? body.displayName : '';

  const reg = registerUserAccount({ email, password, displayName });
  if (!reg.ok) {
    return NextResponse.json(
      { authenticated: false, role: 'guest', devUnlocked: false, error: reg.error },
      { status: reg.status }
    );
  }

  const token = createPortalSessionToken(
    { role: 'user', user: reg.user, devUnlocked: false },
    secret
  );
  const response = NextResponse.json(
    { authenticated: true, role: 'user', user: reg.user, devUnlocked: false },
    { status: 201 }
  );
  response.cookies.set({
    name: AUTH_SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: AUTH_SESSION_MAX_AGE_SEC,
    path: '/',
  });
  return response;
}
