'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, CheckCircle2, AlertCircle, Loader2, Cloud, Mic, Sparkles, BookOpen } from 'lucide-react';
import {
  computeOverallReadiness,
  installSimpleDiagnosticCapture,
  recordDiagnosticLog,
  type CheckState,
  type SimpleReadinessSnapshot,
} from '@/lib/ui/simpleDiagnostics';
import { getTajweedModel } from '@/lib/quranlab/client';
import { getTilawaInstance } from '@/lib/audio/tilawaEngine';
import { checkServerHealth } from '@/lib/api/serverComputeClient';
import { cn } from '@/lib/utils';

const INITIAL_SNAPSHOT: SimpleReadinessSnapshot = {
  mic: 'ready',
  micDetail: 'Checking microphone...',
  tajweed: 'loading',
  tajweedDetail: 'Loading Tajweed AI...',
  wordTracker: 'loading',
  wordTrackerDetail: 'Loading word tracker...',
  cloudBoost: 'checking',
  cloudBoostDetail: 'Checking Cloud AI Boost...',
};

function statusDotClass(state: CheckState): string {
  if (state === 'ready') return 'bg-[#236B4E]';
  if (state === 'loading') return 'bg-[#D97706] animate-pulse';
  return 'bg-[#A8382B]';
}

export function SimpleReadyCheck({
  onSnapshotChange,
}: {
  onSnapshotChange?: (snapshot: SimpleReadinessSnapshot) => void;
}) {
  const [open, setOpen] = useState(false);
  const [checking, setChecking] = useState(false);
  const [snapshot, setSnapshot] = useState<SimpleReadinessSnapshot>(INITIAL_SNAPSHOT);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const runChecks = useCallback(async () => {
    setChecking(true);
    setSnapshot((prev) => ({
      ...prev,
      tajweed: prev.tajweed === 'ready' ? 'ready' : 'loading',
      wordTracker: prev.wordTracker === 'ready' ? 'ready' : 'loading',
      cloudBoost: 'checking',
    }));

    const checkMic = async (): Promise<{ state: CheckState; detail: string }> => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        return { state: 'blocked', detail: 'Microphone unavailable in this browser' };
      }
      try {
        if (navigator.permissions?.query) {
          const status = await navigator.permissions.query({
            name: 'microphone' as PermissionName,
          });
          if (status.state === 'denied') {
            return { state: 'blocked', detail: 'Blocked in browser settings' };
          }
          if (status.state === 'granted') {
            return { state: 'ready', detail: 'Allowed' };
          }
        }
      } catch {
        // Safari/iPadOS may not support permissions.query({ name: 'microphone' })
      }
      return { state: 'ready', detail: 'Ready (asks on first Start)' };
    };

    const checkTajweed = async (): Promise<{ state: CheckState; detail: string }> => {
      try {
        await getTajweedModel();
        return { state: 'ready', detail: 'Ready' };
      } catch (err) {
        recordDiagnosticLog(
          'warn',
          `Tajweed AI check: ${err instanceof Error ? err.message : 'unavailable'}`
        );
        return { state: 'blocked', detail: 'Needs connection or setup' };
      }
    };

    const checkWordTracker = async (): Promise<{ state: CheckState; detail: string }> => {
      try {
        await getTilawaInstance();
        return { state: 'ready', detail: 'Ready' };
      } catch (err) {
        recordDiagnosticLog(
          'warn',
          `Word tracker check: ${err instanceof Error ? err.message : 'unavailable'}`
        );
        return { state: 'blocked', detail: 'Could not load tracker' };
      }
    };

    const checkCloud = async (): Promise<{
      state: SimpleReadinessSnapshot['cloudBoost'];
      detail: string;
    }> => {
      try {
        const health = await checkServerHealth();
        if (health) {
          return { state: 'connected', detail: 'Connected' };
        }
      } catch {
        // Offline / browser-only fallback is expected
      }
      return { state: 'on-device', detail: 'Using On-Device Mode' };
    };

    const [micRes, tajweedRes, trackerRes, cloudRes] = await Promise.all([
      checkMic(),
      checkTajweed(),
      checkWordTracker(),
      checkCloud(),
    ]);

    const next: SimpleReadinessSnapshot = {
      mic: micRes.state,
      micDetail: micRes.detail,
      tajweed: tajweedRes.state,
      tajweedDetail: tajweedRes.detail,
      wordTracker: trackerRes.state,
      wordTrackerDetail: trackerRes.detail,
      cloudBoost: cloudRes.state,
      cloudBoostDetail: cloudRes.detail,
    };

    setSnapshot(next);
    onSnapshotChange?.(next);
    setChecking(false);
  }, [onSnapshotChange]);

  useEffect(() => {
    installSimpleDiagnosticCapture();
    void runChecks();
  }, [runChecks]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const summary = computeOverallReadiness(snapshot);

  return (
    <div ref={containerRef} dir="ltr" className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className={cn(
          'px-3 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-2 border transition-colors cursor-pointer',
          summary.status === 'ready'
            ? 'border-[#236B4E]/30 bg-[#236B4E]/10 text-[#236B4E]'
            : summary.status === 'loading'
              ? 'border-[#D97706]/40 bg-[#D97706]/10 text-[#B45309] dark:text-[#FBBF24]'
              : 'border-[#A8382B]/40 bg-[#A8382B]/10 text-[#A8382B]'
        )}
      >
        <span
          className={cn(
            'w-2 h-2 rounded-full',
            summary.status === 'ready'
              ? 'bg-[#236B4E]'
              : summary.status === 'loading'
                ? 'bg-[#D97706] animate-pulse'
                : 'bg-[#A8382B]'
          )}
        />
        <span>{summary.label}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="System Readiness Check"
          className="absolute right-0 mt-2 w-72 sm:w-80 z-30 p-4 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] shadow-lg space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--ink-primary)]">
              Readiness Check
            </span>
            <button
              type="button"
              onClick={() => void runChecks()}
              disabled={checking}
              className="px-2.5 py-1 rounded-[4px] border border-[var(--border-hairline)] text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={cn('w-3 h-3', checking && 'animate-spin')} />
              <span>Re-check</span>
            </button>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[var(--ink-primary)]">
                <Mic className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                <span>Microphone Access</span>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--ink-secondary)]">
                <span className={cn('w-1.5 h-1.5 rounded-full', statusDotClass(snapshot.mic))} />
                {snapshot.micDetail}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[var(--ink-primary)]">
                <Sparkles className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                <span>Tajweed AI Engine</span>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--ink-secondary)]">
                {snapshot.tajweed === 'loading' ? (
                  <Loader2 className="w-3 h-3 animate-spin text-[#D97706]" />
                ) : snapshot.tajweed === 'ready' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#236B4E]" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 text-[#A8382B]" />
                )}
                {snapshot.tajweedDetail}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[var(--ink-primary)]">
                <BookOpen className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                <span>Word Tracker</span>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--ink-secondary)]">
                {snapshot.wordTracker === 'loading' ? (
                  <Loader2 className="w-3 h-3 animate-spin text-[#D97706]" />
                ) : snapshot.wordTracker === 'ready' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#236B4E]" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 text-[#A8382B]" />
                )}
                {snapshot.wordTrackerDetail}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[var(--border-hairline)]">
              <div className="flex items-center gap-2 text-[var(--ink-primary)]">
                <Cloud className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                <span>Cloud AI Boost</span>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--ink-secondary)]">
                <span
                  className={cn(
                    'w-1.5 h-1.5 rounded-full',
                    snapshot.cloudBoost === 'connected'
                      ? 'bg-[#236B4E]'
                      : snapshot.cloudBoost === 'checking'
                        ? 'bg-[#D97706] animate-pulse'
                        : 'bg-[var(--ink-muted)]'
                  )}
                />
                {snapshot.cloudBoostDetail}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
