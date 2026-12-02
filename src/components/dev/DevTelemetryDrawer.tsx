'use client';

import React, { useEffect, useState } from 'react';
import { Activity, AlertTriangle, Check, Copy, Cpu, Play, Trash2, Wrench, X } from 'lucide-react';
import {
  computeStageHealth,
  useDevConsoleStore,
  type DevEventCategory,
  type PipelineStageKey,
} from '@/lib/stores/devConsoleStore';
import { preloadTilawaModel } from '@/lib/audio/tilawaEngine';
import { clampAyahToSurah } from '@/lib/audio/unifiedRecitationEvaluator';
import { useAudioStore } from '@/store/audioStore';
import { useQuranStore } from '@/store/quranStore';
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
    setOpen,
    toggleOpen,
    events,
    pipelinePulse,
    integrity,
    anomalies,
    clearEvents,
    exportDiagnosticJson,
    logEvent,
    updateIntegrity,
    pulseTilawaV2,
  } = useDevConsoleStore();

  const [filter, setFilter] = useState<'ALL' | DevEventCategory>('ALL');
  const [testingOrt, setTestingOrt] = useState(false);
  const [copied, setCopied] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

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
    const id = setInterval(() => setNowMs(Date.now()), 250);
    return () => clearInterval(id);
  }, [isOpen]);

  if (!isOpen) return null;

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
      // ignore clipboard errors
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
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close Dev X-Ray"
            className="p-1.5 border border-[#2B2824] rounded-[2px] hover:border-[#B57C24] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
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
                  : '—'}
              </div>
              <div>Active Rule: {pipelinePulse.tajweedDsp.activeRule ?? '—'}</div>
              <div>Recording: {integrity.isRecording ? 'ACTIVE' : 'STOPPED'}</div>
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
              onClick={handleCopyJson}
              className="px-3 py-1.5 border border-[#2B2824] bg-[#1A1816] hover:border-[#B57C24] rounded-[2px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-3 h-3 text-[#6EE7B7]" /> : <Copy className="w-3 h-3" />}
              <span>{copied ? 'Copied JSON' : 'Copy Diagnostic JSON'}</span>
            </button>
          </div>

          {/* Filterable Live Event Stream */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {(['ALL', 'TILAWA', 'AUDIO', 'STATE', 'ERRORS'] as const).map((cat) => (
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
