// ============================================================================
// lib/stores/devConsoleStore.ts — Live Pipeline X-Ray Ring Buffer & Heartbeat
// Non-blocking 250-event ring buffer + 5-stage pipeline heartbeat (10 Hz UI)
// ============================================================================

import { create } from 'zustand';

export const XRAY_UNLOCKED_SESSION_KEY = 'quran-studio-v2-xray-unlocked';
export const DEFAULT_DEV_XRAY_SHA256 =
  '1e33864c4df37765d1b716312b1c4fd9e0e07e56dbe390ea14f11d315cfae72f'; // sha256("tilawa2026")

export async function sha256Hex(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifyXrayPasscode(
  passcode: string,
  expectedSha256?: string
): Promise<boolean> {
  const target = (
    expectedSha256 ||
    process.env.NEXT_PUBLIC_DEV_XRAY_SHA256 ||
    DEFAULT_DEV_XRAY_SHA256
  )
    .toLowerCase()
    .trim();
  const hash = await sha256Hex(passcode);
  return hash === target;
}

export function loadXrayUnlockedFromSession(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(XRAY_UNLOCKED_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export type PipelineStageKey = 'micPcm' | 'batch16k' | 'tilawaV2' | 'tajweedDsp' | 'uiCursor';
export type DevEventCategory = 'TILAWA' | 'TAJWEED' | 'AUDIO' | 'STATE' | 'ERRORS';

export interface TajweedMetricsSnapshot {
  f1Hz: number;
  f2Hz: number;
  barkZ2MinusZ1: number;
  tafkheemDetected: boolean;
  a1P0NasalRatioDb: number;
  ghunnahActive: boolean;
  calibratedHarakahMs: number;
  activeMaddBeatsHeld: number;
  targetMaddBeats: 0 | 2 | 4 | 6;
  lastMakhrajAlert: {
    expectedLetter: string;
    heardLetter: string;
    rule: string;
    timestampMs: number;
  } | null;
}

export interface DevTelemetryEvent {
  id: number;
  atMs: number;
  category: DevEventCategory;
  stage: PipelineStageKey;
  message: string;
  detail?: string;
}

export interface PipelinePulseState {
  micPcm: {
    lastSeenAtMs: number | null;
    hardwareSampleRate: number | null;
    liveDb: number | null;
    liveRms: number | null;
  };
  batch16k: {
    lastSeenAtMs: number | null;
    chunksSent: number;
    lastChunkMs: number | null;
  };
  tilawaV2: {
    lastSeenAtMs: number | null;
    executionProvider: 'webgpu' | 'wasm' | 'fallback';
    ortStatus: 'unloaded' | 'loading' | 'ready' | 'error';
    sessionMode: 'memorization' | 'free' | 'none';
    bounds: { surah: number; fromAyah: number; toAyah: number } | null;
    trackingState: 'acquiring' | 'locked' | 'ambiguous' | 'lost';
    expectedWord: string | null;
    observedWord: string | null;
    confidence: number | null;
    sessionStartedAtMs: number | null;
    firstWordLockMs: number | null;
  };
  tajweedDsp: {
    lastSeenAtMs: number | null;
    lastFormantMs: number | null;
    activeRule: string | null;
  };
  uiCursor: {
    lastSeenAtMs: number | null;
    surah: number | null;
    ayah: number | null;
    wordIndex: number | null;
  };
}

export interface ReaderIntegrityState {
  selectedSurah: number;
  surahAyahCount: number;
  selectedAyah: number;
  bismillahMode: 'ayah1_fatihah' | 'decorative_header';
  isRecording: boolean;
}

export interface StateAnomaly {
  code: 'AYAH_OUT_OF_RANGE' | 'AYAH_BELOW_ONE' | 'RECORDING_WITHOUT_TILAWA_SESSION';
  message: string;
}

export type StageHealth = 'healthy' | 'stalled' | 'error' | 'idle';

export function computeStageHealth(
  lastSeenAtMs: number | null,
  isRecording: boolean,
  hasError: boolean,
  nowMs = Date.now()
): StageHealth {
  if (hasError) return 'error';
  if (!isRecording) return lastSeenAtMs ? 'healthy' : 'idle';
  if (lastSeenAtMs === null) return 'stalled';
  const age = nowMs - lastSeenAtMs;
  if (age < 400) return 'healthy';
  if (age > 1500) return 'stalled';
  return 'healthy';
}

export function detectStateAnomalies(integrity: ReaderIntegrityState): StateAnomaly[] {
  const anomalies: StateAnomaly[] = [];
  if (integrity.selectedAyah > integrity.surahAyahCount) {
    anomalies.push({
      code: 'AYAH_OUT_OF_RANGE',
      message: `Ayah ${integrity.selectedAyah} exceeds Surah ${integrity.selectedSurah} count (${integrity.surahAyahCount})`,
    });
  }
  if (integrity.selectedAyah < 1) {
    anomalies.push({
      code: 'AYAH_BELOW_ONE',
      message: `Selected ayah (${integrity.selectedAyah}) is below 1`,
    });
  }
  return anomalies;
}

const MAX_RING_EVENTS = 250;
let nextEventId = 1;
let lastUiFlushAtMs = 0;

export interface DevConsoleStoreState {
  isOpen: boolean;
  isXrayUnlocked: boolean;
  events: DevTelemetryEvent[];
  pipelinePulse: PipelinePulseState;
  tajweedMetrics: TajweedMetricsSnapshot;
  integrity: ReaderIntegrityState;
  anomalies: StateAnomaly[];
  setOpen: (open: boolean) => void;
  toggleOpen: () => void;
  unlockXray: (passcode: string, expectedSha256?: string) => Promise<boolean>;
  lockXray: () => void;
  logEvent: (
    category: DevEventCategory,
    stage: PipelineStageKey,
    message: string,
    detail?: string
  ) => void;
  pulseMicPcm: (data: {
    hardwareSampleRate?: number | null;
    liveDb?: number | null;
    liveRms?: number | null;
  }) => void;
  pulseBatch16k: (data: { chunksSent: number; lastChunkMs?: number | null }) => void;
  pulseTilawaV2: (partial: Partial<PipelinePulseState['tilawaV2']>) => void;
  pulseTajweedDsp: (data: { lastFormantMs?: number | null; activeRule?: string | null }) => void;
  pulseTajweedMetrics: (
    partial: Partial<TajweedMetricsSnapshot>,
    options?: { throttleMs?: number; nowMs?: number }
  ) => boolean;
  pulseUiCursor: (data: { surah: number | null; ayah: number | null; wordIndex: number | null }) => void;
  updateIntegrity: (partial: Partial<ReaderIntegrityState>) => void;
  clearEvents: () => void;
  exportDiagnosticJson: () => string;
  formatAiDebugReportMarkdown: (ctx?: {
    pathname?: string;
    userAgent?: string;
    crossOriginIsolated?: boolean;
    webGpuAvailable?: boolean;
    engineSettings?: Record<string, boolean>;
  }) => string;
}

const INITIAL_PULSE: PipelinePulseState = {
  micPcm: { lastSeenAtMs: null, hardwareSampleRate: null, liveDb: null, liveRms: null },
  batch16k: { lastSeenAtMs: null, chunksSent: 0, lastChunkMs: null },
  tilawaV2: {
    lastSeenAtMs: null,
    executionProvider: 'wasm',
    ortStatus: 'unloaded',
    sessionMode: 'none',
    bounds: null,
    trackingState: 'acquiring',
    expectedWord: null,
    observedWord: null,
    confidence: null,
    sessionStartedAtMs: null,
    firstWordLockMs: null,
  },
  tajweedDsp: { lastSeenAtMs: null, lastFormantMs: null, activeRule: null },
  uiCursor: { lastSeenAtMs: null, surah: null, ayah: null, wordIndex: null },
};

const INITIAL_TAJWEED_METRICS: TajweedMetricsSnapshot = {
  f1Hz: 0,
  f2Hz: 0,
  barkZ2MinusZ1: 0,
  tafkheemDetected: false,
  a1P0NasalRatioDb: 0,
  ghunnahActive: false,
  calibratedHarakahMs: 155,
  activeMaddBeatsHeld: 0,
  targetMaddBeats: 0,
  lastMakhrajAlert: null,
};

const INITIAL_INTEGRITY: ReaderIntegrityState = {
  selectedSurah: 1,
  surahAyahCount: 7,
  selectedAyah: 1,
  bismillahMode: 'ayah1_fatihah',
  isRecording: false,
};

let lastTajweedMetricsPulseMs = 0;

export const useDevConsoleStore = create<DevConsoleStoreState>((set, get) => ({
  isOpen: false,
  isXrayUnlocked: loadXrayUnlockedFromSession(),
  events: [],
  pipelinePulse: INITIAL_PULSE,
  tajweedMetrics: INITIAL_TAJWEED_METRICS,
  integrity: INITIAL_INTEGRITY,
  anomalies: [],

  setOpen: (open) => set({ isOpen: open }),
  toggleOpen: () => set((s) => ({ isOpen: !s.isOpen })),

  unlockXray: async (passcode, expectedSha256) => {
    const ok = await verifyXrayPasscode(passcode, expectedSha256);
    if (ok) {
      try {
        if (typeof window !== 'undefined') {
          window.sessionStorage.setItem(XRAY_UNLOCKED_SESSION_KEY, '1');
        }
      } catch {
        // ignore
      }
      set({ isXrayUnlocked: true, isOpen: true });
    }
    return ok;
  },

  lockXray: () => {
    try {
      if (typeof window !== 'undefined') {
        window.sessionStorage.removeItem(XRAY_UNLOCKED_SESSION_KEY);
      }
    } catch {
      // ignore
    }
    set({ isXrayUnlocked: false, isOpen: false });
  },

  logEvent: (category, stage, message, detail) => {
    const ev: DevTelemetryEvent = {
      id: nextEventId++,
      atMs: Date.now(),
      category,
      stage,
      message,
      detail,
    };
    set((s) => {
      const next = [...s.events, ev];
      return {
        events: next.length > MAX_RING_EVENTS ? next.slice(next.length - MAX_RING_EVENTS) : next,
      };
    });
  },

  pulseMicPcm: (data) => {
    const now = Date.now();
    if (now - lastUiFlushAtMs < 100 && get().pipelinePulse.micPcm.lastSeenAtMs !== null) {
      return;
    }
    lastUiFlushAtMs = now;
    set((s) => ({
      pipelinePulse: {
        ...s.pipelinePulse,
        micPcm: {
          ...s.pipelinePulse.micPcm,
          ...data,
          lastSeenAtMs: now,
        },
      },
    }));
  },

  pulseBatch16k: (data) => {
    const now = Date.now();
    set((s) => ({
      pipelinePulse: {
        ...s.pipelinePulse,
        batch16k: {
          ...s.pipelinePulse.batch16k,
          ...data,
          lastSeenAtMs: now,
        },
      },
    }));
  },

  pulseTilawaV2: (partial) => {
    const now = Date.now();
    set((s) => ({
      pipelinePulse: {
        ...s.pipelinePulse,
        tilawaV2: {
          ...s.pipelinePulse.tilawaV2,
          ...partial,
          lastSeenAtMs: now,
        },
      },
    }));
  },

  pulseTajweedDsp: (data) => {
    const now = Date.now();
    set((s) => ({
      pipelinePulse: {
        ...s.pipelinePulse,
        tajweedDsp: {
          ...s.pipelinePulse.tajweedDsp,
          ...data,
          lastSeenAtMs: now,
        },
      },
    }));
  },

  pulseTajweedMetrics: (partial, options) => {
    const now = options?.nowMs ?? Date.now();
    const throttleMs = options?.throttleMs ?? 100;
    const hasAlert = Boolean(partial.lastMakhrajAlert);
    if (!hasAlert && now - lastTajweedMetricsPulseMs < throttleMs) {
      return false;
    }
    lastTajweedMetricsPulseMs = now;
    set((s) => ({
      tajweedMetrics: {
        ...s.tajweedMetrics,
        ...partial,
      },
    }));
    return true;
  },

  pulseUiCursor: (data) => {
    const now = Date.now();
    set((s) => ({
      pipelinePulse: {
        ...s.pipelinePulse,
        uiCursor: {
          ...s.pipelinePulse.uiCursor,
          ...data,
          lastSeenAtMs: now,
        },
      },
    }));
  },

  updateIntegrity: (partial) => {
    set((s) => {
      const nextIntegrity: ReaderIntegrityState = {
        ...s.integrity,
        ...partial,
        bismillahMode:
          (partial.selectedSurah ?? s.integrity.selectedSurah) === 1
            ? 'ayah1_fatihah'
            : 'decorative_header',
      };
      const anomalies = detectStateAnomalies(nextIntegrity);
      if (
        nextIntegrity.isRecording &&
        s.pipelinePulse.tilawaV2.sessionMode === 'none'
      ) {
        anomalies.push({
          code: 'RECORDING_WITHOUT_TILAWA_SESSION',
          message: 'Recording is active while Tilawa sessionMode is none',
        });
      }
      return { integrity: nextIntegrity, anomalies };
    });
  },

  clearEvents: () => set({ events: [] }),

  exportDiagnosticJson: () => {
    const st = get();
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        pipelinePulse: st.pipelinePulse,
        integrity: st.integrity,
        anomalies: st.anomalies,
        recentEvents: st.events.slice(-100),
      },
      null,
      2
    );
  },

  formatAiDebugReportMarkdown: (ctx = {}) => {
    const st = get();
    const now = Date.now();
    const stages: Array<{ key: PipelineStageKey; label: string }> = [
      { key: 'micPcm', label: 'Mic PCM' },
      { key: 'batch16k', label: '16kHz Batch' },
      { key: 'tilawaV2', label: 'Tilawa V2' },
      { key: 'tajweedDsp', label: 'TajweedFormer V4' },
      { key: 'uiCursor', label: 'UI Cursor' },
    ];

    let firstBroken: string | null = null;
    const stageLines = stages.map((s) => {
      const last = st.pipelinePulse[s.key].lastSeenAtMs;
      const hasErr =
        (s.key === 'tilawaV2' && st.pipelinePulse.tilawaV2.ortStatus === 'error') ||
        (s.key === 'uiCursor' && st.anomalies.length > 0);
      const health = computeStageHealth(last, st.integrity.isRecording, hasErr, now).toUpperCase();
      const ageMs = last !== null ? `${Math.max(0, now - last)}ms` : 'never';
      if (!firstBroken && (health === 'STALLED' || health === 'ERROR')) {
        firstBroken = `${s.label} (${health}, age ${ageMs})`;
      }
      return `- **${s.label}:** ${health} (age: ${ageMs})`;
    });

    const timeline = st.events
      .filter((e) => e.category === 'ERRORS' || e.category === 'STATE' || e.category === 'TILAWA')
      .slice(-25);
    const t0 = timeline[0]?.atMs ?? now;
    const timelineLines =
      timeline.length === 0
        ? ['- (No ERRORS / STATE / TILAWA events recorded yet)']
        : timeline.map(
            (e) =>
              `- \`+${e.atMs - t0}ms\` [${e.category}/${e.stage}] ${e.message}${
                e.detail ? ` — ${e.detail}` : ''
              }`
          );

    const toggles = ctx.engineSettings
      ? Object.entries(ctx.engineSettings)
          .map(([k, v]) => `${k}=${v ? 'ON' : 'OFF'}`)
          .join(', ')
      : 'default';

    return [
      '# Quran Tajweed Studio — AI Debug Report',
      `Generated: ${new Date(now).toISOString()}`,
      '',
      '## 1. Environment & Backend',
      `- User Agent: ${ctx.userAgent ?? 'N/A'}`,
      `- Backend: ${st.pipelinePulse.tilawaV2.executionProvider} (WebGPU: ${
        ctx.webGpuAvailable ? 'yes' : 'no'
      })`,
      `- crossOriginIsolated: ${ctx.crossOriginIsolated ? 'true' : 'false'}`,
      `- /ort/ Status: ${st.pipelinePulse.tilawaV2.ortStatus}`,
      `- Engine Toggles: ${toggles}`,
      '',
      '## 2. 5-Stage Pipeline Pulse & Bottleneck Diagnosis',
      `- First Broken / Stalled Stage: ${firstBroken ?? 'None detected'}`,
      ...stageLines,
      '',
      '## 3. Reader / Hifz State & Bounds',
      `- Pathname: ${ctx.pathname ?? '/'}`,
      `- Surah/Ayah: ${st.integrity.selectedSurah}:${st.integrity.selectedAyah} / ${st.integrity.surahAyahCount} (${st.integrity.bismillahMode})`,
      `- Tilawa Bounds: ${
        st.pipelinePulse.tilawaV2.bounds
          ? `${st.pipelinePulse.tilawaV2.bounds.surah}:${st.pipelinePulse.tilawaV2.bounds.fromAyah}-${st.pipelinePulse.tilawaV2.bounds.toAyah}`
          : 'none'
      }`,
      `- Session Mode: ${st.pipelinePulse.tilawaV2.sessionMode} · Tracking: ${st.pipelinePulse.tilawaV2.trackingState}`,
      `- Expected/Observed: ${st.pipelinePulse.tilawaV2.expectedWord ?? '—'} / ${
        st.pipelinePulse.tilawaV2.observedWord ?? '—'
      } (conf: ${st.pipelinePulse.tilawaV2.confidence ?? '—'})`,
      `- Word-1 Acquisition Latency: ${
        st.pipelinePulse.tilawaV2.firstWordLockMs !== null
          ? `${st.pipelinePulse.tilawaV2.firstWordLockMs}ms`
          : '—'
      }`,
      `- TajweedFormer V4 Metrics: F1=${st.tajweedMetrics.f1Hz}Hz F2=${st.tajweedMetrics.f2Hz}Hz Bark(Z2-Z1)=${st.tajweedMetrics.barkZ2MinusZ1.toFixed(2)} Tafkheem=${st.tajweedMetrics.tafkheemDetected ? 'ON' : 'OFF'} | Nasal(A1-P0)=${st.tajweedMetrics.a1P0NasalRatioDb.toFixed(1)}dB Ghunnah=${st.tajweedMetrics.ghunnahActive ? 'ACTIVE' : 'OFF'} | Harakah=${st.tajweedMetrics.calibratedHarakahMs}ms Madd=${st.tajweedMetrics.activeMaddBeatsHeld.toFixed(1)}/${st.tajweedMetrics.targetMaddBeats}`,
      `- Anomalies: ${
        st.anomalies.length > 0
          ? st.anomalies.map((a) => `[${a.code}] ${a.message}`).join('; ')
          : 'None'
      }`,
      '',
      '## 4. Recent Error & State Timeline (Last 25)',
      ...timelineLines,
    ].join('\n');
  },
}));
