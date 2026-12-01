let sharedUnlockCtx: AudioContext | null = null;

/**
 * Unlocks/resumes Web Audio inside user tap gestures for iOS Safari & WKWebView.
 */
export async function unlockWebAudio(): Promise<number | null> {
  if (typeof window === 'undefined') return null;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedUnlockCtx || sharedUnlockCtx.state === 'closed') {
      sharedUnlockCtx = new AudioCtx();
    }
    if (sharedUnlockCtx.state === 'suspended') {
      await sharedUnlockCtx.resume();
    }
    return sharedUnlockCtx.sampleRate ?? null;
  } catch {
    return null;
  }
}

export function getDetectedAudioSampleRate(): number | null {
  if (typeof window === 'undefined') return null;
  if (sharedUnlockCtx && sharedUnlockCtx.state !== 'closed') {
    return sharedUnlockCtx.sampleRate;
  }
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    const tmp = new AudioCtx();
    const sr = tmp.sampleRate;
    tmp.close().catch(() => {});
    return sr;
  } catch {
    return null;
  }
}

/**
 * Maps browser/iOS media permission errors into clear actionable recovery steps.
 */
export function formatMicErrorMessage(err: unknown): string {
  const anyErr = err as { name?: string; message?: string; fix?: string };
  const name = anyErr?.name ?? '';
  const msg = anyErr?.message ?? '';

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || /denied|permission/i.test(msg)) {
    const isIOS =
      typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent);
    if (isIOS) {
      return "Microphone blocked in Safari — tap 'aA' (or the site icon) in the address bar → Website Settings → Microphone → Allow, then reload.";
    }
    return 'Microphone permission blocked — click the lock/site-settings icon beside the URL bar, set Microphone to Allow, and retry.';
  }

  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No microphone input device detected. Connect a microphone or headset and verify system input settings.';
  }

  if (name === 'OverconstrainedError' || name === 'ConstraintNotSatisfiedError') {
    return 'Browser microphone constraints could not be matched by this audio device. Switch your default audio input or disconnect external Bluetooth hands-free devices.';
  }

  if (anyErr?.fix) {
    return `${msg} (${anyErr.fix})`;
  }
  return msg || 'Could not initialize microphone or acoustic engine.';
}
