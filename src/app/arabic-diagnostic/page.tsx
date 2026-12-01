'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Layers,
  MessageSquare,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  ARABIC_DIAGNOSTIC_QUESTIONS,
  DIAGNOSTIC_STAGE_METADATA,
  type DiagnosticStageNumber,
} from '../../data/arabicDiagnosticQuestions';
import {
  calibrateFsrsBaselineFromDiagnostic,
  evaluateArabicDiagnostic,
  loadArabicDiagnosticReport,
  saveArabicDiagnosticReport,
  type ArabicDiagnosticReport,
} from '../../lib/arabic/arabicDiagnosticEngine';
import {
  loadFsrsDeck,
  saveFsrsDeck,
} from '../../lib/arabic/fsrsEngine';
import {
  calculateGlobalQuranComprehension,
  calculateSurahComprehension,
} from '../../lib/arabic/comprehensionEngine';

const OPTION_KEYS = ['A', 'B', 'C', 'D'] as const;

export default function ArabicDiagnosticPage() {
  const [savedReport, setSavedReport] = useState<ArabicDiagnosticReport | null>(null);
  const [mode, setMode] = useState<'quiz' | 'results'>('quiz');
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [activeReport, setActiveReport] = useState<ArabicDiagnosticReport | null>(null);
  const [newlyCalibratedCount, setNewlyCalibratedCount] = useState<number>(0);
  const [globalCompPct, setGlobalCompPct] = useState<number>(0);
  const [fatihahCompPct, setFatihahCompPct] = useState<number>(0);

  useEffect(() => {
    const existing = loadArabicDiagnosticReport();
    const deck = loadFsrsDeck();
    const global = calculateGlobalQuranComprehension(deck);
    const fatihah = calculateSurahComprehension(1, deck);
    setGlobalCompPct(global.overallComprehensionPct);
    setFatihahCompPct(fatihah.comprehensionPct);

    if (existing) {
      setSavedReport(existing);
      setActiveReport(existing);
      setMode('results');
    }
  }, []);

  const currentQuestion = ARABIC_DIAGNOSTIC_QUESTIONS[currentIndex];
  const selectedForCurrent = answers[currentQuestion.id];
  const isCurrentAnswered = Boolean(selectedForCurrent);
  const isCurrentCorrect = selectedForCurrent === currentQuestion.correctOptionId;

  const answeredCount = useMemo(
    () => ARABIC_DIAGNOSTIC_QUESTIONS.filter((q) => Boolean(answers[q.id])).length,
    [answers],
  );

  const handleSelectOption = (optionId: string) => {
    if (answers[currentQuestion.id]) return; // lock answer cleanly after reveal
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: optionId }));
  };

  const handleFinishDiagnostic = () => {
    const nowMs = Date.now();
    const report = evaluateArabicDiagnostic(answers, nowMs);
    const deck = loadFsrsDeck();
    const { updatedDeck, newlyMasteredCount } = calibrateFsrsBaselineFromDiagnostic(
      deck,
      report,
      nowMs,
    );
    saveFsrsDeck(updatedDeck);

    const finalizedReport: ArabicDiagnosticReport = {
      ...report,
      calibratedCardCount: newlyMasteredCount > 0 ? newlyMasteredCount : report.calibratedRootIds.length,
    };
    saveArabicDiagnosticReport(finalizedReport);

    const nextGlobal = calculateGlobalQuranComprehension(updatedDeck);
    const nextFatihah = calculateSurahComprehension(1, updatedDeck);
    setGlobalCompPct(nextGlobal.overallComprehensionPct);
    setFatihahCompPct(nextFatihah.comprehensionPct);
    setNewlyCalibratedCount(newlyMasteredCount);
    setSavedReport(finalizedReport);
    setActiveReport(finalizedReport);
    setMode('results');
  };

  const handleNext = () => {
    if (currentIndex < ARABIC_DIAGNOSTIC_QUESTIONS.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      handleFinishDiagnostic();
    }
  };

  const handleRetake = () => {
    setAnswers({});
    setCurrentIndex(0);
    setNewlyCalibratedCount(0);
    setMode('quiz');
  };

  return (
    <div className="min-h-[calc(100dvh-48px)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-16">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 space-y-6">
        {/* Top Archival Masthead */}
        <header className="border-b border-[var(--border-hairline)] pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.22em] text-[#236B4E] font-semibold">
              <ClipboardCheck className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Academy Placement &amp; FSRS Calibration</span>
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-[-0.02em] mt-1">
              Adaptive Arabic Diagnostic
            </h1>
            <p className="text-sm text-[var(--ink-secondary)] mt-1 max-w-2xl">
              18 structured questions across Particles, Nahw Endings (R / N / J), Sarf Forms (I–X), and Unvocalized Classical Reading. Results pre-calibrate your FSRS root mastery baseline.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/learn"
              className="px-3 py-2 min-h-[40px] inline-flex items-center gap-1.5 text-xs font-mono border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--accent-brass)] rounded-[4px]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Academy</span>
            </Link>
            {savedReport && mode === 'quiz' && (
              <button
                type="button"
                onClick={() => {
                  setActiveReport(savedReport);
                  setMode('results');
                }}
                className="px-3 py-2 min-h-[40px] inline-flex items-center gap-1.5 text-xs font-mono border border-[#236B4E]/50 text-[#236B4E] bg-[#236B4E]/10 rounded-[4px]"
              >
                <span>View Saved Result</span>
              </button>
            )}
          </div>
        </header>

        {/* QUIZ MODE */}
        {mode === 'quiz' && (
          <div className="space-y-5">
            {/* 4-Stage Progress Tracker */}
            <div className="bg-[#EFECE3] dark:bg-[#1A1816] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] p-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                <span className="uppercase tracking-wider text-[#57534E] dark:text-[#A39E93]">
                  Question {String(currentIndex + 1).padStart(2, '0')} / {ARABIC_DIAGNOSTIC_QUESTIONS.length}
                </span>
                <span className="text-[#236B4E] dark:text-[#6EE7B7] font-semibold">
                  {answeredCount} Answered • Stage {currentQuestion.stage} of 4
                </span>
              </div>

              {/* Stage indicator grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {([1, 2, 3, 4] as DiagnosticStageNumber[]).map((stageNum) => {
                  const meta = DIAGNOSTIC_STAGE_METADATA[stageNum];
                  const isCurrentStage = currentQuestion.stage === stageNum;
                  const stageQuestions = ARABIC_DIAGNOSTIC_QUESTIONS.filter((q) => q.stage === stageNum);
                  const stageAnswered = stageQuestions.filter((q) => Boolean(answers[q.id])).length;
                  const isComplete = stageAnswered === stageQuestions.length;

                  return (
                    <div
                      key={stageNum}
                      className={`px-2.5 py-2 border rounded-[2px] transition-colors ${
                        isCurrentStage
                          ? 'border-[#141414] dark:border-[#EBE7DF] bg-[#F6F3EC] dark:bg-[#121110]'
                          : isComplete
                            ? 'border-[#236B4E]/40 bg-[#236B4E]/5'
                            : 'border-[#DCD6C8] dark:border-[#2B2824] opacity-75'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] font-mono tabular-nums uppercase tracking-wider">
                        <span className={isCurrentStage ? 'font-bold text-[#141414] dark:text-[#EBE7DF]' : 'text-[#57534E] dark:text-[#A39E93]'}>
                          Stage {stageNum}
                        </span>
                        <span className={isComplete ? 'text-[#236B4E] dark:text-[#6EE7B7]' : 'text-[#8C857B]'}>
                          {stageAnswered}/{stageQuestions.length}
                        </span>
                      </div>
                      <p className="text-[11px] font-medium truncate mt-0.5">{meta.shortTitle}</p>
                    </div>
                  );
                })}
              </div>

              {/* Hairline progress meter */}
              <div className="h-1 w-full bg-[#DCD6C8] dark:bg-[#2B2824] overflow-hidden rounded-[1px]">
                <div
                  className="h-full bg-[#236B4E] dark:bg-[#6EE7B7] transition-all duration-300"
                  style={{
                    width: `${Math.round(((currentIndex + (isCurrentAnswered ? 1 : 0)) / ARABIC_DIAGNOSTIC_QUESTIONS.length) * 100)}%`,
                  }}
                />
              </div>
            </div>

            {/* Active Question Card */}
            <article className="bg-[#EFECE3] dark:bg-[#1A1816] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCD6C8] dark:border-[#2B2824] pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-[0.16em] px-2 py-0.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px]">
                    {currentQuestion.stageTitle}
                  </span>
                  <span className="text-[11px] font-mono text-[#57534E] dark:text-[#A39E93]">
                    {currentQuestion.targetSkill}
                  </span>
                </div>
                {currentQuestion.isUnvocalized && (
                  <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 border border-[#B57C24]/50 text-[#B57C24] dark:text-[#FCD34D] bg-[#B57C24]/10 rounded-[2px]">
                    Unvocalized Reading
                  </span>
                )}
              </div>

              <div className="space-y-4">
                <p className="text-base sm:text-lg font-medium leading-relaxed">
                  {currentQuestion.promptEnglish}
                </p>

                {/* Arabic Stimulus Box */}
                <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] px-4 py-6 rounded-[2px] text-center space-y-2">
                  <p
                    dir="rtl"
                    lang="ar"
                    className="font-arabic text-3xl sm:text-4xl leading-[2.0] text-[#141414] dark:text-[#EBE7DF] select-text"
                  >
                    {currentQuestion.promptArabic}
                  </p>
                  {currentQuestion.referenceSurahAyah && (
                    <p className="text-[11px] font-mono text-[#8C857B]">
                      Reference: {currentQuestion.referenceSurahAyah}
                    </p>
                  )}
                </div>
              </div>

              {/* 4 Option Buttons */}
              <div className="grid grid-cols-1 gap-2.5">
                {currentQuestion.options.map((option, idx) => {
                  const keyLabel = OPTION_KEYS[idx] ?? String(idx + 1);
                  const isSelected = selectedForCurrent === option.id;
                  const isCorrectOption = option.id === currentQuestion.correctOptionId;

                  let rowStyle =
                    'border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] hover:border-[#141414] dark:hover:border-[#EBE7DF]';
                  if (isCurrentAnswered) {
                    if (isCorrectOption) {
                      rowStyle =
                        'border-[#236B4E] bg-[#236B4E]/10 text-[#141414] dark:text-[#EBE7DF]';
                    } else if (isSelected && !isCorrectOption) {
                      rowStyle =
                        'border-[#A8382B] bg-[#A8382B]/10 text-[#141414] dark:text-[#EBE7DF]';
                    } else {
                      rowStyle =
                        'border-[#DCD6C8]/70 dark:border-[#2B2824]/70 bg-[#F6F3EC]/60 dark:bg-[#121110]/60 opacity-65';
                    }
                  }

                  return (
                    <button
                      key={option.id}
                      type="button"
                      disabled={isCurrentAnswered}
                      onClick={() => handleSelectOption(option.id)}
                      className={`w-full min-h-[50px] px-4 py-3 border rounded-[2px] text-left flex items-center justify-between gap-3 transition-colors ${rowStyle}`}
                    >
                      <div className="flex items-start gap-3">
                        <span className="shrink-0 w-6 h-6 inline-flex items-center justify-center border border-[#DCD6C8] dark:border-[#2B2824] font-mono text-xs font-semibold rounded-[2px] bg-[#EFECE3] dark:bg-[#1A1816] mt-0.5">
                          {keyLabel}
                        </span>
                        <span className="text-sm sm:text-base leading-snug">{option.label}</span>
                      </div>
                      {isCurrentAnswered && isCorrectOption && (
                        <CheckCircle2 className="w-4 h-4 shrink-0 text-[#236B4E] dark:text-[#6EE7B7]" />
                      )}
                      {isCurrentAnswered && isSelected && !isCorrectOption && (
                        <XCircle className="w-4 h-4 shrink-0 text-[#A8382B] dark:text-[#FCA5A5]" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Immediate Explanation Banner */}
              {isCurrentAnswered && (
                <div
                  className={`border rounded-[2px] p-4 space-y-1.5 ${
                    isCurrentCorrect
                      ? 'border-[#236B4E]/50 bg-[#236B4E]/10'
                      : 'border-[#B57C24]/50 bg-[#B57C24]/10'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-mono uppercase tracking-wider font-semibold">
                    <span className={isCurrentCorrect ? 'text-[#236B4E] dark:text-[#6EE7B7]' : 'text-[#A8382B] dark:text-[#FCA5A5]'}>
                      {isCurrentCorrect ? 'Verified Correct' : 'Diagnostic Calibration Note'}
                    </span>
                    {isCurrentCorrect && currentQuestion.calibratedRootIds.length > 0 && (
                      <span className="text-[#236B4E] dark:text-[#6EE7B7]">
                        +{currentQuestion.calibratedRootIds.length} FSRS Root Calibrated
                      </span>
                    )}
                  </div>
                  <p className="text-sm leading-relaxed text-[#141414] dark:text-[#EBE7DF]">
                    {currentQuestion.explanation}
                  </p>
                </div>
              )}

              {/* Footer Controls */}
              <div className="flex items-center justify-between pt-2 border-t border-[#DCD6C8] dark:border-[#2B2824]">
                <button
                  type="button"
                  disabled={currentIndex === 0}
                  onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
                  className="px-3.5 py-2.5 min-h-[44px] inline-flex items-center gap-1.5 text-xs font-mono border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px] disabled:opacity-40"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>

                <button
                  type="button"
                  disabled={!isCurrentAnswered}
                  onClick={handleNext}
                  className="px-4 py-2.5 min-h-[44px] inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider font-semibold bg-[#141414] text-[#F6F3EC] dark:bg-[#EBE7DF] dark:text-[#121110] rounded-[2px] disabled:opacity-35"
                >
                  <span>
                    {currentIndex === ARABIC_DIAGNOSTIC_QUESTIONS.length - 1
                      ? 'Finish & Calibrate FSRS'
                      : 'Next Question'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          </div>
        )}

        {/* RESULTS & FSRS CALIBRATION REPORT */}
        {mode === 'results' && activeReport && (
          <div className="space-y-6">
            {/* Primary Placement Result Banner */}
            <section className="bg-[#EFECE3] dark:bg-[#1A1816] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#DCD6C8] dark:border-[#2B2824] pb-4">
                <div>
                  <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.2em] text-[#236B4E] dark:text-[#6EE7B7] font-semibold">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Diagnostic Placement Complete</span>
                  </div>
                  <h2 className="font-serif text-2xl sm:text-3xl font-bold mt-1">
                    {activeReport.placementLevel}
                  </h2>
                  <p className="text-xs font-mono text-[#57534E] dark:text-[#A39E93] mt-1 tabular-nums">
                    Study Track: {activeReport.recommendedStudyLevel} • Completed{' '}
                    {new Date(activeReport.completedAtMs).toLocaleDateString()}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="px-4 py-2.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px] text-center">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[#57534E] dark:text-[#A39E93]">
                      Score
                    </div>
                    <div className="text-xl font-mono font-bold tabular-nums text-[#236B4E] dark:text-[#6EE7B7]">
                      {activeReport.overallScorePercent}%
                    </div>
                    <div className="text-[10px] font-mono text-[#8C857B] tabular-nums">
                      {activeReport.totalCorrect}/{activeReport.totalQuestions} correct
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleRetake}
                    className="px-3.5 py-2.5 min-h-[44px] inline-flex items-center gap-1.5 text-xs font-mono border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] hover:border-[#141414] dark:hover:border-[#EBE7DF] rounded-[2px]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Retake Test</span>
                  </button>
                </div>
              </div>

              {/* FSRS Calibration & Live Comprehension Telemetry */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] p-3.5 rounded-[2px]">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#57534E] dark:text-[#A39E93]">
                    FSRS Baseline Calibrated
                  </div>
                  <div className="text-lg font-mono font-bold tabular-nums mt-1 text-[#236B4E] dark:text-[#6EE7B7]">
                    {newlyCalibratedCount > 0 ? `+${newlyCalibratedCount}` : activeReport.calibratedRootIds.length} Roots
                  </div>
                  <p className="text-xs text-[#57534E] dark:text-[#A39E93] mt-0.5">
                    Verified glue particles &amp; demonstrated roots marked Mastered.
                  </p>
                </div>

                <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] p-3.5 rounded-[2px]">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#57534E] dark:text-[#A39E93]">
                    Live Quran Comprehension
                  </div>
                  <div className="text-lg font-mono font-bold tabular-nums mt-1">
                    {globalCompPct}%
                  </div>
                  <p className="text-xs text-[#57534E] dark:text-[#A39E93] mt-0.5">
                    Real-time token coverage updated across all 114 surahs.
                  </p>
                </div>

                <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] p-3.5 rounded-[2px]">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#57534E] dark:text-[#A39E93]">
                    Al-Fatihah Recognition
                  </div>
                  <div className="text-lg font-mono font-bold tabular-nums mt-1">
                    {fatihahCompPct}%
                  </div>
                  <p className="text-xs text-[#57534E] dark:text-[#A39E93] mt-0.5">
                    Known lexical tokens immediately unlocked in Surah 1.
                  </p>
                </div>
              </div>
            </section>

            {/* 4-Stage Accuracy Matrix */}
            <section className="space-y-2.5">
              <h3 className="text-xs font-mono uppercase tracking-[0.18em] text-[#57534E] dark:text-[#A39E93]">
                Stage-by-Stage Proficiency Matrix
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {activeReport.stageBreakdown.map((stage) => {
                  const statusTone =
                    stage.accuracyPercent >= 75
                      ? 'text-[#236B4E] dark:text-[#6EE7B7]'
                      : stage.accuracyPercent >= 50
                        ? 'text-[#B57C24] dark:text-[#FCD34D]'
                        : 'text-[#A8382B] dark:text-[#FCA5A5]';

                  const barColor =
                    stage.accuracyPercent >= 75
                      ? 'bg-[#236B4E] dark:bg-[#6EE7B7]'
                      : stage.accuracyPercent >= 50
                        ? 'bg-[#B57C24] dark:bg-[#FCD34D]'
                        : 'bg-[#A8382B] dark:bg-[#FCA5A5]';

                  return (
                    <div
                      key={stage.stage}
                      className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] p-4 rounded-[2px] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono uppercase tracking-wider text-[#57534E] dark:text-[#A39E93]">
                          Stage {stage.stage}: {stage.shortTitle}
                        </span>
                        <span className={`text-sm font-mono font-bold tabular-nums ${statusTone}`}>
                          {stage.accuracyPercent}% ({stage.correctCount}/{stage.totalCount})
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-[#DCD6C8] dark:bg-[#2B2824] overflow-hidden rounded-[1px]">
                        <div
                          className={`h-full ${barColor}`}
                          style={{ width: `${stage.accuracyPercent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Recommended Next Modules */}
            <section className="space-y-2.5">
              <h3 className="text-xs font-mono uppercase tracking-[0.18em] text-[#57534E] dark:text-[#A39E93]">
                Recommended Next Modules
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {activeReport.recommendedModules.map((mod) => (
                  <Link
                    key={mod.stageTitle}
                    href={mod.href}
                    className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] hover:border-[#141414] dark:hover:border-[#EBE7DF] p-4 rounded-[2px] flex flex-col justify-between gap-3 transition-colors"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-[#236B4E] dark:text-[#6EE7B7]">
                        {mod.href.includes('conversation') ? (
                          <MessageSquare className="w-3.5 h-3.5" />
                        ) : (
                          <Layers className="w-3.5 h-3.5" />
                        )}
                        <span>Recommended Track</span>
                      </div>
                      <h4 className="font-serif font-semibold text-base">{mod.stageTitle}</h4>
                      <p className="text-xs text-[#57534E] dark:text-[#A39E93] leading-relaxed">
                        {mod.reason}
                      </p>
                    </div>
                    <span className="text-xs font-mono font-semibold text-[#141414] dark:text-[#EBE7DF]">
                      {mod.actionLabel}
                    </span>
                  </Link>
                ))}
              </div>
            </section>

            {/* Quick Nav Back to Mushaf */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/surah/1"
                className="px-4 py-2.5 min-h-[44px] inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider font-semibold bg-[#141414] text-[#F6F3EC] dark:bg-[#EBE7DF] dark:text-[#121110] rounded-[2px]"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Inspect Al-Fatihah Coverage</span>
              </Link>
              <Link
                href="/"
                className="px-4 py-2.5 min-h-[44px] inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] rounded-[2px]"
              >
                <span>Return to Command Center</span>
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
