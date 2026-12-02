'use client';

// ============================================================================
// components/coach/RecitationFeedbackCard.tsx — Archival Diagnostics & Snippet Replay
// ============================================================================

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { Volume2, Square, Trash2 } from 'lucide-react';
import type { MistakeAudioSnippet } from '@/lib/offline/storage';
import { playAudioUrlSync, stopSharedAudio } from '@/lib/audio/iosUnlock';
import type { PostTakePronunciationReport } from '@/lib/audio/postTakePronunciationAnalyzer';
import { useQuranStore } from '@/store/quranStore';

export interface MaddFlag {
  ruleName: string;
  expectedCounts: number; // 2, 4, or 6
  observedDurationSeconds: number;
  expectedDurationSeconds: number;
  status: 'optimal' | 'under_elongated' | 'over_elongated';
  recommendation: string;
}

export interface RecitationFeedbackAnalysis {
  paceScore: number; // 0 - 100
  tempoRatio: number; // userDuration / masterDuration
  paceVerdict: 'rushed' | 'measured' | 'hesitant';
  pauseCountUser: number;
  pauseCountMaster: number;
  pauseAlignmentScore: number; // 0 - 100
  maddFlags: MaddFlag[];
  overallTajweedRecommendation: string;
}

export interface MistakeSnippetCompareListProps {
  snippets: MistakeAudioSnippet[];
  reciterSubfolder?: string;
  onDelete?: (id: string) => void;
  compact?: boolean;
}

function buildEveryAyahAudioUrl(surah: number, ayah: number, subfolder = 'Alafasy_128kbps'): string {
  return `https://everyayah.com/data/${subfolder}/${String(surah).padStart(3, '0')}${String(ayah).padStart(3, '0')}.mp3`;
}

/**
 * Shared "Hear My Take" vs. "Hear Qari" 2-second mistake audio comparison list
 * used across the Review drawer, Take Summary, and RecitationFeedbackCard.
 */
export const MistakeSnippetCompareList: React.FC<MistakeSnippetCompareListProps> = ({
  snippets,
  reciterSubfolder = 'Alafasy_128kbps',
  onDelete,
  compact = false,
}) => {
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  const stopAudio = () => {
    stopSharedAudio();
    audioRef.current = null;
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setPlayingKey(null);
  };

  useEffect(() => stopAudio, []);

  const handleHearMyTake = (snippet: MistakeAudioSnippet) => {
    const key = `take:${snippet.id}`;
    if (playingKey === key) {
      stopAudio();
      return;
    }
    stopAudio();
    const url = URL.createObjectURL(snippet.audioBlob);
    objectUrlRef.current = url;
    setPlayingKey(key);
    audioRef.current = playAudioUrlSync(url, {
      onEnded: stopAudio,
      onError: stopAudio,
      onBlocked: stopAudio,
    });
  };

  const handleHearQari = (snippet: MistakeAudioSnippet) => {
    const key = `qari:${snippet.id}`;
    if (playingKey === key) {
      stopAudio();
      return;
    }
    stopAudio();
    setPlayingKey(key);
    audioRef.current = playAudioUrlSync(
      buildEveryAyahAudioUrl(snippet.surah, snippet.ayah, reciterSubfolder),
      {
        onEnded: stopAudio,
        onError: stopAudio,
        onBlocked: stopAudio,
      }
    );
  };

  if (snippets.length === 0) return null;

  return (
    <div className="divide-y divide-[#DCD6C8] dark:divide-[#2B2824] border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px]">
      {snippets.map((snippet) => {
        const takeActive = playingKey === `take:${snippet.id}`;
        const qariActive = playingKey === `qari:${snippet.id}`;
        return (
          <div key={snippet.id} className={compact ? 'p-2.5 space-y-2' : 'p-3.5 space-y-2'}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-[10px] uppercase tracking-wider px-1.5 py-0.5 border border-[#B57C24] text-[#B57C24] rounded-[2px]">
                    {snippet.ruleLabel}
                  </span>
                  <span className="font-mono text-[10px] text-[#635E56] dark:text-[#968E82] tabular-nums">
                    {snippet.surah}:{snippet.ayah} · W{snippet.wordIndex + 1} · {snippet.score}%
                  </span>
                </div>
                <p className="text-[11px] text-[#635E56] dark:text-[#968E82] mt-1">
                  {snippet.reason}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {snippet.wordArabic && (
                  <span dir="rtl" lang="ar" className="font-quran text-xl text-[#181715] dark:text-[#EDE8DE]">
                    {snippet.wordArabic}
                  </span>
                )}
                {onDelete && (
                  <button
                    type="button"
                    onClick={() => onDelete(snippet.id)}
                    aria-label="Dismiss snippet"
                    className="p-1 text-[#635E56] dark:text-[#968E82] hover:text-[#A8382B] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5 pointer-events-none" strokeWidth={1.5} />
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleHearMyTake(snippet)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 border rounded-[2px] font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer ${
                  takeActive
                    ? 'border-[#A8382B] bg-[#A8382B] text-[#F6F3EC]'
                    : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] text-[#181715] dark:text-[#EDE8DE] hover:border-[#B57C24]'
                }`}
              >
                {takeActive ? (
                  <Square className="w-2.5 h-2.5 pointer-events-none" strokeWidth={1.5} />
                ) : (
                  <Volume2 className="w-3 h-3 text-[#B57C24] pointer-events-none" strokeWidth={1.5} />
                )}
                <span>{takeActive ? 'Stop Take' : 'Hear My Take (2s)'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleHearQari(snippet)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 border rounded-[2px] font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer ${
                  qariActive
                    ? 'border-[#236B4E] bg-[#236B4E] text-[#F6F3EC]'
                    : 'border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] text-[#181715] dark:text-[#EDE8DE] hover:border-[#236B4E]'
                }`}
              >
                {qariActive ? (
                  <Square className="w-2.5 h-2.5 pointer-events-none" strokeWidth={1.5} />
                ) : (
                  <Volume2 className="w-3 h-3 text-[#236B4E] pointer-events-none" strokeWidth={1.5} />
                )}
                <span>{qariActive ? 'Stop Qari' : 'Hear Qari'}</span>
              </button>

              <Link
                href={`/surah/${snippet.surah}?ayah=${snippet.ayah}&studio=1`}
                className="ml-auto font-mono text-[10px] uppercase tracking-wider text-[#236B4E] hover:underline"
              >
                Practice Ayah →
              </Link>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export interface RecitationFeedbackCardProps {
  analysis: RecitationFeedbackAnalysis;
  masterDuration: number;
  userDuration: number;
  mistakeSnippets?: MistakeAudioSnippet[];
  postTakeReport?: PostTakePronunciationReport | null;
  reciterSubfolder?: string;
  onRetry?: () => void;
  onSaveProgress?: () => void;
}

export const PostTakePronunciationBreakdown: React.FC<{
  report: PostTakePronunciationReport | null;
}> = ({ report }) => {
  const openWordInspector = useQuranStore((s) => s.openWordInspector);
  if (!report || report.analyzedWordsCount === 0) return null;

  return (
    <div className="space-y-2.5 pt-2 border-t border-[#DCD6C8] dark:border-[#2B2824]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10px] uppercase font-mono tracking-widest text-[#B57C24]">
          Deep Pronunciation &amp; Harakah Breakdown
        </span>
        <span className="font-mono text-[10px] text-[#635E56] dark:text-[#968E82] tabular-nums">
          {report.cleanWordsCount}/{report.analyzedWordsCount} clean · F1/F2 {report.speakerBaseline.f1MeanHz}/{report.speakerBaseline.f2MeanHz} Hz
        </span>
      </div>

      {report.flaggedWords.length === 0 ? (
        <div className="p-2.5 bg-[#236B4E]/10 border border-[#236B4E]/30 rounded-[2px] font-mono text-[11px] text-[#236B4E]">
          All {report.analyzedWordsCount} words passed post-take Harakah vowel &amp; Shaddah posture checks.
        </div>
      ) : (
        <div className="space-y-1.5">
          {report.flaggedWords.map((finding) => (
            <button
              key={finding.wordIndex}
              type="button"
              onClick={() =>
                openWordInspector({
                  arabicWord: finding.arabicWord,
                  surahNumber: report.surahNumber,
                  ayahNumber: report.ayahNumber,
                  wordIndex: finding.wordIndex,
                  postTakeFinding: finding,
                })
              }
              className="w-full text-left p-2.5 bg-[#B57C24]/10 dark:bg-[#B57C24]/15 border border-[#B57C24]/50 hover:border-[#A8382B] rounded-[2px] transition-colors cursor-pointer space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-medium text-[#A8382B] dark:text-[#F5B084]">
                  {finding.summaryLabel}
                </span>
                <span className="font-mono text-[9px] uppercase tracking-wider text-[#B57C24] shrink-0">
                  Inspect →
                </span>
              </div>
              <p className="text-[11px] text-[#635E56] dark:text-[#968E82]">{finding.tip}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export const RecitationFeedbackCard: React.FC<RecitationFeedbackCardProps> = ({
  analysis,
  masterDuration,
  userDuration,
  mistakeSnippets = [],
  postTakeReport = null,
  reciterSubfolder,
  onRetry,
  onSaveProgress,
}) => {
  const getVerdictLabel = (verdict: RecitationFeedbackAnalysis['paceVerdict']) => {
    switch (verdict) {
      case 'rushed':
        return { text: 'Accelerated Pace (Hadr tendency)', color: 'text-[#B57C24]' };
      case 'measured':
        return { text: 'Balanced Measured Tempo (Tahqiq/Tarteel)', color: 'text-[#236B4E]' };
      case 'hesitant':
        return { text: 'Prolonged / Hesitant Cadence', color: 'text-[#635E56] dark:text-[#968E82]' };
    }
  };

  const verdictMeta = getVerdictLabel(analysis.paceVerdict);

  return (
    <article
      className="w-full bg-[#EFECE3] dark:bg-[#1A1816] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] p-5 sm:p-6 space-y-6 text-[#181715] dark:text-[#EDE8DE]"
      dir="ltr"
    >
      {/* Header Evaluation Bar */}
      <div className="flex flex-wrap items-baseline justify-between gap-4 pb-3 border-b border-[#DCD6C8] dark:border-[#2B2824]">
        <div>
          <span className="text-[10px] uppercase font-mono tracking-widest text-[#B57C24] block">
            Acoustics Evaluation &bull; Mizan al-Qira&apos;ah
          </span>
          <h3 className="text-lg font-semibold mt-0.5">Recitation Diagnostics</h3>
        </div>

        <div className="text-right">
          <span className="text-[10px] uppercase tracking-wider text-[#635E56] dark:text-[#968E82] font-mono block">
            Cadence Match
          </span>
          <span className="font-mono text-2xl font-semibold text-[#B57C24] tabular-nums">
            {analysis.paceScore}%
          </span>
        </div>
      </div>

      {/* Primary Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-3.5 bg-[#F6F3EC] dark:bg-[#121110] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] space-y-1">
          <span className="text-[10px] uppercase font-mono text-[#635E56] dark:text-[#968E82] tracking-wider block">
            Tempo &amp; Cadence
          </span>
          <div className={`text-sm font-medium ${verdictMeta.color}`}>{verdictMeta.text}</div>
          <p className="text-xs text-[#635E56] dark:text-[#968E82] leading-relaxed pt-1 tabular-nums">
            Ratio {analysis.tempoRatio.toFixed(2)}x ({userDuration.toFixed(1)}s vs{' '}
            {masterDuration.toFixed(1)}s Qari).
          </p>
        </div>

        <div className="p-3.5 bg-[#F6F3EC] dark:bg-[#121110] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] space-y-1">
          <span className="text-[10px] uppercase font-mono text-[#635E56] dark:text-[#968E82] tracking-wider block">
            Breath &amp; Pauses (Waqf)
          </span>
          <div className="text-sm font-medium tabular-nums">
            {analysis.pauseAlignmentScore}% Breath Alignment
          </div>
          <p className="text-xs text-[#635E56] dark:text-[#968E82] leading-relaxed pt-1 tabular-nums">
            {analysis.pauseCountUser} pauses (Qari: {analysis.pauseCountMaster}).
          </p>
        </div>

        <div className="p-3.5 bg-[#F6F3EC] dark:bg-[#121110] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] space-y-1">
          <span className="text-[10px] uppercase font-mono text-[#635E56] dark:text-[#968E82] tracking-wider block">
            Madd Elongation Integrity
          </span>
          <div className="text-sm font-medium text-[#B57C24] tabular-nums">
            {analysis.maddFlags.filter((f) => f.status === 'optimal').length} of{' '}
            {analysis.maddFlags.length} Met
          </div>
          <p className="text-xs text-[#635E56] dark:text-[#968E82] leading-relaxed pt-1">
            Evaluates 2, 4, and 6 harakat counts against canonical vowel durations.
          </p>
        </div>
      </div>

      {/* 2-Second Mistake Audio Snippet Comparison */}
      {mistakeSnippets.length > 0 && (
        <div className="space-y-2.5">
          <div className="font-mono text-[10px] uppercase tracking-widest text-[#A8382B]">
            2-Second Mistake Snippets · Hear My Take vs. Hear Qari
          </div>
          <MistakeSnippetCompareList
            snippets={mistakeSnippets}
            reciterSubfolder={reciterSubfolder}
          />
        </div>
      )}

      {/* Madd Flags */}
      {analysis.maddFlags.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between pb-2 border-b border-[#DCD6C8] dark:border-[#2B2824]">
            <h4 className="text-[10px] font-mono uppercase tracking-widest text-[#B57C24]">
              Madd Elongation Verification (2, 4, 6 Counts)
            </h4>
            <span className="text-[11px] font-mono text-[#635E56] dark:text-[#968E82]">
              1 count ≈ 120ms baseline
            </span>
          </div>

          <div className="space-y-2">
            {analysis.maddFlags.map((flag, idx) => (
              <div
                key={idx}
                className="p-3 bg-[#F6F3EC] dark:bg-[#121110] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2 h-2 inline-block ${
                        flag.status === 'optimal'
                          ? 'bg-[#236B4E]'
                          : flag.status === 'under_elongated'
                          ? 'bg-[#B57C24]'
                          : 'bg-[#A8382B]'
                      }`}
                    />
                    <span className="font-medium">{flag.ruleName}</span>
                    <span className="text-[#635E56] dark:text-[#968E82] font-mono text-[10px]">
                      Req {flag.expectedCounts} beats (~{flag.expectedDurationSeconds.toFixed(1)}s)
                    </span>
                  </div>
                  <p className="text-[#635E56] dark:text-[#968E82] text-[11px] mt-1 pl-4">
                    {flag.recommendation}
                  </p>
                </div>

                <div className="text-right font-mono tabular-nums">
                  <span className="text-[9px] text-[#635E56] dark:text-[#968E82] block uppercase">
                    Observed
                  </span>
                  <span className={flag.status === 'optimal' ? 'text-[#236B4E]' : 'text-[#B57C24]'}>
                    {flag.observedDurationSeconds.toFixed(2)}s
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <PostTakePronunciationBreakdown report={postTakeReport} />

      {/* Pedagogical Guidance */}
      <div className="p-3.5 bg-[#F6F3EC] dark:bg-[#121110] border-l-2 border-[#B57C24] space-y-1">
        <span className="text-[10px] uppercase font-mono text-[#B57C24] tracking-widest block">
          Tarteel Recommendation
        </span>
        <p className="text-xs leading-relaxed">{analysis.overallTajweedRecommendation}</p>
      </div>

      {/* Footer Actions */}
      {(onRetry || onSaveProgress) && (
        <div className="pt-3 border-t border-[#DCD6C8] dark:border-[#2B2824] flex flex-wrap items-center justify-between gap-3">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="px-4 py-1.5 text-xs font-mono uppercase tracking-wider bg-[#F6F3EC] dark:bg-[#121110] border border-[#DCD6C8] dark:border-[#2B2824] hover:border-[#B57C24] rounded-[2px] cursor-pointer"
            >
              Record New Attempt
            </button>
          )}
          {onSaveProgress && (
            <button
              type="button"
              onClick={onSaveProgress}
              className="px-4 py-1.5 text-xs font-mono uppercase tracking-wider bg-[#236B4E] text-[#F6F3EC] rounded-[2px] cursor-pointer"
            >
              Log to Portfolio
            </button>
          )}
        </div>
      )}
    </article>
  );
};
