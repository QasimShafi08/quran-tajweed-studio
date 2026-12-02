'use client';

import React, { useEffect, useState } from 'react';
import { Cpu, Download, CheckCircle2, AlertCircle } from 'lucide-react';
import {
  isOnnxAsrEnabled,
  isOnnxAsrCachedReady,
  setOnnxAsrEnabled,
  preloadQuranAsrModel,
  ONNX_ASR_UPDATED_EVENT,
  type OnnxAsrProgress,
} from '@/lib/audio/quranAsrClient';
import { cn } from '@/lib/utils';

export function OnnxAsrOptInCard({ compact = false }: { compact?: boolean }) {
  const [enabled, setEnabled] = useState(false);
  const [ready, setReady] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState<OnnxAsrProgress | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => {
      setEnabled(isOnnxAsrEnabled());
      setReady(isOnnxAsrCachedReady());
    };
    sync();
    window.addEventListener(ONNX_ASR_UPDATED_EVENT, sync);
    return () => window.removeEventListener(ONNX_ASR_UPDATED_EVENT, sync);
  }, []);

  const handleToggle = async () => {
    setErrorMsg(null);
    if (enabled) {
      setOnnxAsrEnabled(false);
      setEnabled(false);
      return;
    }

    setDownloading(true);
    setProgress({ status: 'initializing', progress: 0 });
    try {
      await preloadQuranAsrModel((p) => {
        setProgress(p);
      });
      setEnabled(true);
      setReady(true);
    } catch (err) {
      setOnnxAsrEnabled(false);
      setEnabled(false);
      setErrorMsg(err instanceof Error ? err.message : 'Unable to download ONNX ASR model.');
    } finally {
      setDownloading(false);
    }
  };

  const pct = typeof progress?.progress === 'number' ? Math.max(0, Math.min(100, progress.progress)) : 0;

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
            <span>Browser-Local Quran ONNX ASR</span>
          </div>
          <div className="text-xs font-medium text-[var(--ink-primary)]">
            Enable AI Hifz &amp; Verse Finder (~82 MB offline cache)
          </div>
          <p className="font-mono text-[10px] text-[var(--ink-secondary)] leading-relaxed">
            Runs quantized <span className="text-[var(--ink-primary)]">onnx-community/whisper-base</span> locally in a Web Worker.
            {!enabled && ' Off by default — uses syllable/VAD aligner until enabled.'}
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
              <span>Enable (~82 MB)</span>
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
            <span className="truncate max-w-[240px]">{progress?.file || progress?.status || 'Preparing ONNX WASM…'}</span>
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
    </div>
  );
}
