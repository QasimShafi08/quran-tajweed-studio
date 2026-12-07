'use client';

import React, { useEffect, useRef } from 'react';
import { Check, Flag, Mic, RotateCcw, Volume2, X } from 'lucide-react';
import type { HydratedMushafWord } from '../../lib/quran/mushafHydration';
import type { RecitationReviewMode } from '../../lib/stores/engineSettingsStore';

export interface WordMistakePopoverProps {
  word: HydratedMushafWord | null;
  isReciting: boolean;
  anchorRect?: { top: number; left: number; width: number } | null;
  reviewMode?: RecitationReviewMode;
  hasSelfAudio?: boolean;
  aiErrorFlagged?: boolean;
  onHearMine?: (word: HydratedMushafWord) => void;
  onHearQari: (word: HydratedMushafWord) => void;
  onRepeatFromHere: (ayahKey: string, wordIndex: number) => void;
  onDismissMistake?: (word: HydratedMushafWord) => void;
  onFlagAiError?: (word: HydratedMushafWord, note?: string) => void;
  onClose: () => void;
}

export function resolveHeardLabel(
  word: Pick<
    HydratedMushafWord,
    'mistakeReason' | 'status' | 'tajweedHint' | 'spokenText' | 'heardText'
  >
): string {
  if (word.mistakeReason === 'skipped' || word.status === 'missed') {
    return 'Skipped';
  }
  if (word.mistakeReason === 'tajweed' && word.tajweedHint) {
    return word.tajweedHint;
  }
  return word.spokenText || word.heardText || 'Mismatch';
}

export function WordMistakePopover({
  word,
  isReciting,
  anchorRect,
  reviewMode = 'acoustic_studio',
  hasSelfAudio = false,
  aiErrorFlagged = false,
  onHearMine,
  onHearQari,
  onRepeatFromHere,
  onDismissMistake,
  onFlagAiError,
  onClose,
}: WordMistakePopoverProps) {
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isReciting && word) {
      onClose();
    }
  }, [isReciting, word, onClose]);

  useEffect(() => {
    if (!word || typeof window === 'undefined') return;

    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        onClose();
      }
    };
    const onPointerDown = (ev: PointerEvent) => {
      if (
        popoverRef.current &&
        ev.target instanceof Node &&
        !popoverRef.current.contains(ev.target)
      ) {
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [word, onClose]);

  if (!word || isReciting) return null;

  const heardLabel = resolveHeardLabel(word);
  const expectedLabel = word.plainText || word.text;

  const style: React.CSSProperties = anchorRect
    ? {
        position: 'fixed',
        top: Math.max(16, anchorRect.top - 12),
        left: Math.max(16, anchorRect.left + anchorRect.width / 2),
        transform: 'translate(-50%, -100%)',
        zIndex: 55,
      }
    : {
        position: 'fixed',
        bottom: 24,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 55,
      };

  return (
    <div
      ref={popoverRef}
      role="dialog"
      aria-label="Word mistake comparison"
      dir="ltr"
      style={style}
      className="w-80 max-w-[calc(100vw-2rem)] rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] shadow-xl p-3 space-y-2.5 text-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] uppercase tracking-wider text-[#A8382B] font-semibold">
          Mistake Diff · {word.ayahKey}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close popover"
          className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 p-2 rounded-[4px] bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
        <div className="space-y-0.5">
          <div className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
            Expected
          </div>
          <div dir="rtl" lang="ar" className="font-quran text-base text-[#236B4E]">
            {expectedLabel}
          </div>
        </div>
        <div className="space-y-0.5">
          <div className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
            Heard
          </div>
          <div dir="auto" className="font-quran text-base text-[#A8382B]">
            {heardLabel}
          </div>
        </div>
      </div>

      {reviewMode === 'acoustic_studio' && word.tajweedHint && (
        <div className="px-2 py-1.5 rounded-[4px] border border-[#B57C24]/30 bg-[#B57C24]/10 text-[11px] text-[#B57C24]">
          Tajweed / Makhraj cue: {word.tajweedHint}
        </div>
      )}

      {/* 4-Action Mistake Controls: Hear Mine, Hear Qari, Dismiss, Flag AI */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          disabled={!hasSelfAudio || !onHearMine}
          onClick={() => onHearMine?.(word)}
          className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[#B57C24] text-[11px] font-medium text-[var(--ink-primary)] cursor-pointer disabled:opacity-40"
        >
          <Mic className="w-3.5 h-3.5 text-[#B57C24]" />
          <span>Hear Mine</span>
        </button>

        <button
          type="button"
          onClick={() => onHearQari(word)}
          className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[#236B4E] text-[11px] font-medium text-[var(--ink-primary)] cursor-pointer"
        >
          <Volume2 className="w-3.5 h-3.5 text-[#236B4E]" />
          <span>Hear Qari</span>
        </button>

        {onDismissMistake && (
          <button
            type="button"
            onClick={() => {
              onDismissMistake(word);
              onClose();
            }}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[#236B4E] text-[11px] font-medium text-[var(--ink-secondary)] cursor-pointer"
          >
            <Check className="w-3.5 h-3.5 text-[#236B4E]" />
            <span>Dismiss</span>
          </button>
        )}

        {onFlagAiError && (
          <button
            type="button"
            disabled={aiErrorFlagged}
            onClick={() => onFlagAiError(word)}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[#A8382B] text-[11px] font-medium text-[var(--ink-secondary)] cursor-pointer disabled:opacity-60"
          >
            <Flag className="w-3.5 h-3.5 text-[#A8382B]" />
            <span>{aiErrorFlagged ? 'Flagged AI' : 'Flag AI'}</span>
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={() => {
          onRepeatFromHere(word.ayahKey, word.wordIndex);
          onClose();
        }}
        className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-[4px] border border-[#B57C24]/50 bg-[#B57C24]/15 hover:bg-[#B57C24]/25 text-[11px] font-medium text-[#B57C24] cursor-pointer"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        <span>Repeat from Here</span>
      </button>
    </div>
  );
}
