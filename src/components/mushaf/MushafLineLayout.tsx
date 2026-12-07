'use client';

import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  buildTajweedClusters,
  computeDynamicMushafFontSize,
  toArabicIndicDigits,
} from '@/lib/mushaf/tajweedClusters';
import { cn } from '@/lib/utils';

export interface MadaniLineWord {
  id: string;
  text: string;
  surah: number;
  ayah: number;
  lineNumber: number;
  isLastWordInAyah?: boolean;
  isHighlighted?: boolean;
  hasError?: boolean;
  isMissed?: boolean;
  isHidden?: boolean;
  isMemorized?: boolean;
  isPlaying?: boolean;
  isCursor?: boolean;
  isStartAnchor?: boolean;
  isFlashing?: boolean;
  tajweedHint?: string;
}

const RULE_COLOR_CLASS: Record<string, string> = {
  g: 'text-[#236B4E] dark:text-[#4ADE80]',
  ghunnah: 'text-[#236B4E] dark:text-[#4ADE80]',
  q: 'text-[#0369A1] dark:text-[#38BDF8]',
  qalqalah: 'text-[#0369A1] dark:text-[#38BDF8]',
  m: 'text-[#B45309] dark:text-[#FBBF24]',
  madd: 'text-[#B45309] dark:text-[#FBBF24]',
  t: 'text-[#7C3AED] dark:text-[#C4B5FD]',
  tafkheem: 'text-[#7C3AED] dark:text-[#C4B5FD]',
};

function renderClusteredWord(text: string, showTajweed: boolean) {
  const clusters = buildTajweedClusters(text);
  if (!showTajweed || clusters.every((c) => c.rule === null)) {
    return clusters.map((c) => c.text).join('');
  }
  return clusters.map((c, idx) => (
    <span key={idx} className={c.rule ? RULE_COLOR_CLASS[c.rule] ?? '' : ''}>
      {c.text}
    </span>
  ));
}

export function MushafLineLayout({
  words,
  baseFontSizePx = 28,
  showTajweed = false,
  isReciting = false,
  cursorWordId,
  onWordClick,
  onAyahBadgeClick,
}: {
  words: MadaniLineWord[];
  baseFontSizePx?: number;
  showTajweed?: boolean;
  isReciting?: boolean;
  cursorWordId?: string | null;
  onWordClick?: (word: MadaniLineWord) => void;
  onAyahBadgeClick?: (surah: number, ayah: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<Array<HTMLDivElement | null>>([]);
  const innerRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const wordRefs = useRef<Map<string, HTMLSpanElement>>(new Map());
  const lastScrollAtRef = useRef<number>(0);

  const lines = useMemo(() => {
    const grouped = new Map<number, MadaniLineWord[]>();
    for (const w of words) {
      const ln = w.lineNumber >= 1 && w.lineNumber <= 15 ? w.lineNumber : 0;
      const arr = grouped.get(ln);
      if (arr) arr.push(w);
      else grouped.set(ln, [w]);
    }
    return Array.from(grouped.entries()).sort((a, b) => a[0] - b[0]);
  }, [words]);

  const fitAllLines = useCallback(() => {
    if (typeof window === 'undefined') return;
    lineRefs.current.forEach((lineEl, idx) => {
      const innerEl = innerRefs.current[idx];
      if (!lineEl || !innerEl) return;
      innerEl.style.fontSize = `${baseFontSizePx}px`;
      const renderedWidth = innerEl.getBoundingClientRect().width;
      const containerWidth = lineEl.clientWidth;
      if (renderedWidth > 0 && containerWidth > 0) {
        const nextSize = computeDynamicMushafFontSize(
          baseFontSizePx,
          renderedWidth,
          containerWidth
        );
        innerEl.style.fontSize = `${nextSize}px`;
      }
    });
  }, [baseFontSizePx]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    fitAllLines();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      ro = new ResizeObserver(() => {
        fitAllLines();
      });
      ro.observe(containerRef.current);
    }

    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => fitAllLines()).catch(() => {});
    }

    return () => {
      ro?.disconnect();
    };
  }, [fitAllLines, lines]);

  // Throttled auto-scroll for cursorWordId during active recitation
  useEffect(() => {
    if (!isReciting || !cursorWordId || typeof window === 'undefined') return;
    const now = Date.now();
    if (now - lastScrollAtRef.current < 1000) return;

    const el = wordRefs.current.get(cursorWordId);
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const viewH = window.innerHeight || 800;
    if (rect.top < 90 || rect.bottom > viewH - 120) {
      lastScrollAtRef.current = now;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [isReciting, cursorWordId]);

  // Fallback to flowing layout when line_number metadata is unavailable
  const hasMadaniLines = lines.some(([ln]) => ln >= 1 && ln <= 15);
  if (!hasMadaniLines) {
    return (
      <div dir="rtl" lang="ar" className="text-right leading-[2.4] font-quran">
        {words.map((w) => {
          const wordNode = (
            <span
              ref={(el) => {
                if (el) wordRefs.current.set(w.id, el);
                else wordRefs.current.delete(w.id);
              }}
              title={w.tajweedHint}
              onClick={() => onWordClick?.(w)}
              style={
                w.isCursor
                  ? { boxShadow: '0 2px 0 var(--accent-brass)' }
                  : undefined
              }
              className={cn(
                'inline-block px-1 mx-0.5 rounded-[4px] cursor-pointer transition-all',
                w.isHidden && 'blur-[6px] select-none',
                w.isStartAnchor && !w.isCursor && 'ring-1 ring-[var(--accent-brass)]',
                w.isFlashing && 'animate-pulse bg-[#A8382B]/25',
                w.hasError
                  ? 'border-b-2 border-[#D97706] bg-[#D97706]/10'
                  : w.isMissed
                    ? 'bg-[#A8382B]/15 text-[#A8382B] border-b border-[#A8382B]/50'
                    : w.isPlaying
                    ? 'bg-[#B57C24]/25 text-[var(--ink-primary)]'
                    : w.isHighlighted || w.isMemorized
                      ? 'bg-[#236B4E]/20 text-[#236B4E]'
                      : ''
              )}
            >
              {renderClusteredWord(w.text, showTajweed)}
            </span>
          );

          if (w.isLastWordInAyah) {
            return (
              <span key={w.id} className="inline-block whitespace-nowrap">
                {wordNode}
                <span
                  role="button"
                  tabIndex={0}
                  onClick={(e) => {
                    e.stopPropagation();
                    onAyahBadgeClick?.(w.surah, w.ayah);
                  }}
                  className="no inline-block font-arabic text-[0.7em] text-[var(--accent-brass)] mx-1 cursor-pointer hover:underline"
                >
                  ﴿{toArabicIndicDigits(w.ayah)}﴾
                </span>
              </span>
            );
          }

          return <React.Fragment key={w.id}>{wordNode}</React.Fragment>;
        })}
      </div>
    );
  }

  return (
    <div ref={containerRef} dir="rtl" lang="ar" className="space-y-1.5 select-text">
      {lines.map(([lineNum, lineWords], idx) => (
        <div
          key={lineNum}
          ref={(el) => {
            lineRefs.current[idx] = el;
          }}
          className="w-full overflow-hidden text-center"
        >
          <span
            ref={(el) => {
              innerRefs.current[idx] = el;
            }}
            style={{ fontSize: `${baseFontSizePx}px` }}
            className="inline-block whitespace-nowrap font-quran leading-[2.15]"
          >
            {lineWords.map((w) => {
              const wordNode = (
                <span
                  ref={(el) => {
                    if (el) wordRefs.current.set(w.id, el);
                    else wordRefs.current.delete(w.id);
                  }}
                  title={w.tajweedHint}
                  onClick={() => onWordClick?.(w)}
                  style={
                    w.isCursor
                      ? { boxShadow: '0 2px 0 var(--accent-brass)' }
                      : undefined
                  }
                  className={cn(
                    'inline-block px-0.5 mx-0.5 rounded-[3px] cursor-pointer transition-all',
                    w.isHidden && 'blur-[6px] select-none',
                    w.isStartAnchor && !w.isCursor && 'ring-1 ring-[var(--accent-brass)]',
                    w.isFlashing && 'animate-pulse bg-[#A8382B]/25',
                    w.hasError
                      ? 'border-b-2 border-[#D97706] bg-[#D97706]/10'
                      : w.isMissed
                        ? 'bg-[#A8382B]/15 text-[#A8382B] border-b border-[#A8382B]/50'
                        : w.isPlaying
                        ? 'bg-[#B57C24]/25 text-[var(--ink-primary)]'
                        : w.isHighlighted || w.isMemorized
                          ? 'bg-[#236B4E]/20 text-[#236B4E]'
                          : ''
                  )}
                >
                  {renderClusteredWord(w.text, showTajweed)}
                </span>
              );

              if (w.isLastWordInAyah) {
                return (
                  <span key={w.id} className="inline-block whitespace-nowrap">
                    {wordNode}
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(e) => {
                        e.stopPropagation();
                        onAyahBadgeClick?.(w.surah, w.ayah);
                      }}
                      className="no inline-block font-arabic text-[0.7em] text-[var(--accent-brass)] mx-1 cursor-pointer hover:underline"
                    >
                      ﴿{toArabicIndicDigits(w.ayah)}﴾
                    </span>
                  </span>
                );
              }

              return <React.Fragment key={w.id}>{wordNode}</React.Fragment>;
            })}
          </span>
        </div>
      ))}
    </div>
  );
}
