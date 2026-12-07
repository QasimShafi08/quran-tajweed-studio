// ============================================================================
// lib/audio/mistakeAlert.ts — Multi-Sensory Mistake Alert (Border, Haptic, Tone)
// 550ms inset red border pulse, optional navigator.vibrate, optional 220Hz tone
// with 900ms cooldown. Never calls getUserMedia.
// ============================================================================

export const MISTAKE_ALERT_COOLDOWN_MS = 900;
export const MISTAKE_ALERT_PULSE_MS = 550;
export const MISTAKE_ALERT_PULSE_EVENT = 'itqan:mistake-alert-pulse';

export interface MistakeAlertOptions {
  enabled?: boolean;
  soundEnabled?: boolean;
  hapticEnabled?: boolean;
  nowMs?: number;
  onPulse?: (durationMs: number) => void;
}

export class MistakeAlertController {
  private lastTriggeredAtMs = -Infinity;
  private audioCtx: AudioContext | null = null;

  constructor(private readonly cooldownMs: number = MISTAKE_ALERT_COOLDOWN_MS) {}

  resetCooldown(): void {
    this.lastTriggeredAtMs = -Infinity;
  }

  trigger(options: MistakeAlertOptions = {}): boolean {
    const {
      enabled = true,
      soundEnabled = false,
      hapticEnabled = true,
      nowMs = Date.now(),
      onPulse,
    } = options;

    if (!enabled) return false;
    if (nowMs - this.lastTriggeredAtMs < this.cooldownMs) {
      return false;
    }
    this.lastTriggeredAtMs = nowMs;

    // 1. Visual 550ms pulse
    onPulse?.(MISTAKE_ALERT_PULSE_MS);
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      try {
        window.dispatchEvent(
          new CustomEvent(MISTAKE_ALERT_PULSE_EVENT, {
            detail: { durationMs: MISTAKE_ALERT_PULSE_MS },
          })
        );
      } catch {
        // ignore in restricted environments
      }
    }

    // 2. Optional haptic pulse
    if (
      hapticEnabled &&
      typeof navigator !== 'undefined' &&
      typeof navigator.vibrate === 'function'
    ) {
      try {
        navigator.vibrate([40, 30, 40]);
      } catch {
        // ignore
      }
    }

    // 3. Optional 220Hz exponential-envelope WebAudio sine tone
    if (soundEnabled && typeof window !== 'undefined') {
      this.playTone220Hz();
    }

    return true;
  }

  private playTone220Hz(): void {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      if (!this.audioCtx || this.audioCtx.state === 'closed') {
        this.audioCtx = new AudioCtx();
      }
      const ctx = this.audioCtx;
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, now);

      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.23);
    } catch {
      // ignore WebAudio errors on restricted devices
    }
  }

  dispose(): void {
    if (this.audioCtx && this.audioCtx.state !== 'closed') {
      void this.audioCtx.close().catch(() => {});
    }
    this.audioCtx = null;
  }
}
