import { NextRequest, NextResponse } from 'next/server';
import {
  AUTH_SESSION_COOKIE_NAME,
  AUTH_SESSION_MAX_AGE_SEC,
  authenticateMasterDeveloper,
  authenticateUserAccount,
  createPortalSessionToken,
  resolveAuthSecret,
} from '@/lib/auth/portalAuth';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  let body: {
    mode?: unknown;
    email?: unknown;
    identifier?: unknown;
    password?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { authenticated: false, error: 'Invalid JSON request body.' },
      { status: 400 }
    );
  }

  const mode = body.mode === 'developer' ? 'developer' : 'user';
  const password = typeof body.password === 'string' ? body.password : '';
  const secret = resolveAuthSecret();
  if (!secret) {
    return NextResponse.json(
      { authenticated: false, error: 'AUTH_SESSION_SECRET is not configured on this server.' },
      { status: 403 }
    );
  }

  if (mode === 'developer') {
    const identifier =
      typeof body.identifier === 'string'
        ? body.identifier
        : typeof body.email === 'string'
        ? body.email
        : '';
    const devRes = authenticateMasterDeveloper({ identifier, password });
    if (!devRes.ok) {
      return NextResponse.json(
        { authenticated: false, role: 'guest', devUnlocked: false, error: devRes.error },
        { status: devRes.status }
      );
    }

    const token = createPortalSessionToken(
      { role: 'developer', user: devRes.user, devUnlocked: true },
      secret
    );
    const response = NextResponse.json(
      { authenticated: true, role: 'developer', user: devRes.user, devUnlocked: true },
      { status: 200 }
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

  const email = typeof body.email === 'string' ? body.email : '';
  const userRes = authenticateUserAccount({ email, password });
  if (!userRes.ok) {
    return NextResponse.json(
      { authenticated: false, role: 'guest', devUnlocked: false, error: userRes.error },
      { status: userRes.status }
    );
  }

  const token = createPortalSessionToken(
    { role: 'user', user: userRes.user, devUnlocked: false },
    secret
  );
  const response = NextResponse.json(
    { authenticated: true, role: 'user', user: userRes.user, devUnlocked: false },
    { status: 200 }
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
