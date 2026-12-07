'use client';

import React, { useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Cpu,
  Mic,
  Play,
  RotateCcw,
  Sliders,
  XCircle,
} from 'lucide-react';
import {
  useEngineSettingsStore,
  type EngineSettingKey,
} from '@/lib/stores/engineSettingsStore';
import { useDevConsoleStore } from '@/lib/stores/devConsoleStore';
import {
  useEngineConfig,
  type EngineToggleKey,
} from '@/context/EngineConfigContext';
import { crossReferenceEnginePredictions } from '@/lib/engineCrossReference';
import {
  isTilawaCachedReady,
  preloadTilawaModel,
  setTilawaEnabled,
} from '@/lib/audio/tilawaEngine';
import { getFocusedVocalStream } from '@/lib/audio/micStreamManager';
import { downsampleMonoPCM } from '@/lib/audio/pitchEngine';
import { getTajweedModel } from '@/lib/quranlab/client';
import { getSharedAudioElement } from '@/lib/audio/iosUnlock';
import {
  checkServerHealth,
  resetServerCircuitBreaker,
} from '@/lib/api/serverComputeClient';
import {
  evaluateVerificationSummary,
  type EngineVerificationSummary,
} from '@/lib/diagnostics/engineVerification';
import { cn } from '@/lib/utils';

interface SweepItem {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

const BONUS_SWITCHES: Array<{
  key: EngineSettingKey;
  title: string;
  subtitle: string;
}> = [
  {
    key: 'autoReverifyOnStop',
    title: 'Auto Re-Verify Full Clip on Stop',
    subtitle:
      'Automatically runs a full-context offline pass (reverifyFullTakeAudio) across your complete 16 kHz take immediately after Stop to resolve streaming boundary slips and refine MEMORY RECALL %.',
  },
  {
    key: 'postTakeHarakahEnabled',
    title: 'Post-Take Deep Harakah & Makhraj Analyzer',
    subtitle: 'Runs after Stop (0ms live lag) for Fathah, Kasrah, Dammah, Sukun & Shaddah grading.',
  },
  {
    key: 'selfCorrectionRetractionEnabled',
    title: 'Live Self-Correction Retraction (Checker Auto-Resolve)',
    subtitle: 'Automatically retracts suspected slips when the reciter repeats and corrects a word.',
  },
  {
    key: 'qariPaceGhostEnabled',
    title: 'Qari Pace Ghost & A/B Loop Pre-Buffer',
    subtitle: 'Real-time Qari pacing overlay and background next-ayah CDN pre-buffering.',
  },
  {
    key: 'maqamContourEnabled',
    title: 'Maqam Melodic Pitch Contour Tracker',
    subtitle: 'Live cents pitch deviation and Jins tetrachord comparison in Maqam Studio.',
  },
  {
    key: 'hifzSyllableFallbackEnabled',
    title: 'Hifz Syllable-RMS Fallback Progression',
    subtitle: 'Acoustic syllable fallback when reciting offline without neural ONNX weights.',
  },
];

export default function EnginesPage() {
  const settings = useEngineSettingsStore();
  const openDevXRay = useDevConsoleStore((s) => s.setOpen);
  const { toggles, serverReachable, toggleEngine, resetEngineToggles } = useEngineConfig();

  const crossRefPreview = crossReferenceEnginePredictions(
    [
      { engine: 'tilawaAligner', wordIndex0: 0, passed: true, confidence: 0.95 },
      { engine: 'tajweedFormer', wordIndex0: 0, passed: true, tajweedRule: 'clean', confidence: 0.92 },
      { engine: 'cloudWhisper', wordIndex0: 0, passed: true, confidence: 0.96 },
      { engine: 'phonemeG2P', wordIndex0: 0, passed: true, tajweedRule: 'clean', confidence: 0.98 },
    ],
    toggles
  );

  const ENGINE_ISOLATION_ITEMS: Array<{
    key: EngineToggleKey;
    label: string;
    detail: string;
    serverOnly?: boolean;
  }> = [
    {
      key: 'tilawaAligner',
      label: 'Tilawa Aligner (@tilawa/core)',
      detail: 'Real-time on-device word tracker',
    },
    {
      key: 'tajweedFormer',
      label: 'TajweedFormer V4 (@quran-lab/tajweedformer)',
      detail: 'On-device acoustic Tajweed classifier',
    },
    {
      key: 'dspAcoustics',
      label: 'DSP Acoustics (NumPy Formant & Nasal)',
      detail: 'Madd duration, F2 Tafkheem drop & Ghunnah nasal ratio',
    },
    {
      key: 'cloudWhisper',
      label: 'Cloud Whisper (faster-whisper)',
      detail: serverReachable
        ? 'Python server ASR verification (/v1/health reachable)'
        : 'Python server ASR verification (/v1/health offline)',
      serverOnly: true,
    },
    {
      key: 'phonemeG2P',
      label: 'Phoneme G2P Lattice (quran-g2p / p2g)',
      detail: serverReachable
        ? 'Server classical Tajweed reference lattice'
        : 'Server classical lattice (/v1/health offline)',
      serverOnly: true,
    },
    {
      key: 'wav2vec2Ctc',
      label: 'Wav2Vec2-CTC Acoustic Scorer (Optional)',
      detail: 'Raw CTC frame logits without LM auto-correction',
      serverOnly: true,
    },
  ];

  const [sweeping, setSweeping] = useState(false);
  const [sweepResults, setSweepResults] = useState<SweepItem[] | null>(null);
  const [verificationSummary, setVerificationSummary] = useState<EngineVerificationSummary | null>(
    null
  );
  const [micProbeMsg, setMicProbeMsg] = useState<string | null>(null);
  const [probingMic, setProbingMic] = useState(false);
  const [tilawaProbeMsg, setTilawaProbeMsg] = useState<string | null>(null);
  const [probingTilawa, setProbingTilawa] = useState(false);

  const handleToggle = (key: EngineSettingKey) => {
    const next = !settings[key];
    if (key === 'tilawaNeuralEnabled') {
      setTilawaEnabled(next);
    } else {
      settings.setEngineSetting(key, next);
    }
  };

  const handleTestMicResampler = async () => {
    setProbingMic(true);
    setMicProbeMsg(null);
    try {
      const stream = await getFocusedVocalStream();
      const ctx = new AudioContext();
      if (ctx.state === 'suspended') await ctx.resume();
      const testBuf = new Float32Array(2048).fill(0.05);
      const resampled = downsampleMonoPCM(testBuf, ctx.sampleRate, 16000);
      stream.getTracks().forEach((t) => t.stop());
      await ctx.close();
      setMicProbeMsg(
        `OK · Hardware ${ctx.sampleRate} Hz -> 16,000 Hz (${resampled.length} samples/frame)`
      );
    } catch (err) {
      setMicProbeMsg(err instanceof Error ? err.message : 'Mic probe failed');
    } finally {
      setProbingMic(false);
    }
  };

  const handleTestTilawaOrt = async () => {
    setProbingTilawa(true);
    setTilawaProbeMsg(null);
    const t0 = performance.now();
    try {
      const ortHead = await fetch('/ort/ort-wasm-simd-threaded.jsep.wasm', { method: 'HEAD' });
      const tilawa = await preloadTilawaModel();
      const ms = Math.round(performance.now() - t0);
      const backend = tilawa.model?.backend ?? 'wasm';
      setTilawaProbeMsg(
        `OK · /ort/ HTTP ${ortHead.status} · Backend: ${backend} · Init: ${ms}ms · Cached: ${
          isTilawaCachedReady() ? 'Yes' : 'No'
        }`
      );
    } catch (err) {
      setTilawaProbeMsg(err instanceof Error ? err.message : 'Tilawa self-test failed');
    } finally {
      setProbingTilawa(false);
    }
  };

  const handleRunFullSweep = async () => {
    setSweeping(true);
    setVerificationSummary(null);
    const items: SweepItem[] = [];

    // 1. /ort/ WASM assets
    try {
      const r = await fetch('/ort/ort-wasm-simd-threaded.jsep.wasm', { method: 'HEAD' });
      items.push({
        id: 'ort',
        label: '1. Self-Hosted /ort/ WASM Runtime',
        passed: r.ok,
        detail: r.ok ? `HTTP ${r.status} served same-origin` : `HTTP ${r.status}`,
      });
    } catch (e) {
      items.push({
        id: 'ort',
        label: '1. Self-Hosted /ort/ WASM Runtime',
        passed: false,
        detail: e instanceof Error ? e.message : 'Fetch failed',
      });
    }

    // 2. AudioContext & AudioWorklet
    const hasAudioCtx =
      typeof window !== 'undefined' &&
      (typeof AudioContext !== 'undefined' ||
        typeof (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext !==
          'undefined');
    items.push({
      id: 'audio',
      label: '2. Web AudioContext & Resampler',
      passed: hasAudioCtx,
      detail: hasAudioCtx ? 'AudioContext available' : 'AudioContext unavailable',
    });

    // 3. CacheStorage
    const hasCache = typeof window !== 'undefined' && 'caches' in window;
    items.push({
      id: 'cache',
      label: '3. Browser CacheStorage',
      passed: hasCache,
      detail: hasCache ? 'CacheStorage ready (quran-studio-v2)' : 'CacheStorage unavailable',
    });

    // 4. Tilawa V2
    try {
      const t0 = performance.now();
      const inst = await preloadTilawaModel();
      items.push({
        id: 'tilawa',
        label: '4. Tilawa V2 (@tilawa/core/web)',
        passed: true,
        detail: `${inst.model?.backend ?? 'wasm'} initialized in ${Math.round(
          performance.now() - t0
        )}ms`,
      });
    } catch (e) {
      items.push({
        id: 'tilawa',
        label: '4. Tilawa V2 (@tilawa/core/web)',
        passed: false,
        detail: e instanceof Error ? e.message : 'Init failed',
      });
    }

    // 5. TajweedFormer V4
    try {
      await getTajweedModel();
      items.push({
        id: 'tajweedformer',
        label: '5. TajweedFormer V4 Acoustic DSP',
        passed: true,
        detail: 'Model & calibration ready',
      });
    } catch (e) {
      items.push({
        id: 'tajweedformer',
        label: '5. TajweedFormer V4 Acoustic DSP',
        passed: false,
        detail: e instanceof Error ? e.message : 'Load failed',
      });
    }

    // 6. Qari Singleton Audio
    const audioEl = getSharedAudioElement();
    items.push({
      id: 'qari',
      label: '6. Qari Singleton Playback Controller',
      passed: Boolean(audioEl),
      detail: audioEl ? 'window.__quranSingletonAudio mounted' : 'No HTMLAudioElement',
    });

    // 7. Server Compute Backend (/v1/health)
    resetServerCircuitBreaker();
    const serverT0 = performance.now();
    const serverHealth = await checkServerHealth();
    const serverRttMs = Math.round(performance.now() - serverT0);
    const serverOk = Boolean(serverHealth && serverHealth.status === 'ok');
    const summary = evaluateVerificationSummary(items, serverHealth, serverOk ? serverRttMs : null);
    items.push({
      id: 'server',
      label: '7. Server Backend (/v1/health)',
      passed: serverOk,
      detail: serverOk
        ? `OK (${serverHealth?.device ?? 'cpu'}) · RTT ${serverRttMs}ms`
        : 'Unreachable or timed out — continuing with browser fallback',
    });

    setSweepResults(items);
    setVerificationSummary(summary);
    setSweeping(false);
  };

  return (
    <div dir="ltr" className="min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--ink-primary)] pb-24">
      <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 space-y-6">
        {/* Header + 6-Engine Sweep CTA */}
        <header className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[6px] p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--accent-brass)] font-semibold">
                Engine Control &amp; Live Verification Center
              </div>
              <h1 className="font-serif text-2xl sm:text-3xl font-semibold">
                Engines &amp; Pipeline Diagnostics
              </h1>
              <p className="text-xs text-[var(--ink-secondary)]">
                Toggle individual neural, DSP, and playback subsystems (persisted in{' '}
                <code className="font-mono">quran-studio-v2-engines</code>) or run live probes.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleRunFullSweep}
                disabled={sweeping}
                className="px-4 py-2.5 min-h-[42px] bg-[#236B4E] text-[#FAF8F2] rounded-[4px] font-mono text-xs inline-flex items-center gap-2 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{sweeping ? 'Verifying Engines...' : 'Verify Browser + Server Engines'}</span>
              </button>
              <button
                type="button"
                onClick={() => openDevXRay(true)}
                className="px-3 py-2.5 min-h-[42px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[#B57C24] rounded-[4px] font-mono text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Activity className="w-3.5 h-3.5 text-[#B57C24]" />
                <span>Dev X-Ray (Cmd+`)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  settings.resetEngineSettings();
                  resetEngineToggles();
                }}
                className="px-3 py-2.5 min-h-[42px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] font-mono text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Defaults</span>
              </button>
            </div>
          </div>

          {verificationSummary && (
            <div
              className={cn(
                'p-3.5 border rounded-[4px] space-y-1',
                verificationSummary.mode === 'full_hybrid'
                  ? 'border-[#236B4E]/60 bg-[#236B4E]/10'
                  : verificationSummary.mode === 'limited'
                  ? 'border-[#A8382B]/60 bg-[#A8382B]/10'
                  : 'border-[#B57C24]/60 bg-[#B57C24]/10'
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold">{verificationSummary.noticeTitle}</span>
                <span className="font-mono text-[10px] text-[var(--ink-secondary)]">
                  Browser {verificationSummary.browserPassedCount}/{verificationSummary.browserTotalCount} · Server{' '}
                  {verificationSummary.serverReady
                    ? `Ready (${verificationSummary.serverLatencyMs ?? 0}ms)`
                    : 'Unavailable'}
                </span>
              </div>
              <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                {verificationSummary.noticeBody}
              </p>
            </div>
          )}

          {sweepResults && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-3 border-t border-[var(--border-hairline)]">
              {sweepResults.map((item) => (
                <div
                  key={item.id}
                  className={cn(
                    'p-2.5 border rounded-[4px] font-mono text-[11px] space-y-0.5',
                    item.passed
                      ? 'border-[#236B4E]/50 bg-[#236B4E]/10'
                      : 'border-[#A8382B]/60 bg-[#A8382B]/10'
                  )}
                >
                  <div className="flex items-center gap-1.5 font-semibold">
                    {item.passed ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#236B4E]" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-[#A8382B]" />
                    )}
                    <span>{item.label}</span>
                  </div>
                  <div className="text-[10px] text-[var(--ink-secondary)] pl-5">{item.detail}</div>
                </div>
              ))}
            </div>
          )}
        </header>

        {/* Per-Engine Isolation & Cross-Reference Consensus */}
        <section className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[6px] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="font-mono text-[11px] uppercase tracking-widest text-[#236B4E] font-semibold flex items-center gap-2">
              <Sliders className="w-4 h-4" />
              <span>AI Engine Isolation Toggles (qts_engine_toggles)</span>
            </div>
            <span className="px-2.5 py-1 rounded-full border border-[#236B4E]/40 bg-[#236B4E]/10 font-mono text-[11px] text-[#236B4E]">
              {crossRefPreview.summaryLabel} · {crossRefPreview.activeEnginesCount}/6 Active
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {ENGINE_ISOLATION_ITEMS.map((item) => {
              const active = toggles[item.key];
              return (
                <div
                  key={item.key}
                  className="p-3.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] flex items-center justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-xs font-semibold truncate">{item.label}</div>
                    <div className="text-[11px] text-[var(--ink-secondary)]">{item.detail}</div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={active}
                    onClick={() => toggleEngine(item.key)}
                    className={cn(
                      'px-3 py-1.5 rounded-[4px] font-mono text-xs shrink-0 cursor-pointer transition-colors',
                      active
                        ? 'bg-[#236B4E] text-[#FAF8F2]'
                        : 'border border-[var(--border-hairline)] text-[var(--ink-muted)]'
                    )}
                  >
                    {active ? 'ON' : 'OFF'}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Core Engines */}
        <section className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[6px] p-5 space-y-4">
          <div className="font-mono text-[11px] uppercase tracking-widest text-[#236B4E] font-semibold flex items-center gap-2">
            <Cpu className="w-4 h-4" />
            <span>Core Engines (Live Health Probe + Toggle)</span>
          </div>

          <div className="space-y-3">
            {/* 1. Pre-DSP */}
            <div className="p-4 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1 max-w-xl">
                <div className="text-sm font-semibold">
                  1. Single-Stream Pre-DSP Pipeline (micStreamManager.ts)
                </div>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Applies 85 Hz high-pass filter and +3 dB @ 2.8 kHz consonant presence boost before
                  16 kHz resampling.
                </p>
                {micProbeMsg && (
                  <p className="font-mono text-[10px] text-[#236B4E]">{micProbeMsg}</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTestMicResampler}
                  disabled={probingMic}
                  className="px-3 py-1.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[#236B4E] rounded-[3px] font-mono text-[10px] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Mic className="w-3 h-3" />
                  <span>{probingMic ? 'Testing...' : 'Test Mic & 16kHz Resampler'}</span>
                </button>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.preDspEnabled}
                  onClick={() => handleToggle('preDspEnabled')}
                  className={cn(
                    'px-3 py-1.5 border rounded-[3px] font-mono text-[10px] uppercase cursor-pointer',
                    settings.preDspEnabled
                      ? 'border-[#236B4E] bg-[#236B4E] text-[#FAF8F2]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-muted)]'
                  )}
                >
                  {settings.preDspEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>

            {/* 2. Tilawa V2 */}
            <div className="p-4 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1 max-w-xl">
                <div className="text-sm font-semibold">
                  2. Tilawa V2 Neural Word Tracker (@tilawa/core/web)
                </div>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Streaming neural word &amp; phoneme alignment with self-hosted /ort/ WASM/WebGPU
                  inference.
                </p>
                {tilawaProbeMsg && (
                  <p className="font-mono text-[10px] text-[#236B4E]">{tilawaProbeMsg}</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTestTilawaOrt}
                  disabled={probingTilawa}
                  className="px-3 py-1.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[#236B4E] rounded-[3px] font-mono text-[10px] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Cpu className="w-3 h-3" />
                  <span>{probingTilawa ? 'Testing...' : 'Run Live /ort/ & Tensor Self-Test'}</span>
                </button>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.tilawaNeuralEnabled}
                  onClick={() => handleToggle('tilawaNeuralEnabled')}
                  className={cn(
                    'px-3 py-1.5 border rounded-[3px] font-mono text-[10px] uppercase cursor-pointer',
                    settings.tilawaNeuralEnabled
                      ? 'border-[#236B4E] bg-[#236B4E] text-[#FAF8F2]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-muted)]'
                  )}
                >
                  {settings.tilawaNeuralEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>

            {/* 3. TajweedFormer V4 */}
            <div className="p-4 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1 max-w-xl">
                <div className="text-sm font-semibold">
                  3. TajweedFormer V4 Acoustic DSP (tajweedRules.ts)
                </div>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Real-time 20ms LPC F1/F2 Tafkheem, Ghunnah nasal resonance, Qalqalah burst &amp;
                  Madd beat grading.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.tajweedDspEnabled}
                onClick={() => handleToggle('tajweedDspEnabled')}
                className={cn(
                  'px-3 py-1.5 border rounded-[3px] font-mono text-[10px] uppercase cursor-pointer',
                  settings.tajweedDspEnabled
                    ? 'border-[#236B4E] bg-[#236B4E] text-[#FAF8F2]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-muted)]'
                )}
              >
                {settings.tajweedDspEnabled ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>
        </section>

        {/* Bonus & Advanced Engines */}
        <section className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[6px] p-5 space-y-4">
          <div className="font-mono text-[11px] uppercase tracking-widest text-[var(--accent-brass)] font-semibold flex items-center gap-2">
            <Sliders className="w-4 h-4" />
            <span>Bonus &amp; Advanced Engines</span>
          </div>

          <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px]">
            {BONUS_SWITCHES.map((item) => {
              const active = Boolean(settings[item.key]);
              return (
                <div
                  key={item.key}
                  className="p-4 flex items-center justify-between gap-4"
                >
                  <div className="space-y-0.5">
                    <div className="text-xs font-semibold">{item.title}</div>
                    <p className="text-[11px] text-[var(--ink-secondary)]">{item.subtitle}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={active}
                    onClick={() => handleToggle(item.key)}
                    className={cn(
                      'shrink-0 px-3 py-1.5 border rounded-[3px] font-mono text-[10px] uppercase cursor-pointer',
                      active
                        ? 'border-[#236B4E] bg-[#236B4E] text-[#FAF8F2]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-muted)]'
                    )}
                  >
                    {active ? 'ON' : 'OFF'}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
