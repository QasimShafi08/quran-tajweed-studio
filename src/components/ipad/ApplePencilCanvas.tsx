'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Eraser, Highlighter, Pen, Trash2 } from 'lucide-react';
import {
  computePencilStrokeWidth,
  loadPencilStrokes,
  savePencilStrokes,
  type PencilStroke,
  type PencilTool,
} from '@/lib/ipad/ipadAndPencil';
import { cn } from '@/lib/utils';

export function ApplePencilCanvas({
  surah,
  ayah,
  guideText,
  height = 240,
  title = 'Apple Pencil Notes',
}: {
  surah?: number;
  ayah?: number;
  guideText?: string;
  height?: number;
  title?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<PencilStroke[]>([]);
  const activeStrokeRef = useRef<PencilStroke | null>(null);

  const [tool, setTool] = useState<PencilTool>('pen');
  const [strokeCount, setStrokeCount] = useState(0);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const rect = canvas.getBoundingClientRect();
    const targetW = Math.max(1, Math.round(rect.width * dpr));
    const targetH = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);

    // Optional faint Arabic letter tracing guide
    if (guideText) {
      ctx.save();
      ctx.font = '700 112px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(35, 107, 78, 0.12)';
      ctx.fillText(guideText, rect.width / 2, rect.height / 2);
      ctx.restore();
    }

    const drawStroke = (s: PencilStroke) => {
      if (s.points.length === 0) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (s.tool === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.strokeStyle = 'rgba(0,0,0,1)';
      } else if (s.tool === 'highlighter') {
        ctx.globalAlpha = 0.35;
        ctx.strokeStyle = s.color;
      } else {
        ctx.strokeStyle = s.color;
      }

      for (let i = 1; i < s.points.length; i += 1) {
        const prev = s.points[i - 1];
        const curr = s.points[i];
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(curr.x, curr.y);
        ctx.lineWidth = computePencilStrokeWidth(s.baseWidth, curr.pressure, 'pen');
        ctx.stroke();
      }
      ctx.restore();
    };

    for (const s of strokesRef.current) {
      drawStroke(s);
    }
    if (activeStrokeRef.current) {
      drawStroke(activeStrokeRef.current);
    }
    ctx.restore();
  }, [guideText]);

  useEffect(() => {
    if (typeof surah === 'number' && typeof ayah === 'number') {
      strokesRef.current = loadPencilStrokes(surah, ayah);
    } else {
      strokesRef.current = [];
    }
    setStrokeCount(strokesRef.current.length);
    redraw();
  }, [surah, ayah, guideText, redraw]);

  const getLocalPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      pressure: e.pointerType === 'pen' ? e.pressure || 0.5 : 0.5,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getLocalPoint(e);
    const color = tool === 'highlighter' ? '#D97706' : '#236B4E';
    const baseWidth = tool === 'highlighter' ? 14 : tool === 'eraser' ? 18 : 3.2;
    activeStrokeRef.current = { tool, color, baseWidth, points: [pt] };
    redraw();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeStrokeRef.current) return;
    activeStrokeRef.current.points.push(getLocalPoint(e));
    redraw();
  };

  const finishStroke = () => {
    if (!activeStrokeRef.current) return;
    strokesRef.current = [...strokesRef.current, activeStrokeRef.current];
    activeStrokeRef.current = null;
    setStrokeCount(strokesRef.current.length);
    if (typeof surah === 'number' && typeof ayah === 'number') {
      savePencilStrokes(surah, ayah, strokesRef.current);
    }
    redraw();
  };

  const handleClear = () => {
    strokesRef.current = [];
    activeStrokeRef.current = null;
    setStrokeCount(0);
    if (typeof surah === 'number' && typeof ayah === 'number') {
      savePencilStrokes(surah, ayah, []);
    }
    redraw();
  };

  return (
    <div
      dir="ltr"
      className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[8px] p-3 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[var(--ink-primary)]">{title}</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setTool('pen')}
            aria-label="Apple Pencil Pen"
            aria-pressed={tool === 'pen'}
            className={cn(
              'min-h-[44px] min-w-[44px] px-2.5 rounded-[6px] inline-flex items-center justify-center border cursor-pointer',
              tool === 'pen'
                ? 'border-[#236B4E] bg-[#236B4E]/15 text-[#236B4E]'
                : 'border-[var(--border-hairline)] text-[var(--ink-secondary)]'
            )}
          >
            <Pen className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setTool('highlighter')}
            aria-label="Apple Pencil Highlighter"
            aria-pressed={tool === 'highlighter'}
            className={cn(
              'min-h-[44px] min-w-[44px] px-2.5 rounded-[6px] inline-flex items-center justify-center border cursor-pointer',
              tool === 'highlighter'
                ? 'border-[#D97706] bg-[#D97706]/15 text-[#B45309]'
                : 'border-[var(--border-hairline)] text-[var(--ink-secondary)]'
            )}
          >
            <Highlighter className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setTool('eraser')}
            aria-label="Apple Pencil Eraser"
            aria-pressed={tool === 'eraser'}
            className={cn(
              'min-h-[44px] min-w-[44px] px-2.5 rounded-[6px] inline-flex items-center justify-center border cursor-pointer',
              tool === 'eraser'
                ? 'border-[#A8382B] bg-[#A8382B]/15 text-[#A8382B]'
                : 'border-[var(--border-hairline)] text-[var(--ink-secondary)]'
            )}
          >
            <Eraser className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleClear}
            disabled={strokeCount === 0}
            aria-label="Clear notes"
            className="min-h-[44px] min-w-[44px] px-2.5 rounded-[6px] inline-flex items-center justify-center border border-[var(--border-hairline)] text-[var(--ink-muted)] hover:text-[#A8382B] cursor-pointer disabled:opacity-40"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        style={{ height }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
        className="w-full touch-none rounded-[6px] border border-dashed border-[var(--border-hairline)] bg-[var(--bg-canvas)] cursor-crosshair"
      />
      <p className="text-[11px] text-[var(--ink-muted)]">
        Supports Apple Pencil pressure &amp; touch. {strokeCount > 0 ? `${strokeCount} stroke(s) saved.` : 'Write or trace above.'}
      </p>
    </div>
  );
}
