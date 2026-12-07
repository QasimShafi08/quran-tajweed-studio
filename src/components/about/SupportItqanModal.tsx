'use client';

import React, { useState } from 'react';
import { ExternalLink, Heart, Share2, Star, X } from 'lucide-react';

const GITHUB_REPO_URL = 'https://github.com/QasimShafi08/quran-tajweed-studio';
const PRESET_AMOUNTS = [
  { label: '$5', value: 5 },
  { label: '$15', value: 15 },
  { label: '$50', value: 50 },
  { label: 'Custom', value: null },
] as const;

export function detectRestrictedNativeIos(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (
    window as unknown as {
      Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string };
    }
  ).Capacitor;
  return Boolean(cap?.isNativePlatform?.() && cap?.getPlatform?.() === 'ios');
}

export interface SupportItqanModalProps {
  open: boolean;
  onClose: () => void;
  donateUrl?: string;
  isRestrictedNativeIos?: boolean;
}

export function SupportItqanModal({
  open,
  onClose,
  donateUrl = process.env.NEXT_PUBLIC_DONATE_URL ?? '',
  isRestrictedNativeIos = detectRestrictedNativeIos(),
}: SupportItqanModalProps) {
  const [shareNote, setShareNote] = useState<string | null>(null);

  if (!open) return null;

  const trimmedUrl = donateUrl.trim();
  const canShowDonateLinks = trimmedUrl.length > 0 && !isRestrictedNativeIos;

  const handleShare = async () => {
    const shareUrl =
      typeof window !== 'undefined' ? window.location.origin : GITHUB_REPO_URL;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Itqan — Quran Recitation & Tajweed Studio',
          text: 'Practice Quran recitation, Tajweed, and Hifz for free with zero ads.',
          url: shareUrl,
        });
        setShareNote('Shared!');
        setTimeout(() => setShareNote(null), 2000);
        return;
      } catch {
        // fallback below
      }
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(shareUrl);
        setShareNote('Link copied!');
        setTimeout(() => setShareNote(null), 2000);
      } catch {
        // ignore
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-label="Support Itqan"
        dir="ltr"
        className="w-full max-w-md rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-5 space-y-4 shadow-2xl text-xs"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
          <div className="flex items-center gap-2 font-semibold text-sm text-[var(--ink-primary)]">
            <Heart className="w-4 h-4 text-[#236B4E]" />
            <span>Support Itqan (Sadaqah Jariyah)</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close support dialog"
            className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2 text-[var(--ink-secondary)] leading-relaxed">
          <p>
            Contributions help sustain cloud verification servers, open-source Quranic DSP &amp;
            ASR research, and keeping Itqan <strong>100% free with zero ads</strong>.
          </p>
          <ul className="list-disc pl-4 space-y-1 text-[11px]">
            <li>Server hosting &amp; Qari audio caching infrastructure</li>
            <li>Open-source Tajweed &amp; Arabic speech-alignment research</li>
            <li>All features remain free for everyone regardless of contribution</li>
          </ul>
        </div>

        {canShowDonateLinks ? (
          <div className="space-y-2">
            <div className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)] font-semibold">
              Choose a Contribution
            </div>
            <div className="grid grid-cols-4 gap-2">
              {PRESET_AMOUNTS.map((preset) => (
                <a
                  key={preset.label}
                  href={trimmedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2 px-2 rounded-[6px] border border-[#236B4E]/50 bg-[#236B4E]/10 hover:bg-[#236B4E]/20 text-[#236B4E] font-semibold text-center inline-flex items-center justify-center gap-1"
                >
                  <span>{preset.label}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleShare()}
              className="flex-1 py-2 px-3 rounded-[6px] bg-[#236B4E] text-[#FAF8F2] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{shareNote ?? 'Share Itqan with a Friend'}</span>
            </button>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="py-2 px-3 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[#B57C24] font-medium inline-flex items-center gap-1.5"
            >
              <Star className="w-3.5 h-3.5 text-[#B57C24]" />
              <span>Star on GitHub</span>
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

export function SupportItqanTrigger() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#236B4E]/40 bg-[#236B4E]/10 text-[#236B4E] text-xs font-medium hover:bg-[#236B4E]/15 transition-colors cursor-pointer"
      >
        <Heart className="w-3.5 h-3.5" />
        <span>Support Itqan</span>
      </button>
      <SupportItqanModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
