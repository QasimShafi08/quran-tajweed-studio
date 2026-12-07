'use client';
import React, { Suspense, useState, useEffect } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import VocabCard from '@/components/learn/VocabCard';
import QuizEngine from '@/components/learn/QuizEngine';
import { useLearningStore } from '@/store/learningStore';
import { Play, RotateCcw, CheckCircle, ChevronDown, ChevronUp, Check } from 'lucide-react';
import type { SRSRating, QuizQuestion, QuizResult } from '@/types/learning';
import { cn } from '@/lib/utils';
import { TAJWEED_SYLLABUS, type TajweedModule } from '@/data/tajweedSyllabus';
import {
  loadBaselineStorage,
  type BaselineReport,
  type DiagnosticAxisId,
} from '@/lib/baselineDiagnostic';
import { loadTajweedTestStorage, type TajweedTestReport } from '@/lib/tajweedTest';
import { QuranicArabicStudio } from '@/components/learn/QuranicArabicStudio';
import { HighYieldVocabStudio } from '@/components/learn/HighYieldVocabStudio';
import { QuranicComprehensionView } from '@/components/arabic/QuranicComprehensionView';
import { LearnArabicModeBar } from '@/components/arabic/LearnArabicModeBar';
import type { LearnArabicModeId } from '@/lib/study/learnArabicModes';
import { StudyPlanDashboard } from '@/components/planner/StudyPlanDashboard';
import { RecitationMechanicsStudio } from '@/components/learn/RecitationMechanicsStudio';
import { HifzBlindReviewStudio } from '@/components/hifz/HifzBlindReviewStudio';
import { UstadhGuideBanner } from '@/components/ui/UstadhGuideBanner';
import { QaidaLadderView } from '@/components/learn/QaidaLadderView';
import { useUiMode } from '@/context/UiModeContext';

type LearnSectionTab =
  | 'curriculum'
  | 'foundations'
  | 'hifz'
  | 'arabic'
  | 'vocab'
  | 'comprehension'
  | 'planner';

function LearnQuerySync({
  onSync,
}: {
  onSync: (params: {
    tab: LearnSectionTab | null;
    stage: 1 | 2 | 3 | null;
    roots: string[] | null;
    surah: number | null;
    ayah: number | null;
  }) => void;
}) {
  const sp = useSearchParams();
  const tabParam = sp.get('tab');
  const stageParam = sp.get('stage');
  const rootsParam = sp.get('roots');
  const surahParam = sp.get('surah');
  const ayahParam = sp.get('ayah');
  const onSyncRef = React.useRef(onSync);
  onSyncRef.current = onSync;

  useEffect(() => {
    let tab: LearnSectionTab | null = null;
    if (tabParam === 'arabic') tab = 'arabic';
    else if (tabParam === 'foundations' || tabParam === 'mechanics') tab = 'foundations';
    else if (tabParam === 'hifz' || tabParam === 'blind') tab = 'hifz';
    else if (tabParam === 'vocab' || tabParam === 'high-yield') tab = 'vocab';
    else if (tabParam === 'comprehension') tab = 'comprehension';
    else if (tabParam === 'planner' || tabParam === 'plan' || tabParam === 'analytics') tab = 'planner';
    else if (tabParam === 'curriculum') tab = 'curriculum';

    const st = Number(stageParam);
    const stage: 1 | 2 | 3 | null = st === 1 || st === 2 || st === 3 ? st : null;
    const roots = rootsParam
      ? rootsParam
          .split(',')
          .map((r) => r.trim())
          .filter(Boolean)
      : null;

    const parsedSurah = surahParam ? Number(surahParam) : NaN;
    const surah = Number.isFinite(parsedSurah) && parsedSurah >= 1 && parsedSurah <= 114 ? Math.floor(parsedSurah) : null;
    const parsedAyah = ayahParam ? Number(ayahParam) : NaN;
    const ayah = Number.isFinite(parsedAyah) && parsedAyah >= 1 ? Math.floor(parsedAyah) : null;

    if (roots && roots.length > 0) {
      tab = 'arabic';
    }
    onSyncRef.current({ tab, stage: roots && roots.length > 0 ? 3 : stage, roots, surah, ayah });
  }, [tabParam, stageParam, rootsParam, surahParam, ayahParam]);

  return null;
}

const MODULE_TO_AXIS: Record<string, DiagnosticAxisId> = {
  'makharij-tafkheem': 'tafkheem',
  'sifat-qalqalah': 'qalqalah',
  'noon-sakinah-tanween': 'ghunnah',
  'meem-sakinah-ghunnah': 'ghunnah',
  'madd-rules-counts': 'madd',
  'lam-ra-wasl-waqf': 'makharij',
};

const MASTERY_STORAGE_KEY = 'quranlab_ayah_mastery_v1';
const LEARN_COMPLETED_STORAGE_KEY = 'quranlab_learn_completed_v1';

const VOCAL_ZONES = [
  { id: 'shafatan', label: 'Ash-Shafatan (Lips)', x: 46, y: 112 },
  { id: 'lisan', label: 'Al-Lisan (Tongue)', x: 102, y: 114 },
  { id: 'jawf', label: 'Al-Jawf (Oral Cavity)', x: 112, y: 92 },
  { id: 'khayshum', label: 'Al-Khayshum (Nasal)', x: 110, y: 66 },
  { id: 'halq', label: 'Al-Halq (Throat)', x: 174, y: 130 },
] as const;

const SAMPLE_QUIZ_QUESTIONS: QuizQuestion[] = [
  { type: 'translation_match', arabic: 'اللَّه', options: ['God', 'Lord', 'Prophet', 'Angel'], answer: 0 },
  { type: 'translation_match', arabic: 'رَحِيم', options: ['Mighty', 'Merciful', 'Wise', 'Aware'], answer: 1 },
  { type: 'root_id', word: 'قَالَ', options: ['ق و ل', 'ق ي ل', 'ق ل ب', 'ق و م'], answer: 0 },
  { type: 'meaning_select', word: 'Soul / Self', options: ['رَبّ', 'نَفْس', 'يَوْم', 'عَلَى'], answer: 1 },
  { type: 'translation_match', arabic: 'السَّمَاء', options: ['The Earth', 'The Sea', 'The Sky', 'The Mountain'], answer: 2 },
  { type: 'root_id', word: 'آمَنَ', options: ['ا م م', 'ا م ن', 'ا ي م', 'ا ن م'], answer: 1 },
  { type: 'translation_match', arabic: 'يَوْم', options: ['Night', 'Day', 'Year', 'Month'], answer: 1 },
  { type: 'meaning_select', word: 'From / Of', options: ['عَلَى', 'فِي', 'مِن', 'إِلَى'], answer: 2 },
];

export default function LearnPage() {
  const { uiMode } = useUiMode();
  const [sectionTab, setSectionTab] = useState<LearnSectionTab>('curriculum');
  const [activeTab, setActiveTab] = useState<'syllabus' | 'flashcards' | 'quiz'>('syllabus');
  const [showAnswer, setShowAnswer] = useState(false);
  const [quizMode, setQuizMode] = useState(false);
  const [masteredSet, setMasteredSet] = useState<Set<string>>(new Set());
  const [completedModules, setCompletedModules] = useState<Record<string, { summary: string }>>({});
  const [arabicStageParam, setArabicStageParam] = useState<1 | 2 | 3>(1);
  const [arabicFocusRoots, setArabicFocusRoots] = useState<string[]>([]);
  const [hifzSurahParam, setHifzSurahParam] = useState<number | undefined>(undefined);
  const [hifzAyahParam, setHifzAyahParam] = useState<number | undefined>(undefined);
  const [latestBaseline, setLatestBaseline] = useState<BaselineReport | null>(null);
  const [latestTest, setLatestTest] = useState<TajweedTestReport | null>(null);

  // Interactive conceptual mastery & Teach-Back state
  const [expandedModuleId, setExpandedModuleId] = useState<string>(TAJWEED_SYLLABUS[0].id);
  const [selectedPairIdxByMod, setSelectedPairIdxByMod] = useState<Record<string, number>>({});
  const [triggerChoiceByMod, setTriggerChoiceByMod] = useState<Record<string, number>>({});
  const [mechChoiceByMod, setMechChoiceByMod] = useState<Record<string, number>>({});
  const [teachBackTextByMod, setTeachBackTextByMod] = useState<Record<string, string>>({});
  const [checkFeedbackByMod, setCheckFeedbackByMod] = useState<Record<string, { ok: boolean; msg: string }>>({});

  const {
    flashCards,
    stats,
    currentSession,
    initializeCards,
    startSession,
    nextCard,
    reviewCard,
    getDueCards,
    addXP,
  } = useLearningStore();

  useEffect(() => {
    initializeCards();
    const base = loadBaselineStorage();
    setLatestBaseline(base.latest);
    const tTest = loadTajweedTestStorage();
    setLatestTest(tTest.latest);

    try {
      const raw = window.localStorage.getItem(MASTERY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const s = new Set<string>();
          for (const r of parsed) {
            if (r.status === 'mastered') s.add(`${r.surah}:${r.ayah}`);
          }
          setMasteredSet(s);
        }
      }
      const rawModules = window.localStorage.getItem(LEARN_COMPLETED_STORAGE_KEY);
      if (rawModules) {
        const parsedMod = JSON.parse(rawModules);
        if (parsedMod && typeof parsedMod === 'object') {
          setCompletedModules(parsedMod);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, [initializeCards]);

  const dueCards = getDueCards();
  const currentCardId = currentSession?.cards[currentSession.index];
  const currentCard = currentCardId ? flashCards[currentCardId] : null;

  const handleRate = (rating: SRSRating) => {
    if (!currentCardId) return;
    reviewCard(currentCardId, rating);
    const xpMap: Record<SRSRating, number> = { again: 0, hard: 5, good: 10, easy: 15 };
    addXP(xpMap[rating]);
    setShowAnswer(false);
    nextCard();
  };

  const handleQuizComplete = (result: QuizResult) => {
    addXP(Math.round(result.percentage / 2));
    setQuizMode(false);
  };

  const handleVerifyTeachBack = (mod: TajweedModule) => {
    const lesson = mod.lessons[0];
    const check = lesson?.conceptCheck;
    if (!check) return;

    const trig = triggerChoiceByMod[mod.id];
    const mech = mechChoiceByMod[mod.id];
    if (trig !== check.correctTriggerIdx) {
      setCheckFeedbackByMod((prev) => ({
        ...prev,
        [mod.id]: {
          ok: false,
          msg: 'Re-check the unmarked Arabic phrase: select the exact rule trigger before marking complete.',
        },
      }));
      return;
    }
    if (mech !== check.correctMechanicsIdx) {
      setCheckFeedbackByMod((prev) => ({
        ...prev,
        [mod.id]: {
          ok: false,
          msg: 'Verify the articulatory mechanics ("Why It Happens") explanation before marking complete.',
        },
      }));
      return;
    }

    const customNote = (teachBackTextByMod[mod.id] ?? '').trim();
    const savedSummary = customNote || check.mechanicsOptions[check.correctMechanicsIdx];
    const nextCompleted = {
      ...completedModules,
      [mod.id]: { summary: savedSummary },
    };
    setCompletedModules(nextCompleted);
    try {
      window.localStorage.setItem(LEARN_COMPLETED_STORAGE_KEY, JSON.stringify(nextCompleted));
    } catch {
      // ignore
    }
    addXP(15);
    setCheckFeedbackByMod((prev) => ({
      ...prev,
      [mod.id]: {
        ok: true,
        msg: 'Concept & Teach-Back verified. Module marked complete.',
      },
    }));
  };

  const weakestTestStage = latestTest
    ? [...latestTest.stages].filter((s) => !s.skipped).sort((a, b) => a.score - b.score)[0] ?? null
    : null;
  const weakestAxisId: DiagnosticAxisId | null =
    weakestTestStage?.axis ?? latestBaseline?.weakestAxis ?? null;

  if (uiMode === 'simple') {
    return <QaidaLadderView />;
  }

  return (
    <div
      dir="ltr"
      className="min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--ink-primary)]"
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-7 space-y-6">
        <header className="pb-5 border-b border-[var(--border-hairline)] flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="grid grid-cols-2 sm:inline-flex gap-px bg-[var(--border-hairline)] border border-[var(--border-hairline)] rounded-[4px] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setSectionTab('arabic')}
                  className={cn(
                    'px-3.5 py-2 sm:py-1.5 min-h-[38px] text-xs font-medium transition-colors text-center',
                    sectionTab === 'arabic'
                      ? 'bg-[#236B4E] text-[#FAF8F2]'
                      : 'bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  )}
                >
                  Courses · 3-Stage Arabic
                </button>
                <button
                  type="button"
                  onClick={() => setSectionTab('foundations')}
                  className={cn(
                    'px-3.5 py-2 sm:py-1.5 min-h-[38px] text-xs font-medium transition-colors text-center',
                    sectionTab === 'foundations'
                      ? 'bg-[#236B4E] text-[#FAF8F2]'
                      : 'bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  )}
                >
                  Core Mechanics
                </button>
                <button
                  type="button"
                  onClick={() => setSectionTab('hifz')}
                  className={cn(
                    'px-3.5 py-2 sm:py-1.5 min-h-[38px] text-xs font-medium transition-colors text-center',
                    sectionTab === 'hifz'
                      ? 'bg-[#B57C24] text-[#FAF8F2]'
                      : 'bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  )}
                >
                  Hifz Review
                </button>
                <button
                  type="button"
                  onClick={() => setSectionTab('curriculum')}
                  className={cn(
                    'px-3.5 py-2 sm:py-1.5 min-h-[38px] text-xs font-medium transition-colors text-center',
                    sectionTab === 'curriculum'
                      ? 'bg-[var(--ink-primary)] text-[var(--bg-elevated)]'
                      : 'bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  )}
                >
                  Courses · Tajweed Concepts
                </button>
                <button
                  type="button"
                  onClick={() => setSectionTab('vocab')}
                  className={cn(
                    'px-3.5 py-2 sm:py-1.5 min-h-[38px] text-xs font-medium transition-colors text-center',
                    sectionTab === 'vocab'
                      ? 'bg-[#B57C24] text-[#FAF8F2]'
                      : 'bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  )}
                >
                  Vocabulary Vault
                </button>
                <button
                  type="button"
                  onClick={() => setSectionTab('planner')}
                  className={cn(
                    'px-3.5 py-2 sm:py-1.5 min-h-[38px] text-xs font-medium transition-colors text-center',
                    sectionTab === 'planner'
                      ? 'bg-[var(--ink-primary)] text-[var(--bg-elevated)]'
                      : 'bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  )}
                >
                  Progress &amp; Analytics
                </button>
              </div>
              <Link
                href="/arabic-diagnostic"
                className="px-3 py-2 sm:py-1.5 min-h-[38px] inline-flex items-center border border-[var(--accent-brass)]/60 bg-[var(--bg-elevated)] text-xs font-mono text-[var(--accent-brass)] rounded-[4px] hover:border-[var(--accent-brass)]"
              >
                Placement Test →
              </Link>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-[-0.02em]">
              {sectionTab === 'arabic'
                ? 'Academy · 3-Stage Quranic Arabic'
                : sectionTab === 'foundations'
                ? 'Academy · Core Recitation Mechanics'
                : sectionTab === 'hifz'
                ? 'Academy · Hifz Blind Review & Memory Recall'
                : sectionTab === 'vocab'
                ? 'Academy · High-Yield Vocab Vault (320 Core Roots)'
                : sectionTab === 'comprehension'
                ? 'Academy · Quranic Comprehension & Active Recall'
                : sectionTab === 'planner'
                ? 'Academy · Progress, Heatmap & Analytics'
                : 'Academy · Tajweed Concepts & Teach-Back'}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono text-xs tabular-nums text-[var(--ink-secondary)]">
            <UstadhGuideBanner
              storageKey="academy"
              pillarLabel="Academy"
              accent="emerald"
              steps={[
                {
                  title: '3-Stage Quranic Arabic',
                  detail: 'Start with functional particles, learn R/N/J word endings, and read unvocalized text.',
                },
                {
                  title: 'Vocabulary Review',
                  detail: 'Train 320 high-yield words using flashcards, quizzes, ayah fill-ins, and typed recall.',
                },
                {
                  title: 'Progress & Practice Plan',
                  detail: 'Review your 30-day practice heatmap and daily time-boxed study plan.',
                },
              ]}
            />
            <span>Level {stats.level}</span>
            <span>{stats.xpPoints} XP</span>
            <span>{dueCards.length} due</span>
            <Link
              href="/tajweed-atlas"
              className="px-2.5 py-1.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] text-[10px] uppercase tracking-wider text-[#236B4E] hover:border-[#236B4E]"
            >
              Tajweed Atlas →
            </Link>
          </div>
        </header>

        {/* Sub-track A: Tajweed Curriculum / SRS / Root Quiz */}
        {sectionTab === 'curriculum' && (
          <>
            {/* Tabs */}
            <div className="inline-flex border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] overflow-hidden">
          {(
            [
              { id: 'syllabus', label: 'Tajweed Syllabus' },
              { id: 'flashcards', label: 'Vocabulary SRS' },
              { id: 'quiz', label: 'Root Quiz' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={cn(
                'px-4 py-2 text-xs font-medium transition-colors cursor-pointer',
                activeTab === t.id
                  ? 'bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110]'
                  : 'bg-[#EFECE3] dark:bg-[#1A1816] text-[#635E56] dark:text-[#968E82]'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Conceptual Mastery Syllabus */}
        {activeTab === 'syllabus' && (
          <div className="space-y-4">
            <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="font-mono text-[10px] uppercase tracking-widest text-[#B57C24]">
                  {latestTest
                    ? `Diagnostic #${latestTest.attemptNumber} · ${latestTest.overallScore}%`
                    : latestBaseline
                    ? `Baseline #${latestBaseline.attemptNumber}`
                    : 'Diagnostic Calibration'}
                </div>
                <p className="text-xs text-[#635E56] dark:text-[#968E82]">
                  {latestTest?.lowestStage
                    ? `Priority focus identified: ${latestTest.lowestStage.title} (${latestTest.lowestStage.score}%). Expand any lesson below to verify mechanics before practicing.`
                    : latestBaseline && latestBaseline.weakestAxis
                    ? `Priority focus identified: ${
                        latestBaseline.axes.find((a) => a.axis === latestBaseline.weakestAxis)?.label
                      }.`
                    : 'Run the Tajweed Test to highlight your weakest rules automatically alongside each conceptual lesson.'}
                </p>
              </div>
              <Link
                href="/tajweed-test?mode=quick"
                className="inline-flex items-center justify-center px-3 py-1.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] text-xs font-medium rounded-[2px] shrink-0 hover:border-[#B57C24]"
              >
                {latestTest || latestBaseline ? 'View / Retake Diagnostic' : 'Take Tajweed Test'}
              </Link>
            </div>

            <section className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] divide-y divide-[#DCD6C8] dark:divide-[#2B2824]">
              {[...TAJWEED_SYLLABUS]
                .sort((a, b) => {
                  if (!weakestAxisId) return 0;
                  const aWeak = MODULE_TO_AXIS[a.id] === weakestAxisId ? -1 : 0;
                  const bWeak = MODULE_TO_AXIS[b.id] === weakestAxisId ? -1 : 0;
                  return aWeak - bWeak;
                })
                .map((mod) => {
                  const lesson = mod.lessons[0];
                  const firstEx = lesson?.examples[0];
                  const axisId = MODULE_TO_AXIS[mod.id];
                  const isWeakest = Boolean(weakestAxisId && axisId === weakestAxisId);
                  const isExpanded = expandedModuleId === mod.id;
                  const isCompleted =
                    Boolean(completedModules[mod.id]) ||
                    (firstEx ? masteredSet.has(`${firstEx.surah}:${firstEx.ayah}`) : false);

                  const activeZones = new Set(lesson?.vocalZones ?? []);
                  const pairs = lesson?.minimalPairs ?? [];
                  const activePairIdx = selectedPairIdxByMod[mod.id] ?? 0;
                  const activePair = pairs[activePairIdx] ?? pairs[0];
                  const check = lesson?.conceptCheck;
                  const modFeedback = checkFeedbackByMod[mod.id];

                  return (
                    <div key={mod.id} className="divide-y divide-[#DCD6C8] dark:divide-[#2B2824]">
                      {/* Module Summary Header */}
                      <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-1.5 max-w-2xl">
                          <div className="flex flex-wrap items-center gap-3">
                            <span className="font-mono text-xs tabular-nums text-[#B57C24]">
                              {String(mod.number).padStart(2, '0')}
                            </span>
                            <h2 className="font-display text-lg font-medium tracking-[-0.01em]">
                              {mod.title}
                            </h2>
                            <span
                              className="font-quran text-lg text-[#635E56] dark:text-[#968E82]"
                              dir="rtl"
                              lang="ar"
                            >
                              {mod.arabicTitle}
                            </span>
                            <span
                              className={cn(
                                'font-mono text-[10px] uppercase tracking-wider px-1.5 py-0.5 border rounded-[2px]',
                                isCompleted
                                  ? 'border-[#236B4E] text-[#236B4E]'
                                  : 'border-[#DCD6C8] dark:border-[#2B2824] text-[#635E56] dark:text-[#968E82]'
                              )}
                            >
                              {isCompleted ? 'Completed' : 'Pending'}
                            </span>
                            {isWeakest && (
                              <span className="font-mono text-[10px] uppercase tracking-wider px-1.5 py-0.5 border border-[#B57C24] text-[#B57C24] rounded-[2px]">
                                Priority Focus
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#635E56] dark:text-[#968E82] leading-relaxed">
                            {mod.summary}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setExpandedModuleId(isExpanded ? '' : mod.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] text-xs font-medium rounded-[2px] cursor-pointer hover:border-[#181715] dark:hover:border-[#EDE8DE]"
                          >
                            <span>{isExpanded ? 'Hide Lesson' : 'Mechanics & Check'}</span>
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5 pointer-events-none" strokeWidth={1.5} />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5 pointer-events-none" strokeWidth={1.5} />
                            )}
                          </button>

                          {firstEx && (
                            <Link
                              href={`/surah/${firstEx.surah}?ayah=${firstEx.ayah}&studio=1`}
                              className="inline-flex items-center justify-center px-3.5 py-2 bg-[#236B4E] text-[#F6F3EC] text-xs font-medium rounded-[2px] hover:opacity-90"
                            >
                              Open in Studio →
                            </Link>
                          )}
                        </div>
                      </div>

                      {/* Expanded Conceptual Mechanics + Minimal Pairs + Teach-Back Check */}
                      {isExpanded && lesson && (
                        <div className="p-5 sm:p-6 bg-[#F6F3EC] dark:bg-[#121110] space-y-6">
                          {/* Row 1: Vocal-Tract Schematic + Articulatory Mechanics ("Why It Happens") */}
                          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                            {/* Vocal-Tract Line Schematic */}
                            <div className="md:col-span-4 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] p-4 space-y-2 rounded-[2px]">
                              <div className="font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
                                Vocal-Tract Schematic
                              </div>
                              <svg
                                viewBox="0 0 240 175"
                                className="w-full h-auto text-[#181715] dark:text-[#EDE8DE]"
                                role="img"
                                aria-label="Vocal tract schematic for this Tajweed module"
                              >
                                <path
                                  d="M45,82 Q72,42 135,50 Q188,58 194,110 L194,165"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeOpacity="0.4"
                                  strokeWidth="1.5"
                                />
                                <path
                                  d="M52,98 Q105,74 150,88 Q165,94 166,108"
                                  fill="none"
                                  stroke="#B57C24"
                                  strokeWidth="1.5"
                                />
                                <path
                                  d="M56,118 Q105,100 148,114 Q162,126 162,165"
                                  fill="none"
                                  stroke="#236B4E"
                                  strokeWidth="1.5"
                                />
                                <path
                                  d="M45,98 Q38,106 46,116"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="1.5"
                                />
                                {VOCAL_ZONES.map((z) => {
                                  const highlighted = activeZones.has(z.id);
                                  return (
                                    <g key={z.id}>
                                      <circle
                                        cx={z.x}
                                        cy={z.y}
                                        r={highlighted ? 4.5 : 2.5}
                                        fill={highlighted ? '#236B4E' : '#B57C24'}
                                        fillOpacity={highlighted ? 1 : 0.45}
                                      />
                                      <text
                                        x={z.x + 7}
                                        y={z.y + 3}
                                        fontSize="8"
                                        fontFamily="monospace"
                                        fill="currentColor"
                                        opacity={highlighted ? 1 : 0.5}
                                      >
                                        {z.label.split(' ')[0]}
                                      </text>
                                    </g>
                                  );
                                })}
                              </svg>
                            </div>

                            {/* Why It Happens & Anatomical Cue */}
                            <div className="md:col-span-8 space-y-4">
                              <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] p-4 space-y-2 rounded-[2px]">
                                <div className="font-mono text-[10px] uppercase tracking-widest text-[#B57C24]">
                                  Articulatory Mechanics · Why It Happens
                                </div>
                                <p className="text-xs leading-relaxed text-[#181715] dark:text-[#EDE8DE]">
                                  {lesson.whyItHappens ?? lesson.ruleExplanation}
                                </p>
                                <p className="text-xs leading-relaxed text-[#635E56] dark:text-[#968E82] pt-1 border-t border-[#DCD6C8] dark:border-[#2B2824]">
                                  <strong className="font-mono text-[10px] uppercase tracking-wider mr-1.5 text-[#236B4E]">
                                    Vocal Posture:
                                  </strong>
                                  {lesson.anatomicalCue}
                                </p>
                              </div>

                              {/* Interactive Minimal-Pair Contrast Cards */}
                              {pairs.length > 0 && (
                                <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] p-4 space-y-3 rounded-[2px]">
                                  <div className="font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
                                    Interactive Minimal-Pair Contrasts (Select to Inspect)
                                  </div>
                                  <div className="flex flex-wrap gap-2">
                                    {pairs.map((pair, pidx) => (
                                      <button
                                        key={`${pair.heavy}-${pair.light}`}
                                        type="button"
                                        onClick={() =>
                                          setSelectedPairIdxByMod((prev) => ({
                                            ...prev,
                                            [mod.id]: pidx,
                                          }))
                                        }
                                        className={cn(
                                          'px-3 py-2 border rounded-[2px] text-xs transition-colors cursor-pointer flex items-center gap-2',
                                          activePairIdx === pidx
                                            ? 'border-[#236B4E] bg-[#F6F3EC] dark:bg-[#121110]'
                                            : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC]/50 dark:bg-[#121110]/50 hover:border-[#181715]'
                                        )}
                                      >
                                        <span dir="rtl" lang="ar" className="font-quran text-lg text-[#B57C24]">
                                          {pair.heavy}
                                        </span>
                                        <span className="font-mono text-[10px] text-[#635E56] dark:text-[#968E82]">
                                          vs
                                        </span>
                                        <span dir="rtl" lang="ar" className="font-quran text-lg text-[#236B4E]">
                                          {pair.light}
                                        </span>
                                      </button>
                                    ))}
                                  </div>
                                  {activePair && (
                                    <div className="pt-2 border-t border-[#DCD6C8] dark:border-[#2B2824] text-xs space-y-1">
                                      <div className="font-medium">
                                        {activePair.heavyName} vs. {activePair.lightName}
                                      </div>
                                      <p className="text-[#635E56] dark:text-[#968E82] leading-relaxed">
                                        {activePair.contrastCue}
                                      </p>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Row 2: Interactive Concept & Teach-Back Check */}
                          {check && (
                            <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] p-5 space-y-4 rounded-[2px]">
                              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCD6C8] dark:border-[#2B2824] pb-3">
                                <div>
                                  <div className="font-mono text-[10px] uppercase tracking-widest text-[#236B4E]">
                                    Concept &amp; Teach-Back Verification
                                  </div>
                                  <div className="text-xs text-[#635E56] dark:text-[#968E82] mt-0.5">
                                    {check.referenceLabel}
                                  </div>
                                </div>
                                <div
                                  dir="rtl"
                                  lang="ar"
                                  className="font-quran text-2xl sm:text-3xl leading-[2.1] px-3 py-1 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110]"
                                >
                                  {check.unmarkedArabicPhrase}
                                </div>
                              </div>

                              {/* Step 1: Identify rule/trigger in unmarked text */}
                              <div className="space-y-2">
                                <div className="text-xs font-semibold">1. {check.question}</div>
                                <div className="grid grid-cols-1 gap-1.5">
                                  {check.triggerOptions.map((opt, idx) => (
                                    <button
                                      key={idx}
                                      type="button"
                                      onClick={() =>
                                        setTriggerChoiceByMod((prev) => ({
                                          ...prev,
                                          [mod.id]: idx,
                                        }))
                                      }
                                      className={cn(
                                        'px-3 py-2 text-left text-xs border rounded-[2px] cursor-pointer transition-colors',
                                        triggerChoiceByMod[mod.id] === idx
                                          ? 'border-[#181715] dark:border-[#EDE8DE] bg-[#F6F3EC] dark:bg-[#121110] font-medium'
                                          : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC]/50 dark:bg-[#121110]/40 text-[#635E56] dark:text-[#968E82]'
                                      )}
                                    >
                                      {opt}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              {/* Step 2: Verify 1-sentence plain-English explanation */}
                              <div className="space-y-2">
                                <div className="text-xs font-semibold">
                                  2. Verify the plain-English mechanics:
                                </div>
                                <div className="grid grid-cols-1 gap-1.5">
                                  {check.mechanicsOptions.map((opt, idx) => (
                                    <button
                                      key={idx}
                                      type="button"
                                      onClick={() =>
                                        setMechChoiceByMod((prev) => ({
                                          ...prev,
                                          [mod.id]: idx,
                                        }))
                                      }
                                      className={cn(
                                        'px-3 py-2 text-left text-xs border rounded-[2px] cursor-pointer transition-colors',
                                        mechChoiceByMod[mod.id] === idx
                                          ? 'border-[#236B4E] bg-[#F6F3EC] dark:bg-[#121110] font-medium'
                                          : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC]/50 dark:bg-[#121110]/40 text-[#635E56] dark:text-[#968E82]'
                                      )}
                                    >
                                      {opt}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              {/* Optional Own 1-Sentence Teach-Back */}
                              <div className="space-y-1.5">
                                <label
                                  htmlFor={`tb-${mod.id}`}
                                  className="block font-mono text-[10px] uppercase tracking-wider text-[#635E56] dark:text-[#968E82]"
                                >
                                  Your 1-Sentence Teach-Back Note (Optional): {check.teachBackPrompt}
                                </label>
                                <input
                                  id={`tb-${mod.id}`}
                                  type="text"
                                  value={
                                    teachBackTextByMod[mod.id] ??
                                    completedModules[mod.id]?.summary ??
                                    ''
                                  }
                                  onChange={(e) =>
                                    setTeachBackTextByMod((prev) => ({
                                      ...prev,
                                      [mod.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Type your own 1-sentence summary of why this rule behaves this way…"
                                  className="w-full px-3 py-2 text-[16px] md:text-xs bg-[#F6F3EC] dark:bg-[#121110] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] focus:outline-none focus:border-[#236B4E]"
                                />
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                                <button
                                  type="button"
                                  onClick={() => handleVerifyTeachBack(mod)}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110] text-xs font-medium rounded-[2px] cursor-pointer hover:opacity-90"
                                >
                                  <Check className="w-3.5 h-3.5" strokeWidth={1.5} />
                                  <span>
                                    {isCompleted
                                      ? 'Update Verified Completion'
                                      : 'Verify & Mark Module Complete'}
                                  </span>
                                </button>

                                {modFeedback && (
                                  <span
                                    className={cn(
                                      'text-xs font-medium',
                                      modFeedback.ok ? 'text-[#236B4E]' : 'text-[#A8382B]'
                                    )}
                                  >
                                    {modFeedback.msg}
                                  </span>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
            </section>
          </div>
        )}

        {/* Vocabulary Flashcards */}
        {activeTab === 'flashcards' && (
          <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] p-6">
            {!currentSession ? (
              <div className="text-center py-10 space-y-4">
                {dueCards.length > 0 ? (
                  <>
                    <h2 className="font-display text-xl font-medium">
                      <span className="font-mono tabular-nums">{dueCards.length}</span> vocabulary cards due
                    </h2>
                    <button
                      type="button"
                      onClick={startSession}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-[#236B4E] text-[#F6F3EC] text-xs font-medium rounded-[2px] cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 pointer-events-none" strokeWidth={1.5} />
                      <span>Start SRS Review</span>
                    </button>
                  </>
                ) : (
                  <p className="text-xs text-[#635E56] dark:text-[#968E82]">
                    No vocabulary cards due right now.
                  </p>
                )}
              </div>
            ) : currentCard ? (
              <div className="space-y-4 max-w-xl mx-auto">
                <div className="flex justify-between font-mono text-xs tabular-nums text-[#635E56] dark:text-[#968E82]">
                  <span>
                    Card {currentSession.index + 1} / {currentSession.cards.length}
                  </span>
                </div>
                <VocabCard
                  card={currentCard}
                  showAnswer={showAnswer}
                  onReveal={() => setShowAnswer(true)}
                  onRate={handleRate}
                />
              </div>
            ) : (
              <div className="text-center py-10 space-y-4">
                <CheckCircle className="w-6 h-6 mx-auto text-[#236B4E] pointer-events-none" strokeWidth={1.5} />
                <h2 className="font-display text-xl font-medium">Session Complete</h2>
                <button
                  type="button"
                  onClick={startSession}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-[#236B4E] text-[#F6F3EC] text-xs font-medium rounded-[2px] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 pointer-events-none" strokeWidth={1.5} />
                  <span>New Session</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Quiz */}
        {activeTab === 'quiz' && (
          <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] p-6">
            {quizMode ? (
              <QuizEngine
                questions={SAMPLE_QUIZ_QUESTIONS}
                quizId="vocab-quiz-1"
                onComplete={handleQuizComplete}
              />
            ) : (
              <div className="text-center py-10 space-y-4">
                <h2 className="font-display text-xl font-medium">Quranic Root &amp; Meaning Quiz</h2>
                <p className="text-xs text-[#635E56] dark:text-[#968E82]">
                  {SAMPLE_QUIZ_QUESTIONS.length} questions · Translation matching &amp; root extraction
                </p>
                <button
                  type="button"
                  onClick={() => setQuizMode(true)}
                  className="px-4 py-2 bg-[#236B4E] text-[#F6F3EC] text-xs font-medium rounded-[2px] cursor-pointer"
                >
                  Begin Quiz
                </button>
              </div>
            )}
          </div>
        )}
          </>
        )}

        {/* Sub-track A2: 5-Pillar Core Recitation Mechanics */}
        {sectionTab === 'foundations' && <RecitationMechanicsStudio />}

        {/* Sub-track A3: Hifz Blind Review Studio */}
        {sectionTab === 'hifz' && (
          <HifzBlindReviewStudio initialSurah={hifzSurahParam} initialAyah={hifzAyahParam} />
        )}

        {(sectionTab === 'arabic' || sectionTab === 'vocab' || sectionTab === 'comprehension') && (
          <LearnArabicModeBar
            activeMode={
              sectionTab === 'vocab'
                ? 'vocab'
                : sectionTab === 'comprehension'
                ? 'comprehension'
                : arabicStageParam === 3
                ? 'fsrs_review'
                : 'patterns'
            }
            onSelectMode={(mode: LearnArabicModeId) => {
              if (mode === 'vocab') {
                setSectionTab('vocab');
              } else if (mode === 'comprehension') {
                setSectionTab('comprehension');
              } else if (mode === 'fsrs_review') {
                setArabicStageParam(3);
                setSectionTab('arabic');
              } else {
                setArabicStageParam(1);
                setSectionTab('arabic');
              }
            }}
          />
        )}

        {/* Sub-track B: 3-Stage Quranic Arabic Engine & FSRS Trainer */}
        {sectionTab === 'arabic' && (
          <QuranicArabicStudio
            initialStage={arabicStageParam}
            focusRootIds={arabicFocusRoots}
          />
        )}

        {/* Sub-track C: High-Yield Vocab Vault & 4-Mode Testing Studio */}
        {sectionTab === 'vocab' && <HighYieldVocabStudio />}

        {/* Sub-track C2: Quranic Comprehension & Active Recall Studio */}
        {sectionTab === 'comprehension' && <QuranicComprehensionView />}

        {/* Sub-track D: Unified Progress Ledger & Adaptive Study Planner */}
        {sectionTab === 'planner' && <StudyPlanDashboard />}
      </div>

      <Suspense fallback={null}>
        <LearnQuerySync
          onSync={({ tab, stage, roots, surah, ayah }) => {
            if (tab) setSectionTab(tab);
            if (stage) setArabicStageParam(stage);
            if (roots && roots.length > 0) setArabicFocusRoots(roots);
            if (surah !== null) setHifzSurahParam(surah);
            if (ayah !== null) setHifzAyahParam(ayah);
          }}
        />
      </Suspense>
    </div>
  );
}
