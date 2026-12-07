export type CheckState = 'ready' | 'loading' | 'blocked';
export type CloudBoostState = 'connected' | 'on-device' | 'checking';

export interface SimpleReadinessSnapshot {
  mic: CheckState;
  micDetail: string;
  tajweed: CheckState;
  tajweedDetail: string;
  wordTracker: CheckState;
  wordTrackerDetail: string;
  cloudBoost: CloudBoostState;
  cloudBoostDetail: string;
}

export type OverallReadinessStatus = 'ready' | 'loading' | 'setup_needed';

export interface OverallReadinessSummary {
  status: OverallReadinessStatus;
  label: 'All Systems Ready' | 'Loading AI...' | 'Setup Needed';
}

export type BugReportCategory =
  | 'Audio / Mic'
  | 'Wrong Tajweed Tip'
  | 'Text / Display'
  | 'Other';

export const BUG_REPORT_CATEGORIES: BugReportCategory[] = [
  'Audio / Mic',
  'Wrong Tajweed Tip',
  'Text / Display',
  'Other',
];

export const GITHUB_REPO_OWNER = 'QasimShafi08';
export const GITHUB_REPO_NAME = 'quran-tajweed-studio';

export function computeOverallReadiness(
  snapshot: Pick<SimpleReadinessSnapshot, 'mic' | 'tajweed' | 'wordTracker'>
): OverallReadinessSummary {
  if (
    snapshot.mic === 'blocked' ||
    snapshot.tajweed === 'blocked' ||
    snapshot.wordTracker === 'blocked'
  ) {
    return { status: 'setup_needed', label: 'Setup Needed' };
  }

  if (
    snapshot.mic === 'loading' ||
    snapshot.tajweed === 'loading' ||
    snapshot.wordTracker === 'loading'
  ) {
    return { status: 'loading', label: 'Loading AI...' };
  }

  return { status: 'ready', label: 'All Systems Ready' };
}

export interface BugReportPayloadInput {
  description: string;
  category?: BugReportCategory;
  surah: number;
  ayah: number;
  uiMode: string;
  readiness: SimpleReadinessSnapshot;
  userAgent: string;
  recentLogs: string[];
}

export interface FormattedBugReportIssue {
  title: string;
  body: string;
}

export function sanitizeReportText(input: string, maxLength = 2000): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function formatBugReportIssue(input: BugReportPayloadInput): FormattedBugReportIssue {
  const category = input.category ?? 'Other';
  const cleanDescription = sanitizeReportText(input.description, 2000) || 'No description provided.';
  const firstLine = cleanDescription.split(/\r?\n/)[0].slice(0, 72);
  const title = `[Simple Mode: ${category}] ${firstLine}`;

  const logsBlock =
    input.recentLogs.length > 0
      ? input.recentLogs
          .slice(-10)
          .map((line) => `- ${sanitizeReportText(line, 320)}`)
          .join('\n')
      : '- (none captured)';

  const body = [
    `### What happened`,
    cleanDescription,
    ``,
    `### Context`,
    `- **Category:** ${category}`,
    `- **Surah:Ayah:** ${input.surah}:${input.ayah}`,
    `- **UI Mode:** ${sanitizeReportText(input.uiMode, 32)}`,
    `- **Browser / Device:** ${sanitizeReportText(input.userAgent || 'unknown', 240)}`,
    ``,
    `### System Readiness Snapshot`,
    `- **Microphone Access:** ${input.readiness.mic} (${input.readiness.micDetail})`,
    `- **Tajweed AI Engine:** ${input.readiness.tajweed} (${input.readiness.tajweedDetail})`,
    `- **Word Tracker:** ${input.readiness.wordTracker} (${input.readiness.wordTrackerDetail})`,
    `- **Cloud AI Boost:** ${input.readiness.cloudBoost} (${input.readiness.cloudBoostDetail})`,
    ``,
    `### Recent Console / Engine Warnings (last 10)`,
    logsBlock,
  ].join('\n');

  return { title, body };
}

export function buildGitHubFallbackUrl(title: string, body: string): string {
  const base = `https://github.com/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}/issues/new`;
  const params = new URLSearchParams({
    labels: 'user-report',
    title: title.slice(0, 140),
    body: body.slice(0, 3500),
  });
  return `${base}?${params.toString()}`;
}

const MAX_DIAGNOSTIC_LOGS = 10;
const diagnosticLogBuffer: string[] = [];
let captureInstalled = false;

function formatLogArgs(args: unknown[]): string {
  return args
    .map((arg) => {
      if (typeof arg === 'string') return arg;
      if (arg instanceof Error) return arg.message;
      try {
        return JSON.stringify(arg);
      } catch {
        return String(arg);
      }
    })
    .join(' ')
    .slice(0, 300);
}

export function recordDiagnosticLog(level: 'error' | 'warn', message: string): void {
  const entry = `[${level}] ${message}`.slice(0, 320);
  diagnosticLogBuffer.push(entry);
  if (diagnosticLogBuffer.length > MAX_DIAGNOSTIC_LOGS) {
    diagnosticLogBuffer.splice(0, diagnosticLogBuffer.length - MAX_DIAGNOSTIC_LOGS);
  }
}

export function getRecentDiagnosticLogs(): string[] {
  return [...diagnosticLogBuffer];
}

export function installSimpleDiagnosticCapture(): void {
  if (captureInstalled || typeof window === 'undefined') return;
  captureInstalled = true;

  const origError = console.error.bind(console);
  const origWarn = console.warn.bind(console);

  console.error = (...args: unknown[]) => {
    recordDiagnosticLog('error', formatLogArgs(args));
    origError(...args);
  };

  console.warn = (...args: unknown[]) => {
    recordDiagnosticLog('warn', formatLogArgs(args));
    origWarn(...args);
  };
}

const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
const RATE_LIMIT_MAX_REPORTS = 5;
const ipReportTimestamps = new Map<string, number[]>();

export function checkBugReportRateLimit(
  ip: string,
  nowMs: number = Date.now(),
  store: Map<string, number[]> = ipReportTimestamps
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const key = ip.trim() || 'unknown';
  const windowStart = nowMs - RATE_LIMIT_WINDOW_MS;
  const recent = (store.get(key) ?? []).filter((ts) => ts > windowStart);

  if (recent.length >= RATE_LIMIT_MAX_REPORTS) {
    const oldest = recent[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - nowMs) / 1000));
    store.set(key, recent);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  recent.push(nowMs);
  store.set(key, recent);
  return {
    allowed: true,
    remaining: Math.max(0, RATE_LIMIT_MAX_REPORTS - recent.length),
    retryAfterSeconds: 0,
  };
}
