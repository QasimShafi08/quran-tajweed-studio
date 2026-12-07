'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  MISTAKE_ALERT_PULSE_EVENT,
  MISTAKE_ALERT_PULSE_MS,
} from '../../lib/audio/mistakeAlert';

export interface MistakeAlertOverlayProps {
  /** Optional external pulse counter; incrementing triggers a 550ms border pulse */
  pulseSignal?: number;
}

export function MistakeAlertOverlay({ pulseSignal = 0 }: MistakeAlertOverlayProps) {
  const [visible, setVisible] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerPulse = (durationMs = MISTAKE_ALERT_PULSE_MS) => {
    setVisible(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setVisible(false);
      timerRef.current = null;
    }, durationMs);
  };

  useEffect(() => {
    if (pulseSignal > 0) {
      triggerPulse(MISTAKE_ALERT_PULSE_MS);
    }
  }, [pulseSignal]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<{ durationMs?: number }>).detail;
      triggerPulse(detail?.durationMs ?? MISTAKE_ALERT_PULSE_MS);
    };
    window.addEventListener(MISTAKE_ALERT_PULSE_EVENT, handler);
    return () => {
      window.removeEventListener(MISTAKE_ALERT_PULSE_EVENT, handler);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      data-testid="mistake-alert-overlay"
      className="fixed inset-0 pointer-events-none z-50 transition-opacity duration-150"
      style={{
        boxShadow:
          'inset 0 0 0 4px rgba(220, 38, 38, 0.8), inset 0 0 36px rgba(220, 38, 38, 0.28)',
      }}
    />
  );
}
