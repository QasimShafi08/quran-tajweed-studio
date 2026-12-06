export interface TilawaDeviceProfile {
  isAppleMobileOrIPad: boolean;
  isMobileOrTablet: boolean;
  recommendedTier: 'lite' | 'full';
  estimatedSizeMb: number;
  wasmPaths: string;
  numThreads: number;
  proxy: boolean;
  executionProviders: ['wasm'];
}

/**
 * Accurately detects iPhone, iPad (including iPadOS Safari spoofing Macintosh
 * with maxTouchPoints > 1), and Android/mobile devices so they select the ~25 MB
 * lite ONNX tier and single-threaded non-proxied /ort/ WASM execution.
 */
export function detectTilawaDeviceProfile(nav?: {
  userAgent?: string;
  platform?: string;
  maxTouchPoints?: number;
  deviceMemory?: number;
}): TilawaDeviceProfile {
  const ua = nav?.userAgent ?? '';
  const platform = nav?.platform ?? '';
  const maxTouchPoints = nav?.maxTouchPoints ?? 0;

  const isAppleMobileOrIPad =
    /iPhone|iPad|iPod/i.test(ua) ||
    ((platform === 'MacIntel' || /Macintosh/i.test(ua)) && maxTouchPoints > 1);
  const isMobileOrTablet =
    isAppleMobileOrIPad ||
    /Android|Mobile|Tablet/i.test(ua) ||
    (typeof nav?.deviceMemory === 'number' && nav.deviceMemory < 4);

  const recommendedTier: 'lite' | 'full' = isMobileOrTablet ? 'lite' : 'full';
  return {
    isAppleMobileOrIPad,
    isMobileOrTablet,
    recommendedTier,
    estimatedSizeMb: recommendedTier === 'lite' ? 25 : 68,
    wasmPaths: '/ort/',
    numThreads: 1,
    proxy: false,
    executionProviders: ['wasm'],
  };
}

/**
 * Extracts a human-readable backend string from TajweedDiagnosis.backend
 * so object values never stringify as "[object Object]".
 */
export function formatTajweedBackendLabel(backend: unknown): string {
  if (typeof backend === 'string' && backend.trim().length > 0) return backend;
  if (backend && typeof backend === 'object') {
    const obj = backend as {
      backend?: unknown;
      name?: unknown;
      mode?: unknown;
      kind?: unknown;
      provider?: unknown;
    };
    const candidate = obj.backend ?? obj.name ?? obj.mode ?? obj.kind ?? obj.provider;
    if (typeof candidate === 'string' && candidate.trim().length > 0) return candidate;
  }
  return 'Local LPC';
}

export function formatTajweedStatusBadge(diag: {
  lastError?: string | null;
  model?: { version?: string } | null;
  backend?: unknown;
  sdk?: { version?: string } | null;
}): string {
  if (diag.lastError) return `Notice (${diag.lastError})`;
  if (diag.model) {
    const version = diag.model.version ?? '4.0.0';
    return `Ready (${version} · ${formatTajweedBackendLabel(diag.backend)})`;
  }
  return `SDK v${diag.sdk?.version ?? '4.0.0'} Initialized`;
}
