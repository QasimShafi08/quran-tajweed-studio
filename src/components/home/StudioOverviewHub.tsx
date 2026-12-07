'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AudioLines,
  BookOpen,
  CheckCircle2,
  Cpu,
  Download,
  ExternalLink,
  EyeOff,
  FlaskConical,
  HardDrive,
  Headphones,
  Mic,
  Search,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import {
  isTilawaCachedReady,
  preloadTilawaModel,
  type TilawaLoadProgress,
} from '@/lib/audio/tilawaEngine';
import {
  detectHardwareRuntimeCapabilities,
  getOpenMushafOnLaunchPreference,
  setOpenMushafOnLaunchPreference,
  verifyOfflineRuntimeAndCorpus,
  type HardwareRuntimeCapabilities,
  type OfflinePackVerificationResult,
} from '@/lib/audio/studioDiagnostics';
import { useEngineConfig } from '@/context/EngineConfigContext';
import { crossReferenceEnginePredictions } from '@/lib/engineCrossReference';
import { NeuralNetworkPrintout } from '@/components/studio/NeuralNetworkPrintout';
import { cn } from '@/lib/utils';

export interface StudioOverviewHubProps {
  resumeHref: string;
  resumeLabel: string;
}

const ARCHITECTURE_STAGES = [
  {
    step: '01',
    title: 'Audio Capture',
    module: 'micStreamManager.ts',
    detail:
      'Raw unclipped 16 kHz PCM capture with 85 Hz high-pass filter and +3 dB @ 2.8 kHz consonant presence boost.',
    icon: Mic,
  },
  {
    step: '02',
    title: 'Real-Time Neural Tracker',
    module: '@tilawa/core V2',
    detail:
      'Frame-streaming 40ms phoneme/word alignment with self-correction retraction (suspected → confirmed → resolved).',
    icon: Cpu,
  },
  {
    step: '03',
    title: 'Acoustic Tajweed & Maqam DSP',
    module: 'TajweedFormer V4',
    detail:
      '20ms LPC F1/F2 formants (Tafkheem), nasal energy (Ghunnah), alveolar taps (ر), Madd beats (2/4/6), and Maqam contours.',
    icon: Activity,
  },
  {
    step: '04',
    title: 'Post-Take Deep Harakah Analyzer',
    module: 'postTakePronunciationAnalyzer.ts',
    detail:
      'Zero-live-lag short-vowel (Fatḥah, Kasrah, Ḍammah, Sukūn) and Shaddah duration grading after pressing Stop.',
    icon: Sparkles,
  },
];

export function StudioOverviewHub({ resumeHref, resumeLabel }: StudioOverviewHubProps) {
  const [openMushafOnLaunch, setOpenMushafOnLaunch] = useState(false);
  const [caps, setCaps] = useState<HardwareRuntimeCapabilities>(() =>
    detectHardwareRuntimeCapabilities()
  );
  const [tilawaReady, setTilawaReady] = useState(false);
  const [downloadingModel, setDownloadingModel] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<TilawaLoadProgress | null>(null);
  const [modelError, setModelError] = useState<string | null>(null);
  const [offlinePackStatus, setOfflinePackStatus] = useState<OfflinePackVerificationResult | null>(
    null
  );
  const [verifyingPacks, setVerifyingPacks] = useState(false);
  const { toggles } = useEngineConfig();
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
    setOpenMushafOnLaunch(getOpenMushafOnLaunchPreference());
    setCaps(detectHardwareRuntimeCapabilities());
    setTilawaReady(isTilawaCachedReady());
  }, []);

  const handleToggleLaunchPref = () => {
    const next = !openMushafOnLaunch;
    setOpenMushafOnLaunch(next);
    setOpenMushafOnLaunchPreference(next);
  };

  const handlePreloadTilawa = async () => {
    setModelError(null);
    setDownloadingModel(true);
    setDownloadProgress({ stage: 'model', loaded: 0, total: 100, fraction: 0, fromCache: false });
    try {
      await preloadTilawaModel((p) => setDownloadProgress(p));
      setTilawaReady(true);
    } catch (err) {
      setModelError(err instanceof Error ? err.message : 'Unable to cache Tilawa V2 model.');
    } finally {
      setDownloadingModel(false);
    }
  };

  const handleVerifyOfflinePacks = async () => {
    setVerifyingPacks(true);
    try {
      const res = await verifyOfflineRuntimeAndCorpus();
      setOfflinePackStatus(res);
      if (res.tilawaCacheReady) setTilawaReady(true);
    } finally {
      setVerifyingPacks(false);
    }
  };

  const handleOpenReciteToFind = () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }));
  };

  const pct =
    typeof downloadProgress?.fraction === 'number'
      ? Math.max(0, Math.min(100, Math.round(downloadProgress.fraction * 100)))
      : 0;

  return (
    <div className="space-y-6">
      {/* Studio Overview Hero + Launch Preference */}
      <section className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[6px] p-6 sm:p-8 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--accent-brass)] font-semibold">
                Itqan &middot; Unified v2 Engine Hub
              </span>
              <span className="font-mono text-[10px] px-2 py-0.5 rounded-full border border-[#236B4E]/35 bg-[#236B4E]/10 text-[#236B4E]">
                {crossRef.summaryLabel}
              </span>
            </div>
            <h1 className="font-serif text-2xl sm:text-4xl font-semibold tracking-[-0.02em]">
              Archival Mushaf, Neural Word Tracking &amp; Acoustic Tajweed Lab
            </h1>
            <p className="text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed">
              Local-first recitation studio combining frame-streaming{' '}
              <code className="font-mono text-[11px]">@tilawa/core</code> V2 alignment,{' '}
              <code className="font-mono text-[11px]">TajweedFormer V4</code> 20ms LPC formants, and
              post-take <em>Harakah</em> vowel verification—running privately in your browser.
            </p>
          </div>

          <div className="flex flex-col items-stretch sm:items-end gap-2.5 shrink-0">
            <Link
              href={resumeHref}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] bg-[#236B4E] text-[#FAF8F2] text-xs font-medium rounded-[4px] hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4 pointer-events-none" strokeWidth={1.6} />
              <span>Open Mushaf Studio ({resumeLabel})</span>
            </Link>

            <label className="inline-flex items-center gap-2 font-mono text-[10px] text-[var(--ink-secondary)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={openMushafOnLaunch}
                onChange={handleToggleLaunchPref}
                className="accent-[#236B4E] w-3.5 h-3.5"
              />
              <span>Open straight into Mushaf on next launch</span>
            </label>
          </div>
        </div>

        {/* Direct Studio Launch Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2 border-t border-[var(--border-hairline)]">
          <Link
            href={resumeHref}
            className="p-3 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[#236B4E] rounded-[4px] space-y-1 transition-colors"
          >
            <BookOpen className="w-4 h-4 text-[#236B4E]" />
            <div className="text-xs font-semibold">Mushaf Studio</div>
            <div className="font-mono text-[10px] text-[var(--ink-muted)]">Live word cursor</div>
          </Link>

          <Link
            href="/learn?tab=hifz"
            className="p-3 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[#236B4E] rounded-[4px] space-y-1 transition-colors"
          >
            <EyeOff className="w-4 h-4 text-[#B57C24]" />
            <div className="text-xs font-semibold">Hifz Blind Review</div>
            <div className="font-mono text-[10px] text-[var(--ink-muted)]">3-level recall</div>
          </Link>

          <Link
            href="/tajweed-test"
            className="p-3 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[#236B4E] rounded-[4px] space-y-1 transition-colors"
          >
            <FlaskConical className="w-4 h-4 text-[#236B4E]" />
            <div className="text-xs font-semibold">Tajweed Lab</div>
            <div className="font-mono text-[10px] text-[var(--ink-muted)]">12-bucket rules</div>
          </Link>

          <Link
            href="/training-ground"
            className="p-3 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[#236B4E] rounded-[4px] space-y-1 transition-colors"
          >
            <AudioLines className="w-4 h-4 text-[#B57C24]" />
            <div className="text-xs font-semibold">Vocal Studio</div>
            <div className="font-mono text-[10px] text-[var(--ink-muted)]">Maqam &amp; pitch</div>
          </Link>

          <button
            type="button"
            onClick={handleOpenReciteToFind}
            className="p-3 text-left border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[#236B4E] rounded-[4px] space-y-1 transition-colors cursor-pointer col-span-2 sm:col-span-1"
          >
            <Search className="w-4 h-4 text-[#236B4E]" />
            <div className="text-xs font-semibold">Recite-to-Find</div>
            <div className="font-mono text-[10px] text-[var(--ink-muted)]">Cmd + K</div>
          </button>
        </div>
      </section>

      {/* Interactive 4-Stage System Architecture */}
      <section className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[6px] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-mono text-[11px] uppercase tracking-widest text-[var(--accent-brass)] font-semibold">
            Unified v2 Signal &amp; Consensus Architecture
          </h2>
          <span className="font-mono text-[10px] text-[var(--ink-muted)]">
            Single 16 kHz mic stream &rarr; Dual-engine consensus
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {ARCHITECTURE_STAGES.map((stage) => {
            const Icon = stage.icon;
            return (
              <div
                key={stage.step}
                className="p-3.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] text-[#B57C24] font-semibold">
                    STAGE {stage.step}
                  </span>
                  <Icon className="w-3.5 h-3.5 text-[#236B4E]" />
                </div>
                <div className="text-xs font-semibold">{stage.title}</div>
                <div className="font-mono text-[10px] text-[#236B4E] truncate">{stage.module}</div>
                <p className="text-[11px] text-[var(--ink-secondary)] leading-relaxed">
                  {stage.detail}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4-Step Quick-Start & Pro Tips */}
      <section className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[6px] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-mono text-[11px] uppercase tracking-widest text-[#236B4E] font-semibold">
            How to Use the Studio (4-Step Quick-Start)
          </h2>
          <Link
            href="/engines"
            className="font-mono text-[10px] text-[var(--accent-brass)] hover:underline"
          >
            Open Engine Control &amp; Sweep &rarr;
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] space-y-1">
            <div className="font-mono text-[10px] text-[#B57C24] font-semibold">STEP 1</div>
            <div className="font-semibold">Warm Up Local Engines</div>
            <p className="text-[11px] text-[var(--ink-secondary)] leading-relaxed">
              Click <em>Download &amp; Verify Local Models</em> below so Tilawa V2 (~68 MB desktop /
              ~25 MB mobile) and <code>/ort/</code> WASM binaries are cached offline.
            </p>
          </div>
          <div className="p-3.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] space-y-1">
            <div className="font-mono text-[10px] text-[#B57C24] font-semibold">STEP 2</div>
            <div className="font-semibold">Pick or Recite Any Verse</div>
            <p className="text-[11px] text-[var(--ink-secondary)] leading-relaxed">
              Open <strong>Mushaf Studio</strong>, select a Surah/Ayah, or press{' '}
              <code>Cmd + K</code> / <strong>Recite to Find</strong> and recite aloud to jump
              straight to it.
            </p>
          </div>
          <div className="p-3.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] space-y-1">
            <div className="font-mono text-[10px] text-[#B57C24] font-semibold">STEP 3</div>
            <div className="font-semibold">Recite Live (R) or Hifz</div>
            <p className="text-[11px] text-[var(--ink-secondary)] leading-relaxed">
              Press <code>R</code> for live word tracking, self-correction retraction, and 20ms
              Tajweed coaching—or switch to <strong>Hifz Blind Review</strong>.
            </p>
          </div>
          <div className="p-3.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] space-y-1">
            <div className="font-mono text-[10px] text-[#B57C24] font-semibold">STEP 4</div>
            <div className="font-semibold">Post-Take &amp; Dev X-Ray</div>
            <p className="text-[11px] text-[var(--ink-secondary)] leading-relaxed">
              Press <strong>Stop</strong> for short-vowel (<em>Harakah</em>) and <em>Makhraj</em>{' '}
              grades, or press <code>Cmd + `</code> / <strong>Dev X-Ray</strong> for live heartbeats.
            </p>
          </div>
        </div>

        <div className="p-3 border border-[#B57C24]/40 bg-[#B57C24]/5 rounded-[4px] text-[11px] text-[var(--ink-secondary)]">
          <strong className="font-mono text-[10px] uppercase tracking-wider text-[#B57C24] mr-2">
            Pro Tips for Best Tracking:
          </strong>
          Use a wired or built-in mic instead of Bluetooth HFP headsets (which downsample to 8 kHz),
          run Chrome, Edge, or Safari 26+ for WebGPU acceleration, and install via{' '}
          <strong>Add to Dock / Home Screen</strong> for standalone PWA mode.
        </div>
      </section>

      {/* Local Engine & Offline Packs + Hardware Diagnostics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Local Engine & Offline Packs */}
        <section className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[6px] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-[#236B4E] font-semibold">
              <HardDrive className="w-3.5 h-3.5" />
              <span>Local Engine &amp; Offline Packs</span>
            </div>
            {tilawaReady && (
              <span className="inline-flex items-center gap-1 font-mono text-[10px] px-2 py-0.5 bg-[#236B4E]/15 text-[#236B4E] border border-[#236B4E]/40 rounded-[2px]">
                <CheckCircle2 className="w-3 h-3" />
                Cached &amp; Ready
              </span>
            )}
          </div>

          <div className="p-3.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold">
                  Tilawa V2 Neural Model (~68 MB Full / ~25 MB Mobile Lite)
                </div>
                <p className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
                  Pre-cache ONNX weights in CacheStorage for instant offline word tracking and Hifz
                  memorization.
                </p>
              </div>
              <button
                type="button"
                onClick={handlePreloadTilawa}
                disabled={downloadingModel}
                className={cn(
                  'shrink-0 px-3 py-1.5 min-h-[36px] border rounded-[3px] font-mono text-[10px] uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer',
                  tilawaReady
                    ? 'border-[#236B4E] bg-[#236B4E]/10 text-[#236B4E]'
                    : 'border-[#236B4E] bg-[#236B4E] text-[#FAF8F2]'
                )}
              >
                <Download className="w-3 h-3" />
                <span>
                  {downloadingModel ? `Caching ${pct}%` : tilawaReady ? 'Warm Up' : 'Download'}
                </span>
              </button>
            </div>

            {downloadingModel && (
              <div className="h-1.5 w-full bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-[2px] overflow-hidden">
                <div className="h-full bg-[#236B4E] transition-all" style={{ width: `${pct}%` }} />
              </div>
            )}

            {modelError && (
              <p className="font-mono text-[10px] text-[#A8382B]">{modelError}</p>
            )}
          </div>

          <div className="p-3.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold">
                Offline Runtime (/ort/ WASM) &amp; Quran Corpus
              </div>
              <p className="font-mono text-[10px] text-[var(--ink-secondary)] mt-0.5">
                {offlinePackStatus
                  ? `ORT WASM: ${offlinePackStatus.ortWasmReady ? 'Ready' : 'Missing'} · Tilawa Cache: ${offlinePackStatus.tilawaCacheReady ? 'Ready' : 'Not Cached'}`
                  : 'Verify self-hosted WASM binaries and local corpus for airplane mode.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleVerifyOfflinePacks}
              disabled={verifyingPacks}
              className="px-3 py-1.5 min-h-[34px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[#236B4E] rounded-[3px] font-mono text-[10px] uppercase tracking-wider cursor-pointer"
            >
              {verifyingPacks ? 'Checking...' : 'Verify Packs'}
            </button>
          </div>
        </section>

        {/* Tracking Performance & External Upgrades */}
        <section className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[6px] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-[var(--accent-brass)] font-semibold">
              <Cpu className="w-3.5 h-3.5" />
              <span>Tracking Performance &amp; External Upgrades</span>
            </div>
          </div>

          {/* Live Hardware Pills */}
          <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
            <span
              className={cn(
                'px-2 py-1 border rounded-[2px]',
                caps.webGpuAvailable
                  ? 'border-[#236B4E]/50 bg-[#236B4E]/10 text-[#236B4E]'
                  : 'border-[#B57C24]/50 bg-[#B57C24]/10 text-[#B57C24]'
              )}
            >
              {caps.webGpuAvailable ? 'WebGPU Active' : 'CPU WASM Fallback'}
            </span>
            <span className="px-2 py-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[2px]">
              {caps.crossOriginIsolated && caps.sharedArrayBufferAvailable
                ? 'Multi-Thread SAB: On'
                : 'Single-Thread WASM'}
            </span>
            <span className="px-2 py-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[2px]">
              AudioWorklet: {caps.audioWorkletAvailable ? 'Supported' : 'Fallback'}
            </span>
            <span className="px-2 py-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[2px]">
              {caps.isStandalonePwa ? 'PWA Standalone' : 'Browser Tab'}
            </span>
          </div>

          <div className="space-y-2.5 text-[11px] text-[var(--ink-secondary)]">
            <div className="p-3 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] space-y-1.5">
              <div className="flex items-center justify-between gap-2 font-semibold text-[var(--ink-primary)]">
                <span>WebGPU Hardware Acceleration (3–5x Faster ONNX)</span>
                <div className="flex items-center gap-2 font-mono text-[10px]">
                  <a
                    href="https://www.google.com/chrome/"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-0.5 text-[#236B4E] hover:underline"
                  >
                    Chrome <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                  <a
                    href="https://www.microsoft.com/edge"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-0.5 text-[#236B4E] hover:underline"
                  >
                    Edge <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>
              </div>
              <p>
                Chrome, Edge, and Safari 26+ expose WebGPU compute shaders that cut ONNX inference
                latency by 3–5x compared to CPU WASM.
              </p>
            </div>

            <div className="p-3 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
                <Smartphone className="w-3.5 h-3.5 text-[#236B4E]" />
                <span>Install Standalone PWA (Desktop Dock / iOS Home Screen)</span>
              </div>
              <p>
                Installing as a standalone app prevents tab background throttling during long surahs
                and protects cached ONNX weights from browser storage eviction.
              </p>
            </div>

            <div className="p-3 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
                <Headphones className="w-3.5 h-3.5 text-[#B57C24]" />
                <span>Audio Hardware &amp; Bluetooth Mic Advisory</span>
              </div>
              <p>
                Wired or built-in mics preserve 16–48 kHz consonant transients (ر vs. و, Hams
                letters). Bluetooth HFP/SCO headsets downsample mic audio to 8 kHz and smear Tajweed
                formants.
              </p>
            </div>
          </div>
        </section>
      </div>
      {/* Neural Network Printout & Consensus Topology (Studio Mode only) */}
      <NeuralNetworkPrintout />
    </div>
  );
}
