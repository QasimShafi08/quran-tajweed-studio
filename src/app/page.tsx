'use client';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Search,
  Mic,
  Square,
  Loader2,
  ArrowRight,
  X,
  Check,
  BookOpen,
  ClipboardCheck,
  AudioLines,
  Layers,
  MessageSquare,
  Sparkles,
} from 'lucide-react';
import { fetchSurahList } from '@/lib/api/quran';
import { useQuranStore } from '@/store/quranStore';
import { cn } from '@/lib/utils';
import type { Surah } from '@/types/quran';
import { AudioPlayer } from '@/components/audio/AudioPlayer';
import { UstadhGuideBanner } from '@/components/ui/UstadhGuideBanner';
import { loadTajweedTestStorage, type TajweedTestReport } from '@/lib/tajweedTest';
import { getTajweedModel, prefetchTajweedModel } from '@/lib/quranlab/client';
import { unlockWebAudio, formatMicErrorMessage } from '@/lib/audio/iosUnlock';
import {
  loadQuranSearchIndex,
  matchRecitedAyah,
  normalizeArabicForSearch,
  type VoiceSearchMatch,
} from '@/lib/search/voiceSearch';
import {
  buildInitialFsrsDeck,
  FSRS_UPDATED_EVENT,
  getDeckSummaryStats,
  loadFsrsDeck,
  type FsrsDeckState,
} from '@/lib/arabic/fsrsEngine';
import {
  calculateGlobalQuranComprehension,
  calculateSurahComprehension,
} from '@/lib/arabic/comprehensionEngine';
import {
  ARABIC_DIAGNOSTIC_UPDATED_EVENT,
  loadArabicDiagnosticReport,
  type ArabicDiagnosticReport,
} from '@/lib/arabic/arabicDiagnosticEngine';
import {
  CONVERSATION_UPDATED_EVENT,
  getConversationalFluencySummary,
  loadConversationProgress,
  type ConversationalFluencySummary,
} from '@/lib/arabic/conversationStore';
import {
  collectUnifiedTelemetry,
  generateDailyStudyPlan,
  getLocalDateKey,
  loadPlannerPreferences,
  loadTodayCompletedBlockIds,
  PLANNER_UPDATED_EVENT,
  savePlannerPreferences,
  toggleStudyBlockCompletion,
  type DailyStudyPlan,
  type DailyTimeBudget,
  type UnifiedTelemetrySnapshot,
} from '@/lib/planner/studyPlannerEngine';

interface WeakAyahItem {
  surah: number;
  ayah: number;
  accuracy: number;
  mistakes: number;
  status: string;
}

const MASTERY_STORAGE_KEY = 'quranlab_ayah_mastery_v1';

const JUZ_START_SURAHS = [
  { label: 'All Juz', min: 1, max: 114 },
  { label: 'Juz 1–10', min: 1, max: 9 },
  { label: 'Juz 11–20', min: 10, max: 29 },
  { label: 'Juz 21–29', min: 30, max: 77 },
  { label: "Juz 'Amma (30)", min: 78, max: 114 },
];

export default function HomePage() {
  const [filter, setFilter] = useState<'all' | 'Meccan' | 'Medinan'>('all');
  const [juzRangeIdx, setJuzRangeIdx] = useState(0);
  const [search, setSearch] = useState('');
  const [weakAyahs, setWeakAyahs] = useState<WeakAyahItem[]>([]);
  const [masteredBySurah, setMasteredBySurah] = useState<Record<number, number>>({});
  const [latestTajweedTest, setLatestTajweedTest] = useState<TajweedTestReport | null>(null);
  const [fsrsDeck, setFsrsDeck] = useState<FsrsDeckState>(() => buildInitialFsrsDeck(0));
  const [todayPlanSummary, setTodayPlanSummary] = useState<DailyStudyPlan | null>(null);
  const [telemetrySnapshot, setTelemetrySnapshot] = useState<UnifiedTelemetrySnapshot | null>(null);
  const [dailyBudget, setDailyBudget] = useState<DailyTimeBudget>(30);
  const [arabicDiagnostic, setArabicDiagnostic] = useState<ArabicDiagnosticReport | null>(null);
  const [convSummary, setConvSummary] = useState<ConversationalFluencySummary>({
    completedScenarios: 0,
    totalScenarios: 6,
    completedTurns: 0,
    totalTurns: 15,
    spokenAttemptsCount: 0,
    savedPhrasesCount: 0,
    fluencyPercent: 0,
  });

  // Voice Search ("Shazam for Quran") state
  const [voiceSearching, setVoiceSearching] = useState(false);
  const [voiceLoadingEngine, setVoiceLoadingEngine] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [voiceMatches, setVoiceMatches] = useState<VoiceSearchMatch[]>([]);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const voiceSessionRef = React.useRef<{ finish: () => Promise<unknown> } | null>(null);
  const voiceTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const { setSurahList, surahList, readingProgress, lastRead, playback } = useQuranStore();

  const { data: surahs, isLoading } = useQuery<Surah[]>({
    queryKey: ['surahList'],
    queryFn: fetchSurahList,
    staleTime: Infinity,
  });

  useEffect(() => {
    if (surahs) setSurahList(surahs);
  }, [surahs, setSurahList]);

  useEffect(() => {
    const syncHomePlanner = () => {
      const deck = loadFsrsDeck();
      setFsrsDeck(deck);
      const prefs = loadPlannerPreferences();
      setDailyBudget(prefs.dailyMinutes);
      const telemetry = collectUnifiedTelemetry(deck);
      setTelemetrySnapshot(telemetry);
      const completedIds = loadTodayCompletedBlockIds(getLocalDateKey());
      setTodayPlanSummary(
        generateDailyStudyPlan({
          level: prefs.levelSetting,
          dailyMinutes: prefs.dailyMinutes,
          focus: prefs.focus,
          telemetry,
          completedBlockIds: completedIds,
        })
      );
      setArabicDiagnostic(loadArabicDiagnosticReport());
      setConvSummary(getConversationalFluencySummary(loadConversationProgress()));
    };
    syncHomePlanner();
    window.addEventListener(FSRS_UPDATED_EVENT, syncHomePlanner);
    window.addEventListener(PLANNER_UPDATED_EVENT, syncHomePlanner);
    window.addEventListener(ARABIC_DIAGNOSTIC_UPDATED_EVENT, syncHomePlanner);
    window.addEventListener(CONVERSATION_UPDATED_EVENT, syncHomePlanner);

    const tTest = loadTajweedTestStorage();
    setLatestTajweedTest(tTest.latest);
    try {
      const raw = window.localStorage.getItem(MASTERY_STORAGE_KEY);
      if (!raw) {
        return () => {
          window.removeEventListener(FSRS_UPDATED_EVENT, syncHomePlanner);
          window.removeEventListener(PLANNER_UPDATED_EVENT, syncHomePlanner);
          window.removeEventListener(ARABIC_DIAGNOSTIC_UPDATED_EVENT, syncHomePlanner);
          window.removeEventListener(CONVERSATION_UPDATED_EVENT, syncHomePlanner);
        };
      }
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return () => {
          window.removeEventListener(FSRS_UPDATED_EVENT, syncHomePlanner);
          window.removeEventListener(PLANNER_UPDATED_EVENT, syncHomePlanner);
          window.removeEventListener(ARABIC_DIAGNOSTIC_UPDATED_EVENT, syncHomePlanner);
          window.removeEventListener(CONVERSATION_UPDATED_EVENT, syncHomePlanner);
        };
      }
      const weak = parsed
        .filter((r: WeakAyahItem) => r && r.status === 'needs_review')
        .sort((a: WeakAyahItem, b: WeakAyahItem) => a.accuracy - b.accuracy);
      setWeakAyahs(weak);

      const counts: Record<number, number> = {};
      for (const item of parsed) {
        if (item.status === 'mastered') {
          counts[item.surah] = (counts[item.surah] ?? 0) + 1;
        }
      }
      setMasteredBySurah(counts);
    } catch {
      // ignore storage errors
    }
    return () => {
      window.removeEventListener(FSRS_UPDATED_EVENT, syncHomePlanner);
      window.removeEventListener(PLANNER_UPDATED_EVENT, syncHomePlanner);
      window.removeEventListener(ARABIC_DIAGNOSTIC_UPDATED_EVENT, syncHomePlanner);
      window.removeEventListener(CONVERSATION_UPDATED_EVENT, syncHomePlanner);
    };
  }, []);

  const handleBudgetChange = (minutes: DailyTimeBudget) => {
    const prefs = loadPlannerPreferences();
    savePlannerPreferences({ ...prefs, dailyMinutes: minutes });
    setDailyBudget(minutes);
  };

  const handleToggleHomeBlock = (blockId: string, minutes: number) => {
    toggleStudyBlockCompletion(blockId, minutes);
  };

  const fsrsSummary = React.useMemo(() => getDeckSummaryStats(fsrsDeck), [fsrsDeck]);
  const globalComp = React.useMemo(
    () => calculateGlobalQuranComprehension(fsrsDeck),
    [fsrsDeck]
  );

  const juzRange = JUZ_START_SURAHS[juzRangeIdx] ?? JUZ_START_SURAHS[0];

  const displayList: Surah[] = (surahs ?? surahList).filter((s: Surah) => {
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      s.englishName.toLowerCase().includes(q) ||
      s.englishNameTranslation.toLowerCase().includes(q) ||
      s.name.includes(search.trim()) ||
      String(s.number) === q;
    const matchFilter = filter === 'all' || s.revelationType === filter;
    const matchJuz = s.number >= juzRange.min && s.number <= juzRange.max;
    return matchSearch && matchFilter && matchJuz;
  });

  const weakestTop = weakAyahs[0] ?? null;

  const stopVoiceSearch = async () => {
    if (voiceTimeoutRef.current) {
      clearTimeout(voiceTimeoutRef.current);
      voiceTimeoutRef.current = null;
    }
    if (voiceSessionRef.current) {
      try {
        await voiceSessionRef.current.finish();
      } catch {
        // ignore
      }
      voiceSessionRef.current = null;
    }
    setVoiceSearching(false);
  };

  const handleToggleVoiceSearch = async () => {
    if (voiceSearching) {
      await stopVoiceSearch();
      return;
    }
    setVoiceError(null);
    setVoiceMatches([]);
    setVoiceTranscript('');
    setVoiceLoadingEngine(true);

    try {
      await unlockWebAudio();
      const [indexEntries] = await Promise.all([
        loadQuranSearchIndex(),
        prefetchTajweedModel(),
      ]);
      const model = await getTajweedModel();
      setVoiceLoadingEngine(false);

      const session = await model.listen({
        endOnSilenceMs: 1400,
        heads: ['log_probs'],
      });
      voiceSessionRef.current = session;
      setVoiceSearching(true);

      // Cap voice snippet at 6 seconds for crisp 3-6s search turnaround
      voiceTimeoutRef.current = setTimeout(() => {
        if (voiceSessionRef.current) {
          voiceSessionRef.current.finish().catch(() => {});
        }
      }, 6000);

      let latestRawText = '';
      for await (const chunk of session.chunks) {
        if (chunk.decoded.text) {
          latestRawText = chunk.decoded.text;
          const cleanPreview = normalizeArabicForSearch(latestRawText);
          if (cleanPreview) setVoiceTranscript(cleanPreview);
        }
        if (chunk.decoded.isFinal) break;
      }

      if (voiceTimeoutRef.current) {
        clearTimeout(voiceTimeoutRef.current);
        voiceTimeoutRef.current = null;
      }
      await session.finish().catch(() => {});
      voiceSessionRef.current = null;
      setVoiceSearching(false);

      const results = matchRecitedAyah(latestRawText, indexEntries, 3);
      setVoiceMatches(results);
      if (results.length === 0) {
        setVoiceError('Could not confidently match that phrase. Try reciting 4–6 words clearly.');
      }
    } catch (err: unknown) {
      setVoiceLoadingEngine(false);
      setVoiceSearching(false);
      voiceSessionRef.current = null;
      setVoiceError(formatMicErrorMessage(err));
    }
  };

  // Allow instant text-based verse lookup when typing Arabic into the search bar
  const handleSearchChange = (val: string) => {
    setSearch(val);
    if (/[\u0621-\u064A]/.test(val) && val.trim().length >= 4) {
      loadQuranSearchIndex()
        .then((idx) => {
          setVoiceMatches(matchRecitedAyah(val, idx, 3));
        })
        .catch(() => {});
    } else if (!val.trim() && !voiceSearching) {
      setVoiceMatches([]);
    }
  };

  return (
    <div
      dir="ltr"
      className="min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--ink-primary)] pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-12"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 space-y-5">
        {/* 1. Primary Focal Element: Institute Command & Resume Card */}
        <section
          aria-label="Institute Command and Resume Card"
          className="border border-[var(--accent-brass)]/55 bg-[var(--bg-elevated)] rounded-[6px] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
        >
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--accent-brass)] font-semibold">
              <BookOpen className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>Institute Command · Resume Position</span>
              {arabicDiagnostic && (
                <span className="px-1.5 py-0.5 border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] rounded-[3px]">
                  {arabicDiagnostic.placementLevel}
                </span>
              )}
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-[-0.02em]">
              {lastRead ? `Surah ${lastRead.surah} · Ayah ${lastRead.ayah}` : 'Surah Al-Fatihah · Ayah 1'}
            </h1>
            <p className="font-mono text-xs text-[var(--ink-secondary)] tabular-nums flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>
                {fsrsSummary.dueCount > 0
                  ? `${fsrsSummary.dueCount} FSRS root cards due`
                  : 'All FSRS root reviews cleared'}
              </span>
              <span>·</span>
              <span>{globalComp.overallComprehensionPct}% Quran text understood</span>
              {weakestTop && (
                <>
                  <span>·</span>
                  <span className="text-[#B57C24]">
                    Flagged {weakestTop.surah}:{weakestTop.ayah} ({weakestTop.accuracy}%)
                  </span>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              href={
                lastRead
                  ? `/surah/${lastRead.surah}?ayah=${lastRead.ayah}&studio=1`
                  : '/surah/1?ayah=1&studio=1'
              }
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#236B4E] text-[#FAF8F2] text-xs font-medium rounded-[4px] hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              <Mic className="w-3.5 h-3.5 pointer-events-none" strokeWidth={1.6} />
              <span>Continue Reciting →</span>
            </Link>

            <Link
              href="/arabic-diagnostic"
              className={cn(
                'inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] text-xs font-mono font-medium rounded-[4px] transition-colors whitespace-nowrap',
                arabicDiagnostic
                  ? 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] hover:border-[var(--accent-brass)]'
                  : 'border border-[var(--accent-brass)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)]'
              )}
            >
              <Sparkles className="w-3.5 h-3.5 text-[var(--accent-brass)]" strokeWidth={1.6} />
              <span>
                {arabicDiagnostic
                  ? `Diagnostic (${arabicDiagnostic.overallScorePercent}%)`
                  : 'Take 5-Min Arabic Diagnostic'}
              </span>
            </Link>
          </div>
        </section>

        {/* 2. Today's Adaptive Study Plan (15m | 30m | 45m | 60m) */}
        {todayPlanSummary && (
          <section
            aria-label="Today's Adaptive Study Plan"
            className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[6px] p-4 sm:p-5 space-y-3.5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-3">
              <div>
                <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#236B4E] font-semibold">
                  <span>Today&apos;s Adaptive Study Plan · {todayPlanSummary.effectiveLevel}</span>
                </div>
                <p className="font-mono text-xs tabular-nums text-[var(--ink-secondary)] mt-0.5">
                  {todayPlanSummary.completedMinutes} / {todayPlanSummary.totalMinutes} mins completed today
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {([15, 30, 45, 60] as DailyTimeBudget[]).map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => handleBudgetChange(mins)}
                    className={cn(
                      'px-2.5 py-1.5 min-h-[36px] font-mono text-[11px] tabular-nums border rounded-[4px] transition-colors',
                      dailyBudget === mins
                        ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-elevated)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--accent-brass)]'
                    )}
                  >
                    {mins}m
                  </button>
                ))}
                <Link
                  href="/learn?tab=planner"
                  className="px-2.5 py-1.5 min-h-[36px] inline-flex items-center font-mono text-[11px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] hover:border-[var(--accent-brass)]"
                >
                  Full Plan →
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {todayPlanSummary.blocks.map((block) => (
                <div
                  key={block.id}
                  className={cn(
                    'border rounded-[4px] p-3 flex items-start justify-between gap-2.5 transition-colors',
                    block.completed
                      ? 'border-[#236B4E]/40 bg-[#236B4E]/5 opacity-80'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
                  )}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => handleToggleHomeBlock(block.id, block.minutes)}
                      aria-label={`Mark ${block.title} complete`}
                      className={cn(
                        'mt-0.5 w-5 h-5 shrink-0 border rounded-[4px] inline-flex items-center justify-center transition-colors',
                        block.completed
                          ? 'border-[#236B4E] bg-[#236B4E] text-[#FAF8F2]'
                          : 'border-[var(--ink-muted)] bg-transparent hover:border-[var(--ink-primary)]'
                      )}
                    >
                      {block.completed && <Check className="w-3 h-3" strokeWidth={2.5} />}
                    </button>
                    <div className="min-w-0">
                      <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)] tabular-nums">
                        {block.category} · {block.minutes}m
                      </div>
                      <div
                        className={cn(
                          'text-xs font-semibold leading-snug mt-0.5',
                          block.completed && 'line-through'
                        )}
                      >
                        {block.title}
                      </div>
                    </div>
                  </div>

                  <Link
                    href={block.href}
                    className="shrink-0 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-wider border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] hover:border-[var(--accent-brass)]"
                  >
                    Start →
                  </Link>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 3. Four-Pillar Mastery Snapshot (Apple Health Style) */}
        <section aria-label="Four-Pillar Mastery Snapshot" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Pillar 1: Tajweed Integrity */}
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] p-4 flex flex-col justify-between gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                Tajweed Integrity
              </span>
              <ClipboardCheck className="w-3.5 h-3.5 text-[#236B4E]" strokeWidth={1.5} />
            </div>
            <div>
              <div className="font-mono text-2xl font-bold tabular-nums">
                {latestTajweedTest ? `${latestTajweedTest.overallScore}%` : '—'}
              </div>
              <p className="text-[11px] font-mono text-[var(--ink-secondary)] mt-0.5 truncate">
                {telemetrySnapshot?.weakestRule
                  ? `Focus: ${telemetrySnapshot.weakestRule.label}${telemetrySnapshot.weakestRule.scorePct !== null ? ` (${telemetrySnapshot.weakestRule.scorePct}%)` : ''}`
                  : `${weakAyahs.length} ayahs flagged for drill`}
              </p>
            </div>
            <div className="h-1 w-full bg-[var(--bg-subtle)] rounded-[2px] overflow-hidden">
              <div
                className="h-full bg-[#236B4E]"
                style={{ width: `${latestTajweedTest ? latestTajweedTest.overallScore : 0}%` }}
              />
            </div>
          </div>

          {/* Pillar 2: Quranic Comprehension */}
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] p-4 flex flex-col justify-between gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                Quran Comprehension
              </span>
              <Layers className="w-3.5 h-3.5 text-[#236B4E]" strokeWidth={1.5} />
            </div>
            <div>
              <div className="font-mono text-2xl font-bold tabular-nums text-[#236B4E]">
                {globalComp.overallComprehensionPct}%
              </div>
              <p className="text-[11px] font-mono text-[var(--ink-secondary)] mt-0.5 tabular-nums">
                {fsrsSummary.masteredCount} / 320 core roots mastered ({fsrsSummary.knownCount} known)
              </p>
            </div>
            <div className="h-1 w-full bg-[var(--bg-subtle)] rounded-[2px] overflow-hidden">
              <div
                className="h-full bg-[#236B4E]"
                style={{ width: `${Math.min(100, globalComp.overallComprehensionPct)}%` }}
              />
            </div>
          </div>

          {/* Pillar 3: Vocal & Maqam Profile */}
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] p-4 flex flex-col justify-between gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                Vocal &amp; Maqam Profile
              </span>
              <AudioLines className="w-3.5 h-3.5 text-[#B57C24]" strokeWidth={1.5} />
            </div>
            <div>
              <div className="font-mono text-2xl font-bold tabular-nums">
                {telemetrySnapshot?.bestQariContourMatchPct !== null &&
                telemetrySnapshot?.bestQariContourMatchPct !== undefined
                  ? `${telemetrySnapshot.bestQariContourMatchPct}%`
                  : 'Ready'}
              </div>
              <p className="text-[11px] font-mono text-[var(--ink-secondary)] mt-0.5 tabular-nums truncate">
                {telemetrySnapshot?.harakatTempoMsPerBeat
                  ? `${telemetrySnapshot.harakatTempoMsPerBeat} ms/beat · 8 Maqamat`
                  : 'YIN F0 Contour · 8 Canonical Maqamat'}
              </p>
            </div>
            <div className="h-1 w-full bg-[var(--bg-subtle)] rounded-[2px] overflow-hidden">
              <div
                className="h-full bg-[#B57C24]"
                style={{ width: `${telemetrySnapshot?.bestQariContourMatchPct ?? 12}%` }}
              />
            </div>
          </div>

          {/* Pillar 4: Conversational Fluency */}
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] p-4 flex flex-col justify-between gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                Conversational Fluency
              </span>
              <MessageSquare className="w-3.5 h-3.5 text-[#236B4E]" strokeWidth={1.5} />
            </div>
            <div>
              <div className="font-mono text-2xl font-bold tabular-nums">
                {convSummary.fluencyPercent}%
              </div>
              <p className="text-[11px] font-mono text-[var(--ink-secondary)] mt-0.5 tabular-nums">
                {convSummary.completedScenarios}/{convSummary.totalScenarios} scenarios ·{' '}
                {convSummary.savedPhrasesCount} saved
              </p>
            </div>
            <div className="h-1 w-full bg-[var(--bg-subtle)] rounded-[2px] overflow-hidden">
              <div
                className="h-full bg-[#236B4E]"
                style={{ width: `${convSummary.fluencyPercent}%` }}
              />
            </div>
          </div>
        </section>

        {/* Five-Studio Quick Launcher */}
        <section aria-label="Five Studios Directory" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <Link
            href={lastRead ? `/surah/${lastRead.surah}?ayah=${lastRead.ayah}` : '/surah/1'}
            className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[#236B4E] rounded-[4px] p-3.5 space-y-1 transition-colors"
          >
            <div className="flex items-center justify-between text-[#236B4E]">
              <span className="font-mono text-[10px] uppercase tracking-wider">Studio 01</span>
              <BookOpen className="w-3.5 h-3.5" strokeWidth={1.5} />
            </div>
            <div className="font-serif font-semibold text-base">Mushaf Reader</div>
            <p className="text-[11px] text-[var(--ink-secondary)]">
              Reading, Learning &amp; Recitation modes
            </p>
          </Link>

          <Link
            href="/tajweed-test"
            className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[#236B4E] rounded-[4px] p-3.5 space-y-1 transition-colors"
          >
            <div className="flex items-center justify-between text-[#236B4E]">
              <span className="font-mono text-[10px] uppercase tracking-wider">Studio 02</span>
              <ClipboardCheck className="w-3.5 h-3.5" strokeWidth={1.5} />
            </div>
            <div className="font-serif font-semibold text-base">Tajweed Lab</div>
            <p className="text-[11px] text-[var(--ink-secondary)]">
              6/12-stage exam &amp; 2s WAV error ledger
            </p>
          </Link>

          <Link
            href="/training-ground"
            className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--accent-brass)] rounded-[4px] p-3.5 space-y-1 transition-colors"
          >
            <div className="flex items-center justify-between text-[#B57C24]">
              <span className="font-mono text-[10px] uppercase tracking-wider">Studio 03</span>
              <AudioLines className="w-3.5 h-3.5" strokeWidth={1.5} />
            </div>
            <div className="font-serif font-semibold text-base">Vocal Studio</div>
            <p className="text-[11px] text-[var(--ink-secondary)]">
              Pitch ribbon, 8 Maqamat &amp; Qari match
            </p>
          </Link>

          <Link
            href="/conversation"
            className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[#236B4E] rounded-[4px] p-3.5 space-y-1 transition-colors"
          >
            <div className="flex items-center justify-between text-[#236B4E]">
              <span className="font-mono text-[10px] uppercase tracking-wider">Studio 04</span>
              <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.5} />
            </div>
            <div className="font-serif font-semibold text-base">Conversation</div>
            <p className="text-[11px] text-[var(--ink-secondary)]">
              6 Fusha roleplays &amp; mic speaking drills
            </p>
          </Link>

          <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] p-3.5 flex flex-col justify-between gap-1.5">
            <Link href="/learn" className="space-y-1 hover:opacity-85">
              <div className="flex items-center justify-between text-[#236B4E]">
                <span className="font-mono text-[10px] uppercase tracking-wider">Studio 05</span>
                <Layers className="w-3.5 h-3.5" strokeWidth={1.5} />
              </div>
              <div className="font-serif font-semibold text-base">Academy &amp; FSRS</div>
              <p className="text-[11px] text-[var(--ink-secondary)]">
                3-Stage grammar &amp; 320 Vocab Vault
              </p>
            </Link>
            <Link
              href="/arabic-diagnostic"
              className="font-mono text-[10px] uppercase tracking-wider text-[var(--accent-brass)] hover:underline"
            >
              Placement Diagnostic →
            </Link>
          </div>
        </section>

        {/* Instant Filter & Voice Search ("Recite to Find Ayah") */}
        <section className="space-y-3 pb-3 border-b border-[#DCD6C8] dark:border-[#2B2824]">
          <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
            <div className="flex flex-1 gap-2 max-w-xl w-full">
              <div className="relative flex-1 min-w-0">
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#635E56] dark:text-[#968E82] pointer-events-none"
                  strokeWidth={1.5}
                />
                <input
                  type="text"
                  placeholder="Search Surah or paste Arabic phrase..."
                  value={search}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-[16px] md:text-xs bg-[#EFECE3] dark:bg-[#1A1816] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] text-[#181715] dark:text-[#EDE8DE] placeholder:text-[#635E56] dark:placeholder:text-[#968E82] focus:outline-none focus:border-[#236B4E]"
                />
              </div>

              <button
                type="button"
                onClick={handleToggleVoiceSearch}
                disabled={voiceLoadingEngine}
                title="Recite 3–6 seconds of any Ayah to jump straight to it"
                className={cn(
                  'inline-flex items-center gap-1.5 px-3 py-2 border rounded-[2px] font-mono text-[11px] uppercase tracking-wider shrink-0 transition-colors cursor-pointer whitespace-nowrap',
                  voiceSearching
                    ? 'border-[#A8382B] bg-[#A8382B] text-[#F6F3EC]'
                    : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] text-[#181715] dark:text-[#EDE8DE] hover:border-[#236B4E]'
                )}
              >
                {voiceLoadingEngine ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin pointer-events-none" strokeWidth={1.5} />
                ) : voiceSearching ? (
                  <Square className="w-3 h-3 pointer-events-none" strokeWidth={1.5} />
                ) : (
                  <Mic className="w-3.5 h-3.5 text-[#236B4E] pointer-events-none" strokeWidth={1.5} />
                )}
                <span>
                  {voiceLoadingEngine
                    ? 'Loading…'
                    : voiceSearching
                    ? 'Stop'
                    : 'Recite to Find Ayah'}
                </span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Juz Range Filter */}
              <select
                aria-label="Filter by Juz"
                value={juzRangeIdx}
                onChange={(e) => setJuzRangeIdx(Number(e.target.value))}
                className="px-2.5 py-1.5 text-[16px] md:text-xs font-mono bg-[#EFECE3] dark:bg-[#1A1816] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] text-[#181715] dark:text-[#EDE8DE] focus:outline-none focus:border-[#236B4E] cursor-pointer"
              >
                {JUZ_START_SURAHS.map((j, idx) => (
                  <option key={j.label} value={idx}>
                    {j.label}
                  </option>
                ))}
              </select>

              {/* Revelation Filter */}
              <div className="inline-flex border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] overflow-hidden">
                {(['all', 'Meccan', 'Medinan'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFilter(f)}
                    className={cn(
                      'px-3 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer',
                      filter === f
                        ? 'bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110]'
                        : 'bg-[#EFECE3] dark:bg-[#1A1816] text-[#635E56] dark:text-[#968E82] hover:text-[#181715] dark:hover:text-[#EDE8DE]'
                    )}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Voice Search Live Status & Top 3 Matches */}
          {(voiceSearching || voiceTranscript || voiceMatches.length > 0 || voiceError) && (
            <div className="p-3.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] rounded-[2px] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
                  {voiceSearching && (
                    <span className="w-1.5 h-1.5 bg-[#A8382B] animate-pulse inline-block" />
                  )}
                  <span>
                    {voiceSearching
                      ? 'Listening (recite 3–6 seconds)...'
                      : voiceMatches.length > 0
                      ? 'Top Quranic Verse Matches'
                      : 'Voice Search'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setVoiceMatches([]);
                    setVoiceTranscript('');
                    setVoiceError(null);
                  }}
                  aria-label="Clear voice search results"
                  className="p-0.5 text-[#635E56] dark:text-[#968E82] hover:text-[#181715] dark:hover:text-[#EDE8DE] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5 pointer-events-none" strokeWidth={1.5} />
                </button>
              </div>

              {voiceTranscript && (
                <div dir="rtl" lang="ar" className="font-quran text-xl text-[#181715] dark:text-[#EDE8DE]">
                  {voiceTranscript}
                </div>
              )}

              {voiceError && (
                <p className="text-xs text-[#A8382B]">{voiceError}</p>
              )}

              {voiceMatches.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                  {voiceMatches.map((m) => (
                    <Link
                      key={`${m.surah}:${m.ayah}`}
                      href={m.href}
                      className="p-3 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] hover:border-[#236B4E] rounded-[2px] flex flex-col justify-between gap-2 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                        <span className="font-semibold text-[#181715] dark:text-[#EDE8DE]">
                          {m.surahName} {m.surah}:{m.ayah}
                        </span>
                        <span className="text-[#236B4E] tabular-nums">{m.confidencePct}%</span>
                      </div>
                      <p dir="rtl" lang="ar" className="font-quran text-lg leading-relaxed line-clamp-2 text-right">
                        {m.text}
                      </p>
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[#B57C24]">
                        Jump to Ayah →
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* 114-Surah Editorial Index Ledger */}
        <section aria-label="Surah Index Ledger">
          {/* Ledger Column Header */}
          <div className="hidden sm:grid grid-cols-12 gap-4 px-3 py-2 border-b border-[#DCD6C8] dark:border-[#2B2824] font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
            <div className="col-span-1">No.</div>
            <div className="col-span-4">Surah</div>
            <div className="col-span-2">Origin</div>
            <div className="col-span-2">Ayahs &amp; Comprehension</div>
            <div className="col-span-3 text-right">Script</div>
          </div>

          {isLoading ? (
            <div className="py-16 text-center font-mono text-xs text-[#635E56] dark:text-[#968E82]">
              Loading index...
            </div>
          ) : (
            <div className="divide-y divide-[#DCD6C8] dark:divide-[#2B2824] border-b border-[#DCD6C8] dark:border-[#2B2824]">
              {displayList.map((surah) => {
                const progress = readingProgress.find((p) => p.surah === surah.number);
                const masteredCount = masteredBySurah[surah.number] ?? 0;
                const pct =
                  masteredCount > 0
                    ? Math.min(100, Math.round((masteredCount / surah.numberOfAyahs) * 100))
                    : progress?.percentage ?? 0;
                const surahComp = calculateSurahComprehension(surah.number, fsrsDeck);

                return (
                  <Link
                    key={surah.number}
                    href={`/surah/${surah.number}`}
                    className="grid grid-cols-12 gap-3 sm:gap-4 px-3 py-2 items-center hover:bg-[#EFECE3] dark:hover:bg-[#1A1816] transition-colors"
                  >
                    <div className="col-span-2 sm:col-span-1 font-mono text-xs tabular-nums text-[#635E56] dark:text-[#968E82]">
                      {String(surah.number).padStart(3, '0')}
                    </div>

                    <div className="col-span-6 sm:col-span-4 min-w-0">
                      <div className="text-sm font-medium truncate">{surah.englishName}</div>
                      <div className="text-[11px] text-[#635E56] dark:text-[#968E82] truncate">
                        {surah.englishNameTranslation}
                        <span className="sm:hidden font-mono text-[10px] text-[#236B4E] ml-2 tabular-nums">
                          · {surahComp.comprehensionPct}% understood
                        </span>
                      </div>
                    </div>

                    <div className="hidden sm:block sm:col-span-2 font-mono text-[11px] text-[#635E56] dark:text-[#968E82]">
                      {surah.revelationType}
                    </div>

                    <div className="hidden sm:block sm:col-span-2 space-y-1">
                      <div className="flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums text-[#635E56] dark:text-[#968E82]">
                        <span>{surah.numberOfAyahs} ayahs</span>
                        <span
                          className={
                            surahComp.comprehensionPct >= 50
                              ? 'text-[#236B4E]'
                              : 'text-[#B57C24]'
                          }
                        >
                          {surahComp.comprehensionPct}% understood
                        </span>
                      </div>
                      <div className="h-[2px] w-full bg-[#DCD6C8] dark:bg-[#2B2824] overflow-hidden flex">
                        <div
                          className="h-full bg-[#236B4E]"
                          style={{ width: `${surahComp.comprehensionPct}%` }}
                          title={`${surahComp.comprehensionPct}% lexical comprehension`}
                        />
                      </div>
                      {pct > 0 && (
                        <div className="h-[1px] w-full bg-[#DCD6C8] dark:bg-[#2B2824] overflow-hidden">
                          <div
                            className="h-full bg-[#B57C24]"
                            style={{ width: `${pct}%` }}
                            title={`${pct}% recitation mastery`}
                          />
                        </div>
                      )}
                    </div>

                    <div
                      className="col-span-4 sm:col-span-3 text-right font-quran text-xl leading-normal text-[#181715] dark:text-[#EDE8DE]"
                      dir="rtl"
                      lang="ar"
                    >
                      {surah.name}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {(playback.isPlaying || playback.currentTime > 0) && <AudioPlayer />}
      </div>
    </div>
  );
}
