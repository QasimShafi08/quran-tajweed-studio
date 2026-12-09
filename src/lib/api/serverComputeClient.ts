// ============================================================================
// lib/api/serverComputeClient.ts — Self-Hosted Server Compute & Sync Client
// Defaults to same-origin /v1/* routed by Caddy to FastAPI, with a 4,500ms
// circuit-breaker fallback to local @tilawa/core + TajweedFormer V4 only when
// /v1/health is unreachable (e.g. offline mode or static preview).
// ============================================================================

import { detectTilawaDeviceProfile } from '../audio/tilawaDeviceProfile';
import {
  getEngineSettingsSnapshot,
  useEngineSettingsStore,
  type ComputeLocationMode,
} from '../stores/engineSettingsStore';

export const SERVER_API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? process.env.NEXT_PUBLIC_SERVER_API_URL ?? '';
export const SERVER_REQUEST_TIMEOUT_MS = 4500;
const CIRCUIT_OPEN_DURATION_MS = 30_000;

let circuitOpenedAtMs: number | null = null;

export interface ServerHealthStatus {
  status: string;
  uptimeSec: number;
  device: 'cuda' | 'mps' | 'cpu' | string;
  accelerator?: 'cuda' | 'mps' | 'cpu' | string;
  neuralModel?: { id: string; loaded: boolean; mode: string };
  postgresConnected?: boolean;
  redisConnected?: boolean;
  version?: string;
}

export interface ServerReverifyResponse {
  ok: boolean;
  engine: string;
  device: string;
  neuralLoaded: boolean;
  surah: number;
  fromAyah: number;
  toAyah: number;
  transcript: string;
  mistakes: Array<{
    id: string;
    errorClass: string;
    expected?: string;
    observed?: string;
    wordIndex0?: number;
  }>;
  sifatScores: {
    tafkheem: number;
    qalqalah: number;
    ghunnah: number;
    makhraj: number;
  };
  fallbackRecommended?: boolean;
}

export interface FsrsSyncSnapshot {
  userId: string;
  fsrsCards: Record<string, unknown>;
  tajweedMastery: Record<string, unknown>;
  mistakeLogs: Array<Record<string, unknown>>;
  updatedAtMs?: number;
}

export function isServerCircuitOpen(nowMs = Date.now()): boolean {
  if (circuitOpenedAtMs === null) return false;
  if (nowMs - circuitOpenedAtMs >= CIRCUIT_OPEN_DURATION_MS) {
    circuitOpenedAtMs = null;
    return false;
  }
  return true;
}

export function resetServerCircuitBreaker(): void {
  circuitOpenedAtMs = null;
}

export interface ProcessingStatusBadge {
  tone: 'green' | 'amber';
  label: string;
  isServerActive: boolean;
}

export function getProcessingStatusBadge(
  computeLocationMode: ComputeLocationMode,
  serverFallbackActive: boolean
): ProcessingStatusBadge {
  if (computeLocationMode === 'browser_only') {
    return {
      tone: 'green',
      label: 'Private · On-Device',
      isServerActive: false,
    };
  }
  if (serverFallbackActive) {
    return {
      tone: 'amber',
      label: 'Server unreachable · Using On-Device',
      isServerActive: false,
    };
  }
  return {
    tone: 'green',
    label: 'Connected · Server Boost',
    isServerActive: true,
  };
}

export function shouldUseServerFallbackForAppleMobile(nav?: {
  userAgent?: string;
  platform?: string;
  maxTouchPoints?: number;
}): boolean {
  return detectTilawaDeviceProfile(nav).isAppleMobileOrIPad;
}

export function getServerProxyQariUrl(
  reciterSlug: string,
  surah: number,
  ayah: number
): string {
  const s = String(Math.max(1, Math.min(114, surah))).padStart(3, '0');
  const a = String(Math.max(1, ayah)).padStart(3, '0');
  return `${SERVER_API_BASE}/v1/proxy/qari/${encodeURIComponent(reciterSlug)}/${s}${a}.mp3`;
}

export function getServerProxyModelBaseUrl(): string {
  return `${SERVER_API_BASE}/v1/proxy/models/`;
}

async function fetchWithCircuitBreaker<T>(
  path: string,
  init?: RequestInit
): Promise<T | null> {
  const { computeLocationMode } = getEngineSettingsSnapshot();
  if (computeLocationMode === 'browser_only') {
    return null;
  }
  if (typeof fetch === 'undefined' || isServerCircuitOpen()) {
    useEngineSettingsStore.getState().setServerFallbackActive(true);
    return null;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SERVER_REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(`${SERVER_API_BASE}/v1${path}`, {
      ...init,
      signal: controller.signal,
    });
    if (!res.ok) {
      if (res.status >= 500 || res.status === 404) {
        circuitOpenedAtMs = Date.now();
      }
      useEngineSettingsStore.getState().setServerFallbackActive(true);
      return null;
    }
    useEngineSettingsStore.getState().setServerFallbackActive(false);
    return (await res.json()) as T;
  } catch {
    circuitOpenedAtMs = Date.now();
    useEngineSettingsStore.getState().setServerFallbackActive(true);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function checkServerHealth(): Promise<ServerHealthStatus | null> {
  return fetchWithCircuitBreaker<ServerHealthStatus>('/health', { method: 'GET' });
}

export async function reverifyTakeOnServer(params: {
  pcm16k?: Float32Array;
  surah: number;
  fromAyah: number;
  toAyah: number;
  expectedWords: string[];
  strictTajweed?: boolean;
}): Promise<ServerReverifyResponse | null> {
  let audioBase64: string | undefined;
  if (params.pcm16k && params.pcm16k.length > 0 && typeof btoa !== 'undefined') {
    const int16 = new Int16Array(params.pcm16k.length);
    for (let i = 0; i < params.pcm16k.length; i++) {
      const s = Math.max(-1, Math.min(1, params.pcm16k[i]));
      int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    const bytes = new Uint8Array(int16.buffer);
    let binary = '';
    const CHUNK = 0x8000;
    for (let i = 0; i < bytes.length; i += CHUNK) {
      binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
    }
    audioBase64 = btoa(binary);
  }

  return fetchWithCircuitBreaker<ServerReverifyResponse>('/reverify-take', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      audioBase64,
      sampleRate: 16000,
      surah: params.surah,
      fromAyah: params.fromAyah,
      toAyah: params.toAyah,
      expectedWords: params.expectedWords,
      strictTajweed: Boolean(params.strictTajweed),
    }),
  });
}

export async function syncFsrsStateToServer(
  snapshot: FsrsSyncSnapshot
): Promise<{ ok: boolean; updatedAtMs?: number } | null> {
  return fetchWithCircuitBreaker<{ ok: boolean; updatedAtMs?: number }>('/sync/fsrs', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Sync-User-Id': snapshot.userId,
    },
    body: JSON.stringify(snapshot),
  });
}

export async function fetchFsrsStateFromServer(
  userId = 'default'
): Promise<FsrsSyncSnapshot | null> {
  const res = await fetchWithCircuitBreaker<{ ok: boolean; data: FsrsSyncSnapshot | null }>(
    `/sync/fsrs?userId=${encodeURIComponent(userId)}`,
    {
      method: 'GET',
      headers: { 'X-Sync-User-Id': userId },
    }
  );
  return res?.data ?? null;
}
