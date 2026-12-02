'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AudioLines,
  BookOpen,
  ClipboardCheck,
  Compass,
  Home,
  Layers,
  Loader2,
  MessageSquare,
  Mic,
  Search,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import { useQuranStore } from '@/store/quranStore';
import { useAudioStore } from '@/store/audioStore';
import { applyAtomicSurahAyahSelection } from '@/lib/audio/unifiedRecitationEvaluator';
import { fetchSurahList } from '@/lib/api/quran';
import { QURANIC_ROOTS_LEXICON } from '@/data/quranicRoots';
import { getTajweedModel, prefetchTajweedModel } from '@/lib/quranlab/client';
import { formatMicErrorMessage, unlockWebAudio } from '@/lib/audio/iosUnlock';
import { getFocusedVocalStream } from '@/lib/audio/micStreamManager';
import {
  isTilawaEnabled,
  startTilawaFreeRecitation,
  closeTilawaSession,
} from '@/lib/audio/tilawaEngine';
import {
  loadQuranSearchIndex,
  matchRecitedAyah,
  normalizeArabicForSearch,
  type VoiceSearchMatch,
} from '@/lib/search/voiceSearch';
import { cn } from '@/lib/utils';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  startInVoiceMode?: boolean;
  onOpenSettings?: () => void;
}

export function CommandPalette({
  isOpen,
  onClose,
  startInVoiceMode = false,
  onOpenSettings,
}: CommandPaletteProps) {
  const router = useRouter();
  const { surahList, setSurahList, lastRead } = useQuranStore();

  const [query, setQuery] = useState('');
  const [voiceSearching, setVoiceSearching] = useState(false);
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [voiceMatches, setVoiceMatches] = useState<VoiceSearchMatch[]>([]);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const sessionRef = useRef<{ finish: () => Promise<unknown> } | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onnxStopRef = useRef<(() => Promise<void>) | null>(null);

  useEffect(() => {
    if (surahList.length === 0) {
      fetchSurahList()
        .then(setSurahList)
        .catch(() => {});
    }
  }, [surahList.length, setSurahList]);

  useEffect(() => {
    if (!isOpen) return;
    setTimeout(() => inputRef.current?.focus(), 40);
    prefetchTajweedModel().catch(() => {});
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  const stopVoiceCapture = async () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (onnxStopRef.current) {
      const fn = onnxStopRef.current;
      onnxStopRef.current = null;
      await fn().catch(() => {});
    }
    if (sessionRef.current) {
      try {
        await sessionRef.current.finish();
      } catch {
        // ignore
      }
      sessionRef.current = null;
    }
    setVoiceSearching(false);
  };

  const startVoiceCapture = async () => {
    if (voiceSearching) {
      await stopVoiceCapture();
      return;
    }
    setVoiceError(null);
    setVoiceMatches([]);
    setVoiceTranscript('');
    setVoiceLoading(true);
    try {
      await unlockWebAudio();
      const indexEntries = await loadQuranSearchIndex();

      // Opt-in @tilawa/core Free Recitation Discovery (3–5s spoken snippet -> jump directly)
      if (isTilawaEnabled()) {
        const stream = await getFocusedVocalStream();
        const tSession = await startTilawaFreeRecitation();
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        const source = ctx.createMediaStreamSource(stream);
        const proc = ctx.createScriptProcessor(2048, 1, 1);
        let jumped = false;

        const finishTilawaDiscovery = async () => {
          if (timeoutRef.current) {
            clearTimeout(timeoutRef.current);
            timeoutRef.current = null;
          }
          proc.disconnect();
          source.disconnect();
          stream.getTracks().forEach((t) => t.stop());
          if (ctx.state !== 'closed') await ctx.close().catch(() => {});
          await closeTilawaSession(tSession);
          setVoiceSearching(false);
          setVoiceLoading(false);
        };

        tSession.subscribe((ev) => {
          if (jumped || ev.type !== 'position') return;
          const top = ev.observed?.[0];
          if (top?.word && (ev.state === 'locked' || top.confidence >= 0.65)) {
            jumped = true;
            const surahObj = surahList.find((s) => s.number === top.word.surah);
            setVoiceMatches([
              {
                surah: top.word.surah,
                ayah: top.word.ayah,
                surahName: surahObj?.englishName ?? `Surah ${top.word.surah}`,
                text: `${surahObj?.name ?? ''} (${top.word.surah}:${top.word.ayah})`,
                confidencePct: Math.round(top.confidence * 100),
                href: `/surah/${top.word.surah}?ayah=${top.word.ayah}&studio=1`,
              },
            ]);
            void finishTilawaDiscovery().then(() => {
              navigateTo(`/surah/${top.word.surah}?ayah=${top.word.ayah}&studio=1`);
            });
          }
        });

        proc.onaudioprocess = (ev) => {
          if (jumped || tSession.state !== 'active') return;
          const raw = ev.inputBuffer.getChannelData(0);
          void tSession.pushAudio(raw, ctx.sampleRate).catch(() => {});
        };

        source.connect(proc);
        proc.connect(ctx.destination);
        setVoiceLoading(false);
        setVoiceSearching(true);

        onnxStopRef.current = finishTilawaDiscovery;
        timeoutRef.current = setTimeout(() => {
          if (onnxStopRef.current) {
            const fn = onnxStopRef.current;
            onnxStopRef.current = null;
            void fn().then(() => {
              if (!jumped) {
                setVoiceError('No clear match found. Try reciting 4–6 words clearly.');
              }
            });
          }
        }, 5500);
        return;
      }

      await prefetchTajweedModel();
      const model = await getTajweedModel();
      setVoiceLoading(false);

      const session = await model.listen({
        endOnSilenceMs: 1400,
        heads: ['log_probs'],
      });
      sessionRef.current = session;
      setVoiceSearching(true);
      timeoutRef.current = setTimeout(() => {
        if (sessionRef.current) {
          sessionRef.current.finish().catch(() => {});
        }
      }, 6500);

      let latestRawText = '';
      for await (const chunk of session.chunks) {
        if (chunk.decoded.text) {
          latestRawText = chunk.decoded.text;
          const clean = normalizeArabicForSearch(latestRawText);
          if (clean) setVoiceTranscript(clean);
        }
        if (chunk.decoded.isFinal) break;
      }

      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      await session.finish().catch(() => {});
      sessionRef.current = null;
      setVoiceSearching(false);

      const results = matchRecitedAyah(latestRawText, indexEntries, 5);
      setVoiceMatches(results);
      if (results.length === 0) {
        setVoiceError('No clear match found. Try reciting 4–6 words clearly.');
      }
    } catch (err) {
      setVoiceLoading(false);
      setVoiceSearching(false);
      sessionRef.current = null;
      setVoiceError(formatMicErrorMessage(err));
    }
  };

  useEffect(() => {
    if (isOpen && startInVoiceMode && !voiceSearching && !voiceLoading) {
      startVoiceCapture().catch(() => {});
    }
    if (!isOpen && voiceSearching) {
      stopVoiceCapture().catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, startInVoiceMode]);

  const navigateTo = (href: string) => {
    onClose();
    router.push(href);
  };

  const studioShortcuts = useMemo(
    () => [
      { label: 'Home Command Center', hint: 'Dashboard & daily checklist', href: '/', icon: Home },
      {
        label: 'Mushaf & Recitation Studio',
        hint: lastRead ? `Resume Surah ${lastRead.surah}:${lastRead.ayah}` : 'Open Al-Fatihah 1:1',
        href: lastRead ? `/surah/${lastRead.surah}?ayah=${lastRead.ayah}` : '/surah/1',
        icon: BookOpen,
      },
      { label: 'Tajweed Lab & Remediation', hint: 'Exam diagnostics & 2s error clips', href: '/tajweed-test', icon: ClipboardCheck },
      { label: 'Hifz Blind Review', hint: '114 Surahs, 30 Juz & ONNX recall', href: '/learn?tab=hifz', icon: Layers },
      { label: 'Maqam Teacher (8 Maqamat)', hint: 'A cappella Qari melody & pitch drills', href: '/maqam', icon: AudioLines },
      { label: 'Vocal & Maqam Studio', hint: 'Pitch ribbon, 8 Maqamat & Qari match', href: '/training-ground', icon: AudioLines },
      { label: 'Conversational Arabic Studio', hint: '6 offline Fusha scenarios', href: '/conversation', icon: MessageSquare },
      { label: 'Academy & High-Yield Vocab', hint: '3-stage grammar & 320 FSRS roots', href: '/learn', icon: Layers },
      { label: 'Adaptive Arabic Placement Diagnostic', hint: '18-question baseline calibration', href: '/arabic-diagnostic', icon: Sparkles },
      { label: 'Prayer Times & Qibla Compass', hint: 'Schedule & Adhan', href: '/prayer-times', icon: Compass },
    ],
    [lastRead]
  );

  // Instant Surah:Ayah pattern like "67:14" or "2:255"
  const surahAyahJump = useMemo(() => {
    const match = query.trim().match(/^(\d{1,3})\s*[:./-]\s*(\d{1,3})$/);
    if (!match) return null;
    const s = parseInt(match[1], 10);
    const a = parseInt(match[2], 10);
    if (s >= 1 && s <= 114 && a >= 1) {
      const surahObj = surahList.find((x) => x.number === s);
      return {
        surah: s,
        ayah: a,
        name: surahObj?.englishName ?? `Surah ${s}`,
      };
    }
    return null;
  }, [query, surahList]);

  const matchedSurahs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return surahList.slice(0, 6);
    return surahList
      .filter(
        (s) =>
          String(s.number) === q ||
          s.englishName.toLowerCase().includes(q) ||
          s.englishNameTranslation.toLowerCase().includes(q) ||
          s.name.includes(query.trim())
      )
      .slice(0, 6);
  }, [query, surahList]);

  const matchedRoots = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return QURANIC_ROOTS_LEXICON.filter(
      (r) =>
        r.meaning.toLowerCase().includes(q) ||
        r.compactRoot.includes(query.trim()) ||
        r.root.includes(query.trim())
    ).slice(0, 5);
  }, [query]);

  const matchedStudios = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return studioShortcuts;
    return studioShortcuts.filter(
      (s) => s.label.toLowerCase().includes(q) || s.hint.toLowerCase().includes(q)
    );
  }, [query, studioShortcuts]);

  if (!isOpen) return null;

  return (
    <div dir="ltr" className="fixed inset-0 z-50 flex items-start justify-center pt-[8dvh] px-4" role="dialog" aria-modal="true" aria-label="Global Command and Voice Search">
      <div className="fixed inset-0 bg-[#161513]/65" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-2xl bg-[var(--bg-elevated)] text-[var(--ink-primary)] border border-[var(--border-hairline)] rounded-[6px] overflow-hidden flex flex-col max-h-[82dvh]">
        {/* Top Command Input & Voice Search Trigger */}
        <div className="p-3 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] flex items-center gap-2">
          <Search className="w-4 h-4 text-[var(--ink-muted)] shrink-0 ml-1" strokeWidth={1.5} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to Surah (e.g. Mulk or 67:14), root meaning, or studio..."
            className="flex-1 bg-transparent border-0 text-[16px] md:text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none min-h-[40px]"
          />
          <button
            type="button"
            onClick={startVoiceCapture}
            disabled={voiceLoading}
            className={cn(
              'px-3 py-2 min-h-[38px] inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider rounded-[4px] border transition-colors shrink-0',
              voiceSearching
                ? 'bg-[#B83227] text-[#FAF8F2] border-[#B83227]'
                : 'bg-[var(--bg-elevated)] border-[var(--border-hairline)] text-[var(--ink-primary)] hover:border-[var(--accent-brass)]'
            )}
          >
            {voiceLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : voiceSearching ? (
              <Square className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Mic className="w-3.5 h-3.5 text-[#236B4E]" strokeWidth={1.75} />
            )}
            <span>{voiceSearching ? 'Stop Mic' : 'Recite to Find Ayah'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="p-2 min-h-[38px] min-w-[38px] inline-flex items-center justify-center text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Voice Search Live Feedback */}
        {(voiceSearching || voiceTranscript || voiceMatches.length > 0 || voiceError) && (
          <div className="px-4 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-2">
            <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider">
              <span className={voiceSearching ? 'text-[#B83227] font-semibold' : 'text-[#236B4E]'}>
                {voiceSearching ? 'Listening for Arabic recitation...' : 'Voice Search Results'}
              </span>
              {voiceTranscript && (
                <span dir="rtl" lang="ar" className="font-quran text-base text-[var(--ink-primary)]">
                  {voiceTranscript}
                </span>
              )}
            </div>
            {voiceError && <p className="text-xs font-mono text-[#A8382B]">{voiceError}</p>}
            {voiceMatches.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {voiceMatches.map((m) => (
                  <button
                    key={`${m.surah}:${m.ayah}`}
                    type="button"
                    onClick={() => {
                      const totalAyahs =
                        useQuranStore.getState().surahList.find((s) => s.number === m.surah)
                          ?.numberOfAyahs ?? m.ayah;
                      const target = applyAtomicSurahAyahSelection(m.surah, m.ayah, totalAyahs);
                      useQuranStore.getState().updatePlayback({
                        currentSurah: target.surah,
                        currentAyah: target.ayah,
                        currentTime: 0,
                      });
                      useQuranStore.getState().setSelectedAyah(target.ayah);
                      useAudioStore.getState().setCurrentTrack(target.surah, target.ayah);
                      navigateTo(`/surah/${target.surah}?ayah=${target.ayah}`);
                    }}
                    className="text-left p-2.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--accent-brass)] rounded-[4px] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-[11px] font-semibold">
                        {m.surahName} {m.surah}:{m.ayah} ({m.confidencePct}%)
                      </div>
                      <p dir="rtl" lang="ar" className="font-quran text-sm truncate mt-0.5">
                        {m.text}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Scrollable Command Results */}
        <div className="overflow-y-auto p-3 space-y-4">
          {/* Exact Surah:Ayah Jump */}
          {surahAyahJump && (
            <div className="space-y-1.5">
              <div className="px-2 font-mono text-[10px] uppercase tracking-widest text-[var(--accent-brass)]">
                Direct Ayah Jump
              </div>
              <button
                type="button"
                onClick={() => navigateTo(`/surah/${surahAyahJump.surah}?ayah=${surahAyahJump.ayah}`)}
                className="w-full text-left px-3 py-2.5 min-h-[44px] border border-[var(--accent-brass)] bg-[var(--bg-subtle)] rounded-[4px] flex items-center justify-between"
              >
                <span className="text-sm font-medium">
                  Open {surahAyahJump.name} · Ayah {surahAyahJump.ayah}
                </span>
                <span className="font-mono text-xs text-[var(--accent-brass)]">Enter ↵</span>
              </button>
            </div>
          )}

          {/* Matched Surahs */}
          {matchedSurahs.length > 0 && (
            <div className="space-y-1.5">
              <div className="px-2 font-mono text-[10px] uppercase tracking-widest text-[var(--ink-muted)]">
                Surahs ({query ? 'Matches' : 'Quick Index'})
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {matchedSurahs.map((s) => (
                  <button
                    key={s.number}
                    type="button"
                    onClick={() => navigateTo(`/surah/${s.number}`)}
                    className="w-full text-left px-3 py-2 min-h-[44px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-brass)] rounded-[4px] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">
                        {String(s.number).padStart(3, '0')} · {s.englishName}
                      </div>
                      <div className="text-[11px] text-[var(--ink-secondary)] truncate">
                        {s.englishNameTranslation} ({s.numberOfAyahs} ayahs)
                      </div>
                    </div>
                    <span dir="rtl" lang="ar" className="font-quran text-base shrink-0">
                      {s.name}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Matched Quranic Roots */}
          {matchedRoots.length > 0 && (
            <div className="space-y-1.5">
              <div className="px-2 font-mono text-[10px] uppercase tracking-widest text-[#236B4E]">
                Quranic Roots Lexicon
              </div>
              <div className="space-y-1">
                {matchedRoots.map((root) => (
                  <button
                    key={root.id}
                    type="button"
                    onClick={() =>
                      navigateTo(`/learn?tab=arabic&stage=3&roots=${encodeURIComponent(root.compactRoot)}`)
                    }
                    className="w-full text-left px-3 py-2 min-h-[44px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[#236B4E] rounded-[4px] flex items-center justify-between gap-3"
                  >
                    <div>
                      <span className="text-xs font-semibold">{root.meaning}</span>
                      <span className="ml-2 font-mono text-[10px] text-[var(--ink-muted)] tabular-nums">
                        {root.frequency}× in Quran
                      </span>
                    </div>
                    <span dir="rtl" lang="ar" className="font-arabic text-base text-[#236B4E]">
                      {root.root}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Studios & Navigation */}
          <div className="space-y-1.5">
            <div className="px-2 font-mono text-[10px] uppercase tracking-widest text-[var(--ink-muted)]">
              Institute Studios &amp; Views
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {matchedStudios.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => navigateTo(item.href)}
                    className="w-full text-left px-3 py-2 min-h-[44px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-brass)] rounded-[4px] flex items-center gap-2.5"
                  >
                    <Icon className="w-4 h-4 text-[var(--accent-brass)] shrink-0" strokeWidth={1.5} />
                    <div className="min-w-0">
                      <div className="text-xs font-medium truncate">{item.label}</div>
                      <div className="text-[10px] font-mono text-[var(--ink-muted)] truncate">{item.hint}</div>
                    </div>
                  </button>
                );
              })}
              {onOpenSettings && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSettings();
                  }}
                  className="w-full text-left px-3 py-2 min-h-[44px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-brass)] rounded-[4px] flex items-center gap-2.5"
                >
                  <Layers className="w-4 h-4 text-[var(--accent-brass)] shrink-0" strokeWidth={1.5} />
                  <div className="min-w-0">
                    <div className="text-xs font-medium">Open Global Settings &amp; Backups</div>
                    <div className="text-[10px] font-mono text-[var(--ink-muted)]">Qari, Mic Device, FSRS JSON &amp; DSP</div>
                  </div>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Keyboard Footer */}
        <div className="px-4 py-2 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)] flex items-center justify-between font-mono text-[10px] text-[var(--ink-muted)]">
          <span>Shortcuts: ⌘/Ctrl+K Search · ⌘/Ctrl+B Sidebar</span>
          <span>ESC to close</span>
        </div>
      </div>
    </div>
  );
}
