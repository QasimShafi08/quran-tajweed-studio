// ============================================================================
// lib/audio/khutbahLiveEngine.ts — Live Khutbah 3.5s Voiced Chunk Pipeline,
// Quran Verse Auto-Citation (quranIndex.ts), & Session Markdown Persistence
// ============================================================================

import { normalizeArabicSkeleton } from '../asr/reshape';
import {
  findAnywhereInQuran,
  getLoadedQuranIndex,
  type FlattenedQuranIndex,
} from '../quran/quranIndex';
import { fetchAyahTafsirAndTranslation } from '../api/tafsirService';
import {
  createVocalFocusChain,
  getFocusedVocalStream,
  type VocalFocusChain,
} from './micStreamManager';
import { downsampleMonoPCM } from './pitchEngine';
import { unlockAudioSync, unlockWebAudio } from './iosUnlock';
import { getEngineSettingsSnapshot } from '../stores/engineSettingsStore';
import { SERVER_API_BASE } from '../api/serverComputeClient';

export const KHUTBAH_SESSIONS_STORAGE_KEY = 'qts_khutbah_sessions';
export const KHUTBAH_CHUNK_SAMPLES_16K = 56000; // 3.5 seconds @ 16kHz

export type KhutbahTargetLang = 'en' | 'ur' | 'fr' | 'es' | 'tr' | 'id';

export interface KhutbahSegment {
  id: string;
  atMs: number;
  arabicText: string;
  translatedText: string;
  isQuranQuote: boolean;
  citation?: {
    surah: number;
    ayah: number;
    page: number;
  };
  quranTranslation?: string;
}

export interface KhutbahSession {
  id: string;
  date: string;
  title: string;
  targetLang: KhutbahTargetLang;
  segments: KhutbahSegment[];
}

export function computeChunkRms(pcm: Float32Array): number {
  if (pcm.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < pcm.length; i += 1) {
    const s = pcm[i];
    sumSq += s * s;
  }
  return Math.sqrt(sumSq / pcm.length);
}

/**
 * Returns true if the audio chunk falls below the adaptive RMS silence floor.
 */
export function isKhutbahChunkSilent(
  pcm: Float32Array,
  adaptiveNoiseFloor = 0.003
): boolean {
  const rms = computeChunkRms(pcm);
  return rms <= Math.max(0.005, adaptiveNoiseFloor * 2.2);
}

/**
 * Checks if >= 3 consecutive words in a transcribed Arabic segment match a
 * Quranic ayah via findAnywhereInQuran().
 */
export function interceptQuranQuotation(
  arabicText: string,
  index: FlattenedQuranIndex | null = getLoadedQuranIndex()
): {
  isQuranQuote: boolean;
  citation?: { surah: number; ayah: number; page: number };
  score: number;
} {
  const tokens = normalizeArabicSkeleton(arabicText);
  if (!index || tokens.length < 3) {
    return { isQuranQuote: false, score: 0 };
  }

  for (let i = 0; i <= tokens.length - 3; i += 1) {
    const window = tokens.slice(i, i + 4);
    const match = findAnywhereInQuran(window, 0.78, index);
    if (match) {
      return {
        isQuranQuote: true,
        citation: {
          surah: match.ref.surah,
          ayah: match.ref.ayah,
          page: match.ref.page,
        },
        score: match.score,
      };
    }
  }

  return { isQuranQuote: false, score: 0 };
}

export function buildKhutbahSegment(params: {
  arabicText: string;
  translatedText: string;
  quranIndex?: FlattenedQuranIndex | null;
  quranTranslation?: string;
  atMs?: number;
}): KhutbahSegment {
  const quote = interceptQuranQuotation(params.arabicText, params.quranIndex);
  return {
    id: `seg-${params.atMs ?? Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    atMs: params.atMs ?? Date.now(),
    arabicText: params.arabicText,
    translatedText: params.translatedText,
    isQuranQuote: quote.isQuranQuote,
    ...(quote.citation ? { citation: quote.citation } : {}),
    ...(params.quranTranslation ? { quranTranslation: params.quranTranslation } : {}),
  };
}

export function loadKhutbahSessions(): KhutbahSession[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(KHUTBAH_SESSIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as KhutbahSession[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveKhutbahSession(session: KhutbahSession): KhutbahSession[] {
  const existing = loadKhutbahSessions().filter((s) => s.id !== session.id);
  const next = [session, ...existing].slice(0, 30);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(KHUTBAH_SESSIONS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function formatKhutbahMarkdown(session: KhutbahSession): string {
  const lines: string[] = [
    `# ${session.title}`,
    `- Date: ${session.date}`,
    `- Language: ${session.targetLang.toUpperCase()}`,
    '',
  ];

  for (const seg of session.segments) {
    if (seg.isQuranQuote && seg.citation) {
      lines.push(`> **[Quran ${seg.citation.surah}:${seg.citation.ayah}]** ${seg.arabicText}`);
      if (seg.quranTranslation) {
        lines.push(`> *${seg.quranTranslation}*`);
      } else if (seg.translatedText) {
        lines.push(`> *${seg.translatedText}*`);
      }
    } else {
      lines.push(`- **AR:** ${seg.arabicText}`);
      if (seg.translatedText) {
        lines.push(`  **${session.targetLang.toUpperCase()}:** ${seg.translatedText}`);
      }
    }
    lines.push('');
  }

  return lines.join('\n').trim();
}

function encodeInt16Base64(float32: Float32Array): string {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i += 1) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return typeof btoa === 'function' ? btoa(bin) : '';
}

export type KhutbahEngineMode = 'server' | 'web_speech' | 'hybrid' | 'none';

export interface KhutbahLiveStatus {
  state: 'idle' | 'starting' | 'listening' | 'fallback_browser' | 'error' | 'stopped';
  engine: KhutbahEngineMode;
  message: string;
}

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives?: number;
  onresult: ((event: SpeechRecognitionResultEventLike) => void) | null;
  onerror: ((event: { error?: string; message?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

export interface SpeechRecognitionResultEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      0?: { transcript?: string };
    };
  };
}

export type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export function getSpeechRecognitionConstructor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function resolveKhutbahEndpoint(
  serverBaseUrl?: string,
  computeLocationMode: 'browser_only' | 'server_connected' = getEngineSettingsSnapshot()
    .computeLocationMode
): string | null {
  if (computeLocationMode === 'browser_only') {
    return null;
  }
  const explicitBase =
    serverBaseUrl ??
    (typeof process !== 'undefined' ? process.env.NEXT_PUBLIC_COMPUTE_SERVER_URL : undefined) ??
    SERVER_API_BASE ??
    '';
  const normalized = explicitBase.trim().replace(/\/$/, '');
  return normalized ? `${normalized}/v1/khutbah/transcribe-chunk` : '/v1/khutbah/transcribe-chunk';
}

function formatMicErrorMessage(err: unknown): string {
  const name = err instanceof Error ? err.name : '';
  const msg = err instanceof Error ? err.message : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || /denied|permission/i.test(msg)) {
    return 'Microphone permission denied. Please allow microphone access in your browser and try again.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No microphone was detected on this device.';
  }
  return msg || 'Unable to start Khutbah microphone.';
}

export class KhutbahLiveController {
  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private chain: VocalFocusChain | null = null;
  private proc: ScriptProcessorNode | null = null;
  private recognition: SpeechRecognitionLike | null = null;
  private restartTimer: ReturnType<typeof setTimeout> | null = null;
  private pcmBuffer: number[] = [];
  private noiseFloor = 0.003;
  private active = false;
  private serverFailed = false;
  private lastServerSegmentAtMs = 0;
  private consecutiveSpeechRestarts = 0;

  async start(params: {
    targetLang: KhutbahTargetLang;
    serverBaseUrl?: string;
    speechLang?: string;
    onSegment: (seg: KhutbahSegment) => void;
    onInterimText?: (text: string) => void;
    onStatus?: (status: KhutbahLiveStatus) => void;
    onError?: (msg: string) => void;
  }): Promise<boolean> {
    this.stop();
    if (typeof window === 'undefined') return false;

    params.onStatus?.({
      state: 'starting',
      engine: 'none',
      message: 'Starting microphone & transcription...',
    });

    unlockAudioSync();
    this.active = true;
    this.serverFailed = false;
    this.lastServerSegmentAtMs = 0;
    this.consecutiveSpeechRestarts = 0;

    const endpoint = resolveKhutbahEndpoint(params.serverBaseUrl);
    const SpeechCtor = getSpeechRecognitionConstructor();
    const canUseServer = Boolean(endpoint && typeof fetch !== 'undefined');
    const canUseSpeech = Boolean(SpeechCtor);

    if (!canUseServer && !canUseSpeech) {
      const msg =
        'Live speech transcription is not supported in this browser while On-Device mode is selected. Switch to Server Boost or use Chrome/Safari/Edge.';
      this.active = false;
      params.onStatus?.({ state: 'error', engine: 'none', message: msg });
      params.onError?.(msg);
      return false;
    }

    let audioPipelineReady = false;
    try {
      await unlockWebAudio();
      const stream = await getFocusedVocalStream();
      this.stream = stream;

      if (canUseServer && endpoint) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          if (ctx.state === 'suspended') await ctx.resume().catch(() => {});

          const chain = createVocalFocusChain(ctx, stream);
          const proc = ctx.createScriptProcessor(2048, 1, 1);

          this.ctx = ctx;
          this.chain = chain;
          this.proc = proc;
          this.pcmBuffer = [];

          proc.onaudioprocess = (ev) => {
            if (!this.active) return;
            const input = ev.inputBuffer.getChannelData(0);
            const pcm16k = downsampleMonoPCM(input, ctx.sampleRate, 16000);
            for (let i = 0; i < pcm16k.length; i += 1) {
              this.pcmBuffer.push(pcm16k[i]);
            }

            if (this.pcmBuffer.length >= KHUTBAH_CHUNK_SAMPLES_16K) {
              const slice = new Float32Array(this.pcmBuffer.splice(0, KHUTBAH_CHUNK_SAMPLES_16K));
              const rms = computeChunkRms(slice);
              this.noiseFloor = Math.min(0.02, this.noiseFloor * 0.85 + rms * 0.15);

              if (isKhutbahChunkSilent(slice, this.noiseFloor)) {
                return;
              }

              void this.sendSlice(
                slice,
                params.targetLang,
                endpoint,
                params.onSegment,
                params.onStatus,
                params.onError,
                canUseSpeech
              );
            }
          };

          chain.outputNode.connect(proc);
          proc.connect(ctx.destination);
          audioPipelineReady = true;
        }
      }
    } catch (err) {
      const msg = formatMicErrorMessage(err);
      this.stop();
      params.onStatus?.({ state: 'error', engine: 'none', message: msg });
      params.onError?.(msg);
      return false;
    }

    let speechReady = false;
    if (SpeechCtor) {
      speechReady = this.startWebSpeech({
        SpeechCtor,
        speechLang: params.speechLang ?? 'ar-SA',
        targetLang: params.targetLang,
        hasServerFallback: audioPipelineReady,
        onSegment: params.onSegment,
        onInterimText: params.onInterimText,
        onStatus: params.onStatus,
        onError: params.onError,
      });
    }

    if (!audioPipelineReady && !speechReady) {
      const msg =
        'Unable to initialize either server audio capture or browser speech recognition.';
      this.stop();
      params.onStatus?.({ state: 'error', engine: 'none', message: msg });
      params.onError?.(msg);
      return false;
    }

    const engine: KhutbahEngineMode =
      audioPipelineReady && speechReady
        ? 'hybrid'
        : audioPipelineReady
          ? 'server'
          : 'web_speech';
    params.onStatus?.({
      state: 'listening',
      engine,
      message:
        engine === 'hybrid'
          ? 'Listening (Server Whisper + Browser Speech)'
          : engine === 'server'
            ? 'Listening (Server Whisper)'
            : 'Listening (Browser Arabic Speech)',
    });
    return true;
  }

  private startWebSpeech(params: {
    SpeechCtor: SpeechRecognitionCtor;
    speechLang: string;
    targetLang: KhutbahTargetLang;
    hasServerFallback: boolean;
    onSegment: (seg: KhutbahSegment) => void;
    onInterimText?: (text: string) => void;
    onStatus?: (status: KhutbahLiveStatus) => void;
    onError?: (msg: string) => void;
  }): boolean {
    try {
      const recognition = new params.SpeechCtor();
      recognition.lang = params.speechLang;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event) => {
        if (!this.active) return;
        this.consecutiveSpeechRestarts = 0;

        let interim = '';
        const finals: string[] = [];
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result?.[0]?.transcript?.trim() ?? '';
          if (!text) continue;
          if (result.isFinal) {
            finals.push(text);
          } else {
            interim = interim ? `${interim} ${text}` : text;
          }
        }

        params.onInterimText?.(interim);

        for (const finalText of finals) {
          // If server Whisper just emitted a segment within the last 4s, skip duplicate Web Speech final
          if (
            params.hasServerFallback &&
            !this.serverFailed &&
            Date.now() - this.lastServerSegmentAtMs < 4000
          ) {
            continue;
          }
          void this.emitTextSegment(finalText, params.targetLang, params.onSegment);
        }
      };

      recognition.onerror = (event) => {
        if (!this.active) return;
        const code = event?.error ?? '';
        if (code === 'no-speech' || code === 'aborted') {
          return;
        }
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          const msg =
            'Microphone or speech recognition permission was denied. Please allow access and retry.';
          this.stop();
          params.onStatus?.({ state: 'error', engine: 'none', message: msg });
          params.onError?.(msg);
          return;
        }
        if (code === 'audio-capture') {
          const msg = 'No microphone audio was captured. Check your input device.';
          this.stop();
          params.onStatus?.({ state: 'error', engine: 'none', message: msg });
          params.onError?.(msg);
          return;
        }
        if (!params.hasServerFallback || this.serverFailed) {
          const msg = `Browser speech recognition error (${code || 'unknown'}).`;
          params.onStatus?.({ state: 'error', engine: 'web_speech', message: msg });
          params.onError?.(msg);
        }
      };

      recognition.onend = () => {
        if (!this.active) return;
        if (this.consecutiveSpeechRestarts >= 12) {
          if (!params.hasServerFallback || this.serverFailed) {
            const msg = 'Browser speech recognition stopped unexpectedly. Tap Start to resume.';
            params.onStatus?.({ state: 'error', engine: 'web_speech', message: msg });
            params.onError?.(msg);
          }
          return;
        }
        this.consecutiveSpeechRestarts += 1;
        this.restartTimer = setTimeout(() => {
          if (!this.active || !this.recognition) return;
          try {
            this.recognition.start();
          } catch {
            // ignore InvalidStateError if already started
          }
        }, 250);
      };

      this.recognition = recognition;
      recognition.start();
      return true;
    } catch {
      return false;
    }
  }

  private async emitTextSegment(
    arabicText: string,
    targetLang: KhutbahTargetLang,
    onSegment: (seg: KhutbahSegment) => void,
    translatedText = ''
  ): Promise<void> {
    const quote = interceptQuranQuotation(arabicText);
    let quranTranslation: string | undefined;
    if (quote.isQuranQuote && quote.citation) {
      const study = await fetchAyahTafsirAndTranslation(
        quote.citation.surah,
        quote.citation.ayah
      ).catch(() => null);
      quranTranslation = study?.translationText;
    }
    const fallbackNote =
      translatedText ||
      (quote.isQuranQuote
        ? ''
        : `[${targetLang.toUpperCase()}] Live Arabic transcript (browser speech)`);

    onSegment(
      buildKhutbahSegment({
        arabicText,
        translatedText: fallbackNote,
        quranTranslation,
      })
    );
  }

  private async sendSlice(
    slice: Float32Array,
    targetLang: KhutbahTargetLang,
    endpoint: string,
    onSegment: (seg: KhutbahSegment) => void,
    onStatus?: (status: KhutbahLiveStatus) => void,
    onError?: (msg: string) => void,
    hasWebSpeechFallback = false
  ): Promise<void> {
    if (typeof fetch === 'undefined') return;
    try {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), 4500) : null;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        ...(controller ? { signal: controller.signal } : {}),
        body: JSON.stringify({
          audioBase64: encodeInt16Base64(slice),
          sampleRate: 16000,
          target_lang: targetLang,
        }),
      });
      if (timer) clearTimeout(timer);

      if (!res.ok) {
        if (!this.serverFailed) {
          this.serverFailed = true;
          if (hasWebSpeechFallback) {
            onStatus?.({
              state: 'fallback_browser',
              engine: 'web_speech',
              message: 'Server ASR unavailable — using Browser Arabic Speech.',
            });
          } else {
            const msg = `Server transcription returned HTTP ${res.status}.`;
            onStatus?.({ state: 'error', engine: 'server', message: msg });
            onError?.(msg);
          }
        }
        return;
      }

      const json = (await res.json()) as {
        skippedSilent?: boolean;
        fallbackUsed?: boolean;
        arabicText?: string;
        translatedText?: string;
      };

      if (json.fallbackUsed && !json.arabicText && !this.serverFailed) {
        this.serverFailed = true;
        if (hasWebSpeechFallback) {
          onStatus?.({
            state: 'fallback_browser',
            engine: 'web_speech',
            message: 'Server Whisper model unloaded — using Browser Arabic Speech.',
          });
        }
        return;
      }

      if (json.skippedSilent || !json.arabicText) return;

      this.serverFailed = false;
      this.lastServerSegmentAtMs = Date.now();
      await this.emitTextSegment(
        json.arabicText,
        targetLang,
        onSegment,
        json.translatedText ?? ''
      );
    } catch {
      if (!this.serverFailed) {
        this.serverFailed = true;
        if (hasWebSpeechFallback) {
          onStatus?.({
            state: 'fallback_browser',
            engine: 'web_speech',
            message: 'Server unreachable — using Browser Arabic Speech.',
          });
        } else {
          const msg = 'Unable to reach Khutbah transcription server and browser speech is unsupported.';
          onStatus?.({ state: 'error', engine: 'none', message: msg });
          onError?.(msg);
        }
      }
    }
  }

  stop(): void {
    this.active = false;
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    if (this.recognition) {
      try {
        this.recognition.onresult = null;
        this.recognition.onerror = null;
        this.recognition.onend = null;
        this.recognition.stop();
      } catch {
        // ignore
      }
      this.recognition = null;
    }
    if (this.proc) {
      try {
        this.proc.onaudioprocess = null;
        this.proc.disconnect();
      } catch {
        // ignore
      }
      this.proc = null;
    }
    if (this.chain) {
      try {
        this.chain.outputNode.disconnect();
      } catch {
        // ignore
      }
      this.chain = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.pcmBuffer = [];
  }
}
