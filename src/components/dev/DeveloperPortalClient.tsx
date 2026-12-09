'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Activity,
  Download,
  Flag,
  RefreshCw,
  Server,
  Sliders,
} from 'lucide-react';
import { useDevConsoleStore } from '@/lib/stores/devConsoleStore';
import { useEngineSettingsStore } from '@/lib/stores/engineSettingsStore';
import {
  exportSanitizedFlaggedAiErrors,
  useMistakeHistoryStore,
} from '@/lib/stores/mistakeHistoryStore';
import { checkServerHealth, type ServerHealthStatus } from '@/lib/api/serverComputeClient';
import { collectLiveBetaSnapshotReport } from '@/lib/beta/snapshotReportGenerator';
import { useBetaModeStore } from '@/lib/beta/betaModeStore';

export function DeveloperPortalClient() {
  const router = useRouter();
  const { events, pipelinePulse, abDebugToggles, setAbDebugToggle, setXrayUnlocked, setOpen } =
    useDevConsoleStore();
  const settings = useEngineSettingsStore();
  const mistakeEntries = useMistakeHistoryStore((s) => s.entries);
  const beta = useBetaModeStore();

  const [health, setHealth] = useState<ServerHealthStatus | null>(null);
  const [healthLatencyMs, setHealthLatencyMs] = useState<number | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  useEffect(() => {
    setXrayUnlocked(true);
    void handleCheckHealth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCheckHealth = async () => {
    setCheckingHealth(true);
    const t0 = performance.now();
    const res = await checkServerHealth();
    setHealthLatencyMs(Math.round(performance.now() - t0));
    setHealth(res);
    setCheckingHealth(false);
  };

  const handleExportSnapshot = () => {
    const report = collectLiveBetaSnapshotReport();
    const blob = new Blob([report.jsonReport], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `itqan-dev-xray-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const flaggedAiMistakes = exportSanitizedFlaggedAiErrors(mistakeEntries);

  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-widest text-[#B57C24]">
            Master Developer Portal · Authenticated
          </div>
          <h1 className="font-serif text-2xl font-semibold text-[var(--ink-primary)]">
            Dev X-Ray, Engine Controls &amp; AI Diagnostics
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="px-3 py-1.5 rounded-[4px] border border-[#B57C24] bg-[#B57C24]/15 text-[#B57C24] font-mono text-xs cursor-pointer"
          >
            Open Live X-Ray Drawer
          </button>
          <button
            type="button"
            onClick={handleExportSnapshot}
            className="px-3 py-1.5 rounded-[4px] bg-[#236B4E] text-[#FAF8F2] font-mono text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON Snapshot</span>
          </button>
        </div>
      </div>

      {/* Server Health & Latency Inspector */}
      <section className="p-4 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-mono text-xs uppercase tracking-wider font-semibold flex items-center gap-2">
            <Server className="w-4 h-4 text-[#236B4E]" />
            <span>Server Health &amp; Active Modes</span>
          </h2>
          <button
            type="button"
            disabled={checkingHealth}
            onClick={() => void handleCheckHealth()}
            className="px-2.5 py-1 rounded-[4px] border border-[var(--border-hairline)] font-mono text-[11px] inline-flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            <span>{checkingHealth ? 'Checking...' : 'Refresh /v1/health'}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs">
          <div className="p-2.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            <div className="text-[10px] text-[var(--ink-muted)]">FastAPI Status</div>
            <div className="font-semibold text-[#236B4E]">
              {health?.status === 'ok' ? 'Connected (ok)' : 'Unreachable / Local'}
            </div>
          </div>
          <div className="p-2.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            <div className="text-[10px] text-[var(--ink-muted)]">Accelerator / Latency</div>
            <div className="font-semibold">
              {health?.accelerator || 'browser'} · {healthLatencyMs ?? '—'}ms
            </div>
          </div>
          <div className="p-2.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            <div className="text-[10px] text-[var(--ink-muted)]">Review Mode</div>
            <div className="font-semibold">{settings.recitationReviewMode}</div>
          </div>
          <div className="p-2.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            <div className="text-[10px] text-[var(--ink-muted)]">Processing Mode</div>
            <div className="font-semibold">{settings.computeLocationMode}</div>
          </div>
        </div>
      </section>

      {/* Engine & A/B Toggles */}
      <section className="p-4 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] space-y-3">
        <h2 className="font-mono text-xs uppercase tracking-wider font-semibold flex items-center gap-2">
          <Sliders className="w-4 h-4 text-[#B57C24]" />
          <span>Engine &amp; Beta Flags</span>
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono text-xs">
          {(
            [
              ['tilawaNeuralEnabled', 'Tilawa Neural'],
              ['tajweedDspEnabled', 'Tajweed DSP'],
              ['postTakeHarakahEnabled', 'Post-Take Harakah'],
              ['maqamContourEnabled', 'Maqam Contour'],
              ['instantMistakeMode', 'Instant Mistake'],
              ['autoReverifyOnStop', 'Auto Re-Verify'],
            ] as const
          ).map(([key, label]) => {
            const on = Boolean(settings[key]);
            return (
              <button
                key={key}
                type="button"
                onClick={() => settings.setEngineSetting(key, !on)}
                className="p-2.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-between cursor-pointer"
              >
                <span>{label}</span>
                <span className={on ? 'text-[#236B4E] font-semibold' : 'text-[var(--ink-muted)]'}>
                  {on ? 'ON' : 'OFF'}
                </span>
              </button>
            );
          })}
        </div>
        <div className="text-xs font-mono text-[var(--ink-secondary)] flex flex-wrap items-center gap-3">
          <span>
            Beta Unlocked: {beta.unlocked ? 'Yes' : 'No'} · Pipeline State: {pipelinePulse.tilawaV2.trackingState}
          </span>
          <button
            type="button"
            onClick={() => setAbDebugToggle('adaptiveVad', !abDebugToggles.adaptiveVad)}
            className="px-2 py-0.5 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] cursor-pointer"
          >
            Adaptive VAD: {abDebugToggles.adaptiveVad ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={() => setAbDebugToggle('offloadAudioWorker', !abDebugToggles.offloadAudioWorker)}
            className="px-2 py-0.5 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] cursor-pointer"
          >
            Audio Worker: {abDebugToggles.offloadAudioWorker ? 'ON' : 'OFF'}
          </button>
        </div>
      </section>

      {/* Flagged AI Mistakes Viewer */}
      <section className="p-4 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] space-y-3">
        <h2 className="font-mono text-xs uppercase tracking-wider font-semibold flex items-center gap-2">
          <Flag className="w-4 h-4 text-[#A8382B]" />
          <span>Flagged AI Detection Errors ({flaggedAiMistakes.length})</span>
        </h2>
        {flaggedAiMistakes.length === 0 ? (
          <p className="text-xs text-[var(--ink-muted)]">
            No AI errors have been flagged in this browser session yet.
          </p>
        ) : (
          <div className="space-y-2 max-h-56 overflow-y-auto">
            {flaggedAiMistakes.map((m) => (
              <div
                key={m.id}
                className="p-2.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] font-mono text-xs flex flex-wrap items-center justify-between gap-2"
              >
                <span>
                  {m.surah}:{m.ayah} W{m.wordIndex + 1} · {m.mistakeType} ({m.mode})
                </span>
                <span className="text-[var(--ink-muted)]">
                  {m.aiErrorNote || 'Flagged via popover'}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Live Event Ring Buffer Preview */}
      <section className="p-4 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] space-y-3">
        <h2 className="font-mono text-xs uppercase tracking-wider font-semibold flex items-center gap-2">
          <Activity className="w-4 h-4 text-[#236B4E]" />
          <span>Dev X-Ray Event Ring Buffer ({events.length} events)</span>
        </h2>
        <div className="max-h-60 overflow-y-auto space-y-1 font-mono text-[11px]">
          {events.slice(-20).reverse().map((ev) => (
            <div
              key={ev.id}
              className="px-2 py-1 rounded-[3px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-between gap-2"
            >
              <span className="text-[#B57C24]">[{ev.category}]</span>
              <span className="flex-1 truncate">{ev.message}</span>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => router.push('/')}
          className="text-xs font-mono text-[#236B4E] hover:underline cursor-pointer"
        >
          ← Return to Mushaf Reader
        </button>
      </section>
    </div>
  );
}
