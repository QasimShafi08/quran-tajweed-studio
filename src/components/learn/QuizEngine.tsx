'use client';
import React, { useState, useEffect } from 'react';
import { CheckCircle, XCircle, Star, ArrowRight, RotateCcw } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { QuizQuestion, QuizResult } from '@/types/learning';
import { Button } from '@/components/ui/Button';
import { ProgressBar } from '@/components/ui/Badge';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/utils';

// ----- Props ------------------------------------------------------------------
interface QuizEngineProps {
  questions: QuizQuestion[];
  onComplete: (result: QuizResult) => void;
  quizId: string;
}

// ----- Local answer state -----------------------------------------------------
interface AnswerRecord {
  questionIndex: number;
  correct: boolean;
  selectedOption: number;
}

// ----- Option button component -----------------------------------------------
interface OptionButtonProps {
  label: string;
  index: number;
  selected: number | null;
  correctIndex: number;
  onSelect: (i: number) => void;
}

function OptionButton({ label, index, selected, correctIndex, onSelect }: OptionButtonProps) {
  const hasAnswered = selected !== null;
  const isSelected = selected === index;
  const isCorrect  = index === correctIndex;

  let stateClass = 'border-gray-200 dark:border-gray-700 hover:border-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 text-gray-900 dark:text-white';
  if (hasAnswered) {
    if (isCorrect) {
      stateClass = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-200';
    } else if (isSelected) {
      stateClass = 'border-red-500 bg-red-50 dark:bg-red-900/30 text-red-800 dark:text-red-200';
    } else {
      stateClass = 'border-gray-200 dark:border-gray-700 text-gray-400 dark:text-gray-600 opacity-60';
    }
  }

  return (
    <button
      onClick={() => !hasAnswered && onSelect(index)}
      disabled={hasAnswered}
      className={cn(
        'w-full flex items-center gap-3 px-4 py-3.5 rounded-xl border-2 text-sm font-medium text-left transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-emerald-500',
        stateClass,
      )}
    >
      <span className={cn(
        'flex-shrink-0 w-6 h-6 rounded-full border-2 flex items-center justify-center text-xs font-bold',
        hasAnswered && isCorrect  ? 'border-emerald-500 bg-emerald-500 text-white' :
        hasAnswered && isSelected ? 'border-red-500 bg-red-500 text-white' :
                                    'border-current'
      )}>
        {hasAnswered && isCorrect  ? <CheckCircle className="w-3.5 h-3.5" /> :
         hasAnswered && isSelected ? <XCircle className="w-3.5 h-3.5" /> :
                                     String.fromCharCode(65 + index)}
      </span>
      <span className={cn(
        'font-quran text-base leading-relaxed',
        // If the option looks like Arabic (starts with an Arabic char), render RTL
      )}
        dir={/[\u0600-\u06FF]/.test(label) ? 'rtl' : 'ltr'}
        lang={/[\u0600-\u06FF]/.test(label) ? 'ar' : undefined}
      >
        {label}
      </span>
    </button>
  );
}

// ----- Question renderer ------------------------------------------------------
interface QuestionViewProps {
  question: QuizQuestion;
  selected: number | null;
  onSelect: (i: number) => void;
}

function QuestionView({ question, selected, onSelect }: QuestionViewProps) {
  if (question.type === 'translation_match') {
    return (
      <div className="space-y-5">
        <div className="text-center py-4">
          <p className="text-xs uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-2 font-medium">
            What does this mean?
          </p>
          <p
            className="font-quran font-bold text-5xl text-gray-900 dark:text-white leading-relaxed"
            dir="rtl"
            lang="ar"
          >
            {question.arabic}
          </p>
        </div>
        <div className="space-y-2">
          {question.options.map((opt, i) => (
            <OptionButton
              key={i}
              label={opt}
              index={i}
              selected={selected}
              correctIndex={question.answer}
              onSelect={onSelect}
            />
          ))}
        </div>
      </div>
    );
  }

  if (question.type === 'root_id') {
    return (
      <div className="space-y-5">
        <div className="text-center py-4">
          <p className="text-xs uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-2 font-medium">
            Identify the root
          </p>
          <p
            className="font-quran font-bold text-5xl text-gray-900 dark:text-white leading-relaxed"
            dir="rtl"
            lang="ar"
          >
            {question.word}
          </p>
        </div>
        <div className="space-y-2">
          {question.options.map((opt, i) => (
            <OptionButton
              key={i}
              label={opt}
              index={i}
              selected={selected}
              correctIndex={question.answer}
              onSelect={onSelect}
            />
          ))}
        </div>
      </div>
    );
  }

  if (question.type === 'fill_blank') {
    // Show the Arabic sentence with the first blank highlighted
    const displaySentence = question.arabic;
    return (
      <div className="space-y-5">
        <div className="bg-gray-50 dark:bg-gray-800/60 rounded-2xl p-5 text-center">
          <p className="text-xs uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3 font-medium">
            Fill in the blank
          </p>
          <p
            className="font-quran text-2xl text-gray-900 dark:text-white leading-loose"
            dir="rtl"
            lang="ar"
          >
            {displaySentence}
          </p>
        </div>
        <div className="space-y-2">
          {(question.options[0] ?? []).map((opt, i) => (
            <OptionButton
              key={i}
              label={opt}
              index={i}
              selected={selected}
              correctIndex={question.answers[0]}
              onSelect={onSelect}
            />
          ))}
        </div>
      </div>
    );
  }

  if (question.type === 'meaning_select') {
    return (
      <div className="space-y-5">
        <div className="text-center py-4">
          <p className="text-xs uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-2 font-medium">
            Which Arabic word means…
          </p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">
            &ldquo;{question.word}&rdquo;
          </p>
        </div>
        <div className="space-y-2">
          {question.options.map((opt, i) => (
            <OptionButton
              key={i}
              label={opt}
              index={i}
              selected={selected}
              correctIndex={question.answer}
              onSelect={onSelect}
            />
          ))}
        </div>
      </div>
    );
  }

  return null;
}

// ----- Feedback overlay -------------------------------------------------------
function FeedbackOverlay({ correct }: { correct: boolean }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.5 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.5 }}
      className={cn(
        'absolute inset-0 flex items-center justify-center rounded-2xl z-10 pointer-events-none',
        correct ? 'bg-emerald-500/10' : 'bg-red-500/10',
      )}
    >
      {correct
        ? <CheckCircle className="w-20 h-20 text-emerald-500 opacity-80" />
        : <XCircle    className="w-20 h-20 text-red-500 opacity-80" />
      }
    </motion.div>
  );
}

// ----- Stars ------------------------------------------------------------------
function ScoreStars({ percentage }: { percentage: number }) {
  const stars = percentage >= 90 ? 3 : percentage >= 60 ? 2 : 1;
  return (
    <div className="flex justify-center gap-2">
      {[1, 2, 3].map((s) => (
        <Star
          key={s}
          className={cn(
            'w-10 h-10 transition-all',
            s <= stars
              ? 'text-amber-400 fill-amber-400'
              : 'text-gray-200 dark:text-gray-700 fill-current',
          )}
        />
      ))}
    </div>
  );
}

// ----- Results screen ---------------------------------------------------------
interface ResultsScreenProps {
  questions: QuizQuestion[];
  answers: AnswerRecord[];
  onReviewMistakes: () => void;
  onContinue: () => void;
  quizId: string;
  onComplete: (result: QuizResult) => void;
}

function ResultsScreen({ questions, answers, onReviewMistakes, onContinue, quizId, onComplete }: ResultsScreenProps) {
  const total      = questions.length;
  const correct    = answers.filter((a) => a.correct).length;
  const percentage = total > 0 ? Math.round((correct / total) * 100) : 0;
  const mistakes   = answers.filter((a) => !a.correct);

  useEffect(() => {
    const result: QuizResult = {
      quizId,
      score: correct,
      total,
      percentage,
      answers,
      completedAt: new Date().toISOString(),
    };
    onComplete(result);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6 py-4"
    >
      {/* Score ring */}
      <div className="text-center space-y-3">
        <div className="relative inline-flex">
          <svg viewBox="0 0 120 120" width="120" height="120">
            <circle cx="60" cy="60" r="52" fill="none" stroke="#e5e7eb" strokeWidth="10" className="dark:stroke-gray-700" />
            <circle
              cx="60" cy="60" r="52"
              fill="none"
              stroke={percentage >= 70 ? '#10b981' : percentage >= 40 ? '#f59e0b' : '#ef4444'}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 52}
              strokeDashoffset={2 * Math.PI * 52 * (1 - percentage / 100)}
              transform="rotate(-90 60 60)"
              className="transition-all duration-1000"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-bold text-gray-900 dark:text-white">{percentage}%</span>
            <span className="text-xs text-gray-500 dark:text-gray-400">{correct}/{total}</span>
          </div>
        </div>

        <ScoreStars percentage={percentage} />

        <p className="text-lg font-semibold text-gray-900 dark:text-white">
          {percentage >= 90
            ? 'Excellent! 🌟'
            : percentage >= 70
            ? 'Good job! 👍'
            : percentage >= 50
            ? 'Keep practicing!'
            : 'Keep going! You\'ve got this 💪'}
        </p>
      </div>

      {/* Wrong answers breakdown */}
      {mistakes.length > 0 && (
        <div className="rounded-2xl border border-red-100 dark:border-red-900/40 overflow-hidden">
          <div className="bg-red-50 dark:bg-red-900/20 px-4 py-2.5 flex items-center gap-2">
            <XCircle className="w-4 h-4 text-red-500" />
            <span className="text-sm font-semibold text-red-700 dark:text-red-400">
              Missed Questions ({mistakes.length})
            </span>
          </div>
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {mistakes.map((m) => {
              const q = questions[m.questionIndex];
              const arabic =
                'arabic' in q ? q.arabic :
                'word'   in q ? q.word   :
                               'Question';
              const correctIndex =
                'answer'  in q ? q.answer :
                'answers' in q ? q.answers[0] :
                               -1;
              const correctLabel =
                'options' in q && q.options[correctIndex] != null
                  ? (Array.isArray(q.options[0]) ? (q.options as string[][])[0]?.[correctIndex] : q.options[correctIndex])
                  : '—';

              return (
                <div key={m.questionIndex} className="px-4 py-3 space-y-1">
                  <p
                    className="font-quran text-lg text-gray-900 dark:text-white"
                    dir="rtl"
                    lang="ar"
                  >
                    {arabic}
                  </p>
                  <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                    <span>Correct answer:</span>
                    <span className="font-medium text-emerald-600 dark:text-emerald-400">
                      {String(correctLabel)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Action buttons */}
      <div className="flex gap-3">
        {mistakes.length > 0 && (
          <Button
            variant="outline"
            size="md"
            className="flex-1"
            leftIcon={<RotateCcw className="w-4 h-4" />}
            onClick={onReviewMistakes}
          >
            Review Mistakes
          </Button>
        )}
        <Button
          variant="emerald"
          size="md"
          className="flex-1"
          rightIcon={<ArrowRight className="w-4 h-4" />}
          onClick={onContinue}
        >
          Continue
        </Button>
      </div>
    </motion.div>
  );
}

// ----- Main Component ---------------------------------------------------------
export default function QuizEngine({ questions, onComplete, quizId }: QuizEngineProps) {
  const [currentIndex, setCurrentIndex]  = useState(0);
  const [selected, setSelected]          = useState<number | null>(null);
  const [answers, setAnswers]            = useState<AnswerRecord[]>([]);
  const [showFeedback, setShowFeedback]  = useState(false);
  const [showResults, setShowResults]    = useState(false);
  const [direction, setDirection]        = useState<1 | -1>(1);
  // IDs of question indices to review (mistakes)
  const [reviewQueue, setReviewQueue]    = useState<number[] | null>(null);

  const isReviewMode  = reviewQueue !== null;
  const questionPool  = isReviewMode ? reviewQueue.map((i) => questions[i]) : questions;
  const totalQ        = questionPool.length;
  const question      = questionPool[currentIndex] ?? null;
  const progress      = totalQ > 0 ? ((currentIndex + (selected !== null ? 1 : 0)) / totalQ) * 100 : 0;

  // Helper to get correct answer index from any question type
  function getCorrectIndex(q: QuizQuestion): number {
    if (q.type === 'fill_blank')   return q.answers[0];
    return q.answer;
  }

  function handleSelect(optionIndex: number) {
    if (selected !== null || !question) return;
    setSelected(optionIndex);

    const correctIndex = getCorrectIndex(question);
    const isCorrect    = optionIndex === correctIndex;

    // Record answer (map back to original question index)
    const originalIdx = isReviewMode
      ? reviewQueue![currentIndex]
      : currentIndex;

    setAnswers((prev) => [
      ...prev,
      { questionIndex: originalIdx, correct: isCorrect, selectedOption: optionIndex },
    ]);

    setShowFeedback(true);

    // Auto-advance after 1.5s
    setTimeout(() => {
      setShowFeedback(false);
      setSelected(null);
      setDirection(1);

      if (currentIndex + 1 < totalQ) {
        setCurrentIndex((prev) => prev + 1);
      } else {
        setShowResults(true);
      }
    }, 1500);
  }

  function handleReviewMistakes() {
    const mistakeIndices = answers
      .filter((a) => !a.correct)
      .map((a) => a.questionIndex);
    setReviewQueue(mistakeIndices);
    setCurrentIndex(0);
    setSelected(null);
    setAnswers([]);
    setShowResults(false);
  }

  if (showResults) {
    return (
      <div className="rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 p-6">
        <ResultsScreen
          questions={questions}
          answers={answers}
          onReviewMistakes={handleReviewMistakes}
          onContinue={() => onComplete({
            quizId,
            score: answers.filter((a) => a.correct).length,
            total: answers.length,
            percentage: answers.length > 0
              ? Math.round((answers.filter((a) => a.correct).length / answers.length) * 100)
              : 0,
            answers,
            completedAt: new Date().toISOString(),
          })}
          quizId={quizId}
          onComplete={() => { /* already called by ResultsScreen useEffect */ }}
        />
      </div>
    );
  }

  if (!question) return null;

  const questionTypeLabelMap: Record<string, string> = {
    translation_match: 'Translation',
    root_id:           'Root Word',
    fill_blank:        'Fill in the Blank',
    meaning_select:    'Meaning Select',
  };

  return (
    <div className="rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 overflow-hidden shadow-sm">
      {/* ── Header: progress + meta ───────────────────────────────────────── */}
      <div className="px-5 pt-5 pb-3 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
              {currentIndex + 1} / {totalQ}
            </span>
            {isReviewMode && (
              <Badge variant="orange" size="sm">Review Mode</Badge>
            )}
          </div>
          <Badge variant="default" size="sm">
            {questionTypeLabelMap[question.type] ?? question.type}
          </Badge>
        </div>
        <ProgressBar value={progress} variant="emerald" size="md" />
      </div>

      {/* ── Question area ─────────────────────────────────────────────────── */}
      <div className="relative px-5 pb-6 min-h-[340px]">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${isReviewMode ? 'review' : 'quiz'}-${currentIndex}`}
            initial={{ opacity: 0, x: direction * 48 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: direction * -48 }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
          >
            <QuestionView
              question={question}
              selected={selected}
              onSelect={handleSelect}
            />
          </motion.div>
        </AnimatePresence>

        {/* Feedback overlay */}
        <AnimatePresence>
          {showFeedback && selected !== null && (
            <FeedbackOverlay correct={selected === getCorrectIndex(question)} />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
