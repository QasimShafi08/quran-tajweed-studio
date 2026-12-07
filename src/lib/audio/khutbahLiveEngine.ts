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

export class KhutbahLiveController {
  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private chain: VocalFocusChain | null = null;
  private proc: ScriptProcessorNode | null = null;
  private pcmBuffer: number[] = [];
  private noiseFloor = 0.003;
  private active = false;

  async start(params: {
    targetLang: KhutbahTargetLang;
    serverBaseUrl?: string;
    onSegment: (seg: KhutbahSegment) => void;
    onError?: (msg: string) => void;
  }): Promise<boolean> {
    this.stop();
    if (typeof window === 'undefined') return false;

    unlockAudioSync();
    try {
      await unlockWebAudio();
      const stream = await getFocusedVocalStream();
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') await ctx.resume().catch(() => {});

      const chain = createVocalFocusChain(ctx, stream);
      const proc = ctx.createScriptProcessor(2048, 1, 1);

      this.stream = stream;
      this.ctx = ctx;
      this.chain = chain;
      this.proc = proc;
      this.pcmBuffer = [];
      this.active = true;

      const baseUrl =
        params.serverBaseUrl ??
        (typeof process !== 'undefined' ? process.env.NEXT_PUBLIC_COMPUTE_SERVER_URL : '') ??
        '';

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

          void this.sendSlice(slice, params.targetLang, baseUrl, params.onSegment);
        }
      };

      chain.outputNode.connect(proc);
      proc.connect(ctx.destination);
      return true;
    } catch (err) {
      this.stop();
      params.onError?.(err instanceof Error ? err.message : 'Unable to start Khutbah mic');
      return false;
    }
  }

  private async sendSlice(
    slice: Float32Array,
    targetLang: KhutbahTargetLang,
    baseUrl: string,
    onSegment: (seg: KhutbahSegment) => void
  ): Promise<void> {
    if (!baseUrl || typeof fetch === 'undefined') return;
    try {
      const res = await fetch(`${baseUrl.replace(/\/$/, '')}/v1/khutbah/transcribe-chunk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: encodeInt16Base64(slice),
          sampleRate: 16000,
          target_lang: targetLang,
        }),
      });
      if (!res.ok) return;
      const json = (await res.json()) as {
        skippedSilent?: boolean;
        arabicText?: string;
        translatedText?: string;
      };
      if (json.skippedSilent || !json.arabicText) return;

      const quote = interceptQuranQuotation(json.arabicText);
      let quranTranslation: string | undefined;
      if (quote.isQuranQuote && quote.citation) {
        const study = await fetchAyahTafsirAndTranslation(
          quote.citation.surah,
          quote.citation.ayah
        ).catch(() => null);
        quranTranslation = study?.translationText;
      }

      onSegment(
        buildKhutbahSegment({
          arabicText: json.arabicText,
          translatedText: json.translatedText ?? '',
          quranTranslation,
        })
      );
    } catch {
      // ignore transient chunk errors
    }
  }

  stop(): void {
    this.active = false;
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
