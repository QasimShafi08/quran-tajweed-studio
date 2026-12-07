'use client';

import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Check,
  Copy,
  Cpu,
  FileText,
  Lock,
  Play,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {
  computeStageHealth,
  useDevConsoleStore,
  type DevEventCategory,
  type PipelineStageKey,
} from '@/lib/stores/devConsoleStore';
import { getEngineSettingsSnapshot } from '@/lib/stores/engineSettingsStore';
import { detectHardwareRuntimeCapabilities } from '@/lib/audio/studioDiagnostics';
import { preloadTilawaModel } from '@/lib/audio/tilawaEngine';
import { clampAyahToSurah } from '@/lib/audio/unifiedRecitationEvaluator';
import { useAudioStore } from '@/store/audioStore';
import { useQuranStore } from '@/store/quranStore';
import { useEngineConfig, type EngineToggleKey } from '@/context/EngineConfigContext';
import { crossReferenceEnginePredictions } from '@/lib/engineCrossReference';
import { checkServerHealth } from '@/lib/api/serverComputeClient';
import { XRAY_TECH_GLOSSARY } from '@/lib/diagnostics/xrayGlossary';
import { NeuralNetworkPrintout } from '@/components/studio/NeuralNetworkPrintout';
import { cn } from '@/lib/utils';

const STAGE_LABELS: Array<{ key: PipelineStageKey; label: string }> = [
  { key: 'micPcm', label: 'Mic PCM' },
  { key: 'batch16k', label: '16kHz Batch' },
  { key: 'tilawaV2', label: 'Tilawa V2' },
  { key: 'tajweedDsp', label: 'TajweedFormer V4' },
  { key: 'uiCursor', label: 'UI Cursor' },
];

export function DevTelemetryDrawer() {
  const {
    isOpen,
    isXrayUnlocked,
    setOpen,
    toggleOpen,
    setXrayUnlocked,
    lockXray,
    events,
    pipelinePulse,
    tajweedMetrics,
    reshapeTelemetry,
    vadTelemetry,
    mushafLoaderTelemetry,
    wordAlignmentTelemetry,
    rangePlayerTelemetry,
    maqamPitchTelemetry,
    recitationGateTelemetry,
    audioWorkerTelemetry,
    abDebugToggles,
    setAbDebugToggle,
    integrity,
    anomalies,
    clearEvents,
    exportDiagnosticJson,
    formatAiDebugReportMarkdown,
    logEvent,
    updateIntegrity,
    pulseTilawaV2,
  } = useDevConsoleStore();

  const [filter, setFilter] = useState<'ALL' | DevEventCategory>('ALL');
  const [testingOrt, setTestingOrt] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedAi, setCopiedAi] = useState(false);
  const [fallbackReportText, setFallbackReportText] = useState<string | null>(null);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [passcodeError, setPasscodeError] = useState<string | null>(null);
  const [checkingPasscode, setCheckingPasscode] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [serverAccelerator, setServerAccelerator] = useState<string | null>(null);
  const { toggles, toggleEngine } = useEngineConfig();
  const crossRef = crossReferenceEnginePredictions(
    [
      { engine: 'tilawaAligner', wordIndex0: 0, passed: true, confidence: 0.95 },
      { engine: 'tajweedFormer', wordIndex0: 0, passed: true, tajweedRule: 'clean', confidence: 0.92 },
      { engine: 'cloudWhisper', wordIndex0: 0, passed: true, confidence: 0.96 },
      { engine: 'phonemeG2P', wordIndex0: 0, passed: true, tajweedRule: 'clean', confidence: 0.98 },
    ],
    toggles
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === '`') {
        e.preventDefault();
        toggleOpen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleOpen]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    fetch('/api/dev-auth', { method: 'GET', credentials: 'same-origin' })
      .then((res) => {
        if (!active) return;
        setXrayUnlocked(res.ok);
      })
      .catch(() => {
        if (active) setXrayUnlocked(false);
      });
    checkServerHealth()
      .then((health) => {
        if (!active) return;
        setServerAccelerator(health?.accelerator ?? health?.device ?? null);
      })
      .catch(() => {
        if (active) setServerAccelerator(null);
      });
    const id = setInterval(() => setNowMs(Date.now()), 250);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [isOpen, setXrayUnlocked]);

  if (!isOpen) return null;

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckingPasscode(true);
    setPasscodeError(null);
    try {
      const res = await fetch('/api/dev-auth', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passcodeInput }),
      });
      if (res.ok) {
        setXrayUnlocked(true);
        setPasscodeInput('');
      } else {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        setPasscodeError(data?.error || 'Invalid Dev X-Ray password.');
      }
    } catch {
      setPasscodeError('Unable to reach /api/dev-auth.');
    } finally {
      setCheckingPasscode(false);
    }
  };

  if (!isXrayUnlocked) {
    return (
      <div
        dir="ltr"
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[1px] p-4"
        onClick={() => setOpen(false)}
      >
        <form
          onSubmit={handleUnlockSubmit}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-sm bg-[#121110] text-[#EDE8DE] border border-[#2B2824] rounded-[4px] p-5 space-y-4 font-mono shadow-2xl"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[#B57C24] text-xs font-semibold uppercase tracking-wider">
              <Lock className="w-4 h-4" />
              <span>Unlock Dev X-Ray Console</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close Passcode Modal"
              className="p-1 text-[#968E82] hover:text-[#EDE8DE] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-[11px] text-[#968E82]">
            Enter the developer passcode to inspect live audio, Tilawa V2, and TajweedFormer
            telemetry.
          </p>
          <input
            type="password"
            autoFocus
            value={passcodeInput}
            onChange={(e) => {
              setPasscodeInput(e.target.value);
              if (passcodeError) setPasscodeError(null);
            }}
            placeholder="Enter X-Ray passcode..."
            aria-label="Dev X-Ray Passcode"
            className={cn(
              'w-full px-3 py-2 bg-[#1A1816] border rounded-[2px] text-xs text-[#EDE8DE] focus:outline-none',
              passcodeError ? 'border-[#A8382B]' : 'border-[#2B2824] focus:border-[#B57C24]'
            )}
          />
          {passcodeError && <p className="text-[11px] text-[#F5B084]">{passcodeError}</p>}
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="px-3 py-1.5 border border-[#2B2824] rounded-[2px] text-[11px] text-[#968E82] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={checkingPasscode}
              className="px-3.5 py-1.5 bg-[#236B4E] text-[#FAF8F2] rounded-[2px] text-[11px] font-semibold cursor-pointer"
            >
              {checkingPasscode ? 'Verifying...' : 'Unlock'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  const filteredEvents =
    filter === 'ALL' ? events : events.filter((e) => e.category === filter);

  const handleTestOrtAndPreload = async () => {
    setTestingOrt(true);
    const started = performance.now();
    try {
      const ortRes = await fetch('/ort/ort-wasm-simd-threaded.jsep.wasm', { method: 'HEAD' });
      const tilawa = await preloadTilawaModel();
      const elapsed = Math.round(performance.now() - started);
      logEvent(
        'TILAWA',
        'tilawaV2',
        `/ort/ (${ortRes.status}) & Tilawa ready in ${elapsed}ms`,
        `backend=${tilawa.model?.backend ?? 'wasm'}`
      );
    } catch (err) {
      logEvent(
        'ERRORS',
        'tilawaV2',
        'Test /ort/ & Preload failed',
        err instanceof Error ? err.message : String(err)
      );
    } finally {
      setTestingOrt(false);
    }
  };

  const handleRepairClampState = () => {
    const clamped = clampAyahToSurah(integrity.selectedAyah, integrity.surahAyahCount);
    useAudioStore.getState().setCurrentTrack(integrity.selectedSurah, clamped);
    useQuranStore.getState().setSelectedAyah(clamped);
    useQuranStore.getState().updatePlayback({
      currentSurah: integrity.selectedSurah,
      currentAyah: clamped,
    });
    pulseTilawaV2({ sessionMode: 'none' });
    updateIntegrity({ selectedAyah: clamped, isRecording: false });
    logEvent(
      'STATE',
      'uiCursor',
      `Repaired & clamped state to Surah ${integrity.selectedSurah}:${clamped}`
    );
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(exportDiagnosticJson());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setFallbackReportText(exportDiagnosticJson());
    }
  };

  const handleCopyAiDebugReport = async () => {
    const caps = detectHardwareRuntimeCapabilities();
    const report = formatAiDebugReportMarkdown({
      pathname: typeof window !== 'undefined' ? window.location.pathname : '/',
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'N/A',
      crossOriginIsolated: caps.crossOriginIsolated,
      webGpuAvailable: caps.webGpuAvailable,
      engineSettings: Object.fromEntries(
        Object.entries(getEngineSettingsSnapshot()).filter(([, v]) => typeof v === 'boolean')
      ) as Record<string, boolean>,
    });
    try {
      await navigator.clipboard.writeText(report);
      setCopiedAi(true);
      setTimeout(() => setCopiedAi(false), 1800);
    } catch {
      setFallbackReportText(report);
    }
  };

  return (
    <div
      dir="ltr"
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[1px]"
      onClick={() => setOpen(false)}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl h-full bg-[#121110] text-[#EDE8DE] border-l border-[#2B2824] flex flex-col font-mono text-xs shadow-2xl"
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#2B2824] flex items-center justify-between gap-2 bg-[#1A1816]">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#B57C24]" />
            <span className="font-semibold tracking-wider uppercase text-[11px]">
              Pipeline X-Ray &amp; Dev Telemetry
            </span>
            <span className="text-[10px] text-[#968E82]">Ctrl+`</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                void fetch('/api/dev-auth', { method: 'DELETE', credentials: 'same-origin' }).catch(() => {});
                lockXray();
              }}
              aria-label="Lock Dev X-Ray"
              title="Lock Dev X-Ray"
              className="px-2 py-1 border border-[#2B2824] rounded-[2px] hover:border-[#A8382B] text-[10px] text-[#968E82] hover:text-[#F5B084] inline-flex items-center gap-1 cursor-pointer"
            >
              <Lock className="w-3 h-3" />
              <span>Lock</span>
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close Dev X-Ray"
              className="p-1.5 border border-[#2B2824] rounded-[2px] hover:border-[#B57C24] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Anomaly Banner */}
          {anomalies.length > 0 && (
            <div className="p-3 border border-[#A8382B] bg-[#A8382B]/15 rounded-[2px] space-y-1">
              <div className="flex items-center gap-1.5 text-[#F5B084] font-semibold uppercase text-[10px]">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>State Integrity Anomaly Detected</span>
              </div>
              {anomalies.map((a, idx) => (
                <div key={idx} className="text-[11px] text-[#EDE8DE]">
                  [{a.code}] {a.message}
                </div>
              ))}
            </div>
          )}

          {/* 5-Node Live Pipeline Heartbeat Bar */}
          <div className="space-y-1.5">
            <div className="text-[10px] uppercase tracking-widest text-[#968E82]">
              5-Stage Live Pipeline Heartbeat
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {STAGE_LABELS.map((stage) => {
                const lastSeen = pipelinePulse[stage.key].lastSeenAtMs;
                const hasError =
                  (stage.key === 'tilawaV2' && pipelinePulse.tilawaV2.ortStatus === 'error') ||
                  (stage.key === 'uiCursor' && anomalies.length > 0);
                const health = computeStageHealth(lastSeen, integrity.isRecording, hasError, nowMs);
                return (
                  <div
                    key={stage.key}
                    className={cn(
                      'p-2 border rounded-[2px] text-center space-y-1',
                      health === 'healthy'
                        ? 'border-[#236B4E] bg-[#236B4E]/15 text-[#6EE7B7]'
                        : health === 'stalled'
                        ? 'border-[#B57C24] bg-[#B57C24]/15 text-[#FBBF24]'
                        : health === 'error'
                        ? 'border-[#A8382B] bg-[#A8382B]/20 text-[#F5B084]'
                        : 'border-[#2B2824] bg-[#1A1816] text-[#968E82]'
                    )}
                  >
                    <div className="text-[10px] font-semibold truncate">{stage.label}</div>
                    <div className="text-[9px] uppercase">
                      {health}
                      {lastSeen ? ` · ${Math.max(0, Math.round((nowMs - lastSeen) / 100) / 10)}s` : ''}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 4 Diagnostic Telemetry Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="p-3 border border-[#2B2824] bg-[#1A1816] rounded-[2px] space-y-1">
              <div className="text-[10px] uppercase text-[#B57C24]">1. Audio &amp; Resampler</div>
              <div>Hardware Rate: {pipelinePulse.micPcm.hardwareSampleRate ?? '—'} Hz</div>
              <div>
                Live dB / RMS: {pipelinePulse.micPcm.liveDb ?? '—'} dB /{' '}
                {pipelinePulse.micPcm.liveRms !== null
                  ? pipelinePulse.micPcm.liveRms.toFixed(4)
                  : '—'}
              </div>
              <div>
                16kHz Batch (2048): {pipelinePulse.batch16k.chunksSent} chunks (
                {pipelinePulse.batch16k.lastChunkMs ?? '—'}ms)
              </div>
            </div>

            <div className="p-3 border border-[#2B2824] bg-[#1A1816] rounded-[2px] space-y-1">
              <div className="text-[10px] uppercase text-[#236B4E]">
                2. Tilawa V2 Session &amp; Bounds
              </div>
              <div>
                Provider / ORT: {pipelinePulse.tilawaV2.executionProvider} ({pipelinePulse.tilawaV2.ortStatus})
              </div>
              <div>
                Mode: {pipelinePulse.tilawaV2.sessionMode} · State:{' '}
                {pipelinePulse.tilawaV2.trackingState}
              </div>
              <div>
                Bounds:{' '}
                {pipelinePulse.tilawaV2.bounds
                  ? `${pipelinePulse.tilawaV2.bounds.surah}:${pipelinePulse.tilawaV2.bounds.fromAyah}-${pipelinePulse.tilawaV2.bounds.toAyah}`
                  : 'none'}{' '}
                · Obs: {pipelinePulse.tilawaV2.observedWord ?? '—'}
              </div>
              <div>
                Word-1 Pickup:{' '}
                <span className="text-[#236B4E] font-semibold">
                  {pipelinePulse.tilawaV2.firstWordLockMs !== null
                    ? `${pipelinePulse.tilawaV2.firstWordLockMs} ms`
                    : 'pending'}
                </span>
              </div>
            </div>

            <div className="p-3 border border-[#2B2824] bg-[#1A1816] rounded-[2px] space-y-1">
              <div className="text-[10px] uppercase text-[#B57C24]">
                3. Reader / Hifz State Guard
              </div>
              <div>
                Surah {integrity.selectedSurah} · Ayah {integrity.selectedAyah} /{' '}
                {integrity.surahAyahCount}
              </div>
              <div>Bismillah: {integrity.bismillahMode}</div>
              <div>
                UI Cursor:{' '}
                {pipelinePulse.uiCursor.surah
                  ? `${pipelinePulse.uiCursor.surah}:${pipelinePulse.uiCursor.ayah}:W${(pipelinePulse.uiCursor.wordIndex ?? 0) + 1}`
                  : 'idle'}
              </div>
            </div>

            <div className="p-3 border border-[#2B2824] bg-[#1A1816] rounded-[2px] space-y-1">
              <div className="text-[10px] uppercase text-[#236B4E]">4. TajweedFormer V4 DSP</div>
              <div>
                Last Formant:{' '}
                {pipelinePulse.tajweedDsp.lastFormantMs
                  ? `${Math.max(0, nowMs - pipelinePulse.tajweedDsp.lastFormantMs)}ms ago`
                  : '—'}{' '}
                · Rule: {pipelinePulse.tajweedDsp.activeRule ?? '—'}
              </div>
              <div>
                Bark Z₂−Z₁:{' '}
                <span className={tajweedMetrics.tafkheemDetected ? 'text-[#6EE7B7]' : 'text-[#EDE8DE]'}>
                  {tajweedMetrics.barkZ2MinusZ1.toFixed(2)} Bark (
                  {tajweedMetrics.tafkheemDetected ? 'Tafkheem: ON' : 'Tarqeeq'})
                </span>
              </div>
              <div>
                Nasal A₁−P₀:{' '}
                <span className={tajweedMetrics.ghunnahActive ? 'text-[#6EE7B7]' : 'text-[#EDE8DE]'}>
                  {tajweedMetrics.a1P0NasalRatioDb.toFixed(1)} dB (
                  {tajweedMetrics.ghunnahActive ? 'Ghunnah: ACTIVE' : 'Oral'})
                </span>
              </div>
              <div>
                Harakah Clock: {tajweedMetrics.calibratedHarakahMs} ms/beat · Madd:{' '}
                {tajweedMetrics.activeMaddBeatsHeld.toFixed(1)} /{' '}
                {tajweedMetrics.targetMaddBeats || '—'} beats
              </div>
            </div>
          </div>

          {/* Reshape Tokens & AdaptiveVAD Telemetry + A/B Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="p-3 border border-[#2B2824] bg-[#1A1816] rounded-[2px] space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase text-[#B57C24]">
                  5. ASR Token Reshaper
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setAbDebugToggle('tokenReshapingEnabled', !abDebugToggles.tokenReshapingEnabled)
                  }
                  className={cn(
                    'px-2 py-0.5 rounded-[2px] border text-[10px] cursor-pointer',
                    abDebugToggles.tokenReshapingEnabled
                      ? 'border-[#236B4E] bg-[#236B4E]/25 text-[#6EE7B7]'
                      : 'border-[#2B2824] text-[#968E82]'
                  )}
                >
                  Reshape: {abDebugToggles.tokenReshapingEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
              <div>
                Tokens: {reshapeTelemetry.rawCount} raw &rarr; {reshapeTelemetry.reshapedCount} reshaped
              </div>
              <div>
                Splits: {reshapeTelemetry.splitsRepaired} · Merges: {reshapeTelemetry.mergesRepaired} · Stutters: {reshapeTelemetry.stuttersDropped}
              </div>
            </div>

            <div className="p-3 border border-[#2B2824] bg-[#1A1816] rounded-[2px] space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase text-[#236B4E]">
                  6. AdaptiveVAD &amp; Pause-Free Pace
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setAbDebugToggle('pauseFreePaceEnabled', !abDebugToggles.pauseFreePaceEnabled)
                  }
                  className={cn(
                    'px-2 py-0.5 rounded-[2px] border text-[10px] cursor-pointer',
                    abDebugToggles.pauseFreePaceEnabled
                      ? 'border-[#236B4E] bg-[#236B4E]/25 text-[#6EE7B7]'
                      : 'border-[#2B2824] text-[#968E82]'
                  )}
                >
                  Pace: {abDebugToggles.pauseFreePaceEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
              <div>
                RMS: {vadTelemetry.currentRms.toFixed(4)} · Noise Floor: {vadTelemetry.noiseFloor.toFixed(4)}
              </div>
              <div>
                Net Voiced: {vadTelemetry.netVoicedSec.toFixed(2)}s / {vadTelemetry.elapsedWallSec.toFixed(2)}s wall
              </div>
            </div>
          </div>

          {/* Madani Mushaf Loader Telemetry */}
          <div className="p-3 border border-[#2B2824] bg-[#1A1816] rounded-[2px] space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] uppercase text-[#B57C24]">
                7. Madani Mushaf Page Loader
              </span>
              <span className="text-[10px] text-[#968E82]">
                Page {mushafLoaderTelemetry.pageNumber ?? '—'} ·{' '}
                {mushafLoaderTelemetry.layoutMode}
              </span>
            </div>
            <div>
              Cache: {mushafLoaderTelemetry.cacheHit ? 'HIT' : 'MISS'} · P+1 Prefetch:{' '}
              {mushafLoaderTelemetry.prefetchScheduled ? 'Scheduled' : 'Idle'}
            </div>
            {mushafLoaderTelemetry.reconciliationWarnings.length > 0 && (
              <div className="text-[10px] text-[#FBBF24]">
                Reconciliation: {mushafLoaderTelemetry.reconciliationWarnings.join(' | ')}
              </div>
            )}
          </div>

          {/* Word Alignment & Repeat Telemetry */}
          <div className="p-3 border border-[#2B2824] bg-[#1A1816] rounded-[2px] space-y-1">
            <div className="text-[10px] uppercase text-[#236B4E]">
              8. Word Alignment &amp; Repeat
            </div>
            <div>
              Cursor: {wordAlignmentTelemetry.cursorWordId ?? '—'} · Anchor:{' '}
              {wordAlignmentTelemetry.startAnchorWordId ?? '—'} · Cut:{' '}
              {wordAlignmentTelemetry.transcriptCutIndex}
            </div>
            <div>
              Locked: {wordAlignmentTelemetry.counts.locked} · OK:{' '}
              {wordAlignmentTelemetry.counts.ok} · Near: {wordAlignmentTelemetry.counts.near} ·
              Bad: {wordAlignmentTelemetry.counts.bad} · Hidden:{' '}
              {wordAlignmentTelemetry.counts.hidden}
            </div>
            {wordAlignmentTelemetry.repeatLogs.length > 0 && (
              <div className="text-[10px] text-[#968E82] space-y-0.5 pt-1">
                {wordAlignmentTelemetry.repeatLogs.slice(-4).map((r, i) => (
                  <div key={`${r.atMs}-${i}`}>
                    Repeat &rarr; {r.wordId} (rewound {r.rewoundWords} words)
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Engine Isolation Toggles + Cross-Reference Consensus */}
          <div className="p-3 border border-[#2B2824] bg-[#1A1816] rounded-[2px] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] uppercase tracking-widest text-[#968E82]">
                Engine Isolation (qts_engine_toggles)
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-[2px] bg-[#236B4E]/20 text-[#6EE7B7]">
                {crossRef.summaryLabel}
                {serverAccelerator
                  ? ` · Server: ${
                      serverAccelerator === 'mps'
                        ? 'Apple Metal (MPS)'
                        : serverAccelerator.toUpperCase()
                    }`
                  : ''}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { key: 'tilawaAligner', label: 'Tilawa Aligner' },
                  { key: 'tajweedFormer', label: 'TajweedFormer V4' },
                  { key: 'dspAcoustics', label: 'DSP Acoustics' },
                  { key: 'cloudWhisper', label: 'Cloud Whisper' },
                  { key: 'phonemeG2P', label: 'Phoneme G2P' },
                  { key: 'wav2vec2Ctc', label: 'Wav2Vec2 CTC' },
                ] as Array<{ key: EngineToggleKey; label: string }>
              ).map((item) => {
                const enabled = toggles[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => toggleEngine(item.key)}
                    className={cn(
                      'px-2 py-1 rounded-[2px] border text-[10px] cursor-pointer',
                      enabled
                        ? 'border-[#236B4E] bg-[#236B4E]/25 text-[#6EE7B7]'
                        : 'border-[#2B2824] bg-[#11100E] text-[#968E82]'
                    )}
                  >
                    {item.label}: {enabled ? 'ON' : 'OFF'}
                  </button>
                );
              })}
            </div>
          </div>

          <NeuralNetworkPrintout compact />

          {/* Range Player Telemetry */}
          <div className="p-3 border border-[#2B2824] bg-[#1A1816] rounded-[2px] space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] uppercase text-[#B57C24]">
                9. Cross-Surah Range Player
              </span>
              <span className="text-[10px] text-[#968E82]">
                {rangePlayerTelemetry.active ? 'ACTIVE' : 'IDLE'} · Failover:{' '}
                {rangePlayerTelemetry.failoverStatus}
              </span>
            </div>
            <div>
              Range:{' '}
              {rangePlayerTelemetry.from && rangePlayerTelemetry.to
                ? `${rangePlayerTelemetry.from.surah}:${rangePlayerTelemetry.from.ayah} -> ${rangePlayerTelemetry.to.surah}:${rangePlayerTelemetry.to.ayah}`
                : '—'}{' '}
              · Current:{' '}
              {rangePlayerTelemetry.current
                ? `${rangePlayerTelemetry.current.surah}:${rangePlayerTelemetry.current.ayah}`
                : '—'}
            </div>
              <div>
                Repeat: {rangePlayerTelemetry.currentRepeat}/{rangePlayerTelemetry.repeatCount} ·
                Speed: {rangePlayerTelemetry.playbackRate}&times; · Next Preload:{' '}
                {rangePlayerTelemetry.preloadedNextReady ? 'READY' : 'NONE'}
              </div>
            </div>

          {/* Maqam Pitch Tracker Telemetry */}
          <div className="p-3 border border-[#2B2824] bg-[#1A1816] rounded-[2px] space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] uppercase text-[#236B4E]">
                10. Maqam Pitch Tracker (NSDF)
              </span>
              <button
                type="button"
                onClick={() =>
                  setAbDebugToggle(
                    'maqamPitchTrackerEnabled',
                    !abDebugToggles.maqamPitchTrackerEnabled
                  )
                }
                className={cn(
                  'px-2 py-0.5 rounded-[2px] border text-[10px] cursor-pointer',
                  abDebugToggles.maqamPitchTrackerEnabled
                    ? 'border-[#236B4E] bg-[#236B4E]/25 text-[#6EE7B7]'
                    : 'border-[#2B2824] text-[#968E82]'
                )}
              >
                Maqam Pitch Tracker: {abDebugToggles.maqamPitchTrackerEnabled ? 'ON' : 'OFF'}
              </button>
            </div>
            <div>
              Pitch: {maqamPitchTelemetry.hz ? `${maqamPitchTelemetry.hz} Hz` : '—'} (
              {maqamPitchTelemetry.noteLabel}) · Clarity:{' '}
              {maqamPitchTelemetry.clarity.toFixed(2)} · Voiced: {maqamPitchTelemetry.voicedFrames}
              {maqamPitchTelemetry.autoDisabled ? ' · [Auto-Disabled by 8s Watchdog]' : ''}
            </div>
            <div>
              RMS: {maqamPitchTelemetry.rms.toFixed(4)} · Noise Floor:{' '}
              {maqamPitchTelemetry.noiseFloor.toFixed(4)}
            </div>
            {maqamPitchTelemetry.allScores && (
              <div className="flex flex-wrap gap-1.5 pt-1 text-[10px] text-[#968E82]">
                {Object.entries(maqamPitchTelemetry.allScores).map(([name, sc]) => (
                  <span key={name}>
                    {name}: {sc.accuracyPct}% ({sc.tonicLabel})
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Recitation Gate & Cross-Surah Index Telemetry */}
          <div className="p-3 border border-[#2B2824] bg-[#1A1816] rounded-[2px] space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] uppercase text-[#B57C24]">
                11. Recitation Gate &amp; Cross-Surah Index
              </span>
              <button
                type="button"
                onClick={() =>
                  setAbDebugToggle(
                    'autoSwitchSurahEnabled',
                    !abDebugToggles.autoSwitchSurahEnabled
                  )
                }
                className={cn(
                  'px-2 py-0.5 rounded-[2px] border text-[10px] cursor-pointer',
                  abDebugToggles.autoSwitchSurahEnabled
                    ? 'border-[#236B4E] bg-[#236B4E]/25 text-[#6EE7B7]'
                    : 'border-[#2B2824] text-[#968E82]'
                )}
              >
                Auto-Switch Surah: {abDebugToggles.autoSwitchSurahEnabled ? 'ON' : 'OFF'}
              </button>
            </div>
            <div>
              Gate: {recitationGateTelemetry.gateStatus} · Lock:{' '}
              {recitationGateTelemetry.lockedAt ?? '—'} · Cut:{' '}
              {recitationGateTelemetry.transcriptCutIndex} · Isti:{' '}
              {recitationGateTelemetry.istiMatched ? 'YES' : 'no'} · Basm:{' '}
              {recitationGateTelemetry.basmMatched ? 'YES' : 'no'}
            </div>
            <div>
              Index: {recitationGateTelemetry.quranIndexStatus} (
              {recitationGateTelemetry.quranIndexWordCount} words ·{' '}
              {recitationGateTelemetry.quranIndexLoadMs}ms) · Drift:{' '}
              {recitationGateTelemetry.driftRatio} · Candidate:{' '}
              {recitationGateTelemetry.lastCandidate ?? '—'}
            </div>
          </div>

          {/* 12. Unified A/B Pipeline Switches */}
          <div className="p-3 border border-[#2B2824] bg-[#1A1816] rounded-[2px] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] uppercase text-[#B57C24]">
                12. Unified A/B Pipeline Switches
              </span>
              <span className="text-[10px] text-[#968E82]">
                Batch16k: {pipelinePulse.batch16k.chunksSent} · Reshape: {reshapeTelemetry.reshapedCount} ·
                Maqam Frames: {maqamPitchTelemetry.voicedFrames} · DSP: {audioWorkerTelemetry.mode} (
                {audioWorkerTelemetry.workerRttMs}ms)
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { key: 'adaptiveVad', label: 'adaptiveVad' },
                  { key: 'asrReshaper', label: 'asrReshaper' },
                  { key: 'recitationGate', label: 'recitationGate' },
                  { key: 'maqamDetector', label: 'maqamDetector' },
                  { key: 'mistakeAlerts', label: 'mistakeAlerts' },
                  { key: 'mistakeAlertSound', label: 'mistakeAlertSound' },
                  { key: 'selfPlayback', label: 'selfPlayback' },
                  { key: 'offloadAudioWorker', label: 'offloadAudioWorker' },
                ] as const
              ).map(({ key, label }) => {
                const active = Boolean(abDebugToggles[key]);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setAbDebugToggle(key, !active)}
                    className={cn(
                      'px-2 py-0.5 rounded-[2px] border text-[10px] cursor-pointer',
                      active
                        ? 'border-[#236B4E] bg-[#236B4E]/25 text-[#6EE7B7]'
                        : 'border-[#2B2824] text-[#968E82]'
                    )}
                  >
                    {label}: {active ? 'ON' : 'OFF'}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 1-Click Action Bar */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleTestOrtAndPreload}
              disabled={testingOrt}
              className="px-3 py-1.5 border border-[#236B4E] bg-[#236B4E]/20 text-[#6EE7B7] rounded-[2px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3 h-3" />
              <span>{testingOrt ? 'Testing /ort/...' : 'Test /ort/ & Preload Tilawa'}</span>
            </button>

            <button
              type="button"
              onClick={handleRepairClampState}
              className="px-3 py-1.5 border border-[#B57C24] bg-[#B57C24]/15 text-[#FBBF24] rounded-[2px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Wrench className="w-3 h-3" />
              <span>Repair / Clamp State</span>
            </button>

            <button
              type="button"
              onClick={handleCopyAiDebugReport}
              className="px-3 py-1.5 border border-[#B57C24] bg-[#B57C24]/25 text-[#FBBF24] rounded-[2px] inline-flex items-center gap-1.5 font-semibold cursor-pointer"
            >
              {copiedAi ? <Check className="w-3 h-3 text-[#6EE7B7]" /> : <FileText className="w-3 h-3" />}
              <span>{copiedAi ? 'Copied!' : 'Copy AI Debug Report'}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyJson}
              className="px-3 py-1.5 border border-[#2B2824] bg-[#1A1816] hover:border-[#B57C24] rounded-[2px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-3 h-3 text-[#6EE7B7]" /> : <Copy className="w-3 h-3" />}
              <span>{copied ? 'Copied JSON' : 'Copy Diagnostic JSON'}</span>
            </button>
          </div>

          {fallbackReportText && (
            <div className="p-3 border border-[#B57C24] bg-[#0B0A09] rounded-[2px] space-y-2">
              <div className="flex items-center justify-between text-[10px] text-[#FBBF24]">
                <span>Clipboard blocked — select and copy manually:</span>
                <button
                  type="button"
                  onClick={() => setFallbackReportText(null)}
                  className="underline cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
              <textarea
                readOnly
                value={fallbackReportText}
                rows={8}
                onFocus={(e) => e.target.select()}
                className="w-full p-2 bg-[#121110] border border-[#2B2824] text-[10px] text-[#EDE8DE] rounded-[2px]"
              />
            </div>
          )}

          {/* Filterable Live Event Stream */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {(['ALL', 'TILAWA', 'TAJWEED', 'AUDIO', 'STATE', 'ERRORS'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFilter(cat)}
                    className={cn(
                      'px-2 py-1 border rounded-[2px] text-[10px] cursor-pointer',
                      filter === cat
                        ? 'border-[#B57C24] bg-[#B57C24]/20 text-[#FBBF24]'
                        : 'border-[#2B2824] bg-[#1A1816] text-[#968E82]'
                    )}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={clearEvents}
                className="inline-flex items-center gap-1 text-[10px] text-[#968E82] hover:text-[#EDE8DE] cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>Clear</span>
              </button>
            </div>

            <div className="border border-[#2B2824] bg-[#0B0A09] rounded-[2px] max-h-64 overflow-y-auto divide-y divide-[#1E1C19]">
              {filteredEvents.length === 0 ? (
                <div className="p-3 text-[11px] text-[#968E82]">
                  No telemetry events captured yet.
                </div>
              ) : (
                [...filteredEvents]
                  .reverse()
                  .slice(0, 100)
                  .map((ev) => (
                    <div key={ev.id} className="px-2.5 py-1.5 text-[11px] flex items-start gap-2">
                      <span className="text-[#968E82] tabular-nums shrink-0">
                        {new Date(ev.atMs).toISOString().slice(11, 23)}
                      </span>
                      <span
                        className={cn(
                          'px-1 rounded-[1px] text-[9px] shrink-0',
                          ev.category === 'ERRORS'
                            ? 'bg-[#A8382B]/30 text-[#F5B084]'
                            : ev.category === 'TILAWA'
                            ? 'bg-[#236B4E]/30 text-[#6EE7B7]'
                            : 'bg-[#2B2824] text-[#EDE8DE]'
                        )}
                      >
                        {ev.category}
                      </span>
                      <span className="text-[#EDE8DE] min-w-0 break-words">
                        {ev.message}
                        {ev.detail ? ` — ${ev.detail}` : ''}
                      </span>
                    </div>
                  ))
              )}
            </div>
          </div>

          <details className="border border-[#2B2824] bg-[#0B0A09] rounded-[2px] p-3">
            <summary className="cursor-pointer select-none font-mono text-[10px] uppercase tracking-widest text-[#B57C24]">
              X-Ray Technical Glossary ({XRAY_TECH_GLOSSARY.length} Concepts)
            </summary>
            <div className="mt-2.5 grid grid-cols-1 md:grid-cols-2 gap-2">
              {XRAY_TECH_GLOSSARY.map((entry) => (
                <div
                  key={entry.id}
                  className="p-2 border border-[#2B2824] bg-[#141210] rounded-[2px] space-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#EDE8DE]">{entry.term}</span>
                    <span className="px-1 py-0.5 text-[9px] font-mono bg-[#2B2824] text-[#B57C24] rounded-[1px]">
                      {entry.shortTag}
                    </span>
                  </div>
                  <p className="text-[10px] text-[#968E82] leading-relaxed">{entry.definition}</p>
                </div>
              ))}
            </div>
          </details>
        </div>
      </aside>
    </div>
  );
}

export function DevXRaySidebarPill({ collapsed }: { collapsed: boolean }) {
  const toggleOpen = useDevConsoleStore((s) => s.toggleOpen);
  const anomalyCount = useDevConsoleStore((s) => s.anomalies.length);
  return (
    <button
      type="button"
      onClick={toggleOpen}
      title="Open Live Pipeline X-Ray (Ctrl+`)"
      className={cn(
        'px-2 py-1.5 border rounded-[3px] font-mono text-[10px] inline-flex items-center gap-1.5 cursor-pointer transition-colors',
        anomalyCount > 0
          ? 'border-[#A8382B] bg-[#A8382B]/15 text-[#A8382B]'
          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[#B57C24]'
      )}
    >
      <Cpu className="w-3 h-3 shrink-0" />
      {!collapsed && <span>Dev X-Ray</span>}
    </button>
  );
}
