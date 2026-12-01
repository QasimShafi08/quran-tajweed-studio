'use client';

import React, { useState, useRef } from 'react';

export interface PitchComparisonData {
  aligned_ref_semitones: (number | null)[];
  aligned_user_semitones: (number | null)[];
  mean_semitone_error: number;
  pacing_ratio: number;
  contourMatchPct?: number;
  detectedMaqamLabel?: string;
  source?: 'local-yin' | 'praat-dsp';
}

export interface PitchHoldZone {
  wordIndex: number;
  kind: 'madd' | 'ghunnah';
  beats: number;
  label: string;
}

export interface PlainEnglishTelemetrySummary {
  melodyShapePct: number | null;
  tajweedIntegrityPct: number | null;
  harakatTempoMsPerBeat: number | null;
  breathStaminaSec: number | null;
}

interface PitchContourChartProps {
  data: PitchComparisonData;
  reciterName: string;
  playbackProgressNorm?: number | null;
  ayahWords?: string[];
  holdZones?: PitchHoldZone[];
  flaggedWordIndices?: number[];
  selectedWordRange?: [number, number] | null;
  onSelectWordRange?: (startIdx: number, endIdx: number) => void;
  plainTelemetry?: PlainEnglishTelemetrySummary;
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

function buildToleranceRibbonPaths(
  values: (number | null)[],
  toleranceSemitones: number,
  width: number,
  height: number,
  padX: number,
  padY: number,
  minY: number,
  maxY: number
): string[] {
  const segs = toSegments(values, width, height, padX, padY, minY, maxY);
  const plotH = height - padY * 2;
  const rangeY = Math.max(1, maxY - minY);

  return segs
    .filter((pts) => pts.length >= 2)
    .map((pts) => {
      const upper = pts.map((p) => {
        const yUp = padY + plotH - ((p.val + toleranceSemitones - minY) / rangeY) * plotH;
        return `${p.x.toFixed(1)},${yUp.toFixed(1)}`;
      });
      const lower = [...pts].reverse().map((p) => {
        const yDn = padY + plotH - ((p.val - toleranceSemitones - minY) / rangeY) * plotH;
        return `${p.x.toFixed(1)},${yDn.toFixed(1)}`;
      });
      return `M${upper.join(' L')} L${lower.join(' L')} Z`;
    });
}

export function PitchContourChart({
  data,
  reciterName,
  playbackProgressNorm = null,
  ayahWords = [],
  holdZones = [],
  flaggedWordIndices = [],
  selectedWordRange = null,
  onSelectWordRange,
  plainTelemetry,
}: PitchContourChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const dragStartWordRef = useRef<number | null>(null);

  const width = 560;
  const height = 195;
  const padX = 36;
  const padY = 18;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const allNums = [...data.aligned_ref_semitones, ...data.aligned_user_semitones].filter(
    (v): v is number => v !== null && Number.isFinite(v)
  );
  const minY = allNums.length > 0 ? Math.floor(Math.min(...allNums) - 2) : -12;
  const maxY = allNums.length > 0 ? Math.ceil(Math.max(...allNums) + 2) : 12;
  const rangeY = Math.max(1, maxY - minY);

  const ribbonPaths = buildToleranceRibbonPaths(
    data.aligned_ref_semitones,
    1.5,
    width,
    height,
    padX,
    padY,
    minY,
    maxY
  );
  const refPath = buildSmoothBezierPath(
    toSegments(data.aligned_ref_semitones, width, height, padX, padY, minY, maxY)
  );
  const userPath = buildSmoothBezierPath(
    toSegments(data.aligned_user_semitones, width, height, padX, padY, minY, maxY)
  );

  const midY = (minY + maxY) / 2;
  const yTicks = [maxY, midY, minY];
  const n = Math.max(data.aligned_ref_semitones.length, data.aligned_user_semitones.length);
  const wordCount = ayahWords.length;
  const flaggedSet = new Set(flaggedWordIndices);

  function updateHoverFromClientX(clientX: number, rect: DOMRect) {
    if (n <= 0 || rect.width <= 0) return;
    const relX = ((clientX - rect.left) / rect.width) * width;
    const clamped = Math.max(padX, Math.min(width - padX, relX));
    const idx = Math.round(((clamped - padX) / plotW) * Math.max(1, n - 1));
    setHoverIdx(Math.max(0, Math.min(n - 1, idx)));
  }

  function handleMouseMove(e: React.MouseEvent<SVGSVGElement>) {
    updateHoverFromClientX(e.clientX, e.currentTarget.getBoundingClientRect());
  }

  function clientXToWordIdx(clientX: number, rect: DOMRect): number | null {
    if (wordCount === 0 || rect.width <= 0) return null;
    const rel = ((clientX - rect.left) / rect.width) * width;
    const norm = Math.max(0, Math.min(0.9999, (rel - padX) / plotW));
    return Math.min(wordCount - 1, Math.floor(norm * wordCount));
  }

  function handleSvgPointerDown(e: React.PointerEvent<SVGSVGElement>) {
    if (!onSelectWordRange || wordCount === 0) return;
    const wi = clientXToWordIdx(e.clientX, e.currentTarget.getBoundingClientRect());
    if (wi !== null) dragStartWordRef.current = wi;
  }

  function handleSvgPointerUp(e: React.PointerEvent<SVGSVGElement>) {
    if (!onSelectWordRange || dragStartWordRef.current === null || wordCount === 0) {
      dragStartWordRef.current = null;
      return;
    }
    const wi = clientXToWordIdx(e.clientX, e.currentTarget.getBoundingClientRect());
    const start = dragStartWordRef.current;
    dragStartWordRef.current = null;
    if (wi !== null) {
      onSelectWordRange(Math.min(start, wi), Math.max(start, wi));
    }
  }

  function handleTouchStart(e: React.TouchEvent<SVGSVGElement>) {
    const touch = e.touches[0];
    if (!touch) return;
    const rect = e.currentTarget.getBoundingClientRect();
    updateHoverFromClientX(touch.clientX, rect);
    if (onSelectWordRange && wordCount > 0) {
      const wi = clientXToWordIdx(touch.clientX, rect);
      if (wi !== null) dragStartWordRef.current = wi;
    }
  }

  function handleTouchMove(e: React.TouchEvent<SVGSVGElement>) {
    const touch = e.touches[0];
    if (!touch) return;
    updateHoverFromClientX(touch.clientX, e.currentTarget.getBoundingClientRect());
  }

  function handleTouchEnd(e: React.TouchEvent<SVGSVGElement>) {
    const touch = e.changedTouches[0];
    if (touch && onSelectWordRange && dragStartWordRef.current !== null && wordCount > 0) {
      const wi = clientXToWordIdx(touch.clientX, e.currentTarget.getBoundingClientRect());
      const start = dragStartWordRef.current;
      dragStartWordRef.current = null;
      if (wi !== null) {
        onSelectWordRange(Math.min(start, wi), Math.max(start, wi));
      }
      return;
    }
    dragStartWordRef.current = null;
  }

  const hoverX =
    hoverIdx !== null && n > 1 ? padX + (hoverIdx / (n - 1)) * plotW : padX + plotW / 2;
  const hoverRefVal = hoverIdx !== null ? data.aligned_ref_semitones[hoverIdx] ?? null : null;
  const hoverUserVal = hoverIdx !== null ? data.aligned_user_semitones[hoverIdx] ?? null : null;

  return (
    <div className="space-y-3" dir="ltr">
      {/* Top Plain-English Gauges (4-card summary when provided, or compact 2-card strip) */}
      {plainTelemetry ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] divide-y sm:divide-y-0 sm:divide-x divide-[#DCD6C8] dark:divide-[#2B2824]">
          <div className="p-3">
            <div className="font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
              Melody Shape
            </div>
            <div className="font-mono tabular-nums text-base font-semibold text-[#B57C24] mt-0.5">
              {plainTelemetry.melodyShapePct !== null ? `${plainTelemetry.melodyShapePct}%` : '—'}
            </div>
          </div>
          <div className="p-3">
            <div className="font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
              Tajweed Integrity
            </div>
            <div
              className={`font-mono tabular-nums text-base font-semibold mt-0.5 ${
                plainTelemetry.tajweedIntegrityPct !== null && plainTelemetry.tajweedIntegrityPct < 88
                  ? 'text-[#A8382B]'
                  : 'text-[#236B4E]'
              }`}
            >
              {plainTelemetry.tajweedIntegrityPct !== null
                ? `${plainTelemetry.tajweedIntegrityPct}%`
                : '—'}
            </div>
          </div>
          <div className="p-3">
            <div className="font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
              Harakat Tempo
            </div>
            <div className="font-mono tabular-nums text-sm font-semibold mt-1">
              {plainTelemetry.harakatTempoMsPerBeat !== null
                ? `${plainTelemetry.harakatTempoMsPerBeat} ms/beat`
                : '—'}
            </div>
          </div>
          <div className="p-3">
            <div className="font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
              Breath Stamina
            </div>
            <div className="font-mono tabular-nums text-sm font-semibold mt-1">
              {plainTelemetry.breathStaminaSec !== null
                ? `${plainTelemetry.breathStaminaSec.toFixed(1)} sec`
                : '—'}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] divide-x divide-[#DCD6C8] dark:divide-[#2B2824]">
          <div className="p-3">
            <div className="font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
              Melody Match
            </div>
            <div className="font-mono tabular-nums text-sm text-[#B57C24] mt-1">
              {data.contourMatchPct !== undefined
                ? `${data.contourMatchPct}%`
                : `${Math.max(0, Math.round(100 - data.mean_semitone_error * 18))}%`}
            </div>
          </div>
          <div className="p-3">
            <div className="font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
              Recitation Pace
            </div>
            <div className="font-mono tabular-nums text-xs text-[#236B4E] mt-1">
              {formatPacingLabel(data.pacing_ratio, reciterName)}
            </div>
          </div>
        </div>
      )}

      <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] p-3 space-y-2">
        {/* Top Word-Aligned Chronological X-Axis Strip (Recitation flows time L->R) */}
        {wordCount > 0 && (
          <div
            className="grid gap-1 px-[30px]"
            style={{ gridTemplateColumns: `repeat(${wordCount}, minmax(0, 1fr))` }}
          >
            {ayahWords.map((w, wi) => {
              const inRange =
                selectedWordRange && wi >= selectedWordRange[0] && wi <= selectedWordRange[1];
              const isFlagged = flaggedSet.has(wi);
              const holdHere = holdZones.find((hz) => hz.wordIndex === wi);
              return (
                <button
                  key={`${w}-${wi}`}
                  type="button"
                  onPointerDown={() => {
                    dragStartWordRef.current = wi;
                  }}
                  onPointerUp={() => {
                    if (!onSelectWordRange) return;
                    const start = dragStartWordRef.current ?? wi;
                    dragStartWordRef.current = null;
                    onSelectWordRange(Math.min(start, wi), Math.max(start, wi));
                  }}
                  title={
                    holdHere
                      ? `${holdHere.label} · Click or drag words to loop phrase`
                      : 'Click or drag across words to loop phrase'
                  }
                  className={`min-h-[44px] px-1 py-1.5 border rounded-[2px] text-center transition-colors cursor-pointer min-w-0 ${
                    isFlagged
                      ? 'border-[#A8382B] bg-[#A8382B]/10'
                      : inRange
                      ? 'border-[#236B4E] bg-[#236B4E]/10'
                      : 'border-transparent hover:border-[#DCD6C8] dark:hover:border-[#2B2824]'
                  }`}
                >
                  <span
                    dir="rtl"
                    lang="ar"
                    className={`block font-quran text-base sm:text-lg leading-snug truncate ${
                      isFlagged
                        ? 'text-[#A8382B]'
                        : inRange
                        ? 'text-[#236B4E]'
                        : 'text-[#181715] dark:text-[#EDE8DE]'
                    }`}
                  >
                    {w}
                  </span>
                  {holdHere && (
                    <span
                      className={`block font-mono text-[9px] uppercase tracking-tight ${
                        holdHere.kind === 'madd' ? 'text-[#B57C24]' : 'text-[#236B4E]'
                      }`}
                    >
                      {holdHere.kind === 'madd' ? `${holdHere.beats}B Madd` : `2B Ghunnah`}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto cursor-crosshair block select-none touch-none"
          role="img"
          aria-label="Master reciter and user pitch contour trace"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverIdx(null)}
          onPointerDown={handleSvgPointerDown}
          onPointerUp={handleSvgPointerUp}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          {/* Required Madd & Ghunnah Vertical Hold Duration Columns */}
          {wordCount > 0 &&
            holdZones.map((hz, i) => {
              const slotW = plotW / wordCount;
              const xStart = padX + hz.wordIndex * slotW;
              return (
                <rect
                  key={`hz-${hz.wordIndex}-${i}`}
                  x={xStart}
                  y={padY}
                  width={slotW}
                  height={plotH}
                  fill={hz.kind === 'madd' ? '#B57C24' : '#236B4E'}
                  fillOpacity="0.09"
                />
              );
            })}

          {/* Flagged Tajweed Rule Violation Columns */}
          {wordCount > 0 &&
            flaggedWordIndices.map((wi) => {
              const slotW = plotW / wordCount;
              const xStart = padX + wi * slotW;
              return (
                <rect
                  key={`flag-${wi}`}
                  x={xStart}
                  y={padY}
                  width={slotW}
                  height={plotH}
                  fill="#A8382B"
                  fillOpacity="0.1"
                />
              );
            })}

          {/* Selected Phrase Loop Bracket Background */}
          {wordCount > 0 && selectedWordRange && (
            <rect
              x={padX + (selectedWordRange[0] / wordCount) * plotW}
              y={padY}
              width={
                ((selectedWordRange[1] - selectedWordRange[0] + 1) / wordCount) * plotW
              }
              height={plotH}
              fill="none"
              stroke="#236B4E"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          )}

          {/* Y-Axis Gridlines */}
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

          {/* Qari ±1.5 Semitone Target Tolerance Ribbon */}
          {ribbonPaths.map((d, i) => (
            <path key={`rib-${i}`} d={d} fill="#B57C24" fillOpacity="0.14" stroke="none" />
          ))}

          {/* Qari Contour Line */}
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

          {/* Learner Contour Line */}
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

          {/* Playback Scrubber */}
          {playbackProgressNorm !== null &&
            Number.isFinite(playbackProgressNorm) &&
            playbackProgressNorm >= 0 &&
            playbackProgressNorm <= 1 && (
              <line
                x1={padX + playbackProgressNorm * plotW}
                y1={padY}
                x2={padX + playbackProgressNorm * plotW}
                y2={height - padY}
                stroke="#A8382B"
                strokeWidth="1.25"
                strokeDasharray="3 2"
              />
            )}

          {/* Hover Crosshair */}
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

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#DCD6C8] dark:border-[#2B2824] font-mono text-[10px] text-[#635E56] dark:text-[#968E82]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-[1.5px] bg-[#B57C24] inline-block" />
              {reciterName} (±1.5st band)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-[1.5px] bg-[#236B4E] inline-block" />
              Your Recitation
            </span>
            {holdZones.length > 0 && (
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 bg-[#B57C24]/25 border border-[#B57C24]/50 inline-block" />
                Madd / Ghunnah Holds
              </span>
            )}
            {data.detectedMaqamLabel && (
              <span className="px-1.5 py-0.5 border border-[#DCD6C8] dark:border-[#2B2824] text-[#181715] dark:text-[#EDE8DE]">
                Maqam: {data.detectedMaqamLabel}
              </span>
            )}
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
