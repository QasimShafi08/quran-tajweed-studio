'use client';

import React from 'react';
import { Loader2, Mic, Play, Square } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface VoiceFloatingMicDockProps {
  isListening: boolean;
  isModelLoading: boolean;
  isPlayingRef: boolean;
  onToggleRecite: () => void;
  onPlayReference: () => void;
}

export function VoiceFloatingMicDock({
  isListening,
  isModelLoading,
  isPlayingRef,
  onToggleRecite,
  onPlayReference,
}: VoiceFloatingMicDockProps) {
  return (
    <div
      dir="ltr"
      className="fixed bottom-[calc(3.75rem+env(safe-area-inset-bottom))] md:bottom-5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 border border-[#181715] dark:border-[#EDE8DE] bg-[#F6F3EC] dark:bg-[#121110] p-1 rounded-[2px]"
    >
      <button
        type="button"
        onClick={onToggleRecite}
        disabled={isModelLoading}
        className={cn(
          'min-h-[52px] inline-flex items-center justify-center gap-2 px-5 py-2.5 font-mono text-xs uppercase tracking-wider font-semibold rounded-[2px] cursor-pointer transition-colors disabled:opacity-40 whitespace-nowrap',
          isListening
            ? 'bg-[#A8382B] text-[#F6F3EC]'
            : 'bg-[#236B4E] text-[#F6F3EC]'
        )}
      >
        {isModelLoading ? (
          <Loader2 className="w-4 h-4 animate-spin pointer-events-none" />
        ) : isListening ? (
          <Square className="w-4 h-4 pointer-events-none" fill="currentColor" />
        ) : (
          <Mic className="w-4 h-4 pointer-events-none" strokeWidth={1.5} />
        )}
        <span>{isListening ? 'Stop Reciting' : 'Recite Live (R)'}</span>
      </button>

      <button
        type="button"
        onClick={onPlayReference}
        disabled={isListening}
        aria-label="Hear Reference Qari"
        className="min-h-[52px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] font-mono text-[11px] uppercase tracking-wider rounded-[2px] cursor-pointer disabled:opacity-40 whitespace-nowrap"
      >
        {isPlayingRef ? (
          <Square className="w-3.5 h-3.5 text-[#B57C24] fill-current" />
        ) : (
          <Play className="w-3.5 h-3.5 text-[#B57C24]" strokeWidth={1.5} />
        )}
        <span className="hidden sm:inline">{isPlayingRef ? 'Stop Qari' : 'Hear Qari'}</span>
      </button>
    </div>
  );
}
