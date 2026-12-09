'use client';

import React from 'react';
import { BookOpenCheck, Eye, EyeOff, Flag, PauseCircle, Sparkles } from 'lucide-react';
import type {
  ComputeLocationMode,
  RecitationReviewMode,
  RecitationSessionScope,
} from '../../lib/stores/engineSettingsStore';
import { ProcessingModeToggle } from './ProcessingModeToggle';
import { cn } from '../../lib/utils';

export interface RecitationModeBarProps {
  reviewMode: RecitationReviewMode;
  sessionScope: RecitationSessionScope;
  hifzHaltOnMistake: boolean;
  hifzTashkeelStrict: boolean;
  hideWords: boolean;
  activeMistakeCount: number;
  computeLocationMode?: ComputeLocationMode;
  serverFallbackActive?: boolean;
  rangeFromAyah?: number;
  rangeToAyah?: number;
  onChangeReviewMode: (mode: RecitationReviewMode) => void;
  onChangeComputeLocationMode?: (mode: ComputeLocationMode) => void;
  onChangeScope: (scope: RecitationSessionScope) => void;
  onToggleHaltOnMistake: () => void;
  onToggleTashkeelStrict: () => void;
  onToggleHideWords: () => void;
  onChangeRange?: (fromAyah: number, toAyah: number) => void;
  onOpenReviewSummary: () => void;
}

export function RecitationModeBar({
  reviewMode,
  sessionScope,
  hifzHaltOnMistake,
  hifzTashkeelStrict,
  hideWords,
  activeMistakeCount,
  computeLocationMode = 'server_connected',
  serverFallbackActive = false,
  rangeFromAyah = 1,
  rangeToAyah = 7,
  onChangeReviewMode,
  onChangeComputeLocationMode,
  onChangeScope,
  onToggleHaltOnMistake,
  onToggleTashkeelStrict,
  onToggleHideWords,
  onChangeRange,
  onOpenReviewSummary,
}: RecitationModeBarProps) {
  const isHifz = reviewMode === 'hifz_tarteel';

  return (
    <div
      dir="ltr"
      className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs font-mono"
    >
      {/* Review Mode Switcher */}
      <div className="flex flex-wrap items-center gap-2">
        <div
          role="group"
          aria-label="Recitation review mode"
          className="inline-flex rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden"
        >
          <button
            type="button"
            onClick={() => onChangeReviewMode('hifz_tarteel')}
            aria-pressed={isHifz}
            className={cn(
              'px-2.5 py-1.5 inline-flex items-center gap-1.5 cursor-pointer transition-colors',
              isHifz
                ? 'bg-[#236B4E] text-[#FAF8F2]'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            )}
          >
            <BookOpenCheck className="w-3.5 h-3.5" />
            <span>Hifz Recall</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeReviewMode('acoustic_studio')}
            aria-pressed={!isHifz}
            className={cn(
              'px-2.5 py-1.5 inline-flex items-center gap-1.5 cursor-pointer transition-colors',
              !isHifz
                ? 'bg-[#B57C24] text-[#FAF8F2]'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            )}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Acoustic Studio</span>
          </button>
        </div>

        {/* Scope Selector */}
        <div
          role="group"
          aria-label="Recitation session scope"
          className="inline-flex rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden"
        >
          {(
            [
              { id: 'full_page', label: 'Full Page' },
              { id: 'single_ayah', label: 'Ayah' },
              { id: 'custom_range', label: 'Range' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeScope(item.id)}
              aria-pressed={sessionScope === item.id}
              className={cn(
                'px-2 py-1.5 cursor-pointer transition-colors',
                sessionScope === item.id
                  ? 'bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        {sessionScope === 'custom_range' && onChangeRange && (
          <div className="inline-flex items-center gap-1 text-[11px]">
            <label className="sr-only" htmlFor="range-from-ayah">
              From Ayah
            </label>
            <input
              id="range-from-ayah"
              type="number"
              min={1}
              max={286}
              value={rangeFromAyah}
              onChange={(e) =>
                onChangeRange(Math.max(1, Number(e.target.value) || 1), rangeToAyah)
              }
              className="w-12 px-1.5 py-1 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-center tabular-nums"
            />
            <span className="text-[var(--ink-muted)]">–</span>
            <label className="sr-only" htmlFor="range-to-ayah">
              To Ayah
            </label>
            <input
              id="range-to-ayah"
              type="number"
              min={1}
              max={286}
              value={rangeToAyah}
              onChange={(e) =>
                onChangeRange(rangeFromAyah, Math.max(1, Number(e.target.value) || 1))
              }
              className="w-12 px-1.5 py-1 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-center tabular-nums"
            />
          </div>
        )}
      </div>

      {/* Mode-Specific Quick Pills + Mistakes Drawer Trigger */}
      <div className="flex flex-wrap items-center gap-1.5">
        {isHifz && (
          <>
            <button
              type="button"
              onClick={onToggleHaltOnMistake}
              aria-pressed={hifzHaltOnMistake}
              className={cn(
                'px-2 py-1 rounded-[4px] border inline-flex items-center gap-1 cursor-pointer transition-colors',
                hifzHaltOnMistake
                  ? 'border-[#D97706] bg-[#D97706]/15 text-[#B45309] dark:text-[#FBBF24]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]'
              )}
            >
              <PauseCircle className="w-3 h-3" />
              <span>Stop on Mistake</span>
            </button>

            <button
              type="button"
              onClick={onToggleTashkeelStrict}
              aria-pressed={hifzTashkeelStrict}
              className={cn(
                'px-2 py-1 rounded-[4px] border cursor-pointer transition-colors',
                hifzTashkeelStrict
                  ? 'border-[#236B4E] bg-[#236B4E]/15 text-[#236B4E]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]'
              )}
            >
              Harakaat: {hifzTashkeelStrict ? 'Strict' : 'Off'}
            </button>
          </>
        )}

        <button
          type="button"
          onClick={onToggleHideWords}
          aria-pressed={hideWords}
          className={cn(
            'px-2 py-1 rounded-[4px] border inline-flex items-center gap-1 cursor-pointer transition-colors',
            hideWords
              ? 'border-[#B57C24] bg-[#B57C24]/15 text-[#B57C24]'
              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]'
          )}
        >
          {hideWords ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
          <span>{hideWords ? 'Words Hidden' : 'Words Visible'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenReviewSummary}
          className={cn(
            'px-2.5 py-1 rounded-[4px] border inline-flex items-center gap-1 cursor-pointer transition-colors',
            activeMistakeCount > 0
              ? 'border-[#A8382B]/60 bg-[#A8382B]/10 text-[#A8382B]'
              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]'
          )}
        >
          <Flag className="w-3 h-3" />
          <span>Mistakes ({activeMistakeCount})</span>
        </button>
      </div>

      {onChangeComputeLocationMode && (
        <ProcessingModeToggle
          computeLocationMode={computeLocationMode}
          serverFallbackActive={serverFallbackActive}
          onChangeMode={onChangeComputeLocationMode}
        />
      )}
    </div>
  );
}
