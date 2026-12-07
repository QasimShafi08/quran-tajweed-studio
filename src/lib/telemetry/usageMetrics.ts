// ============================================================================
// lib/telemetry/usageMetrics.ts — Privacy-Safe Non-PII Usage & Telemetry Helper
// Tracks aggregate local feature/mode counters and optionally forwards
// sanitized event names to Umami or NEXT_PUBLIC_ANALYTICS_ENDPOINT.
// Never sends user text, audio, or personal identifiers.
// ============================================================================

export const USAGE_COUNTERS_STORAGE_KEY = 'qts_usage_counters_v1';

const BLOCKED_PII_KEYS = new Set([
  'text',
  'transcript',
  'arabictext',
  'spokentext',
  'audio',
  'audiobase64',
  'note',
  'email',
  'name',
  'userid',
  'user',
  'ip',
  'report',
  'snapshot',
  'markdownreport',
  'jsonreport',
  'body',
]);

export type SafeMetricValue = string | number | boolean;

export interface UsageMetricsSummary {
  totalEvents: number;
  counters: Record<string, number>;
}

const memoryCounters = new Map<string, number>();

function loadCounters(): Record<string, number> {
  if (typeof window === 'undefined') {
    return Object.fromEntries(memoryCounters.entries());
  }
  try {
    const raw = window.localStorage.getItem(USAGE_COUNTERS_STORAGE_KEY);
    if (!raw) return Object.fromEntries(memoryCounters.entries());
    const parsed = JSON.parse(raw) as Record<string, number>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return Object.fromEntries(memoryCounters.entries());
  }
}

function persistCounters(counters: Record<string, number>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(USAGE_COUNTERS_STORAGE_KEY, JSON.stringify(counters));
  } catch {
    // ignore storage errors
  }
}

export function sanitizeMetricProps(
  props?: Record<string, unknown>
): Record<string, SafeMetricValue> | undefined {
  if (!props) return undefined;
  const out: Record<string, SafeMetricValue> = {};
  for (const [rawKey, val] of Object.entries(props)) {
    const key = rawKey.trim();
    if (!key || BLOCKED_PII_KEYS.has(key.toLowerCase())) continue;
    if (typeof val === 'number' || typeof val === 'boolean') {
      out[key] = val;
    } else if (typeof val === 'string' && val.length <= 40) {
      out[key] = val;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function trackUsageEvent(
  eventName: string,
  props?: Record<string, unknown>,
  options: {
    analyticsEndpoint?: string;
    fetchImpl?: typeof fetch;
  } = {}
): UsageMetricsSummary {
  const safeName = eventName.replace(/[^a-zA-Z0-9_.:-]/g, '_').slice(0, 64);
  if (!safeName) return getUsageMetricsSummary();

  const current = loadCounters();
  const nextCount = (current[safeName] ?? 0) + 1;
  current[safeName] = nextCount;
  memoryCounters.set(safeName, nextCount);
  persistCounters(current);

  const safeProps = sanitizeMetricProps(props);

  if (typeof window !== 'undefined') {
    const umami = (
      window as unknown as {
        umami?: { track?: (name: string, data?: Record<string, SafeMetricValue>) => void };
      }
    ).umami;
    if (umami && typeof umami.track === 'function') {
      try {
        umami.track(safeName, safeProps);
      } catch {
        // ignore Umami errors
      }
    }
  }

  const endpoint =
    options.analyticsEndpoint ??
    (typeof process !== 'undefined' ? process.env.NEXT_PUBLIC_ANALYTICS_ENDPOINT : '') ??
    '';
  const fetchFn = options.fetchImpl ?? (typeof fetch !== 'undefined' ? fetch : null);
  if (endpoint.trim() && fetchFn) {
    try {
      void fetchFn(endpoint.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({
          event: safeName,
          ...(safeProps ? { props: safeProps } : {}),
        }),
      }).catch(() => {});
    } catch {
      // ignore network errors
    }
  }

  return getUsageMetricsSummary();
}

export function trackBetaReportExported(
  format: 'md' | 'json',
  action: 'copy' | 'download',
  extraProps?: Record<string, unknown>,
  options: {
    analyticsEndpoint?: string;
    fetchImpl?: typeof fetch;
  } = {}
): UsageMetricsSummary {
  const defaultServerBase =
    typeof process !== 'undefined'
      ? process.env.NEXT_PUBLIC_API_BASE_URL ?? process.env.NEXT_PUBLIC_SERVER_API_URL ?? ''
      : '';
  const fallbackEndpoint =
    typeof process !== 'undefined' && process.env.NEXT_PUBLIC_ANALYTICS_ENDPOINT
      ? process.env.NEXT_PUBLIC_ANALYTICS_ENDPOINT
      : defaultServerBase.trim()
      ? `${defaultServerBase.trim().replace(/\/+$/, '')}/v1/telemetry/events`
      : '';

  return trackUsageEvent(
    'beta_report_exported',
    {
      ...(extraProps ?? {}),
      category: format,
      source: action,
    },
    {
      analyticsEndpoint: options.analyticsEndpoint ?? fallbackEndpoint,
      fetchImpl: options.fetchImpl,
    }
  );
}

export function getUsageMetricsSummary(): UsageMetricsSummary {
  const counters = loadCounters();
  let totalEvents = 0;
  for (const val of Object.values(counters)) {
    if (typeof val === 'number' && Number.isFinite(val)) {
      totalEvents += val;
    }
  }
  return { totalEvents, counters };
}

export function resetUsageMetrics(): void {
  memoryCounters.clear();
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(USAGE_COUNTERS_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}
