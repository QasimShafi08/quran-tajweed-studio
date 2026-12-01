'use client';

// ============================================================================
// components/coach/WaveformComparer.tsx — Dual Recitation Canvas Visualizer
// ============================================================================

import React, { useRef, useEffect, useState, useCallback } from 'react';

export interface WaveformComparerProps {
  masterAmplitudes: number[]; // Array of 0.0 - 1.0 normalized points
  userAmplitudes: number[]; // Array of 0.0 - 1.0 normalized points
  masterDuration: number;
  userDuration: number;
  currentPlayheadSeconds?: number;
  onScrub?: (seconds: number) => void;
  masterReciterName?: string;
}

export const WaveformComparer: React.FC<WaveformComparerProps> = ({
  masterAmplitudes,
  userAmplitudes,
  masterDuration,
  userDuration,
  currentPlayheadSeconds = 0,
  onScrub,
  masterReciterName = 'Master Qari',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [hoverPosition, setHoverPosition] = useState<number | null>(null);

  const maxDuration = Math.max(1, Math.max(masterDuration, userDuration));

  // Render high-DPI dual waveforms onto HTML5 Canvas
  const drawWaveforms = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const halfHeight = height / 2;

    // Reset canvas background
    ctx.fillStyle = '#0B0F17'; // Obsidian Black
    ctx.fillRect(0, 0, width, height);

    // Draw background subtle grid lines
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.4)'; // border-slate-800/40
    ctx.lineWidth = 1;
    const gridCols = 8;
    for (let c = 1; c < gridCols; c++) {
      const x = (c / gridCols) * width;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }

    // Midline Divider
    ctx.strokeStyle = 'rgba(197, 168, 128, 0.2)'; // Antique Gold subtle
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, halfHeight);
    ctx.lineTo(width, halfHeight);
    ctx.stroke();

    // ─── Lane 1 (Top): Master Reciter Waveform (Antique Gold #C5A880) ────────
    const masterLen = masterAmplitudes.length;
    if (masterLen > 0) {
      const barWidth = width / masterLen;
      ctx.fillStyle = '#C5A880'; // Antique Gold

      for (let i = 0; i < masterLen; i++) {
        const val = Math.max(0.04, Math.min(1.0, masterAmplitudes[i]));
        const barHeight = val * (halfHeight - 20);
        const x = i * barWidth;
        const y = halfHeight - barHeight;

        ctx.fillRect(x, y, Math.max(1.5, barWidth - 1), barHeight);
      }
    }

    // ─── Lane 2 (Bottom): User Recorded Waveform (Deep Emerald #059669) ──────
    const userLen = userAmplitudes.length;
    if (userLen > 0) {
      const barWidth = width / userLen;
      ctx.fillStyle = '#10B981'; // Emerald Tint

      for (let i = 0; i < userLen; i++) {
        const val = Math.max(0.04, Math.min(1.0, userAmplitudes[i]));
        const barHeight = val * (halfHeight - 20);
        const x = i * barWidth;
        const y = halfHeight;

        ctx.fillRect(x, y, Math.max(1.5, barWidth - 1), barHeight);
      }
    }

    // ─── Playhead Cursor Line ────────────────────────────────────────────────
    if (maxDuration > 0) {
      const playheadX = (currentPlayheadSeconds / maxDuration) * width;
      ctx.strokeStyle = '#F8F6F0'; // Warm Sand highlight
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(playheadX, 0);
      ctx.lineTo(playheadX, height);
      ctx.stroke();

      // Playhead beacon diamond
      ctx.fillStyle = '#C5A880';
      ctx.beginPath();
      ctx.moveTo(playheadX, 0);
      ctx.lineTo(playheadX + 4, 6);
      ctx.lineTo(playheadX, 12);
      ctx.lineTo(playheadX - 4, 6);
      ctx.fill();
    }

    // ─── Hover Timeline Marker ───────────────────────────────────────────────
    if (hoverPosition !== null) {
      ctx.strokeStyle = 'rgba(248, 246, 240, 0.4)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(hoverPosition, 0);
      ctx.lineTo(hoverPosition, height);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }, [masterAmplitudes, userAmplitudes, maxDuration, currentPlayheadSeconds, hoverPosition]);

  // Synchronize canvas dimensions with physical display layout
  useEffect(() => {
    const handleResize = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;

      const dpr = window.devicePixelRatio || 1;
      const rect = container.getBoundingClientRect();

      canvas.width = rect.width * dpr;
      canvas.height = 200 * dpr;
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = '200px';

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.scale(dpr, dpr);
      }
      drawWaveforms();
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [drawWaveforms]);

  useEffect(() => {
    drawWaveforms();
  }, [drawWaveforms]);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    setHoverPosition(x);
  };

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !onScrub) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const targetSeconds = (x / rect.width) * maxDuration;
    onScrub(targetSeconds);
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full bg-obsidian-900 border border-slate-800/80 p-4 select-none"
      dir="ltr"
    >
      {/* Legend & Labels Header */}
      <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-800/60 text-[11px] font-sans">
        {/* Master Lane Indicator */}
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 bg-gold-antique inline-block" />
          <span className="font-ceremonial uppercase tracking-wider text-sand-200">
            {masterReciterName}
          </span>
          <span className="text-sand-400 font-mono text-[10px]">
            ({masterDuration.toFixed(1)}s)
          </span>
        </div>

        {/* User Lane Indicator */}
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 bg-emerald-500 inline-block" />
          <span className="font-ceremonial uppercase tracking-wider text-sand-200">
            Your Recitation
          </span>
          <span className="text-sand-400 font-mono text-[10px]">
            ({userDuration.toFixed(1)}s)
          </span>
        </div>
      </div>

      {/* Canvas Display */}
      <div className="relative cursor-crosshair">
        <canvas
          ref={canvasRef}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => {
            setIsHovered(false);
            setHoverPosition(null);
          }}
          onMouseMove={handleMouseMove}
          onClick={handleClick}
          className="w-full block border border-slate-800/40"
        />

        {/* Center Labels inside Canvas */}
        <div className="absolute top-2 left-3 text-[9px] uppercase tracking-widest font-ceremonial text-gold-muted/80 pointer-events-none">
          Master Cadence
        </div>
        <div className="absolute bottom-2 left-3 text-[9px] uppercase tracking-widest font-ceremonial text-emerald-tint/80 pointer-events-none">
          User Acoustics
        </div>
      </div>

      {/* Scrub Helper Bar */}
      <div className="flex justify-between items-center pt-2 text-[10px] text-sand-400 font-mono">
        <span>00:00</span>
        <span className="text-gold-antique uppercase font-ceremonial tracking-wider">
          Click along track to scrub & inspect pauses
        </span>
        <span>
          {Math.floor(maxDuration / 60)}:{String(Math.floor(maxDuration % 60)).padStart(2, '0')}
        </span>
      </div>
    </div>
  );
};
