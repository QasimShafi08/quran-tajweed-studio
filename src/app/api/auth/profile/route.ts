import { NextRequest, NextResponse } from 'next/server';
import {
  AUTH_SESSION_COOKIE_NAME,
  getUserProfileBackup,
  resolveAuthSecret,
  saveUserProfileBackup,
  verifyPortalSessionToken,
  type UserProfileBackup,
} from '@/lib/auth/portalAuth';

export const dynamic = 'force-dynamic';

function getAuthenticatedSession(request: NextRequest) {
  const token = request.cookies.get(AUTH_SESSION_COOKIE_NAME)?.value;
  const secret = resolveAuthSecret();
  return verifyPortalSessionToken(token, secret);
}

export async function GET(request: NextRequest) {
  const session = getAuthenticatedSession(request);
  if (!session || !session.authenticated || !session.user) {
    return NextResponse.json({ ok: false, error: 'Authentication required.' }, { status: 401 });
  }
  const profile = getUserProfileBackup(session.user.id);
  return NextResponse.json({ ok: true, userId: session.user.id, profile }, { status: 200 });
}

export async function PUT(request: NextRequest) {
  const session = getAuthenticatedSession(request);
  if (!session || !session.authenticated || !session.user) {
    return NextResponse.json({ ok: false, error: 'Authentication required.' }, { status: 401 });
  }
  let body: Partial<UserProfileBackup>;
  try {
    body = (await request.json()) as Partial<UserProfileBackup>;
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const saved = saveUserProfileBackup(session.user.id, {
    fsrsDeck: body.fsrsDeck,
    bookmarks: body.bookmarks,
    mistakeHistory: body.mistakeHistory,
    khatmah: body.khatmah,
    preferences: body.preferences,
    updatedAtMs: Date.now(),
  });
  return NextResponse.json({ ok: true, userId: session.user.id, profile: saved }, { status: 200 });
}
