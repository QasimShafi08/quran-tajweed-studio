// ============================================================================
// lib/audio/recitationRecorder.ts — Cloned-Stream Self-Playback Recorder
// Clones audio track from the single shared MediaStream (never calls getUserMedia),
// negotiates MIME type, and stops cloned tracks cleanly on stop.
// ============================================================================

const CANDIDATE_MIME_TYPES = ['audio/webm;codecs=opus', 'audio/mp4'] as const;

export function isMediaRecorderSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    typeof MediaStream !== 'undefined'
  );
}

export function negotiateRecorderMimeType(
  isTypeSupported?: (mime: string) => boolean
): string {
  const checker =
    isTypeSupported ??
    (typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function'
      ? (m: string) => MediaRecorder.isTypeSupported(m)
      : null);

  if (!checker) return '';
  for (const mime of CANDIDATE_MIME_TYPES) {
    try {
      if (checker(mime)) return mime;
    } catch {
      // ignore unsupported check
    }
  }
  return '';
}

export class RecitationSelfRecorder {
  private recorder: MediaRecorder | null = null;
  private clonedTracks: MediaStreamTrack[] = [];
  private chunks: Blob[] = [];
  private negotiatedMime = '';

  static isSupported(): boolean {
    return isMediaRecorderSupported();
  }

  isRecording(): boolean {
    return this.recorder !== null && this.recorder.state === 'recording';
  }

  start(stream: MediaStream | null | undefined): boolean {
    this.stopClonedTracks();
    this.chunks = [];
    this.recorder = null;

    if (!isMediaRecorderSupported() || !stream) return false;
    const audioTracks = typeof stream.getAudioTracks === 'function' ? stream.getAudioTracks() : [];
    if (audioTracks.length === 0) return false;

    try {
      const cloned = audioTracks[0].clone();
      this.clonedTracks = [cloned];
      const clonedStream = new MediaStream([cloned]);
      this.negotiatedMime = negotiateRecorderMimeType();

      const rec = this.negotiatedMime
        ? new MediaRecorder(clonedStream, { mimeType: this.negotiatedMime })
        : new MediaRecorder(clonedStream);

      rec.ondataavailable = (ev: BlobEvent) => {
        if (ev.data && ev.data.size > 0) {
          this.chunks.push(ev.data);
        }
      };

      this.recorder = rec;
      rec.start(250);
      return true;
    } catch {
      this.stopClonedTracks();
      this.recorder = null;
      return false;
    }
  }

  async stop(): Promise<Blob | null> {
    const rec = this.recorder;
    this.recorder = null;

    if (!rec) {
      this.stopClonedTracks();
      return null;
    }

    if (rec.state === 'inactive') {
      this.stopClonedTracks();
      if (this.chunks.length === 0) return null;
      return new Blob(this.chunks, {
        type: rec.mimeType || this.negotiatedMime || 'audio/webm',
      });
    }

    return new Promise<Blob | null>((resolve) => {
      const finalize = () => {
        this.stopClonedTracks();
        if (this.chunks.length === 0) {
          resolve(null);
          return;
        }
        const blob = new Blob(this.chunks, {
          type: rec.mimeType || this.negotiatedMime || 'audio/webm',
        });
        this.chunks = [];
        resolve(blob);
      };

      rec.onstop = finalize;
      rec.onerror = finalize;
      try {
        rec.stop();
      } catch {
        finalize();
      }
    });
  }

  dispose(): void {
    if (this.recorder && this.recorder.state !== 'inactive') {
      try {
        this.recorder.stop();
      } catch {
        // ignore
      }
    }
    this.recorder = null;
    this.chunks = [];
    this.stopClonedTracks();
  }

  private stopClonedTracks(): void {
    for (const track of this.clonedTracks) {
      try {
        track.stop();
      } catch {
        // ignore
      }
    }
    this.clonedTracks = [];
  }
}
