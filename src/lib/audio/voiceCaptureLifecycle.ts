export interface CaptureResourceBag {
  vocalChain: { disconnect: () => void } | null;
  processor: { disconnect: () => void; onaudioprocess: unknown } | null;
  audioWorker: { dispose: () => void } | null;
  audioContext: { state?: string; close: () => Promise<void> } | null;
  mediaStream: { active?: boolean; getTracks: () => Array<{ stop: () => void }> } | null;
}

export function teardownCaptureResources(bag: CaptureResourceBag): void {
  if (bag.vocalChain) {
    try {
      bag.vocalChain.disconnect();
    } catch {
      // ignore disconnect error
    }
    bag.vocalChain = null;
  }

  if (bag.processor) {
    try {
      bag.processor.onaudioprocess = null;
      bag.processor.disconnect();
    } catch {
      // ignore disconnect error
    }
    bag.processor = null;
  }

  if (bag.audioWorker) {
    try {
      bag.audioWorker.dispose();
    } catch {
      // ignore worker dispose error
    }
    bag.audioWorker = null;
  }

  if (bag.audioContext && bag.audioContext.state !== 'closed') {
    bag.audioContext.close().catch(() => {});
  }
  bag.audioContext = null;

  if (bag.mediaStream) {
    try {
      bag.mediaStream.getTracks().forEach((t) => t.stop());
    } catch {
      // ignore track stop error
    }
    bag.mediaStream = null;
  }
}

export async function acquireOrReuseMicStream<
  TStream extends { active: boolean },
  TCtx extends { state: string; resume: () => Promise<void> },
>(
  currentStream: TStream | null,
  currentCtx: TCtx | null,
  acquireFn: () => Promise<TStream>
): Promise<{ stream: TStream; reused: boolean }> {
  if (currentStream && currentStream.active) {
    if (currentCtx && currentCtx.state === 'suspended') {
      await currentCtx.resume().catch(() => {});
    }
    return { stream: currentStream, reused: true };
  }
  const stream = await acquireFn();
  return { stream, reused: false };
}
