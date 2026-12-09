'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye, Lightbulb, RefreshCw, RotateCcw, Volume2 } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  loadMushafPage,
  type MushafPageData,
  type MushafWord,
  type MushafWordStatus,
} from '@/lib/quran/mushafLoader';
import {
  applySlidingWindowLock,
  computeRepeatFromWordState,
  findSmartRepeatTarget,
  type HydratedMushafWord,
  useHydratedMushafWords,
  type HifzHideLevel,
  type RecitationMode,
  type WordRecitationState,
} from '@/lib/quran/mushafHydration';
import { WordMistakePopover } from './WordMistakePopover';
import { RecitationModeBar } from './RecitationModeBar';
import { SessionReviewSummaryModal } from './SessionReviewSummaryModal';
import { AyahStudySheet, type AyahStudyTarget } from './AyahStudySheet';
import { KhatmahProgressBar } from './KhatmahProgressBar';
import { PageNavigatorDrawer } from './PageNavigatorDrawer';
import { useEngineSettingsStore } from '@/lib/stores/engineSettingsStore';
import { checkServerHealth } from '@/lib/api/serverComputeClient';
import {
  computeSessionRecallMetrics,
  useMistakeHistoryStore,
  type MistakeHistoryEntry,
} from '@/lib/stores/mistakeHistoryStore';
import { encodePCMToWavBlob } from '@/lib/audio/pitchEngine';
import { getSharedAudioElement } from '@/lib/audio/iosUnlock';
import {
  MUSHAF_THEME_STYLES,
  loadMushafTheme,
  saveMushafTheme,
  type MushafTheme,
} from '@/lib/mushaf/mushafTheme';
import { MushafLineLayout, type MadaniLineWord } from '@/components/mushaf/MushafLineLayout';
import { getQuranIndex, type QuranMatch } from '@/lib/quran/quranIndex';
import { SurahSwitchModal } from '@/components/recitation/SurahSwitchModal';
import { useQuranRangePlayer } from '@/hooks/useQuranRangePlayer';
import { ListenRangeModal } from '@/components/audio/ListenRangeModal';
import { RangePlayerBar } from '@/components/audio/RangePlayerBar';
import { useAudioStore, getMushafWordHighlightState } from '@/store/audioStore';
import { useDevConsoleStore } from '@/lib/stores/devConsoleStore';
import { playQariAyahSync, preloadQariAyah } from '@/lib/audio/qariPlaybackController';
import { nextAyahRef, resolveNextAyahOnEnded } from '@/lib/audio/rangePlayer';
import { unlockAudioSync } from '@/lib/audio/iosUnlock';
import { cn } from '@/lib/utils';

export function mapHighlightToMushafStatus(
  highlight: ReturnType<typeof getMushafWordHighlightState>
): MushafWordStatus {
  if (highlight === 'recited' || highlight === 'resolved') return 'ok';
  if (highlight === 'active' || highlight === 'suspected') return 'near';
  if (highlight === 'error') return 'bad';
  return 'idle';
}

export function MushafPage({
  pageNumber,
  juzNumber,
  headerSurahName,
  words,
  showTajweed = true,
  baseFontSizePx = 28,
  isReciting = false,
  playingAyahKey,
  skippedAyahKeys,
  cursorWordId,
  startAnchorWordId,
  theme,
  onWordClick,
  onAyahBadgeClick,
}: {
  pageNumber: number;
  juzNumber?: number;
  headerSurahName: string;
  words: MushafWord[];
  showTajweed?: boolean;
  baseFontSizePx?: number;
  isReciting?: boolean;
  playingAyahKey?: string | null;
  skippedAyahKeys?: ReadonlySet<string>;
  cursorWordId?: string | null;
  startAnchorWordId?: string | null;
  theme?: MushafTheme;
  onWordClick?: (word: MushafWord) => void;
  onAyahBadgeClick?: (surah: number, ayah: number, ayahKey: string) => void;
}) {
  const liveRecitedWord = useAudioStore((s) => s.liveRecitedWord);
  const themeStyle = theme ? MUSHAF_THEME_STYLES[theme] : null;

  const lineWords: MadaniLineWord[] = useMemo(() => {
    return words.map((w) => {
      const highlight = getMushafWordHighlightState(
        liveRecitedWord,
        w.surahNumber,
        w.ayahNumber,
        w.wordIndex
      );
      const isPlayingWord = Boolean(playingAyahKey && w.ayahKey === playingAyahKey);
      const isSkippedWord = Boolean(skippedAyahKeys?.has(w.ayahKey));
      const status = isPlayingWord
        ? 'playing'
        : isSkippedWord
          ? 'missed'
          : w.status !== undefined && w.status !== 'idle'
            ? w.status
            : mapHighlightToMushafStatus(highlight);
      return {
        id: w.id,
        text: w.text,
        surah: w.surahNumber,
        ayah: w.ayahNumber,
        lineNumber: w.lineNumber,
        isLastWordInAyah: w.isAyahEnd,
        isHighlighted: status === 'ok' || status === 'near',
        hasError: status === 'bad',
        isMissed: status === 'missed',
        isHidden: status === 'hidden',
        isMemorized: status === 'memorized',
        isPlaying: status === 'playing',
        isCursor: Boolean(cursorWordId && w.id === cursorWordId),
        isStartAnchor: Boolean(startAnchorWordId && w.id === startAnchorWordId),
        tajweedHint: (w as MushafWord & { tajweedHint?: string }).tajweedHint,
      };
    });
  }, [words, liveRecitedWord, playingAyahKey, cursorWordId, startAnchorWordId]);

  return (
    <div
      className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[8px] p-5 sm:p-8 space-y-4 transition-colors"
      style={
        themeStyle
          ? {
              backgroundColor: themeStyle.containerBg,
              color: themeStyle.textColor,
              borderColor: themeStyle.borderColor,
            }
          : undefined
      }
    >
      <div
        dir="ltr"
        className="flex items-center justify-between text-xs font-mono border-b pb-2.5"
        style={
          themeStyle
            ? { borderColor: themeStyle.borderColor, color: themeStyle.ayahMarkerColor }
            : undefined
        }
      >
        <span>{juzNumber ? `Juz ${juzNumber}` : 'Madani Mushaf'}</span>
        <span
          className="font-arabic text-sm"
          style={themeStyle ? { color: themeStyle.textColor } : undefined}
        >
          {headerSurahName}
        </span>
        <span>Page {pageNumber} / 604</span>
      </div>

      <MushafLineLayout
        words={lineWords}
        baseFontSizePx={baseFontSizePx}
        showTajweed={showTajweed}
        isReciting={isReciting}
        cursorWordId={cursorWordId}
        onWordClick={(lw) => {
          const matched = words.find((w) => w.id === lw.id);
          if (matched) onWordClick?.(matched);
        }}
        onAyahBadgeClick={(surah, ayah) => {
          onAyahBadgeClick?.(surah, ayah, `${surah}:${ayah}`);
        }}
      />
    </div>
  );
}

export function MadaniMushafPageReader({
  pageNumber,
  showTajweed = true,
  isReciting = false,
  onLoaded,
  onNavigatePageSilent,
}: {
  pageNumber: number;
  showTajweed?: boolean;
  isReciting?: boolean;
  onLoaded?: (data: MushafPageData) => void;
  onNavigatePageSilent?: (nextPage: number) => void;
}) {
  const activeReciter = useAudioStore((s) => s.activeReciter);
  const liveRecitedWord = useAudioStore((s) => s.liveRecitedWord);
  const lastTakePcm16k = useAudioStore((s) => s.lastTakePcm16k);
  const dismissSessionMistake = useAudioStore((s) => s.dismissSessionMistake);

  const {
    recitationReviewMode,
    hifzTashkeelStrict,
    hifzHaltOnMistake,
    hideWords,
    sessionScope,
    computeLocationMode,
    serverFallbackActive,
    setRecitationReviewMode,
    setComputeLocationMode,
    setHifzHaltOnMistake,
    setHifzTashkeelStrict,
    setHideWords,
    setSessionScope,
  } = useEngineSettingsStore();

  const {
    entries: mistakeHistoryEntries,
    recordMistake,
    dismissMistake,
    flagAiError,
  } = useMistakeHistoryStore();

  const sessionIdRef = useRef<string>(`sess-${Date.now()}`);
  const prevIsRecitingRef = useRef<boolean>(isReciting);
  const [reviewSummaryOpen, setReviewSummaryOpen] = useState(false);
  const [customRange, setCustomRange] = useState<{ fromAyah: number; toAyah: number }>({
    fromAyah: 1,
    toAyah: 7,
  });
  const [selfTakeUrl, setSelfTakeUrl] = useState<string | null>(null);

  const [data, setData] = useState<MushafPageData | null>(null);
  const rangePlayer = useQuranRangePlayer({
    activePageData: data,
    activePageNumber: pageNumber,
    isReciting,
    onNavigatePageSilent,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [mode, setMode] = useState<RecitationMode>('recite');
  const [hideLevel, setHideLevel] = useState<HifzHideLevel>('all');
  const [wordStateMap, setWordStateMap] = useState<Map<string, WordRecitationState>>(
    () => new Map()
  );
  const [revealedWordIds, setRevealedWordIds] = useState<Set<string>>(() => new Set());
  const [memorizedAyahKeys] = useState<Set<string>>(() => new Set());
  const [completedAyahKeys, setCompletedAyahKeys] = useState<Set<string>>(() => new Set());
  const [ayahWindowsByKey, setAyahWindowsByKey] = useState<Map<string, [number, number]>>(
    () => new Map()
  );
  const [startAnchorWordId, setStartAnchorWordId] = useState<string | null>(null);
  const [cursorWordId, setCursorWordId] = useState<string | null>(null);
  const [istiMatched, setIstiMatched] = useState(false);
  const [basmMatched, setBasmMatched] = useState(false);
  const [skippedAyahKeys, setSkippedAyahKeys] = useState<Set<string>>(() => new Set());
  const [pendingSwitchMatch, setPendingSwitchMatch] = useState<QuranMatch | null>(null);
  const [dismissedSwitchKeys, setDismissedSwitchKeys] = useState<Set<string>>(() => new Set());
  const [selectedMistakeWord, setSelectedMistakeWord] = useState<HydratedMushafWord | null>(null);
  const [studyTarget, setStudyTarget] = useState<AyahStudyTarget | null>(null);
  const [navigatorOpen, setNavigatorOpen] = useState(false);
  const [mushafTheme, setMushafTheme] = useState<MushafTheme>('sepia');
  const transcriptCutIndexRef = useRef<number>(0);

  useEffect(() => {
    setMushafTheme(loadMushafTheme('recite'));
  }, []);

  useEffect(() => {
    if (computeLocationMode === 'server_connected') {
      void checkServerHealth();
    }
  }, [computeLocationMode]);

  useEffect(() => {
    if (!lastTakePcm16k || lastTakePcm16k.length === 0) {
      setSelfTakeUrl(null);
      return;
    }
    const wav = encodePCMToWavBlob(lastTakePcm16k, 16000);
    const url = URL.createObjectURL(wav);
    setSelfTakeUrl(url);
    return () => {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // ignore
      }
    };
  }, [lastTakePcm16k]);

  useEffect(() => {
    if (recitationReviewMode === 'hifz_tarteel') {
      setMode(hideWords ? 'memorize' : 'recite');
      setHideLevel('all');
    } else if (hideWords) {
      setMode('memorize');
    } else if (mode === 'memorize') {
      setMode('recite');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recitationReviewMode, hideWords]);

  // Open end-of-session review summary automatically when stopping a full-page or range session
  useEffect(() => {
    const wasReciting = prevIsRecitingRef.current;
    prevIsRecitingRef.current = isReciting;
    if (
      wasReciting &&
      !isReciting &&
      (sessionScope === 'full_page' || sessionScope === 'custom_range')
    ) {
      setReviewSummaryOpen(true);
    }
  }, [isReciting, sessionScope]);

  // Pre-warm whole-Quran index when entering Recite or Memorize mode
  useEffect(() => {
    if (mode !== 'recite' && mode !== 'memorize') return;
    void getQuranIndex((st) => {
      useDevConsoleStore.getState().pulseRecitationGateTelemetry({
        quranIndexStatus: st.state,
        quranIndexWordCount: st.wordCount,
        quranIndexLoadMs: st.loadTimeMs,
      });
    }).catch(() => {});
  }, [mode]);

  const retry = useCallback(() => setReloadNonce((n) => n + 1), []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    loadMushafPage(pageNumber, {
      prefetchNext: true,
      onTelemetry: (info) => {
        if (cancelled) return;
        useDevConsoleStore.getState().pulseMushafLoaderTelemetry({
          pageNumber: info.pageNumber,
          layoutMode: info.hasExactLines ? 'Quran.com exact 15-line' : 'fallback flow',
          cacheHit: info.cacheHit,
          prefetchScheduled: info.prefetchScheduled,
          reconciliationWarnings: info.reconciliationWarnings,
        });
      },
    })
      .then((res) => {
        if (cancelled) return;
        setData(res);
        setWordStateMap(new Map());
        setRevealedWordIds(new Set());
        setStartAnchorWordId(res.words[0]?.id ?? null);
        setCursorWordId(res.words[0]?.id ?? null);
        onLoaded?.(res);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Unable to load Mushaf page.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [pageNumber, reloadNonce, onLoaded]);

  // Project live ASR cursor updates into wordStateMap + sliding window lock
  useEffect(() => {
    if (!data || !liveRecitedWord) return;
    const targetId = `${liveRecitedWord.surah}:${liveRecitedWord.ayah}:${liveRecitedWord.wordIndex}`;
    const exists = data.words.some((w) => w.id === targetId);
    if (!exists) return;

    setCursorWordId(targetId);
    setRevealedWordIds((prev) => {
      const next = new Set(prev);
      const curIdx = data.words.findIndex((w) => w.id === targetId);
      for (let i = 0; i <= curIdx; i += 1) {
        if (data.words[i]) next.add(data.words[i].id);
      }
      return next;
    });
    setWordStateMap((prev) => {
      const next = new Map(prev);
      const curIdx = data.words.findIndex((w) => w.id === targetId);
      for (let i = 0; i <= curIdx; i += 1) {
        const w = data.words[i];
        const existing = next.get(w.id);
        if (existing?.locked) continue;
        const isErr =
          w.ayahNumber === liveRecitedWord.ayah &&
          w.surahNumber === liveRecitedWord.surah &&
          liveRecitedWord.flaggedErrorIndices?.includes(w.wordIndex);
        if (isErr && existing?.status !== 'bad') {
          recordMistake({
            id: `${sessionIdRef.current}-${w.id}`,
            sessionId: sessionIdRef.current,
            mode: recitationReviewMode,
            surah: w.surahNumber,
            ayah: w.ayahNumber,
            wordKey: w.id,
            wordIndex: w.wordIndex,
            mistakeType: recitationReviewMode === 'hifz_tarteel' ? 'substituted' : 'tajweed_makhraj',
            expectedText: w.plainText || w.text,
            heardText: existing?.spokenText || existing?.heardText || 'Mismatch',
            timestampMs: Date.now(),
          });
        }
        const status: WordRecitationState['status'] = isErr
          ? 'bad'
          : i === curIdx
            ? 'near'
            : 'ok';
        next.set(w.id, {
          ...existing,
          status,
          flashUntil: isErr && existing?.status !== 'bad' ? Date.now() + 1800 : existing?.flashUntil,
        });
      }
      const locked = applySlidingWindowLock(data.words, next, curIdx + 1);
      // Auto-advance to next Mushaf page in full_page mode when final word locks
      const lastWord = data.words[data.words.length - 1];
      if (
        isReciting &&
        sessionScope === 'full_page' &&
        !hifzHaltOnMistake &&
        lastWord &&
        locked.nextMap.get(lastWord.id)?.locked &&
        pageNumber < 604
      ) {
        onNavigatePageSilent?.(pageNumber + 1);
      }
      return locked.nextMap;
    });
  }, [
    data,
    liveRecitedWord,
    recordMistake,
    recitationReviewMode,
    isReciting,
    sessionScope,
    hifzHaltOnMistake,
    pageNumber,
    onNavigatePageSilent,
  ]);

  const hydratedWords = useHydratedMushafWords(data?.words ?? [], {
    wordStateMap,
    mode,
    hideLevel,
    revealedWordIds,
    memorizedAyahKeys,
  });

  // Sync Word Alignment telemetry to Dev X-Ray
  useEffect(() => {
    let locked = 0;
    let ok = 0;
    let near = 0;
    let bad = 0;
    let hidden = 0;
    for (const w of hydratedWords) {
      if (w.locked) locked += 1;
      if (w.recitationStatus === 'ok') ok += 1;
      else if (w.recitationStatus === 'near') near += 1;
      else if (w.recitationStatus === 'bad') bad += 1;
      else if (w.recitationStatus === 'hidden') hidden += 1;
    }
    useDevConsoleStore.getState().pulseWordAlignmentTelemetry({
      cursorWordId,
      startAnchorWordId,
      transcriptCutIndex: transcriptCutIndexRef.current,
      counts: { locked, ok, near, bad, hidden },
    });
  }, [hydratedWords, cursorWordId, startAnchorWordId]);

  const repeatFromWord = useCallback(
    (ayahKey: string, wordIndex: number) => {
      if (!data) return;
      const result = computeRepeatFromWordState({
        words: data.words,
        wordStateMap,
        completedAyahKeys,
        ayahWindowsByKey,
        rawHypothesisLength: transcriptCutIndexRef.current,
        targetAyahKey: ayahKey,
        targetWordIndex: wordIndex,
      });
      setWordStateMap(result.nextMap);
      setCompletedAyahKeys(result.nextCompletedAyahKeys);
      setAyahWindowsByKey(result.nextAyahWindowsByKey);
      transcriptCutIndexRef.current = result.transcriptCutIndex;
      setCursorWordId(result.cursorWordId);
      if (mode === 'memorize') {
        setRevealedWordIds(new Set());
      }
      useDevConsoleStore.getState().logRepeatTrigger(result.cursorWordId, result.rewoundWordCount);
    },
    [data, wordStateMap, completedAyahKeys, ayahWindowsByKey, mode]
  );

  const handleSmartRepeat = useCallback(() => {
    if (!data || data.words.length === 0) return;
    const curWord = data.words.find((w) => w.id === cursorWordId) ?? data.words[0];
    const target = findSmartRepeatTarget({
      words: data.words,
      wordStateMap,
      cursorAyahKey: curWord.ayahKey,
      cursorWordIndex: curWord.wordIndex,
    });
    repeatFromWord(target.ayahKey, target.wordIndex);
  }, [data, cursorWordId, wordStateMap, repeatFromWord]);

  const revealNextHint = useCallback(() => {
    if (!cursorWordId) return;
    setRevealedWordIds((prev) => {
      const next = new Set(prev);
      next.add(cursorWordId);
      return next;
    });
  }, [cursorWordId]);

  const playMushafReadAyah = useCallback(
    (surahNum: number, ayahNum: number) => {
      const st = useAudioStore.getState();
      st.setCurrentTrack(surahNum, ayahNum);
      st.play();
      unlockAudioSync();
      playQariAyahSync({
        reciterIdOrSlug: st.activeReciter.id,
        surah: surahNum,
        ayah: ayahNum,
        volume: st.volume,
        playbackRate: st.playbackSpeed,
        onPlaying: () => {
          const cur = useAudioStore.getState();
          cur.play();
          const next = nextAyahRef({ surah: surahNum, ayah: ayahNum });
          if (cur.autoAdvance && next) {
            preloadQariAyah(cur.activeReciter.id, next.surah, next.ayah);
          }
        },
        onError: () => {
          useAudioStore.getState().pause();
        },
        onEnded: () => {
          const cur = useAudioStore.getState();
          const decision = resolveNextAyahOnEnded({
            current: { surah: surahNum, ayah: ayahNum },
            userPaused: cur.userPaused,
            shouldRepeatAyah: !cur.userPaused && cur.consumeAyahRepeat(),
            repeatMode: cur.repeatMode,
            autoAdvance: cur.autoAdvance,
          });
          if ((decision.action === 'repeat_ayah' || decision.action === 'advance') && decision.next) {
            const nextKey = `${decision.next.surah}:${decision.next.ayah}`;
            const onCurrentPage = data?.words.some((w) => w.ayahKey === nextKey);
            if (!onCurrentPage && onNavigatePageSilent && data) {
              onNavigatePageSilent(Math.min(604, data.pageNumber + 1));
            }
            playMushafReadAyah(decision.next.surah, decision.next.ayah);
          } else {
            cur.pause();
          }
        },
      });
    },
    [data, onNavigatePageSilent]
  );

  const handleWordClick = useCallback(
    (word: MushafWord) => {
      if (isReciting) {
        if (word.status === 'bad') {
          repeatFromWord(word.ayahKey, word.wordIndex);
          toast('Recite again from this word');
        }
        return;
      }

      const hydrated = hydratedWords.find((hw) => hw.id === word.id) ?? (word as HydratedMushafWord);
      if (hydrated.status === 'bad' || hydrated.status === 'missed') {
        setSelectedMistakeWord(hydrated);
        return;
      }

      if (mode === 'recite' || mode === 'memorize') {
        setStartAnchorWordId(word.id);
        setCursorWordId(word.id);
        return;
      }

      // Read mode: play Qari audio for this ayah with auto-advance
      playMushafReadAyah(word.surahNumber, word.ayahNumber);
    },
    [isReciting, hydratedWords, mode, repeatFromWord, playMushafReadAyah]
  );

  const handleAyahBadgeClick = useCallback(
    (surah: number, ayah: number, ayahKey: string) => {
      if (isReciting) {
        repeatFromWord(ayahKey, 0);
        return;
      }
      const ayahWords = (data?.words ?? []).filter((w) => w.ayahKey === ayahKey);
      setStudyTarget({ surah, ayah, words: ayahWords });
    },
    [isReciting, repeatFromWord, data?.words]
  );

  const sessionMistakesForCurrent = useMemo(
    () => mistakeHistoryEntries.filter((e) => e.sessionId === sessionIdRef.current),
    [mistakeHistoryEntries]
  );

  const sessionRecallMetrics = useMemo(
    () =>
      computeSessionRecallMetrics({
        totalExpectedWords: data?.words.length ?? 0,
        entries: sessionMistakesForCurrent,
        sessionId: sessionIdRef.current,
      }),
    [data?.words.length, sessionMistakesForCurrent]
  );

  const playSelfSlice = useCallback(
    (startMs = 0) => {
      if (!selfTakeUrl) return;
      const el = getSharedAudioElement();
      if (!el) return;
      el.pause();
      el.src = selfTakeUrl;
      el.currentTime = Math.max(0, startMs / 1000);
      void el.play().catch(() => {});
    },
    [selfTakeUrl]
  );

  const handleDismissWordMistake = useCallback(
    (w: HydratedMushafWord) => {
      const match = sessionMistakesForCurrent.find((e) => e.wordKey === w.id && !e.dismissed);
      if (match) {
        dismissMistake(match.id);
      }
      dismissSessionMistake(w.id);
      setWordStateMap((prev) => {
        const next = new Map(prev);
        next.set(w.id, { status: 'ok', locked: true });
        return next;
      });
    },
    [sessionMistakesForCurrent, dismissMistake, dismissSessionMistake]
  );

  const handleFlagWordAiError = useCallback(
    (w: HydratedMushafWord, note?: string) => {
      const existing = sessionMistakesForCurrent.find((e) => e.wordKey === w.id);
      if (existing) {
        flagAiError(existing.id, note);
      } else {
        const id = `${sessionIdRef.current}-${w.id}`;
        recordMistake({
          id,
          sessionId: sessionIdRef.current,
          mode: recitationReviewMode,
          surah: w.surahNumber,
          ayah: w.ayahNumber,
          wordKey: w.id,
          wordIndex: w.wordIndex,
          mistakeType: 'substituted',
          expectedText: w.plainText || w.text,
          heardText: w.spokenText || w.heardText || 'Mismatch',
          timestampMs: Date.now(),
        });
        flagAiError(id, note);
      }
      toast.success('Flagged AI detection for review');
    },
    [sessionMistakesForCurrent, flagAiError, recordMistake, recitationReviewMode]
  );

  if (loading) {
    return (
      <div className="p-8 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[8px] text-center text-xs text-[var(--ink-muted)]">
        Loading Madani Mushaf Page {pageNumber}...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 border border-[#A8382B]/40 bg-[#A8382B]/10 rounded-[8px] flex flex-wrap items-center justify-between gap-3 text-xs">
        <span className="text-[#A8382B]">{error || 'Unable to load Mushaf page.'}</span>
        <button
          type="button"
          onClick={retry}
          className="px-3 py-1.5 rounded-[4px] bg-[#236B4E] text-[#FAF8F2] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <KhatmahProgressBar
        currentPage={data.pageNumber}
        onAdvancePage={(nextPg) => onNavigatePageSilent?.(nextPg)}
        onOpenNavigator={() => setNavigatorOpen(true)}
      />

      <RecitationModeBar
        reviewMode={recitationReviewMode}
        sessionScope={sessionScope}
        hifzHaltOnMistake={hifzHaltOnMistake}
        hifzTashkeelStrict={hifzTashkeelStrict}
        hideWords={hideWords}
        activeMistakeCount={sessionRecallMetrics.activeMistakeCount}
        computeLocationMode={computeLocationMode}
        serverFallbackActive={serverFallbackActive}
        rangeFromAyah={customRange.fromAyah}
        rangeToAyah={customRange.toAyah}
        onChangeReviewMode={setRecitationReviewMode}
        onChangeComputeLocationMode={setComputeLocationMode}
        onChangeScope={setSessionScope}
        onToggleHaltOnMistake={() => setHifzHaltOnMistake(!hifzHaltOnMistake)}
        onToggleTashkeelStrict={() => setHifzTashkeelStrict(!hifzTashkeelStrict)}
        onToggleHideWords={() => setHideWords(!hideWords)}
        onChangeRange={(fromAyah, toAyah) => setCustomRange({ fromAyah, toAyah })}
        onOpenReviewSummary={() => setReviewSummaryOpen(true)}
      />

      {/* Mode, Hifz Masking, Hint & Smart Repeat Toolbar */}
      <div
        dir="ltr"
        className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono"
      >
        <div className="inline-flex rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] overflow-hidden">
          {(['read', 'recite', 'memorize'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={cn(
                'px-2.5 py-1.5 capitalize cursor-pointer',
                mode === m
                  ? 'bg-[#236B4E] text-[#FAF8F2]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              )}
            >
              {m}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] overflow-hidden">
            {(['light', 'sepia', 'dark'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setMushafTheme(t);
                  saveMushafTheme(t);
                }}
                className={cn(
                  'px-2 py-1 capitalize cursor-pointer',
                  mushafTheme === t
                    ? 'bg-[#B57C24] text-[#FAF8F2]'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                )}
              >
                {t}
              </button>
            ))}
          </div>

          {mode === 'memorize' && (
            <>
              <div className="inline-flex rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] overflow-hidden">
                {(['show', 'half', 'all'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setHideLevel(lvl)}
                    className={cn(
                      'px-2 py-1 capitalize inline-flex items-center gap-1 cursor-pointer',
                      hideLevel === lvl
                        ? 'bg-[#B57C24] text-[#FAF8F2]'
                        : 'text-[var(--ink-secondary)]'
                    )}
                  >
                    <Eye className="w-3 h-3" />
                    <span>{lvl}</span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={revealNextHint}
                className="px-2.5 py-1 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] inline-flex items-center gap-1 cursor-pointer"
              >
                <Lightbulb className="w-3.5 h-3.5 text-[#B57C24]" />
                <span>Hint</span>
              </button>
            </>
          )}

          {isReciting && (
            <button
              type="button"
              onClick={handleSmartRepeat}
              className="px-2.5 py-1 rounded-[4px] border border-[#236B4E] bg-[#236B4E]/15 text-[#236B4E] inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Repeat</span>
            </button>
          )}

          <button
            type="button"
            disabled={isReciting}
            onClick={() => {
              const anchorWord =
                data.words.find((w) => w.id === startAnchorWordId) ?? data.words[0];
              const lastAyah = data.ayahs[data.ayahs.length - 1];
              rangePlayer.openModal(
                anchorWord
                  ? { surah: anchorWord.surahNumber, ayah: anchorWord.ayahNumber }
                  : undefined,
                lastAyah
                  ? { surah: lastAyah.surahNumber, ayah: lastAyah.ayahNumber }
                  : undefined
              );
            }}
            className="px-2.5 py-1 rounded-[4px] border border-[#236B4E] text-[#236B4E] inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>Listen</span>
          </button>
        </div>
      </div>

      <RangePlayerBar
        isPlaying={rangePlayer.isPlaying}
        isPaused={rangePlayer.isPaused}
        current={rangePlayer.current}
        currentRepeat={rangePlayer.currentRepeat}
        repeatCount={rangePlayer.repeatCount}
        playbackRate={rangePlayer.playbackRate}
        progressIndex={rangePlayer.progressIndex}
        totalAyahs={rangePlayer.totalAyahs}
        playerStatus={rangePlayer.playerStatus}
        shadowRemainingMs={rangePlayer.shadowRemainingMs}
        onPause={rangePlayer.pause}
        onResume={rangePlayer.resume}
        onStop={rangePlayer.stop}
        onSkipShadowPause={rangePlayer.skipShadowPause}
      />

      {/* Isti'adha & Basmalah Pre-Recitation Status Chips */}
      {(mode === 'recite' || mode === 'memorize') && (
        <div dir="rtl" lang="ar" className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className={cn(
              'px-2.5 py-1 rounded-full border font-arabic transition-colors',
              istiMatched
                ? 'border-[#236B4E] bg-[#236B4E]/15 text-[#236B4E]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-muted)]'
            )}
          >
            أعوذ بالله من الشيطان الرجيم
          </span>
          {!(
            data.ayahs[0]?.surahNumber === 1 && data.ayahs[0]?.ayahNumber === 1
          ) &&
            !(
              data.ayahs[0]?.surahNumber === 9 && data.ayahs[0]?.ayahNumber === 1
            ) && (
              <span
                className={cn(
                  'px-2.5 py-1 rounded-full border font-arabic transition-colors',
                  basmMatched
                    ? 'border-[#236B4E] bg-[#236B4E]/15 text-[#236B4E]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-muted)]'
                )}
              >
                بسم الله الرحمن الرحيم
              </span>
            )}
        </div>
      )}

      <MushafPage
        pageNumber={data.pageNumber}
        juzNumber={data.juzNumber}
        headerSurahName={data.headerSurahName}
        words={hydratedWords}
        showTajweed={showTajweed}
        isReciting={isReciting}
        playingAyahKey={
          rangePlayer.isPlaying || rangePlayer.isPaused
            ? `${rangePlayer.current.surah}:${rangePlayer.current.ayah}`
            : null
        }
        skippedAyahKeys={skippedAyahKeys}
        cursorWordId={cursorWordId}
        startAnchorWordId={startAnchorWordId}
        theme={mushafTheme}
        onWordClick={handleWordClick}
        onAyahBadgeClick={handleAyahBadgeClick}
      />

      <AyahStudySheet
        target={studyTarget}
        isReciting={isReciting}
        onPlayAyah={(s, a) => {
          unlockAudioSync();
          playQariAyahSync({
            reciterIdOrSlug: activeReciter.id,
            surah: s,
            ayah: a,
          });
        }}
        onClose={() => setStudyTarget(null)}
      />

      <PageNavigatorDrawer
        open={navigatorOpen}
        currentPage={data.pageNumber}
        currentSurahName={data.headerSurahName}
        onSelectPage={(pg) => onNavigatePageSilent?.(pg)}
        onClose={() => setNavigatorOpen(false)}
      />

      <WordMistakePopover
        word={selectedMistakeWord}
        isReciting={isReciting}
        reviewMode={recitationReviewMode}
        hasSelfAudio={Boolean(selfTakeUrl)}
        aiErrorFlagged={Boolean(
          selectedMistakeWord &&
            sessionMistakesForCurrent.some(
              (e) => e.wordKey === selectedMistakeWord.id && e.aiErrorFlagged
            )
        )}
        onHearMine={(w) => {
          const entry = sessionMistakesForCurrent.find((e) => e.wordKey === w.id);
          playSelfSlice(entry?.wordSpanMs?.startMs ?? 0);
        }}
        onHearQari={(w) => {
          unlockAudioSync();
          playQariAyahSync({
            reciterIdOrSlug: activeReciter.id,
            surah: w.surahNumber,
            ayah: w.ayahNumber,
          });
        }}
        onRepeatFromHere={repeatFromWord}
        onDismissMistake={handleDismissWordMistake}
        onFlagAiError={handleFlagWordAiError}
        onClose={() => setSelectedMistakeWord(null)}
      />

      <SessionReviewSummaryModal
        open={reviewSummaryOpen}
        pageNumber={data.pageNumber}
        ayahsCoveredCount={data.ayahs.length}
        metrics={sessionRecallMetrics}
        entries={sessionMistakesForCurrent}
        hasSelfAudio={Boolean(selfTakeUrl)}
        onHearMine={(entry) => playSelfSlice(entry.wordSpanMs?.startMs ?? 0)}
        onHearQari={(entry) => {
          unlockAudioSync();
          playQariAyahSync({
            reciterIdOrSlug: activeReciter.id,
            surah: entry.surah,
            ayah: entry.ayah,
          });
        }}
        onJumpToWord={(entry) => {
          const ayahKey = `${entry.surah}:${entry.ayah}`;
          repeatFromWord(ayahKey, entry.wordIndex);
        }}
        onDismissMistake={(id) => {
          const entry = sessionMistakesForCurrent.find((e) => e.id === id);
          dismissMistake(id);
          if (entry) {
            setWordStateMap((prev) => {
              const next = new Map(prev);
              next.set(entry.wordKey, { status: 'ok', locked: true });
              return next;
            });
          }
        }}
        onDrillMissedAyahs={(missedKeys) => {
          if (missedKeys.length === 0) return;
          const first = missedKeys[0];
          const ayahNums = missedKeys
            .map((k) => Number(k.split(':')[1]))
            .filter((n) => Number.isFinite(n));
          if (ayahNums.length > 0) {
            setSessionScope('custom_range');
            setCustomRange({
              fromAyah: Math.min(...ayahNums),
              toAyah: Math.max(...ayahNums),
            });
          }
          repeatFromWord(first, 0);
        }}
        onClose={() => setReviewSummaryOpen(false)}
      />

      <SurahSwitchModal
        match={pendingSwitchMatch}
        onConfirm={(match) => {
          setPendingSwitchMatch(null);
          setIstiMatched(true);
          setBasmMatched(true);
          setSkippedAyahKeys(new Set());
          onNavigatePageSilent?.(match.ref.page);
        }}
        onStay={(match) => {
          const key = `${match.ref.surah}:${match.ref.ayah}`;
          setDismissedSwitchKeys((prev) => new Set(prev).add(key));
          setPendingSwitchMatch(null);
        }}
      />

      <ListenRangeModal
        open={rangePlayer.isOpen}
        from={rangePlayer.from}
        to={rangePlayer.to}
        repeatCount={rangePlayer.repeatCount}
        playbackRate={rangePlayer.playbackRate}
        shadowPauseMultiplier={rangePlayer.shadowPauseMultiplier}
        activePageData={data}
        onChangeRange={(f, t) => {
          rangePlayer.setFrom(f);
          rangePlayer.setTo(t);
        }}
        onChangeRepeatCount={rangePlayer.setRepeatCount}
        onChangePlaybackRate={rangePlayer.setPlaybackRate}
        onChangeShadowPauseMultiplier={rangePlayer.setShadowPauseMultiplier}
        onClose={rangePlayer.closeModal}
        onPlay={rangePlayer.startRange}
      />
    </div>
  );
}
