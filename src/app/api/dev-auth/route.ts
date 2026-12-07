import { NextRequest, NextResponse } from 'next/server';
import {
  createDevSessionToken,
  DEV_SESSION_COOKIE_NAME,
  DEV_SESSION_MAX_AGE_SEC,
  timingSafeVerifyDevPassword,
  verifyDevSessionToken,
} from '@/lib/auth/devAuth';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const secret = process.env.DEV_CONSOLE_PASSWORD;
  if (!secret || !secret.trim()) {
    return NextResponse.json(
      { authenticated: false, error: 'DEV_CONSOLE_PASSWORD is not configured on this server.' },
      { status: 403 }
    );
  }

  const token = request.cookies.get(DEV_SESSION_COOKIE_NAME)?.value;
  const authenticated = verifyDevSessionToken(token, secret);
  return NextResponse.json(
    { authenticated },
    { status: authenticated ? 200 : 401 }
  );
}

export async function POST(request: NextRequest) {
  let password = '';
  try {
    const body = (await request.json()) as { password?: unknown };
    if (typeof body?.password === 'string') {
      password = body.password;
    }
  } catch {
    return NextResponse.json(
      { authenticated: false, error: 'Invalid JSON request body.' },
      { status: 400 }
    );
  }

  const secret = process.env.DEV_CONSOLE_PASSWORD;
  const result = timingSafeVerifyDevPassword(password, secret);
  if (!result.ok) {
    return NextResponse.json(
      { authenticated: false, error: result.error },
      { status: result.status }
    );
  }

  const token = createDevSessionToken(secret!.trim());
  const response = NextResponse.json({ authenticated: true }, { status: 200 });
  response.cookies.set({
    name: DEV_SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: DEV_SESSION_MAX_AGE_SEC,
    path: '/',
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ authenticated: false }, { status: 200 });
  response.cookies.set({
    name: DEV_SESSION_COOKIE_NAME,
    value: '',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 0,
    path: '/',
  });
  return response;
}
