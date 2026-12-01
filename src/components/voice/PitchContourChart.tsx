'use client';

import React, { useState } from 'react';

export interface PitchComparisonData {
  aligned_ref_semitones: (number | null)[];
  aligned_user_semitones: (number | null)[];
  mean_semitone_error: number;
  pacing_ratio: number;
}

interface PitchContourChartProps {
  data: PitchComparisonData;
  reciterName: string;
}

function formatPacingLabel(ratio: number, reciterName: string): string {
  const formatted = `${ratio.toFixed(2)}x`;
  if (ratio >= 0.95 && ratio <= 1.05) return `${formatted} — matched pacing`;
  if (ratio < 0.95) return `${formatted} — slower than ${reciterName}`;
  return `${formatted} — faster than ${reciterName}`;
}

interface Point {
  x: number;
  y: number;
  val: number;
  idx: number;
}

function toSegments(
  values: (number | null)[],
  width: number,
  height: number,
  padX: number,
  padY: number,
  minY: number,
  maxY: number
): Point[][] {
  const n = values.length;
  if (n === 0) return [];
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;
  const rangeY = Math.max(1, maxY - minY);

  const segments: Point[][] = [];
  let current: Point[] = [];
  for (let i = 0; i < n; i++) {
    const v = values[i];
    if (v === null || !Number.isFinite(v)) {
      if (current.length > 0) {
        segments.push(current);
        current = [];
      }
      continue;
    }
    const x = padX + (n === 1 ? plotW / 2 : (i / (n - 1)) * plotW);
    const y = padY + plotH - ((v - minY) / rangeY) * plotH;
    current.push({ x, y, val: v, idx: i });
  }
  if (current.length > 0) segments.push(current);
  return segments;
}

function buildSmoothBezierPath(segments: Point[][]): string {
  return segments
    .map((pts) => {
      if (pts.length === 0) return '';
      if (pts.length === 1) return `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
      let d = `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i];
        const p1 = pts[i + 1];
        const midX = (p0.x + p1.x) / 2;
        d += ` C${midX.toFixed(1)},${p0.y.toFixed(1)} ${midX.toFixed(1)},${p1.y.toFixed(1)} ${p1.x.toFixed(1)},${p1.y.toFixed(1)}`;
      }
      return d;
    })
    .filter(Boolean)
    .join(' ');
}

export function PitchContourChart({ data, reciterName }: PitchContourChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 460;
  const height = 175;
  const padX = 34;
  const padY = 16;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const allNums = [...data.aligned_ref_semitones, ...data.aligned_user_semitones].filter(
    (v): v is number => v !== null && Number.isFinite(v)
  );
  const minY = allNums.length > 0 ? Math.floor(Math.min(...allNums) - 1) : -12;
  const maxY = allNums.length > 0 ? Math.ceil(Math.max(...allNums) + 1) : 12;
  const rangeY = Math.max(1, maxY - minY);

  const refPath = buildSmoothBezierPath(
    toSegments(data.aligned_ref_semitones, width, height, padX, padY, minY, maxY)
  );
  const userPath = buildSmoothBezierPath(
    toSegments(data.aligned_user_semitones, width, height, padX, padY, minY, maxY)
  );

  const midY = (minY + maxY) / 2;
  const yTicks = [maxY, midY, minY];
  const n = Math.max(data.aligned_ref_semitones.length, data.aligned_user_semitones.length);

  function handleMouseMove(e: React.MouseEvent<SVGSVGElement>) {
    if (n <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const clamped = Math.max(padX, Math.min(width - padX, relX));
    const idx = Math.round(((clamped - padX) / plotW) * Math.max(1, n - 1));
    setHoverIdx(Math.max(0, Math.min(n - 1, idx)));
  }

  const hoverX =
    hoverIdx !== null && n > 1 ? padX + (hoverIdx / (n - 1)) * plotW : padX + plotW / 2;
  const hoverRefVal = hoverIdx !== null ? data.aligned_ref_semitones[hoverIdx] ?? null : null;
  const hoverUserVal = hoverIdx !== null ? data.aligned_user_semitones[hoverIdx] ?? null : null;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] divide-x divide-[#DCD6C8] dark:divide-[#2B2824]">
        <div className="p-3">
          <div className="font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
            Semitone Delta
          </div>
          <div className="font-mono tabular-nums text-sm text-[#B57C24] mt-1">
            {data.mean_semitone_error.toFixed(2)} st
          </div>
        </div>
        <div className="p-3">
          <div className="font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
            Pacing Ratio
          </div>
          <div className="font-mono tabular-nums text-xs text-[#236B4E] mt-1">
            {formatPacingLabel(data.pacing_ratio, reciterName)}
          </div>
        </div>
      </div>

      <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] p-3">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto cursor-crosshair block"
          role="img"
          aria-label="Master reciter and user pitch contour trace"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverIdx(null)}
        >
          {yTicks.map((tick, idx) => {
            const y = padY + plotH - ((tick - minY) / rangeY) * plotH;
            return (
              <g key={idx}>
                <line
                  x1={padX}
                  y1={y}
                  x2={width - padX}
                  y2={y}
                  stroke="currentColor"
                  className="text-[#DCD6C8] dark:text-[#2B2824]"
                  strokeWidth="1"
                />
                <text
                  x={padX - 6}
                  y={y + 3}
                  textAnchor="end"
                  fill="currentColor"
                  className="text-[#635E56] dark:text-[#968E82]"
                  fontSize="9"
                  fontFamily="monospace"
                >
                  {Math.round(tick)}
                </text>
              </g>
            );
          })}

          {refPath && (
            <path
              d={refPath}
              fill="none"
              stroke="#B57C24"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {userPath && (
            <path
              d={userPath}
              fill="none"
              stroke="#236B4E"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {hoverIdx !== null && (
            <g>
              <line
                x1={hoverX}
                y1={padY}
                x2={hoverX}
                y2={height - padY}
                stroke="#635E56"
                strokeOpacity="0.45"
                strokeWidth="1"
              />
              {hoverRefVal !== null && Number.isFinite(hoverRefVal) && (
                <circle
                  cx={hoverX}
                  cy={padY + plotH - ((hoverRefVal - minY) / rangeY) * plotH}
                  r="3"
                  fill="#B57C24"
                />
              )}
              {hoverUserVal !== null && Number.isFinite(hoverUserVal) && (
                <circle
                  cx={hoverX}
                  cy={padY + plotH - ((hoverUserVal - minY) / rangeY) * plotH}
                  r="3"
                  fill="#236B4E"
                />
              )}
            </g>
          )}
        </svg>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 mt-2 border-t border-[#DCD6C8] dark:border-[#2B2824] font-mono text-[10px] text-[#635E56] dark:text-[#968E82]">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-[1.5px] bg-[#B57C24] inline-block" />
              {reciterName}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-[1.5px] bg-[#236B4E] inline-block" />
              Your Recitation
            </span>
          </div>
          {hoverIdx !== null && (
            <div className="tabular-nums text-[#181715] dark:text-[#EDE8DE]">
              #{hoverIdx + 1} · Ref {hoverRefVal !== null ? hoverRefVal.toFixed(1) : '—'} · You{' '}
              {hoverUserVal !== null ? hoverUserVal.toFixed(1) : '—'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
