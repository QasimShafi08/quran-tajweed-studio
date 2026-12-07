// ============================================================================
// lib/audio/recitationRecorder.ts — Cloned-Stream Self-Playback Recorder
// Clones audio track from the single shared MediaStream (never calls getUserMedia),
// negotiates MIME type, records word timing spans, and stops cloned tracks cleanly.
// ============================================================================

const CANDIDATE_MIME_TYPES = ['audio/webm;codecs=opus', 'audio/mp4'] as const;

export interface RecordedWordSpan {
  wordKey: string;
  startMs: number;
  endMs: number;
  status: 'ok' | 'near' | 'bad';
}

export interface RecitationSelfRecordingResult {
  blob: Blob;
  url: string;
  durationMs: number;
  wordTimeline: RecordedWordSpan[];
}

export function findActiveTimelineWordKey(
  timeline: readonly RecordedWordSpan[],
  replayTimeMs: number | null | undefined
): string | null {
  if (
    replayTimeMs === null ||
    replayTimeMs === undefined ||
    !Number.isFinite(replayTimeMs) ||
    replayTimeMs < 0 ||
    timeline.length === 0
  ) {
    return null;
  }
  for (let i = timeline.length - 1; i >= 0; i -= 1) {
    const span = timeline[i];
    if (replayTimeMs >= span.startMs && replayTimeMs <= span.endMs) {
      return span.wordKey;
    }
  }
  return null;
}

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
  private startedAtMs = 0;
  private wordTimeline: RecordedWordSpan[] = [];

  static isSupported(): boolean {
    return isMediaRecorderSupported();
  }

  isRecording(): boolean {
    return this.recorder !== null && this.recorder.state === 'recording';
  }

  recordWordSpan(
    wordKey: string,
    status: 'ok' | 'near' | 'bad' = 'ok',
    nowMs = Date.now()
  ): void {
    if (!wordKey || this.startedAtMs <= 0) return;
    const relMs = Math.max(0, Math.round(nowMs - this.startedAtMs));
    const prev = this.wordTimeline[this.wordTimeline.length - 1];

    if (prev && prev.wordKey === wordKey) {
      prev.status = status;
      prev.endMs = Math.max(prev.endMs, relMs + 250);
      return;
    }

    if (prev) {
      prev.endMs = Math.max(prev.startMs + 80, relMs);
    }

    this.wordTimeline.push({
      wordKey,
      startMs: relMs,
      endMs: relMs + 350,
      status,
    });
  }

  getWordTimeline(): RecordedWordSpan[] {
    return this.wordTimeline.map((s) => ({ ...s }));
  }

  start(stream: MediaStream | null | undefined): boolean {
    this.stopClonedTracks();
    this.chunks = [];
    this.wordTimeline = [];
    this.startedAtMs = 0;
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

      this.startedAtMs = Date.now();
      this.recorder = rec;
      rec.start(250);
      return true;
    } catch {
      this.stopClonedTracks();
      this.recorder = null;
      this.startedAtMs = 0;
      return false;
    }
  }

  private buildResult(blob: Blob): RecitationSelfRecordingResult {
    const durationMs = this.startedAtMs > 0 ? Math.max(0, Date.now() - this.startedAtMs) : 0;
    const timeline = this.wordTimeline.map((s) => ({ ...s }));
    if (timeline.length > 0 && durationMs > 0) {
      const last = timeline[timeline.length - 1];
      last.endMs = Math.max(last.startMs + 80, Math.min(durationMs, last.endMs));
    }
    const url =
      typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
        ? URL.createObjectURL(blob)
        : '';
    return {
      blob,
      url,
      durationMs,
      wordTimeline: timeline,
    };
  }

  async stop(): Promise<RecitationSelfRecordingResult | null> {
    const rec = this.recorder;
    this.recorder = null;

    if (!rec) {
      this.stopClonedTracks();
      return null;
    }

    if (rec.state === 'inactive') {
      this.stopClonedTracks();
      if (this.chunks.length === 0) return null;
      const blob = new Blob(this.chunks, {
        type: rec.mimeType || this.negotiatedMime || 'audio/webm',
      });
      this.chunks = [];
      return this.buildResult(blob);
    }

    return new Promise<RecitationSelfRecordingResult | null>((resolve) => {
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
        resolve(this.buildResult(blob));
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
    this.wordTimeline = [];
    this.startedAtMs = 0;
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
