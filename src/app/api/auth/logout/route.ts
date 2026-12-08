import { NextResponse } from 'next/server';
import { DEV_SESSION_COOKIE_NAME } from '@/lib/auth/devAuth';
import { AUTH_SESSION_COOKIE_NAME } from '@/lib/auth/portalAuth';

export const dynamic = 'force-dynamic';

export async function POST() {
  const response = NextResponse.json(
    { authenticated: false, role: 'guest', devUnlocked: false },
    { status: 200 }
  );

  response.cookies.set({
    name: AUTH_SESSION_COOKIE_NAME,
    value: '',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 0,
    path: '/',
  });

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
