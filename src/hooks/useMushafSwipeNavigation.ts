'use client';

import { useCallback, useRef, type TouchEvent } from 'react';

export type MushafSwipeDirection = 'next' | 'prev' | 'pull' | null;

export interface EvaluateMushafSwipeInput {
  dx: number;
  dy: number;
  isReciting: boolean;
}

/**
 * Pure RTL Mushaf swipe gesture evaluator:
 * - Strictly locked (returns null) when `isReciting` is true.
 * - Horizontal RTL: dx > 70 -> 'next' page, dx < -70 -> 'prev' page.
 * - Vertical overscroll pull: dy > 110 -> 'pull'.
 */
export function evaluateMushafSwipe({
  dx,
  dy,
  isReciting,
}: EvaluateMushafSwipeInput): MushafSwipeDirection {
  if (isReciting) return null;

  if (Math.abs(dx) > Math.abs(dy)) {
    if (dx > 70) return 'next';
    if (dx < -70) return 'prev';
    return null;
  }

  if (dy > 110) return 'pull';
  return null;
}

export interface UseMushafSwipeNavigationOptions {
  isReciting: boolean;
  onNextPage?: () => void;
  onPrevPage?: () => void;
  onVerticalOverscroll?: () => void;
}

export function useMushafSwipeNavigation({
  isReciting,
  onNextPage,
  onPrevPage,
  onVerticalOverscroll,
}: UseMushafSwipeNavigationOptions) {
  const startRef = useRef<{ x: number; y: number } | null>(null);

  const onTouchStart = useCallback(
    (e: TouchEvent<HTMLElement>) => {
      if (isReciting || e.touches.length !== 1) {
        startRef.current = null;
        return;
      }
      const t = e.touches[0];
      startRef.current = { x: t.clientX, y: t.clientY };
    },
    [isReciting]
  );

  const onTouchEnd = useCallback(
    (e: TouchEvent<HTMLElement>) => {
      if (isReciting || !startRef.current || e.changedTouches.length === 0) {
        startRef.current = null;
        return;
      }
      const t = e.changedTouches[0];
      const dx = t.clientX - startRef.current.x;
      const dy = t.clientY - startRef.current.y;
      startRef.current = null;

      const action = evaluateMushafSwipe({ dx, dy, isReciting });
      if (action === 'next') {
        onNextPage?.();
      } else if (action === 'prev') {
        onPrevPage?.();
      } else if (action === 'pull') {
        onVerticalOverscroll?.();
      }
    },
    [isReciting, onNextPage, onPrevPage, onVerticalOverscroll]
  );

  return { onTouchStart, onTouchEnd };
}
