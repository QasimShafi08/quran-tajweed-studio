'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookmarkCheck,
  BookmarkPlus,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  Languages,
  MessageSquare,
  Mic,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import {
  CONVERSATION_SCENARIOS,
  stripArabicHarakat,
  type ConversationReplyOption,
  type ConversationScenario,
} from '../../data/conversationScenarios';
import {
  buildEmptyConversationProgress,
  getConversationalFluencySummary,
  loadConversationProgress,
  recordConversationTurnPractice,
  saveConversationPhraseToFsrs,
  saveConversationProgress,
  scoreSpokenArabicTake,
  type ConversationProgressState,
  type SpokenClarityResult,
} from '../../lib/arabic/conversationStore';
import { loadFsrsDeck, saveFsrsDeck } from '../../lib/arabic/fsrsEngine';
import { segmentCliticsOffline } from '../../lib/arabic/morphologyService';
import { formatMicErrorMessage, unlockWebAudio } from '../../lib/audio/iosUnlock';
import { useVoiceRecorder } from '../../lib/audio/useVoiceRecorder';

interface DialogueLogEntry {
  turnId: string;
  partnerArabic: string;
  partnerEnglish: string;
  userReplyArabic: string;
  userReplyEnglish: string;
  ustadhFeedback: string;
  clarityScore: number | null;
}

export default function ConversationStudioPage() {
  const [progress, setProgress] = useState<ConversationProgressState>(() =>
    buildEmptyConversationProgress(),
  );
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(
    CONVERSATION_SCENARIOS[0].id,
  );
  const [currentTurnId, setCurrentTurnId] = useState<string | null>(
    CONVERSATION_SCENARIOS[0].startTurnId,
  );
  const [selectedReplyId, setSelectedReplyId] = useState<string | null>(null);
  const [dialogueLog, setDialogueLog] = useState<DialogueLogEntry[]>([]);

  // Pedagogical scaffolding toggles
  const [hideHarakat, setHideHarakat] = useState<boolean>(false);
  const [showEnglish, setShowEnglish] = useState<boolean>(true);
  const [showGrammarBridge, setShowGrammarBridge] = useState<boolean>(true);

  // Mic / spoken clarity feedback state
  const recorder = useVoiceRecorder();
  const [micError, setMicError] = useState<string | null>(null);
  const [spokenResult, setSpokenResult] = useState<SpokenClarityResult | null>(null);
  const [isPlayingTake, setIsPlayingTake] = useState<boolean>(false);
  const audioPlaybackRef = useRef<HTMLAudioElement | null>(null);

  // FSRS save feedback
  const [savedIdsSession, setSavedIdsSession] = useState<Record<string, boolean>>({});
  const [fsrsToast, setFsrsToast] = useState<string | null>(null);

  useEffect(() => {
    const loaded = loadConversationProgress();
    setProgress(loaded);

    const savedMap: Record<string, boolean> = {};
    for (const id of loaded.savedPhraseIds) {
      savedMap[id] = true;
    }
    setSavedIdsSession(savedMap);

    if (
      loaded.lastScenarioId &&
      CONVERSATION_SCENARIOS.some((s) => s.id === loaded.lastScenarioId)
    ) {
      const scen = CONVERSATION_SCENARIOS.find((s) => s.id === loaded.lastScenarioId)!;
      setSelectedScenarioId(scen.id);
      setCurrentTurnId(scen.startTurnId);
    }
  }, []);

  const activeScenario: ConversationScenario = useMemo(
    () =>
      CONVERSATION_SCENARIOS.find((s) => s.id === selectedScenarioId) ??
      CONVERSATION_SCENARIOS[0],
    [selectedScenarioId],
  );

  const activeTurn = currentTurnId ? activeScenario.turns[currentTurnId] ?? null : null;

  const selectedReply: ConversationReplyOption | null = useMemo(() => {
    if (!activeTurn || !selectedReplyId) return activeTurn?.replyOptions[0] ?? null;
    return (
      activeTurn.replyOptions.find((opt) => opt.id === selectedReplyId) ??
      activeTurn.replyOptions[0] ??
      null
    );
  }, [activeTurn, selectedReplyId]);

  const fluencySummary = useMemo(
    () => getConversationalFluencySummary(progress),
    [progress],
  );

  // Root breakdown for the current partner sentence using offline morphology engine
  const inlineRootBridges = useMemo(() => {
    if (!activeTurn) return [];
    const tokens = activeTurn.speakerArabic
      .replace(/[؟!،.؛:]/g, '')
      .split(/\s+/)
      .filter(Boolean);
    const seen = new Set<string>();
    const results: { word: string; root: string; meaning: string; compactId: string }[] = [];

    for (const token of tokens) {
      const seg = segmentCliticsOffline(token);
      if (seg.rootEntry && !seen.has(seg.rootEntry.compactRoot)) {
        seen.add(seg.rootEntry.compactRoot);
        results.push({
          word: token,
          root: seg.rootEntry.root,
          meaning: seg.rootEntry.meaning,
          compactId: seg.rootEntry.compactRoot,
        });
      }
      if (results.length >= 6) break;
    }
    return results;
  }, [activeTurn]);

  const renderArabicText = (arabicText: string) =>
    hideHarakat ? stripArabicHarakat(arabicText) : arabicText;

  const selectScenario = (scenarioId: string) => {
    const scen = CONVERSATION_SCENARIOS.find((s) => s.id === scenarioId);
    if (!scen) return;
    setSelectedScenarioId(scen.id);
    setCurrentTurnId(scen.startTurnId);
    setSelectedReplyId(null);
    setDialogueLog([]);
    setSpokenResult(null);
    setMicError(null);
    recorder.clearRecording();
  };

  const handleToggleRecording = async () => {
    setMicError(null);
    if (recorder.isRecording) {
      const data = await recorder.stopRecording();
      if (data && selectedReply) {
        const score = scoreSpokenArabicTake({
          durationSeconds: data.durationSeconds,
          waveformAmplitudes: data.waveformAmplitudes,
          expectedArabicPhrase: selectedReply.arabic,
        });
        setSpokenResult(score);
      }
      return;
    }

    try {
      setSpokenResult(null);
      await unlockWebAudio();
      await recorder.startRecording();
    } catch (err) {
      setMicError(formatMicErrorMessage(err));
    }
  };

  const handlePlayRecording = () => {
    const url = recorder.recordingData?.url;
    if (!url) return;

    if (audioPlaybackRef.current) {
      audioPlaybackRef.current.pause();
    }
    const audio = new Audio(url);
    audioPlaybackRef.current = audio;
    setIsPlayingTake(true);
    audio.onended = () => setIsPlayingTake(false);
    audio.onerror = () => setIsPlayingTake(false);
    audio.play().catch(() => setIsPlayingTake(false));
  };

  const handleSaveToFsrs = (params: {
    id: string;
    arabic: string;
    meaning: string;
    rootSpaced?: string;
    exampleArabic?: string;
    exampleTranslation?: string;
  }) => {
    const deck = loadFsrsDeck();
    const { updatedDeck, savedCardId } = saveConversationPhraseToFsrs(deck, {
      cardId: params.id,
      arabic: params.arabic,
      meaning: params.meaning,
      rootSpaced: params.rootSpaced,
      exampleArabic: params.exampleArabic,
      exampleTranslation: params.exampleTranslation,
    });
    saveFsrsDeck(updatedDeck);

    const nextProgress: ConversationProgressState = {
      ...progress,
      savedPhraseIds: progress.savedPhraseIds.includes(savedCardId)
        ? progress.savedPhraseIds
        : [...progress.savedPhraseIds, savedCardId],
      updatedAtMs: Date.now(),
    };
    setProgress(nextProgress);
    saveConversationProgress(nextProgress);

    setSavedIdsSession((prev) => ({ ...prev, [savedCardId]: true, [params.id]: true }));
    setFsrsToast(`Saved "${params.meaning}" to FSRS Review Deck`);
    setTimeout(() => setFsrsToast(null), 2600);
  };

  const handleDeliverReply = () => {
    if (!activeTurn || !selectedReply) return;

    const isCompleting = selectedReply.nextTurnId === null;
    const spokeOutLoud = Boolean(recorder.recordingData && recorder.recordingData.durationSeconds > 0.4);

    const updatedProgress = recordConversationTurnPractice(
      progress,
      activeScenario.id,
      activeTurn.id,
      {
        completedScenario: isCompleting,
        spokeOutLoud,
      },
    );
    setProgress(updatedProgress);
    saveConversationProgress(updatedProgress);

    setDialogueLog((prev) => [
      ...prev,
      {
        turnId: activeTurn.id,
        partnerArabic: activeTurn.speakerArabic,
        partnerEnglish: activeTurn.speakerEnglish,
        userReplyArabic: selectedReply.arabic,
        userReplyEnglish: selectedReply.english,
        ustadhFeedback: selectedReply.ustadhFeedback,
        clarityScore: spokenResult?.clarityScore ?? null,
      },
    ]);

    setCurrentTurnId(selectedReply.nextTurnId);
    setSelectedReplyId(null);
    setSpokenResult(null);
    setMicError(null);
    recorder.clearRecording();
  };

  const nextScenario = useMemo(() => {
    const idx = CONVERSATION_SCENARIOS.findIndex((s) => s.id === activeScenario.id);
    if (idx >= 0 && idx + 1 < CONVERSATION_SCENARIOS.length) {
      return CONVERSATION_SCENARIOS[idx + 1];
    }
    return CONVERSATION_SCENARIOS[0];
  }, [activeScenario.id]);

  return (
    <div className="min-h-[calc(100dvh-48px)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 space-y-6">
        {/* Archival Header */}
        <header className="border-b border-[var(--border-hairline)] pb-4 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.22em] text-[#236B4E] font-semibold">
              <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Offline Fusha Roleplay &amp; Speaking Studio</span>
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-[-0.02em] mt-1">
              Conversational Arabic Studio
            </h1>
            <p className="text-sm text-[var(--ink-secondary)] mt-1 max-w-2xl">
              Bridge Quranic roots directly into fluent classical speech across 6 guided scenarios. Toggle harakat visibility, test clarity on mic, and save phrases to FSRS.
            </p>
          </div>

          {/* Live Fluency Telemetry Bar */}
          <div className="grid grid-cols-3 gap-2 shrink-0">
            <div className="px-3 py-2 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px]">
              <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--ink-muted)]">
                Fluency
              </div>
              <div className="text-base font-mono font-bold tabular-nums text-[#236B4E]">
                {fluencySummary.fluencyPercent}%
              </div>
            </div>
            <div className="px-3 py-2 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px]">
              <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--ink-muted)]">
                Scenarios
              </div>
              <div className="text-base font-mono font-bold tabular-nums">
                {fluencySummary.completedScenarios}/{fluencySummary.totalScenarios}
              </div>
            </div>
            <div className="px-3 py-2 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px]">
              <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--ink-muted)]">
                FSRS Saved
              </div>
              <div className="text-base font-mono font-bold tabular-nums">
                {fluencySummary.savedPhrasesCount}
              </div>
            </div>
          </div>
        </header>

        {fsrsToast && (
          <div className="border border-[#236B4E]/50 bg-[#236B4E]/10 px-4 py-2.5 rounded-[2px] text-xs font-mono text-[#236B4E] dark:text-[#6EE7B7] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{fsrsToast}</span>
          </div>
        )}

        {/* Main Workspace Split: Scenarios Sidebar + Active Dialogue Studio */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT: 6 Scenario Selector Cards */}
          <aside className="lg:col-span-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#57534E] dark:text-[#A39E93]">
                6 Progressive Scenarios
              </h2>
              <Link
                href="/arabic-diagnostic"
                className="text-[11px] font-mono text-[#236B4E] dark:text-[#6EE7B7] hover:underline"
              >
                Placement Test →
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
              {CONVERSATION_SCENARIOS.map((scen) => {
                const isSelected = scen.id === activeScenario.id;
                const isCompleted = progress.completedScenarioIds.includes(scen.id);
                const practicedCount = (progress.practicedTurnsByScenario[scen.id] ?? []).length;
                const totalScenarioTurns = Object.keys(scen.turns).length;

                return (
                  <button
                    key={scen.id}
                    type="button"
                    onClick={() => selectScenario(scen.id)}
                    className={`w-full text-left p-3.5 border rounded-[2px] transition-colors ${
                      isSelected
                        ? 'border-[#141414] dark:border-[#EBE7DF] bg-[#EFECE3] dark:bg-[#1A1816]'
                        : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] hover:border-[#8C857B]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[#57534E] dark:text-[#A39E93]">
                        {String(scen.order).padStart(2, '0')} • {scen.level}
                      </span>
                      <span
                        className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 border rounded-[2px] ${
                          isCompleted
                            ? 'border-[#236B4E]/50 text-[#236B4E] dark:text-[#6EE7B7] bg-[#236B4E]/10'
                            : 'border-[#DCD6C8] dark:border-[#2B2824] text-[#8C857B]'
                        }`}
                      >
                        {isCompleted ? 'Completed' : `${practicedCount}/${totalScenarioTurns} turns`}
                      </span>
                    </div>

                    <div className="mt-1.5 flex items-baseline justify-between gap-2">
                      <h3 className="font-serif font-semibold text-sm sm:text-base">{scen.titleEn}</h3>
                      <span dir="rtl" lang="ar" className="font-arabic text-base text-[#57534E] dark:text-[#A39E93]">
                        {renderArabicText(scen.titleArabic)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* RIGHT: Interactive Conversation Thread & Mic Check */}
          <main className="lg:col-span-8 space-y-4">
            {/* Scaffolding Toggles Bar */}
            <div className="bg-[#EFECE3] dark:bg-[#1A1816] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-mono text-[#57534E] dark:text-[#A39E93]">
                Partner: <strong className="text-[#141414] dark:text-[#EBE7DF]">{activeScenario.partnerRole}</strong>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setHideHarakat((v) => !v)}
                  className={`px-2.5 py-1.5 min-h-[36px] inline-flex items-center gap-1.5 text-[11px] font-mono border rounded-[2px] transition-colors ${
                    hideHarakat
                      ? 'border-[#B57C24] bg-[#B57C24]/15 text-[#141414] dark:text-[#EBE7DF]'
                      : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110]'
                  }`}
                >
                  {hideHarakat ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{hideHarakat ? 'Harakat Hidden' : 'Hide Harakat'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowEnglish((v) => !v)}
                  className={`px-2.5 py-1.5 min-h-[36px] inline-flex items-center gap-1.5 text-[11px] font-mono border rounded-[2px] transition-colors ${
                    showEnglish
                      ? 'border-[#236B4E]/60 bg-[#236B4E]/10'
                      : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110]'
                  }`}
                >
                  <Languages className="w-3.5 h-3.5" />
                  <span>English Gloss</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowGrammarBridge((v) => !v)}
                  className={`px-2.5 py-1.5 min-h-[36px] inline-flex items-center gap-1.5 text-[11px] font-mono border rounded-[2px] transition-colors ${
                    showGrammarBridge
                      ? 'border-[#236B4E]/60 bg-[#236B4E]/10'
                      : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110]'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Grammar &amp; Roots</span>
                </button>
              </div>
            </div>

            {/* Completed Turns History Thread */}
            {dialogueLog.length > 0 && (
              <div className="space-y-2.5">
                {dialogueLog.map((entry, idx) => (
                  <div
                    key={`${entry.turnId}-${idx}`}
                    className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3]/60 dark:bg-[#1A1816]/60 rounded-[2px] p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[#57534E] dark:text-[#A39E93]">
                        Partner • Turn {idx + 1}
                      </span>
                      <p dir="rtl" lang="ar" className="font-arabic text-lg sm:text-xl text-right">
                        {renderArabicText(entry.partnerArabic)}
                      </p>
                    </div>
                    <div className="border-t border-[#DCD6C8] dark:border-[#2B2824] pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-mono uppercase tracking-wider text-[#236B4E] dark:text-[#6EE7B7]">
                          Your Response {entry.clarityScore !== null ? `• Mic Clarity ${entry.clarityScore}%` : ''}
                        </span>
                        <p className="text-xs text-[#57534E] dark:text-[#A39E93] mt-0.5">
                          {entry.ustadhFeedback}
                        </p>
                      </div>
                      <p dir="rtl" lang="ar" className="font-arabic text-lg sm:text-xl text-right text-[#236B4E] dark:text-[#6EE7B7]">
                        {renderArabicText(entry.userReplyArabic)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Active Turn Card OR Scenario Complete Summary */}
            {activeTurn ? (
              <section className="bg-[#EFECE3] dark:bg-[#1A1816] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between gap-2 border-b border-[#DCD6C8] dark:border-[#2B2824] pb-3">
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#236B4E] dark:text-[#6EE7B7]">
                      {activeScenario.titleEn} • {activeTurn.stepLabel}
                    </span>
                    <p className="text-xs text-[#57534E] dark:text-[#A39E93] mt-0.5">
                      {activeScenario.settingEn}
                    </p>
                  </div>
                </div>

                {/* Partner Prompt Bubble */}
                <div className="bg-[#F6F3EC] dark:bg-[#121110] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] p-4 sm:p-5 space-y-3">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#8C857B]">
                    {activeScenario.partnerRole} says:
                  </div>
                  <p
                    dir="rtl"
                    lang="ar"
                    className="font-arabic text-2xl sm:text-3xl leading-[2.0] text-[#141414] dark:text-[#EBE7DF]"
                  >
                    {renderArabicText(activeTurn.speakerArabic)}
                  </p>
                  {showEnglish && (
                    <div className="border-t border-[#DCD6C8] dark:border-[#2B2824] pt-2.5 space-y-1">
                      <p className="text-xs font-mono text-[#8C857B]">{activeTurn.speakerTranslit}</p>
                      <p className="text-sm text-[#57534E] dark:text-[#A39E93]">{activeTurn.speakerEnglish}</p>
                    </div>
                  )}
                </div>

                {/* Grammar & Quranic Root Bridge */}
                {showGrammarBridge && (
                  <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px] p-4 space-y-3">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[#236B4E] dark:text-[#6EE7B7] font-semibold">
                      Grammar &amp; Quranic Root Bridge
                    </div>
                    <p className="text-xs sm:text-sm leading-relaxed text-[#57534E] dark:text-[#A39E93]">
                      {activeTurn.grammarNote}
                    </p>

                    {/* Saveable Key Vocabulary */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      {activeTurn.keyVocabulary.map((vocab) => {
                        const targetFsrsId = vocab.fsrsCardId ?? vocab.id;
                        const isSaved = Boolean(savedIdsSession[targetFsrsId] || savedIdsSession[vocab.id]);
                        return (
                          <div
                            key={vocab.id}
                            className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] px-3 py-2 rounded-[2px] flex items-center justify-between gap-2"
                          >
                            <div>
                              <div className="flex items-center gap-2">
                                <span dir="rtl" lang="ar" className="font-arabic text-lg font-medium">
                                  {renderArabicText(vocab.arabic)}
                                </span>
                                {vocab.quranRoot && (
                                  <span className="text-[10px] font-mono px-1.5 py-0.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px]">
                                    {vocab.quranRoot}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-[#57534E] dark:text-[#A39E93]">{vocab.meaning}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                handleSaveToFsrs({
                                  id: targetFsrsId,
                                  arabic: vocab.arabic,
                                  meaning: vocab.meaning,
                                  rootSpaced: vocab.quranRoot,
                                  exampleArabic: activeTurn.speakerArabic,
                                  exampleTranslation: activeTurn.speakerEnglish,
                                })
                              }
                              className={`px-2.5 py-1.5 min-h-[34px] inline-flex items-center gap-1 text-[11px] font-mono border rounded-[2px] shrink-0 ${
                                isSaved
                                  ? 'border-[#236B4E]/50 text-[#236B4E] dark:text-[#6EE7B7] bg-[#236B4E]/10'
                                  : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] hover:border-[#141414] dark:hover:border-[#EBE7DF]'
                              }`}
                            >
                              {isSaved ? (
                                <>
                                  <BookmarkCheck className="w-3.5 h-3.5" />
                                  <span>In FSRS</span>
                                </>
                              ) : (
                                <>
                                  <BookmarkPlus className="w-3.5 h-3.5" />
                                  <span>Save</span>
                                </>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    {inlineRootBridges.length > 0 && (
                      <div className="pt-2 border-t border-[#DCD6C8] dark:border-[#2B2824] flex flex-wrap gap-1.5">
                        {inlineRootBridges.map((item) => (
                          <span
                            key={item.compactId}
                            className="inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-mono border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] rounded-[2px]"
                          >
                            <span dir="rtl" lang="ar" className="font-arabic text-sm">
                              {renderArabicText(item.word)}
                            </span>
                            <span className="text-[#236B4E] dark:text-[#6EE7B7]">[{item.root}]</span>
                            <span className="text-[#57534E] dark:text-[#A39E93] truncate max-w-[140px]">
                              {item.meaning}
                            </span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Branching Reply Options */}
                <div className="space-y-2.5">
                  <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#57534E] dark:text-[#A39E93]">
                    Choose Your Response Branch
                  </div>
                  <div className="space-y-2.5">
                    {activeTurn.replyOptions.map((option, idx) => {
                      const isChosen = selectedReply?.id === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => {
                            setSelectedReplyId(option.id);
                            setSpokenResult(null);
                          }}
                          className={`w-full text-left p-4 border rounded-[2px] space-y-2.5 transition-colors ${
                            isChosen
                              ? 'border-[#141414] dark:border-[#EBE7DF] bg-[#F6F3EC] dark:bg-[#121110]'
                              : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC]/70 dark:bg-[#121110]/60 hover:border-[#8C857B]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] shrink-0">
                              Option {idx + 1}
                            </span>
                            <p dir="rtl" lang="ar" className="font-arabic text-xl sm:text-2xl leading-[1.9] text-right">
                              {renderArabicText(option.arabic)}
                            </p>
                          </div>

                          {showEnglish && (
                            <div className="space-y-0.5">
                              <p className="text-xs font-mono text-[#8C857B]">{option.translit}</p>
                              <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A39E93]">{option.english}</p>
                            </div>
                          )}

                          {/* Scaffolded Vocabulary Chips (non-interactive presentation spans) */}
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {option.scaffoldChips.map((chip) => (
                              <span
                                key={`${option.id}-${chip.arabic}`}
                                className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-mono border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] rounded-[2px]"
                              >
                                <span dir="rtl" lang="ar" className="font-arabic text-sm">
                                  {renderArabicText(chip.arabic)}
                                </span>
                                <span className="text-[#57534E] dark:text-[#A39E93]">{chip.meaning}</span>
                                <span className="text-[#236B4E] dark:text-[#6EE7B7]">({chip.pos})</span>
                              </span>
                            ))}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Microphone Clarity Verification & Delivery Bar */}
                {selectedReply && (
                  <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px] p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="text-[10px] font-mono uppercase tracking-wider text-[#236B4E] dark:text-[#6EE7B7] font-semibold">
                          Optional Acoustic Clarity Check
                        </div>
                        <p className="text-xs text-[#57534E] dark:text-[#A39E93]">
                          Recite your chosen reply aloud to verify vocal projection &amp; pacing before advancing.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handleToggleRecording}
                          className={`px-3.5 py-2.5 min-h-[44px] inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider font-semibold rounded-[2px] transition-colors ${
                            recorder.isRecording
                              ? 'bg-[#A8382B] text-[#F6F3EC]'
                              : 'border border-[#141414] dark:border-[#EBE7DF] bg-[#EFECE3] dark:bg-[#1A1816]'
                          }`}
                        >
                          {recorder.isRecording ? (
                            <>
                              <Square className="w-3.5 h-3.5 fill-current" />
                              <span>Stop Mic</span>
                            </>
                          ) : (
                            <>
                              <Mic className="w-3.5 h-3.5" />
                              <span>Speak Reply</span>
                            </>
                          )}
                        </button>

                        {recorder.recordingData?.url && (
                          <button
                            type="button"
                            onClick={handlePlayRecording}
                            className="px-3 py-2.5 min-h-[44px] inline-flex items-center gap-1.5 text-xs font-mono border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] rounded-[2px]"
                          >
                            {isPlayingTake ? <Volume2 className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                            <span>Play Take</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Live 32-bar Envelope Strip when recording */}
                    {recorder.isRecording && (
                      <div className="flex items-end gap-1 h-8 px-2 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] rounded-[2px]">
                        {recorder.liveWaveform.map((amp, i) => (
                          <div
                            key={i}
                            className="flex-1 bg-[#141414] dark:bg-[#EBE7DF] transition-all duration-75"
                            style={{ height: `${Math.max(10, Math.round(amp * 100))}%` }}
                          />
                        ))}
                      </div>
                    )}

                    {micError && (
                      <p className="text-xs font-mono text-[#A8382B] dark:text-[#FCA5A5]">{micError}</p>
                    )}

                    {spokenResult && (
                      <div
                        className={`px-3 py-2.5 border rounded-[2px] flex items-center justify-between gap-3 ${
                          spokenResult.meetsThreshold
                            ? 'border-[#236B4E]/50 bg-[#236B4E]/10'
                            : 'border-[#B57C24]/50 bg-[#B57C24]/10'
                        }`}
                      >
                        <div className="text-xs">
                          <span className="font-mono font-bold tabular-nums mr-2">
                            Clarity {spokenResult.clarityScore}%
                          </span>
                          <span>{spokenResult.feedback}</span>
                        </div>
                      </div>
                    )}

                    {/* Action Row */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#DCD6C8] dark:border-[#2B2824]">
                      <button
                        type="button"
                        onClick={() =>
                          handleSaveToFsrs({
                            id: `conv_${activeScenario.id}_${selectedReply.id}`,
                            arabic: selectedReply.arabic,
                            meaning: selectedReply.english,
                            rootSpaced: 'ح و ر',
                            exampleArabic: selectedReply.arabic,
                            exampleTranslation: selectedReply.english,
                          })
                        }
                        className="px-3 py-2.5 min-h-[44px] inline-flex items-center gap-1.5 text-xs font-mono border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] rounded-[2px]"
                      >
                        <BookmarkPlus className="w-3.5 h-3.5" />
                        <span>Save Full Reply to FSRS</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleDeliverReply}
                        className="px-4 py-2.5 min-h-[44px] inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider font-semibold bg-[#141414] text-[#F6F3EC] dark:bg-[#EBE7DF] dark:text-[#121110] rounded-[2px]"
                      >
                        <span>Deliver Reply &amp; Continue</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </section>
            ) : (
              /* SCENARIO COMPLETED CARD */
              <section className="bg-[#EFECE3] dark:bg-[#1A1816] border border-[#236B4E]/50 rounded-[2px] p-6 space-y-4">
                <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.18em] text-[#236B4E] dark:text-[#6EE7B7] font-semibold">
                  <Sparkles className="w-4 h-4" />
                  <span>Dialogue Scenario Complete</span>
                </div>
                <h2 className="font-serif text-2xl font-bold">
                  {activeScenario.titleEn} Mastered
                </h2>
                <p className="text-sm text-[#57534E] dark:text-[#A39E93]">
                  You completed all turns in <strong className="text-[#141414] dark:text-[#EBE7DF]">{activeScenario.titleEn}</strong>. Saved phrases now sync cleanly with your Academy FSRS review deck.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => selectScenario(nextScenario.id)}
                    className="px-4 py-2.5 min-h-[44px] inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider font-semibold bg-[#141414] text-[#F6F3EC] dark:bg-[#EBE7DF] dark:text-[#121110] rounded-[2px]"
                  >
                    <span>Next: {nextScenario.titleEn}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => selectScenario(activeScenario.id)}
                    className="px-4 py-2.5 min-h-[44px] inline-flex items-center gap-1.5 text-xs font-mono border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Replay Scenario</span>
                  </button>
                  <Link
                    href="/learn"
                    className="px-4 py-2.5 min-h-[44px] inline-flex items-center gap-1.5 text-xs font-mono border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px]"
                  >
                    <span>Review Saved Cards in Academy</span>
                  </Link>
                </div>
              </section>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
