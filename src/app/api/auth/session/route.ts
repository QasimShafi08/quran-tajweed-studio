import { NextRequest, NextResponse } from 'next/server';
import {
  AUTH_SESSION_COOKIE_NAME,
  resolveAuthSecret,
  verifyPortalSessionToken,
  type AuthSessionDto,
} from '@/lib/auth/portalAuth';

export const dynamic = 'force-dynamic';

const GUEST_SESSION: AuthSessionDto = {
  authenticated: false,
  role: 'guest',
  devUnlocked: false,
};

export async function GET(request: NextRequest) {
  const token = request.cookies.get(AUTH_SESSION_COOKIE_NAME)?.value;
  const secret = resolveAuthSecret();
  const session = verifyPortalSessionToken(token, secret);
  return NextResponse.json(session ?? GUEST_SESSION, { status: 200 });
}
