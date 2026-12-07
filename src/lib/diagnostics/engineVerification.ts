import type { ServerHealthStatus } from '../api/serverComputeClient';

export interface EngineCheckItem {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
  side?: 'browser' | 'server';
}

export type EngineVerificationMode = 'full_hybrid' | 'browser_only' | 'server_only' | 'limited';

export interface EngineVerificationSummary {
  mode: EngineVerificationMode;
  browserReady: boolean;
  serverReady: boolean;
  browserPassedCount: number;
  browserTotalCount: number;
  serverLatencyMs: number | null;
  noticeTitle: string;
  noticeBody: string;
  canContinue: boolean;
}

export function evaluateVerificationSummary(
  browserItems: EngineCheckItem[],
  serverHealth: ServerHealthStatus | null,
  serverLatencyMs: number | null = null
): EngineVerificationSummary {
  const browserTotalCount = browserItems.length;
  const browserPassedCount = browserItems.filter((item) => item.passed).length;
  const coreAudioOk = browserItems.some((item) => item.id === 'audio' && item.passed);
  const browserReady =
    browserTotalCount > 0 && (browserPassedCount === browserTotalCount || (coreAudioOk && browserPassedCount >= Math.ceil(browserTotalCount / 2)));
  const serverReady = Boolean(serverHealth && serverHealth.status === 'ok');

  if (browserReady && serverReady) {
    return {
      mode: 'full_hybrid',
      browserReady: true,
      serverReady: true,
      browserPassedCount,
      browserTotalCount,
      serverLatencyMs,
      noticeTitle: 'Browser and server engines are both ready',
      noticeBody:
        'On-device audio tracking and server verification are both active for full accuracy and speed.',
      canContinue: true,
    };
  }

  if (browserReady && !serverReady) {
    return {
      mode: 'browser_only',
      browserReady: true,
      serverReady: false,
      browserPassedCount,
      browserTotalCount,
      serverLatencyMs,
      noticeTitle: 'Server engine unavailable — using on-device browser mode',
      noticeBody:
        'You can keep reciting, memorizing, and studying offline. Accuracy, deeper server Tajweed checks, or speed may differ compared to having both engines active.',
      canContinue: true,
    };
  }

  if (!browserReady && serverReady) {
    return {
      mode: 'server_only',
      browserReady: false,
      serverReady: true,
      browserPassedCount,
      browserTotalCount,
      serverLatencyMs,
      noticeTitle: 'Some browser engines are unavailable — using server fallback',
      noticeBody:
        'The backend server is reachable, so you can continue with server-assisted checks. Offline usability, latency, or real-time responsiveness may differ.',
      canContinue: true,
    };
  }

  return {
    mode: 'limited',
    browserReady: false,
    serverReady: false,
    browserPassedCount,
    browserTotalCount,
    serverLatencyMs,
    noticeTitle: 'Browser audio and server engines are both unavailable',
    noticeBody:
      'Live recitation grading is limited right now, but Mushaf reading, Arabic vocabulary, and saved study progress remain available.',
    canContinue: true,
  };
}
