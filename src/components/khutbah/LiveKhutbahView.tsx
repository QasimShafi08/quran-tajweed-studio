'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  History,
  Mic,
  MicOff,
  Type,
  X,
} from 'lucide-react';
import {
  KhutbahLiveController,
  formatKhutbahMarkdown,
  loadKhutbahSessions,
  saveKhutbahSession,
  type KhutbahLiveStatus,
  type KhutbahSegment,
  type KhutbahSession,
  type KhutbahTargetLang,
} from '../../lib/audio/khutbahLiveEngine';
import { getQuranIndex } from '../../lib/quran/quranIndex';

export interface LiveKhutbahViewProps {
  onExit: () => void;
}

const LANG_OPTIONS: Array<{ id: KhutbahTargetLang; label: string }> = [
  { id: 'en', label: 'English' },
  { id: 'ur', label: 'Urdu' },
  { id: 'fr', label: 'French' },
  { id: 'es', label: 'Spanish' },
  { id: 'tr', label: 'Turkish' },
  { id: 'id', label: 'Indonesian' },
];

export function LiveKhutbahView({ onExit }: LiveKhutbahViewProps) {
  const [isListening, setIsListening] = useState(false);
  const [targetLang, setTargetLang] = useState<KhutbahTargetLang>('en');
  const [segments, setSegments] = useState<KhutbahSegment[]>([]);
  const [fontScale, setFontScale] = useState<'sm' | 'md' | 'lg'>('md');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [savedSessions, setSavedSessions] = useState<KhutbahSession[]>([]);
  const [copiedMd, setCopiedMd] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [interimText, setInterimText] = useState('');
  const [liveStatus, setLiveStatus] = useState<KhutbahLiveStatus>({
    state: 'idle',
    engine: 'none',
    message: 'Ready to listen',
  });

  const controllerRef = useRef<KhutbahLiveController | null>(null);
  const sessionIdRef = useRef<string>(`khutbah-${Date.now()}`);

  useEffect(() => {
    void getQuranIndex().catch(() => {});
    setSavedSessions(loadKhutbahSessions());
    return () => {
      controllerRef.current?.stop();
    };
  }, []);

  const persistCurrentSession = (nextSegs: KhutbahSegment[]) => {
    if (nextSegs.length === 0) return;
    const session: KhutbahSession = {
      id: sessionIdRef.current,
      date: new Date().toISOString().slice(0, 10),
      title: `Jumu'ah Khutbah (${new Date().toISOString().slice(0, 10)})`,
      targetLang,
      segments: nextSegs,
    };
    setSavedSessions(saveKhutbahSession(session));
  };

  const handleToggleMic = async () => {
    setErrorMsg(null);
    if (isListening) {
      controllerRef.current?.stop();
      setIsListening(false);
      setInterimText('');
      setLiveStatus({ state: 'stopped', engine: 'none', message: 'Paused' });
      persistCurrentSession(segments);
      return;
    }

    if (!controllerRef.current) {
      controllerRef.current = new KhutbahLiveController();
    }

    const ok = await controllerRef.current.start({
      targetLang,
      onSegment: (seg) => {
        setInterimText('');
        setSegments((prev) => {
          const next = [...prev, seg];
          persistCurrentSession(next);
          return next;
        });
      },
      onInterimText: (text) => setInterimText(text),
      onStatus: (status) => {
        setLiveStatus(status);
        if (status.state === 'error') {
          setIsListening(false);
        }
      },
      onError: (msg) => {
        setErrorMsg(msg);
        setIsListening(false);
      },
    });
    setIsListening(ok);
  };

  const handleCopyMarkdown = async () => {
    const md = formatKhutbahMarkdown({
      id: sessionIdRef.current,
      date: new Date().toISOString().slice(0, 10),
      title: `Jumu'ah Khutbah (${new Date().toISOString().slice(0, 10)})`,
      targetLang,
      segments,
    });
    try {
      await navigator.clipboard.writeText(md);
      setCopiedMd(true);
      setTimeout(() => setCopiedMd(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const arabicTextSize =
    fontScale === 'sm' ? 'text-xl' : fontScale === 'lg' ? 'text-3xl' : 'text-2xl';
  const translationTextSize =
    fontScale === 'sm' ? 'text-xs' : fontScale === 'lg' ? 'text-base' : 'text-sm';

  return (
    <div
      dir="ltr"
      className="min-h-[calc(100dvh-2rem)] flex flex-col justify-between max-w-5xl mx-auto px-4 sm:px-8 py-4 space-y-4"
    >
      {/* Top Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-[#236B4E]">Live Khutbah</span>
          <span
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium border ${
              liveStatus.state === 'error'
                ? 'border-[#A8382B]/40 bg-[#A8382B]/10 text-[#A8382B]'
                : liveStatus.state === 'fallback_browser'
                  ? 'border-[#B45309]/40 bg-[#B45309]/10 text-[#B45309]'
                  : isListening
                    ? 'border-[#236B4E]/40 bg-[#236B4E]/10 text-[#236B4E]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-muted)]'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                liveStatus.state === 'error'
                  ? 'bg-[#A8382B]'
                  : liveStatus.state === 'fallback_browser'
                    ? 'bg-[#B45309] animate-pulse'
                    : isListening
                      ? 'bg-[#236B4E] animate-pulse'
                      : 'bg-[var(--ink-muted)]'
              }`}
            />
            <span>{liveStatus.message}</span>
          </span>

          <select
            aria-label="Target translation language"
            value={targetLang}
            onChange={(e) => setTargetLang(e.target.value as KhutbahTargetLang)}
            className="px-2 py-1 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)]"
          >
            {LANG_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() =>
              setFontScale((prev) => (prev === 'sm' ? 'md' : prev === 'md' ? 'lg' : 'sm'))
            }
            className="px-2.5 py-1 rounded-[4px] border border-[var(--border-hairline)] text-[var(--ink-secondary)] inline-flex items-center gap-1 cursor-pointer"
          >
            <Type className="w-3.5 h-3.5" />
            <span>Size: {fontScale.toUpperCase()}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyMarkdown}
            disabled={segments.length === 0}
            className="px-2.5 py-1.5 rounded-[4px] border border-[var(--border-hairline)] text-[var(--ink-secondary)] disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
          >
            {copiedMd ? <Check className="w-3.5 h-3.5 text-[#236B4E]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedMd ? 'Copied MD' : 'Export MD'}</span>
          </button>

          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            className="px-2.5 py-1.5 rounded-[4px] border border-[var(--border-hairline)] text-[var(--ink-secondary)] inline-flex items-center gap-1 cursor-pointer"
          >
            <History className="w-3.5 h-3.5" />
            <span>Saved Khutbahs ({savedSessions.length})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              controllerRef.current?.stop();
              onExit();
            }}
            aria-label="Exit Live Khutbah"
            className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Dual-Language Scrolling Feed */}
      <div className="flex-1 p-5 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] space-y-4 overflow-y-auto max-h-[62dvh]">
        {segments.length === 0 ? (
          <div className="text-center text-xs text-[var(--ink-muted)] py-16 space-y-1">
            <p>Tap Start Listening to transcribe &amp; translate the Khutbah live.</p>
            <p>Quoted Quran verses are automatically detected and cited in emerald.</p>
          </div>
        ) : (
          segments.map((seg) => (
            <div
              key={seg.id}
              className={`p-3.5 rounded-[6px] border space-y-2 ${
                seg.isQuranQuote
                  ? 'border-[#236B4E]/50 bg-[#236B4E]/10'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
              }`}
            >
              {seg.isQuranQuote && seg.citation && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#236B4E] text-[#FAF8F2] font-mono text-[10px] font-semibold">
                  <BookOpen className="w-3 h-3" />
                  <span>
                    Quran {seg.citation.surah}:{seg.citation.ayah}
                  </span>
                </div>
              )}

              <div
                dir="rtl"
                lang="ar"
                className={`font-quran leading-[2.1] text-[var(--ink-primary)] ${arabicTextSize}`}
              >
                {seg.arabicText}
              </div>

              <p className={`text-[var(--ink-secondary)] leading-relaxed ${translationTextSize}`}>
                {seg.quranTranslation || seg.translatedText}
              </p>
            </div>
          ))
        )}
        {interimText && (
          <div className="p-3 rounded-[6px] border border-dashed border-[#236B4E]/40 bg-[#236B4E]/5 space-y-1">
            <div className="text-[10px] font-medium uppercase tracking-wide text-[#236B4E]">
              Listening live…
            </div>
            <div
              dir="rtl"
              lang="ar"
              className={`font-quran leading-[2.0] text-[var(--ink-secondary)] opacity-85 ${arabicTextSize}`}
            >
              {interimText}
            </div>
          </div>
        )}
      </div>

      {/* Large Start/Pause Mic Dock */}
      <div className="flex flex-col items-center gap-2 pb-2">
        <button
          type="button"
          onClick={() => void handleToggleMic()}
          className={`px-7 py-3.5 rounded-full font-semibold text-sm inline-flex items-center gap-2.5 shadow-md cursor-pointer transition-colors ${
            isListening
              ? 'bg-[#A8382B] text-[#FAF8F2]'
              : 'bg-[#236B4E] text-[#FAF8F2]'
          }`}
        >
          {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          <span>{isListening ? 'Pause Khutbah Mic' : 'Start Live Khutbah'}</span>
        </button>
        {errorMsg && <p className="text-xs text-[#A8382B]">{errorMsg}</p>}
      </div>

      {/* Saved Khutbahs Drawer */}
      {historyOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/40"
          onClick={(e) => {
            if (e.target === e.currentTarget) setHistoryOpen(false);
          }}
        >
          <div className="w-full max-w-sm h-full bg-[var(--bg-elevated)] border-l border-[var(--border-hairline)] p-5 space-y-4 overflow-y-auto text-xs">
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
              <span className="font-semibold text-sm text-[var(--ink-primary)]">
                Saved Khutbahs
              </span>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="p-1 text-[var(--ink-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {savedSessions.length === 0 ? (
              <p className="text-[var(--ink-muted)]">No saved Khutbah transcripts yet.</p>
            ) : (
              <div className="space-y-2">
                {savedSessions.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setSegments(s.segments);
                      setTargetLang(s.targetLang);
                      sessionIdRef.current = s.id;
                      setHistoryOpen(false);
                    }}
                    className="w-full text-left p-3 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[#236B4E] space-y-1 cursor-pointer"
                  >
                    <div className="font-semibold text-[var(--ink-primary)]">{s.title}</div>
                    <div className="text-[11px] text-[var(--ink-secondary)]">
                      {s.segments.length} segments &middot; {s.targetLang.toUpperCase()}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
