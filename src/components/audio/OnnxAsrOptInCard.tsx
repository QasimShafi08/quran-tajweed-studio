'use client';

import React, { useEffect, useState } from 'react';
import { Cpu, Download, CheckCircle2, AlertCircle } from 'lucide-react';
import {
  detectTilawaDeviceProfile,
  isTilawaEnabled,
  isTilawaCachedReady,
  setTilawaEnabled,
  preloadTilawaModel,
  type TilawaLoadProgress,
} from '@/lib/audio/tilawaEngine';
import { ONNX_ASR_UPDATED_EVENT } from '@/lib/audio/quranAsrClient';
import { useAudioStore } from '@/store/audioStore';
import { cn } from '@/lib/utils';

export function OnnxAsrOptInCard({
  compact = false,
  variant = 'card',
}: {
  compact?: boolean;
  variant?: 'card' | 'pill';
}) {
  const [enabled, setEnabled] = useState(false);
  const [ready, setReady] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState<TilawaLoadProgress | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const deepCheckEnabled = useAudioStore((s) => s.deepPronunciationCheckEnabled);
  const setDeepCheckEnabled = useAudioStore((s) => s.setDeepPronunciationCheckEnabled);
  const [estimatedSizeMb, setEstimatedSizeMb] = useState(68);

  useEffect(() => {
    const profile = detectTilawaDeviceProfile(
      typeof navigator !== 'undefined' ? navigator : undefined
    );
    setEstimatedSizeMb(profile.estimatedSizeMb);
  }, []);

  useEffect(() => {
    const sync = () => {
      const en = isTilawaEnabled();
      setEnabled(en);
      setReady(isTilawaCachedReady());
      useAudioStore.setState({ neuralAsrEnabled: en });
    };
    sync();
    window.addEventListener(ONNX_ASR_UPDATED_EVENT, sync);
    return () => window.removeEventListener(ONNX_ASR_UPDATED_EVENT, sync);
  }, []);

  const handleToggle = async () => {
    setErrorMsg(null);
    if (enabled) {
      setTilawaEnabled(false);
      useAudioStore.setState({ neuralAsrEnabled: false });
      setEnabled(false);
      return;
    }

    setDownloading(true);
    setProgress({ stage: 'model', loaded: 0, total: 100, fraction: 0, fromCache: false });
    try {
      await preloadTilawaModel((p) => {
        setProgress(p);
      });
      useAudioStore.setState({ neuralAsrEnabled: true });
      setEnabled(true);
      setReady(true);
    } catch (err) {
      setTilawaEnabled(false);
      useAudioStore.setState({ neuralAsrEnabled: false });
      setEnabled(false);
      setErrorMsg(err instanceof Error ? err.message : 'Unable to download Tilawa ONNX model.');
    } finally {
      setDownloading(false);
    }
  };

  const pct =
    typeof progress?.fraction === 'number'
      ? Math.max(0, Math.min(100, Math.round(progress.fraction * 100)))
      : 0;

  if (variant === 'pill') {
    return (
      <button
        type="button"
        onClick={handleToggle}
        disabled={downloading}
        title={
          enabled
            ? 'Hybrid DSP + Neural Word & Letter Tracker active — click to switch to Acoustic DSP only'
            : 'Enable Neural Word & Letter Tracker (Offline ~103 MB) for live word cursor & Lahn Jali letter checks'
        }
        className={cn(
          'px-2.5 py-1.5 border rounded-[3px] font-mono text-[10px] uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer',
          enabled && ready
            ? 'border-[#236B4E] bg-[#236B4E]/15 text-[#236B4E] font-semibold'
            : downloading
            ? 'border-[#B57C24] bg-[#B57C24]/15 text-[#B57C24]'
            : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[#236B4E]'
        )}
      >
        <Cpu className="w-3 h-3 shrink-0" />
        <span>
          {downloading
            ? `Engine: Caching ${pct}%`
            : enabled
            ? 'Engine: Tilawa V2 + DSP'
            : 'Engine: Acoustic DSP'}
        </span>
      </button>
    );
  }

  return (
    <div
      className={cn(
        'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px]',
        compact ? 'p-3 space-y-2' : 'p-4 space-y-2.5'
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[var(--accent-brass)]">
            <Cpu className="w-3.5 h-3.5 shrink-0" />
            <span>Global Recitation Engine</span>
          </div>
          <div className="text-xs font-medium text-[var(--ink-primary)]">
            Neural Word &amp; Letter Tracker (Offline ~68 MB / ~25 MB mobile)
          </div>
          <p className="font-mono text-[10px] text-[var(--ink-secondary)] leading-relaxed">
            Powers live word cursor, Mushaf recitation tracking, Lahn Jali letter checks, and Hifz recall via <span className="text-[var(--ink-primary)]">@tilawa/core</span>.
            {!enabled && ' Off by default — uses Acoustic DSP until enabled.'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleToggle}
          disabled={downloading}
          className={cn(
            'shrink-0 min-h-[36px] px-3 py-1.5 border rounded-[3px] font-mono text-[10px] uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors',
            enabled && ready
              ? 'border-[#236B4E] bg-[#236B4E]/15 text-[#236B4E] font-semibold'
              : downloading
              ? 'border-[#B57C24] bg-[#B57C24]/10 text-[#B57C24]'
              : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] hover:border-[#236B4E]'
          )}
        >
          {enabled && ready ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>AI Ready · Disable</span>
            </>
          ) : downloading ? (
            <>
              <Download className="w-3.5 h-3.5 animate-pulse" />
              <span>Caching {pct}%</span>
            </>
          ) : (
            <>
              <Download className="w-3.5 h-3.5" />
              <span>Enable (~{estimatedSizeMb} MB)</span>
            </>
          )}
        </button>
      </div>

      {downloading && (
        <div className="space-y-1">
          <div className="h-1.5 w-full bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-[2px] overflow-hidden">
            <div
              className="h-full bg-[#236B4E] transition-all duration-200"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="flex justify-between font-mono text-[10px] text-[var(--ink-muted)] tabular-nums">
            <span className="truncate max-w-[240px]">
              {progress?.stage ? `Stage: ${progress.stage}` : 'Preparing Tilawa ONNX…'}
            </span>
            <span>{pct}%</span>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-1.5 font-mono text-[10px] text-[#A8382B]">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-medium text-[var(--ink-primary)]">
            Post-Take Harakah &amp; Makhraj Check
          </div>
          <p className="font-mono text-[10px] text-[var(--ink-secondary)]">
            Runs After Stop — 0ms Live Lag
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={deepCheckEnabled}
          onClick={() => setDeepCheckEnabled(!deepCheckEnabled)}
          className={cn(
            'shrink-0 px-2.5 py-1 border rounded-[3px] font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer',
            deepCheckEnabled
              ? 'border-[#236B4E] bg-[#236B4E]/15 text-[#236B4E] font-semibold'
              : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-muted)]'
          )}
        >
          {deepCheckEnabled ? 'Active' : 'Off'}
        </button>
      </div>
    </div>
  );
}
