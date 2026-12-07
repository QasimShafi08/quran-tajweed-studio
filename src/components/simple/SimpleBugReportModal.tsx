'use client';

import React, { useState } from 'react';
import { X, Send, CheckCircle2, ExternalLink } from 'lucide-react';
import {
  BUG_REPORT_CATEGORIES,
  getRecentDiagnosticLogs,
  type BugReportCategory,
  type SimpleReadinessSnapshot,
} from '@/lib/ui/simpleDiagnostics';
import { cn } from '@/lib/utils';

export function SimpleBugReportModal({
  open,
  onClose,
  surah,
  ayah,
  uiMode,
  readiness,
}: {
  open: boolean;
  onClose: () => void;
  surah: number;
  ayah: number;
  uiMode: string;
  readiness: SimpleReadinessSnapshot;
}) {
  const [category, setCategory] = useState<BugReportCategory>('Audio / Mic');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sentIssueUrl, setSentIssueUrl] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      setErrorMsg('Please describe briefly what happened.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/report-bug', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: description.trim(),
          category,
          surah,
          ayah,
          uiMode,
          readiness,
          userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
          recentLogs: getRecentDiagnosticLogs(),
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        issueUrl?: string;
        fallbackUrl?: string;
        error?: string;
      };

      if (!res.ok) {
        setErrorMsg(data.error || 'Could not send report right now. Please try again shortly.');
        return;
      }

      if (data.fallbackUrl) {
        window.open(data.fallbackUrl, '_blank', 'noopener,noreferrer');
        setSentIssueUrl(data.fallbackUrl);
        return;
      }

      setSentIssueUrl(data.issueUrl || '');
    } catch {
      setErrorMsg('Network error while sending report. Please check your connection.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    setErrorMsg(null);
    setSentIssueUrl(null);
    setDescription('');
    onClose();
  };

  return (
    <div
      dir="ltr"
      role="dialog"
      aria-modal="true"
      aria-label="Report a problem"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"
    >
      <div className="w-full max-w-md rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-5 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--ink-primary)]">Report a problem</h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close"
            className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {sentIssueUrl !== null ? (
          <div className="space-y-4 py-2">
            <div className="flex items-start gap-2.5 text-sm text-[#236B4E]">
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-medium">Thank you — your report was submitted.</p>
                <p className="text-xs text-[var(--ink-secondary)]">
                  We included your active Surah ({surah}:{ayah}) and readiness info automatically.
                </p>
              </div>
            </div>
            {sentIssueUrl && (
              <a
                href={sentIssueUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-[#236B4E] hover:underline"
              >
                <span>View report on GitHub</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 rounded-[4px] bg-[#236B4E] text-[#FAF8F2] text-xs font-medium cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {BUG_REPORT_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={cn(
                    'px-2.5 py-1 rounded-full text-xs border transition-colors cursor-pointer',
                    category === cat
                      ? 'border-[#236B4E] bg-[#236B4E]/15 text-[#236B4E] font-medium'
                      : 'border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="simple-bug-description"
                className="block text-xs font-medium text-[var(--ink-secondary)]"
              >
                What happened?
              </label>
              <textarea
                id="simple-bug-description"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what didn't work as expected..."
                className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-primary)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[#236B4E]"
              />
              <p className="text-[11px] text-[var(--ink-muted)]">
                Automatically attaches Surah {surah}:{ayah}, engine status, and recent warnings.
              </p>
            </div>

            {errorMsg && <p className="text-xs text-[#A8382B]">{errorMsg}</p>}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleClose}
                className="px-3.5 py-2 rounded-[4px] text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-[4px] bg-[#236B4E] text-[#FAF8F2] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submitting ? 'Sending...' : 'Send Report'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
