'use client';

import React, { useState, useEffect } from 'react';
import { X, Copy, Check, Wrench } from 'lucide-react';
import { diagnoseTajweedClient } from '@/lib/quranlab/client';
import { getDetectedAudioSampleRate } from '@/lib/audio/iosUnlock';

interface DiagnosticSnapshot {
  userAgent: string;
  origin: string;
  sampleRateHz: number | null;
  quranLabKeyConfigured: boolean;
  dspUrl: string;
  sdkStatus: string;
  sdkDetail: string;
}

export function BetaDiagnosticsFooter() {
  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [snapshot, setSnapshot] = useState<DiagnosticSnapshot | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('debug') === '1') {
      setIsOpen(true);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;

    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown';
    const origin = typeof window !== 'undefined' ? window.location.origin : 'unknown';
    const sr = getDetectedAudioSampleRate();
    const keyConfigured = Boolean(process.env.NEXT_PUBLIC_QURANLAB_KEY);
    const dspUrl = process.env.NEXT_PUBLIC_DSP_URL || 'not configured (using local YIN pitch)';

    setSnapshot({
      userAgent: ua,
      origin,
      sampleRateHz: sr,
      quranLabKeyConfigured: keyConfigured,
      dspUrl,
      sdkStatus: 'Checking TajweedFormer V4…',
      sdkDetail: '',
    });

    diagnoseTajweedClient()
      .then((diag) => {
        if (!active) return;
        const statusText = diag.lastError
          ? `Warning (${diag.lastError})`
          : diag.model
          ? `Ready (${diag.model.version} · ${diag.backend ?? 'wasm'})`
          : `Client SDK v${diag.sdk.version} Initialized`;
        const detailText = `keyAccepted=${String(diag.key.accepted)} | mic=${diag.microphone} | context=${
          diag.context ?? 'default'
        }${diag.key.reason ? ` | keyReason=${diag.key.reason}` : ''}`;
        setSnapshot((prev) =>
          prev
            ? {
                ...prev,
                sdkStatus: statusText,
                sdkDetail: detailText,
              }
            : null
        );
      })
      .catch((err) => {
        if (!active) return;
        setSnapshot((prev) =>
          prev
            ? {
                ...prev,
                sdkStatus: 'Unavailable / Error',
                sdkDetail: err?.message ?? 'Failed to run SDK diagnose()',
              }
            : null
        );
      });

    return () => {
      active = false;
    };
  }, [isOpen]);

  function handleCopyDebugInfo() {
    if (!snapshot) return;
    const text = [
      `Tajweed Studio Beta Diagnostics`,
      `Origin: ${snapshot.origin}`,
      `User-Agent: ${snapshot.userAgent}`,
      `AudioContext Sample Rate: ${snapshot.sampleRateHz ? `${snapshot.sampleRateHz} Hz` : 'Unavailable'}`,
      `NEXT_PUBLIC_QURANLAB_KEY: ${snapshot.quranLabKeyConfigured ? 'configured' : 'missing'}`,
      `TajweedFormer V4 Status: ${snapshot.sdkStatus}`,
      snapshot.sdkDetail ? `SDK Detail: ${snapshot.sdkDetail}` : null,
      `DSP URL: ${snapshot.dspUrl}`,
      `Timestamp: ${new Date().toISOString()}`,
    ]
      .filter(Boolean)
      .join('\n');

    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <>
      <footer
        dir="ltr"
        className="border-t border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] px-4 sm:px-6 py-4 mb-12 md:mb-0"
      >
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#635E56] dark:text-[#968E82]">
          <span>Tajweed Studio · Hafs ‘an ‘Asim · NPL-1.3 Free Learner Edition</span>
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] rounded-[2px] hover:border-[#181715] dark:hover:border-[#EDE8DE] cursor-pointer"
          >
            <Wrench className="w-3 h-3" strokeWidth={1.5} />
            <span>Diagnostics</span>
          </button>
        </div>
      </footer>

      {isOpen && snapshot && (
        <div
          dir="ltr"
          role="dialog"
          aria-modal="true"
          aria-label="Beta Environment Diagnostics"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsOpen(false);
          }}
        >
          <div className="w-full max-w-lg border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] text-[#181715] dark:text-[#EDE8DE] p-5 space-y-4 rounded-[2px]">
            <div className="flex items-center justify-between border-b border-[#DCD6C8] dark:border-[#2B2824] pb-3">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-widest text-[#B57C24]">
                  Pre-Beta Telemetry
                </div>
                <h2 className="text-base font-semibold">System &amp; Audio Diagnostics</h2>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close Diagnostics"
                className="p-1.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] rounded-[2px] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
            </div>

            <dl className="space-y-2.5 text-xs font-mono">
              <div className="border-b border-[#DCD6C8] dark:border-[#2B2824] pb-2">
                <dt className="text-[10px] uppercase text-[#635E56] dark:text-[#968E82]">
                  Active Origin
                </dt>
                <dd className="mt-0.5 break-all">{snapshot.origin}</dd>
              </div>
              <div className="border-b border-[#DCD6C8] dark:border-[#2B2824] pb-2 flex items-center justify-between gap-2">
                <dt className="text-[10px] uppercase text-[#635E56] dark:text-[#968E82]">
                  AudioContext Sample Rate
                </dt>
                <dd className="tabular-nums">
                  {snapshot.sampleRateHz ? `${snapshot.sampleRateHz} Hz` : 'Unavailable'}
                </dd>
              </div>
              <div className="border-b border-[#DCD6C8] dark:border-[#2B2824] pb-2 flex items-center justify-between gap-2">
                <dt className="text-[10px] uppercase text-[#635E56] dark:text-[#968E82]">
                  NEXT_PUBLIC_QURANLAB_KEY
                </dt>
                <dd className={snapshot.quranLabKeyConfigured ? 'text-[#236B4E]' : 'text-[#A8382B]'}>
                  {snapshot.quranLabKeyConfigured ? 'configured' : 'missing'}
                </dd>
              </div>
              <div className="border-b border-[#DCD6C8] dark:border-[#2B2824] pb-2">
                <dt className="text-[10px] uppercase text-[#635E56] dark:text-[#968E82]">
                  TajweedFormer V4 Initialization
                </dt>
                <dd className="mt-0.5">{snapshot.sdkStatus}</dd>
                {snapshot.sdkDetail && (
                  <dd className="text-[10px] text-[#635E56] dark:text-[#968E82] mt-0.5 break-words">
                    {snapshot.sdkDetail}
                  </dd>
                )}
              </div>
              <div>
                <dt className="text-[10px] uppercase text-[#635E56] dark:text-[#968E82]">
                  Browser / OS User-Agent
                </dt>
                <dd className="mt-0.5 text-[10px] text-[#635E56] dark:text-[#968E82] break-all">
                  {snapshot.userAgent}
                </dd>
              </div>
            </dl>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#DCD6C8] dark:border-[#2B2824]">
              <button
                type="button"
                onClick={handleCopyDebugInfo}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110] text-xs font-medium rounded-[2px] cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#236B4E]" strokeWidth={1.5} />
                    <span>Copied Debug Info</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span>Copy Debug Info</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
