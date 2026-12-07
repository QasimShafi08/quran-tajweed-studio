import { NextRequest, NextResponse } from 'next/server';
import {
  BUG_REPORT_CATEGORIES,
  checkBugReportRateLimit,
  formatBugReportIssue,
  GITHUB_REPO_NAME,
  GITHUB_REPO_OWNER,
  sanitizeReportText,
  type BugReportCategory,
  type SimpleReadinessSnapshot,
} from '@/lib/ui/simpleDiagnostics';

export const dynamic = 'force-dynamic';

const DEFAULT_SNAPSHOT: SimpleReadinessSnapshot = {
  mic: 'ready',
  micDetail: 'Unknown',
  tajweed: 'loading',
  tajweedDetail: 'Unknown',
  wordTracker: 'loading',
  wordTrackerDetail: 'Unknown',
  cloudBoost: 'on-device',
  cloudBoostDetail: 'Unknown',
};

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}

export async function POST(request: NextRequest) {
  let payload: Record<string, unknown>;
  try {
    payload = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const description =
    typeof payload.description === 'string' ? sanitizeReportText(payload.description, 2000) : '';
  if (!description) {
    return NextResponse.json({ error: 'Please describe what happened.' }, { status: 400 });
  }

  const rawCategory = typeof payload.category === 'string' ? payload.category : 'Other';
  const category: BugReportCategory = BUG_REPORT_CATEGORIES.includes(
    rawCategory as BugReportCategory
  )
    ? (rawCategory as BugReportCategory)
    : 'Other';

  const surah =
    typeof payload.surah === 'number' && Number.isFinite(payload.surah)
      ? Math.max(1, Math.min(114, Math.floor(payload.surah)))
      : 1;
  const ayah =
    typeof payload.ayah === 'number' && Number.isFinite(payload.ayah)
      ? Math.max(1, Math.min(286, Math.floor(payload.ayah)))
      : 1;
  const uiMode = typeof payload.uiMode === 'string' ? payload.uiMode : 'simple';
  const userAgent = typeof payload.userAgent === 'string' ? payload.userAgent : 'unknown';
  const recentLogs = Array.isArray(payload.recentLogs)
    ? payload.recentLogs.filter((item): item is string => typeof item === 'string').slice(-10)
    : [];
  const readiness =
    payload.readiness && typeof payload.readiness === 'object'
      ? ({
          ...DEFAULT_SNAPSHOT,
          ...(payload.readiness as Partial<SimpleReadinessSnapshot>),
        } as SimpleReadinessSnapshot)
      : DEFAULT_SNAPSHOT;

  const { title, body } = formatBugReportIssue({
    description,
    category,
    surah,
    ayah,
    uiMode,
    readiness,
    userAgent,
    recentLogs,
  });

  const token = (process.env.BUG_REPORT_TOKEN || process.env.GITHUB_BUG_TOKEN || '').trim();
  if (!token) {
    return NextResponse.json(
      { error: 'Direct reporting is not enabled on this preview.' },
      { status: 503 }
    );
  }

  const ip = getClientIp(request);
  const rate = checkBugReportRateLimit(ip);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'You have sent several reports recently. Please try again in an hour.' },
      {
        status: 429,
        headers: { 'Retry-After': String(rate.retryAfterSeconds) },
      }
    );
  }

  try {
    const ghResponse = await fetch(
      `https://api.github.com/repos/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}/issues`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: title.slice(0, 140),
          body,
          labels: ['user-report'],
        }),
      }
    );

    if (!ghResponse.ok) {
      return NextResponse.json(
        { error: 'Could not send your report right now. Please try again later.' },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: 'Could not send your report right now. Please try again later.' },
      { status: 502 }
    );
  }
}
