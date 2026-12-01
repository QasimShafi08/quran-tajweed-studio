'use client';

// ============================================================================
// components/voice/MicSignalMeter.tsx — Compact Live Input Signal Meter
// + Studio / Noisy Room Toggle (Raw Cotton Paper & Sumi Ink aesthetic)
// ============================================================================

import React, { useEffect, useState } from 'react';
import {
  loadMicPreferences,
  saveMicPreferences,
  MIC_PREFS_UPDATED_EVENT,
  type MicNoiseMode,
  type MicSignalStatus,
} from '@/lib/audio/micStreamManager';
import { cn } from '@/lib/utils';

interface MicSignalMeterProps {
  levelPct?: number;
  status?: MicSignalStatus;
  isListening?: boolean;
  compact?: boolean;
  onModeChange?: (mode: MicNoiseMode) => void;
}

export function MicSignalMeter({
  levelPct = 0,
  status = 'Too Quiet',
  isListening = false,
  compact = false,
  onModeChange,
}: MicSignalMeterProps) {
  const [noiseMode, setNoiseMode] = useState<MicNoiseMode>('studio');

  useEffect(() => {
    setNoiseMode(loadMicPreferences().noiseMode);
    const onUpdate = () => setNoiseMode(loadMicPreferences().noiseMode);
    window.addEventListener(MIC_PREFS_UPDATED_EVENT, onUpdate);
    return () => window.removeEventListener(MIC_PREFS_UPDATED_EVENT, onUpdate);
  }, []);

  const handleToggleNoiseMode = () => {
    const next: MicNoiseMode = noiseMode === 'studio' ? 'noisy-room' : 'studio';
    saveMicPreferences({ noiseMode: next });
    setNoiseMode(next);
    onModeChange?.(next);
  };

  const statusColor =
    status === 'Clipping'
      ? 'text-[#A8382B]'
      : status === 'Optimal'
      ? 'text-[#236B4E]'
      : 'text-[#635E56] dark:text-[#968E82]';

  const barColor =
    status === 'Clipping'
      ? 'bg-[#A8382B]'
      : status === 'Optimal'
      ? 'bg-[#236B4E]'
      : 'bg-[#B57C24]';

  return (
    <div
      dir="ltr"
      className={cn(
        'inline-flex items-center gap-2 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] rounded-[4px]',
        compact ? 'px-2 py-1' : 'px-2.5 py-1.5'
      )}
    >
      {/* Live Input Signal Bar & Status */}
      <div className="flex items-center gap-1.5 min-w-[112px]">
        <div className="w-12 h-1.5 bg-[#DCD6C8] dark:bg-[#2B2824] rounded-[2px] overflow-hidden">
          <div
            className={cn('h-full transition-all duration-75', barColor)}
            style={{ width: `${isListening ? Math.max(4, levelPct) : 0}%` }}
          />
        </div>
        <span
          className={cn(
            'font-mono text-[10px] uppercase tracking-wider tabular-nums whitespace-nowrap',
            isListening ? statusColor : 'text-[#635E56] dark:text-[#968E82]'
          )}
        >
          {isListening ? status : 'Mic Ready'}
        </span>
      </div>

      {/* Studio / Noisy Room Toggle */}
      <button
        type="button"
        onClick={handleToggleNoiseMode}
        title={
          noiseMode === 'studio'
            ? 'Studio mode: preserves Madd vowels & Ghunnah (noise suppression off)'
            : 'Noisy Room mode: active noise suppression & auto-gain'
        }
        className={cn(
          'px-2 py-0.5 border rounded-[3px] font-mono text-[10px] uppercase tracking-wider transition-colors whitespace-nowrap',
          noiseMode === 'studio'
            ? 'border-[#236B4E]/60 bg-[#236B4E]/10 text-[#236B4E]'
            : 'border-[#B57C24]/60 bg-[#B57C24]/10 text-[#B57C24]'
        )}
      >
        {noiseMode === 'studio' ? 'Studio' : 'Noisy Room'}
      </button>
    </div>
  );
}
