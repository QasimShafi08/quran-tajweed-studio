'use client';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import VocabCard from '@/components/learn/VocabCard';
import QuizEngine from '@/components/learn/QuizEngine';
import { useLearningStore } from '@/store/learningStore';
import { Play, RotateCcw, CheckCircle } from 'lucide-react';
import type { SRSRating, QuizQuestion, QuizResult } from '@/types/learning';
import { cn } from '@/lib/utils';

const MASTERY_STORAGE_KEY = 'quranlab_ayah_mastery_v1';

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

const ARTICULATORY_SYLLABUS = [
  {
    step: '01',
    id: 'makharij',
    title: 'Makharij al-Huruf',
    arabic: 'مخارج الحروف',
    focus: 'Distinguish throat, tongue-tip, and uvular stops across minimal pairs (ع/أ, ح/هـ, ق/ك).',
    surah: 1,
    ayah: 6,
    ayahLabel: '001:006 · Al-Fatihah',
  },
  {
    step: '02',
    id: 'noon-meem',
    title: 'Noon & Meem Sakinah',
    arabic: 'النون والميم الساكنة',
    focus: 'Balance 2-beat nasalization (Ghunnah, Ikhfa, Iqlab) against crisp throat Izhar.',
    surah: 114,
    ayah: 4,
    ayahLabel: '114:004 · An-Nas',
  },
  {
    step: '03',
    id: 'madd',
    title: 'Madd Durations',
    arabic: 'أحكام المدود',
    focus: 'Calibrate natural 2-beat Tabi‘i holds vs. 4–5 beat Muttasil/Munfasil and 6-beat Lazim.',
    surah: 110,
    ayah: 1,
    ayahLabel: '110:001 · An-Nasr',
  },
  {
    step: '04',
    id: 'tafkheem',
    title: 'Tafkheem & Tarqeeq',
    arabic: 'التفخيم والترقيق',
    focus: 'Sustain posterior tongue elevation on Isti‘la letters (خ ص ض غ ط ق ظ) and heavy Raa.',
    surah: 1,
    ayah: 7,
    ayahLabel: '001:007 · Al-Fatihah',
  },
  {
    step: '05',
    id: 'qalqalah',
    title: 'Qalqalah',
    arabic: 'القلقلة',
    focus: 'Release silent ق ط ب ج د cleanly with an un-voweled acoustic bounce at stops.',
    surah: 112,
    ayah: 1,
    ayahLabel: '112:001 · Al-Ikhlas',
  },
];

export default function LearnPage() {
  const [activeTab, setActiveTab] = useState<'syllabus' | 'flashcards' | 'quiz'>('syllabus');
  const [showAnswer, setShowAnswer] = useState(false);
  const [quizMode, setQuizMode] = useState(false);
  const [masteredSet, setMasteredSet] = useState<Set<string>>(new Set());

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
    try {
      const raw = window.localStorage.getItem(MASTERY_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const s = new Set<string>();
        for (const r of parsed) {
          if (r.status === 'mastered') s.add(`${r.surah}:${r.ayah}`);
        }
        setMasteredSet(s);
      }
    } catch {
      // ignore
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

  return (
    <div
      dir="ltr"
      className="min-h-screen bg-[#F6F3EC] dark:bg-[#121110] text-[#181715] dark:text-[#EDE8DE]"
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <header className="pb-5 border-b border-[#DCD6C8] dark:border-[#2B2824] flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-widest text-[#236B4E]">
              Articulatory Progression · Syllabus
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-medium tracking-[-0.02em]">
              Tajweed &amp; Quranic Curriculum
            </h1>
          </div>
          <div className="flex items-center gap-4 font-mono text-xs tabular-nums text-[#635E56] dark:text-[#968E82]">
            <span>Level {stats.level}</span>
            <span>{stats.xpPoints} XP</span>
            <span>{dueCards.length} due</span>
          </div>
        </header>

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

        {/* Articulatory Syllabus */}
        {activeTab === 'syllabus' && (
          <section className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] divide-y divide-[#DCD6C8] dark:divide-[#2B2824]">
            {ARTICULATORY_SYLLABUS.map((stage) => {
              const completed = masteredSet.has(`${stage.surah}:${stage.ayah}`);
              return (
                <div
                  key={stage.id}
                  className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-mono text-xs tabular-nums text-[#B57C24]">
                        {stage.step}
                      </span>
                      <h2 className="font-display text-lg font-medium tracking-[-0.01em]">
                        {stage.title}
                      </h2>
                      <span
                        className="font-quran text-lg text-[#635E56] dark:text-[#968E82]"
                        dir="rtl"
                        lang="ar"
                      >
                        {stage.arabic}
                      </span>
                      <span
                        className={cn(
                          'font-mono text-[10px] uppercase tracking-wider px-1.5 py-0.5 border rounded-[2px]',
                          completed
                            ? 'border-[#236B4E] text-[#236B4E]'
                            : 'border-[#DCD6C8] dark:border-[#2B2824] text-[#635E56] dark:text-[#968E82]'
                        )}
                      >
                        {completed ? 'Completed' : 'Pending'}
                      </span>
                    </div>
                    <p className="text-xs text-[#635E56] dark:text-[#968E82] leading-relaxed">
                      {stage.focus}
                    </p>
                    <div className="font-mono text-[11px] tabular-nums text-[#635E56] dark:text-[#968E82]">
                      Drill Ayah: {stage.ayahLabel}
                    </div>
                  </div>

                  <Link
                    href={`/surah/${stage.surah}?ayah=${stage.ayah}&studio=1`}
                    className="inline-flex items-center justify-center px-4 py-2 bg-[#236B4E] text-[#F6F3EC] text-xs font-medium rounded-[2px] shrink-0 hover:opacity-90"
                  >
                    Open in Studio →
                  </Link>
                </div>
              );
            })}
          </section>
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
      </div>
    </div>
  );
}
