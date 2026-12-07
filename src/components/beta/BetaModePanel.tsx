'use client';

import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, FlaskConical, Lock, Unlock } from 'lucide-react';
import { useBetaModeStore, type BetaFeatureFlags } from '@/lib/beta/betaModeStore';
import { collectLiveBetaSnapshotReport } from '@/lib/beta/snapshotReportGenerator';
import { trackBetaReportExported } from '@/lib/telemetry/usageMetrics';

const BETA_FEATURE_LABELS: Array<{
  key: keyof BetaFeatureFlags;
  label: string;
  description: string;
}> = [
  {
    key: 'abPhraseLoop',
    label: 'A-B Phrase Repeat & Speed',
    description: 'Loop and slow down selected Quranic phrases during review.',
  },
  {
    key: 'hideMeaningRecall',
    label: 'Hide-Meaning Recall Toggles',
    description: 'Mask English glosses for active Arabic comprehension recall.',
  },
  {
    key: 'experimentalTafsirControls',
    label: 'Experimental Tafsir Controls',
    description: 'Preview multi-edition Tafsir caching and offline controls.',
  },
];

function triggerDownload(filename: string, content: string, mimeType: string): void {
  if (typeof window === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function BetaModePanel() {
  const { unlocked, features, hydrateFromStorage, unlockBeta, lockBeta, toggleBetaFeature } =
    useBetaModeStore();

  const [passcodeInput, setPasscodeInput] = useState('');
  const [gateError, setGateError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copiedKind, setCopiedKind] = useState<'md' | 'json' | null>(null);

  useEffect(() => {
    hydrateFromStorage();
  }, [hydrateFromStorage]);

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    setGateError(null);
    const res = unlockBeta(passcodeInput);
    if (!res.ok) {
      setGateError(res.reason ?? 'Unable to unlock Beta mode.');
      return;
    }
    setPasscodeInput('');
    setStatusMsg('Beta features unlocked.');
  };

  const handleCopy = (kind: 'md' | 'json') => {
    const report = collectLiveBetaSnapshotReport();
    const text = kind === 'md' ? report.markdownReport : report.jsonReport;
    trackBetaReportExported(kind, 'copy');
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedKind(kind);
      setStatusMsg(
        kind === 'md'
          ? 'Copied non-PII Markdown summary.'
          : 'Copied non-PII JSON snapshot.'
      );
      setTimeout(() => setCopiedKind(null), 2000);
    });
  };

  const handleDownload = (kind: 'md' | 'json') => {
    const report = collectLiveBetaSnapshotReport();
    const stamp = new Date().toISOString().slice(0, 10);
    trackBetaReportExported(kind, 'download');
    if (kind === 'md') {
      triggerDownload(`itqan-snapshot-${stamp}.md`, report.markdownReport, 'text/markdown');
    } else {
      triggerDownload(`itqan-snapshot-${stamp}.json`, report.jsonReport, 'application/json');
    }
    setStatusMsg(`Downloaded ${kind.toUpperCase()} snapshot (non-PII).`);
  };

  return (
    <section className="space-y-3 border-t border-[var(--border-hairline)] pt-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-[#B57C24]">
          <FlaskConical className="w-3.5 h-3.5" />
          <span>Beta Mode &amp; Snapshot Export</span>
        </div>
        {unlocked && (
          <button
            type="button"
            onClick={() => {
              lockBeta();
              setStatusMsg('Beta mode locked.');
            }}
            className="inline-flex items-center gap-1 px-2 py-1 border border-[var(--border-hairline)] rounded-[4px] font-mono text-[10px] text-[var(--ink-secondary)] hover:border-[#A8382B] cursor-pointer"
          >
            <Lock className="w-3 h-3" />
            <span>Lock Beta</span>
          </button>
        )}
      </div>

      {!unlocked ? (
        <form onSubmit={handleUnlock} className="space-y-2">
          <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
            Unlock experimental study controls and non-PII diagnostic snapshot export.
          </p>
          <div className="flex gap-2">
            <input
              type="password"
              value={passcodeInput}
              onChange={(e) => setPasscodeInput(e.target.value)}
              placeholder="Enter Beta passcode"
              aria-label="Beta passcode"
              className="flex-1 min-w-0 px-3 py-2 text-xs border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px]"
            />
            <button
              type="submit"
              className="px-3 py-2 bg-[#236B4E] text-[#FAF8F2] text-xs font-medium rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Unlock className="w-3.5 h-3.5" />
              <span>Unlock</span>
            </button>
          </div>
          {gateError && <p className="text-xs text-[#A8382B]">{gateError}</p>}
        </form>
      ) : (
        <div className="space-y-3">
          <div className="space-y-2">
            {BETA_FEATURE_LABELS.map((item) => {
              const active = features[item.key];
              return (
                <div
                  key={item.key}
                  className="p-2.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium">{item.label}</div>
                    <div className="text-[11px] text-[var(--ink-muted)]">{item.description}</div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={active}
                    onClick={() => toggleBetaFeature(item.key)}
                    className={`px-2.5 py-1 rounded-[4px] font-mono text-[10px] shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#236B4E] text-[#FAF8F2]'
                        : 'border border-[var(--border-hairline)] text-[var(--ink-muted)]'
                    }`}
                  >
                    {active ? 'ON' : 'OFF'}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="p-3 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] space-y-2">
            <div className="text-[11px] font-medium">
              Non-PII Study &amp; Engine Snapshot
            </div>
            <p className="text-[11px] text-[var(--ink-muted)]">
              Exports FSRS counts, weak-spot totals, and offline status with zero personal IDs or audio.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleCopy('md')}
                className="px-2.5 py-2 border border-[var(--border-hairline)] rounded-[4px] text-[11px] inline-flex items-center justify-center gap-1.5 cursor-pointer hover:border-[#236B4E]"
              >
                {copiedKind === 'md' ? (
                  <Check className="w-3.5 h-3.5 text-[#236B4E]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>Copy Summary</span>
              </button>
              <button
                type="button"
                onClick={() => handleCopy('json')}
                className="px-2.5 py-2 border border-[var(--border-hairline)] rounded-[4px] text-[11px] inline-flex items-center justify-center gap-1.5 cursor-pointer hover:border-[#236B4E]"
              >
                {copiedKind === 'json' ? (
                  <Check className="w-3.5 h-3.5 text-[#236B4E]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>Copy JSON</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownload('md')}
                className="px-2.5 py-2 border border-[var(--border-hairline)] rounded-[4px] text-[11px] inline-flex items-center justify-center gap-1.5 cursor-pointer hover:border-[#B57C24]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Save .md</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownload('json')}
                className="px-2.5 py-2 border border-[var(--border-hairline)] rounded-[4px] text-[11px] inline-flex items-center justify-center gap-1.5 cursor-pointer hover:border-[#B57C24]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Save .json</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {statusMsg && <p className="font-mono text-[11px] text-[#236B4E]">{statusMsg}</p>}
    </section>
  );
}
