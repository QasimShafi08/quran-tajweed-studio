'use client';

// ============================================================================
// components/coach/RecitationFeedbackCard.tsx — Sacred Acoustics & Tajweed Coach
// ============================================================================

import React from 'react';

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

export interface RecitationFeedbackCardProps {
  analysis: RecitationFeedbackAnalysis;
  masterDuration: number;
  userDuration: number;
  onRetry?: () => void;
  onSaveProgress?: () => void;
}

export const RecitationFeedbackCard: React.FC<RecitationFeedbackCardProps> = ({
  analysis,
  masterDuration,
  userDuration,
  onRetry,
  onSaveProgress,
}) => {
  const getVerdictLabel = (verdict: RecitationFeedbackAnalysis['paceVerdict']) => {
    switch (verdict) {
      case 'rushed':
        return { text: 'Accelerated Pace (Hadr tendency)', color: 'text-amber-400' };
      case 'measured':
        return { text: 'Balanced Measured Tempo (Tahqiq/Tarteel)', color: 'text-emerald-400' };
      case 'hesitant':
        return { text: 'Prolonged / Hesitant Cadence', color: 'text-slate-300' };
    }
  };

  const verdictMeta = getVerdictLabel(analysis.paceVerdict);

  return (
    <article
      className="w-full bg-obsidian-900 border border-slate-800/80 p-6 sm:p-8 space-y-8 text-sand-100"
      dir="ltr"
    >
      {/* Header Evaluation Bar */}
      <div className="flex flex-wrap items-baseline justify-between gap-4 pb-4 border-b border-slate-800/60">
        <div>
          <span className="text-[10px] uppercase font-ceremonial tracking-widest text-gold-muted block">
            Acoustics Evaluation &bull; Mizan al-Qira'ah
          </span>
          <h3 className="text-xl font-ceremonial text-sand-50 mt-1">
            Recitation Diagnostics
          </h3>
        </div>

        {/* Holistic Score Badge */}
        <div className="flex items-center gap-3">
          <div className="text-right">
            <span className="text-[10px] uppercase tracking-wider text-sand-400 font-sans block">
              Cadence Match
            </span>
            <span className="font-ceremonial text-2xl text-gold-antique">
              {analysis.paceScore}%
            </span>
          </div>
        </div>
      </div>

      {/* Primary Metrics Grid (Text-driven hierarchy, minimal borders) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        {/* Tempo Assessment */}
        <div className="p-4 bg-slate-mineral/30 border border-slate-800/60 space-y-1">
          <span className="text-[10px] uppercase font-ceremonial text-gold-muted tracking-wider block">
            Tempo & Cadence
          </span>
          <div className={`text-sm font-sans font-medium ${verdictMeta.color}`}>
            {verdictMeta.text}
          </div>
          <p className="text-xs text-sand-400 leading-relaxed pt-1">
            Duration ratio: {analysis.tempoRatio.toFixed(2)}x ({userDuration.toFixed(1)}s user vs {masterDuration.toFixed(1)}s master).
          </p>
        </div>

        {/* Waqf (Pauses) Alignment */}
        <div className="p-4 bg-slate-mineral/30 border border-slate-800/60 space-y-1">
          <span className="text-[10px] uppercase font-ceremonial text-gold-muted tracking-wider block">
            Breath & Pauses (Waqf)
          </span>
          <div className="text-sm font-sans font-medium text-sand-100">
            {analysis.pauseAlignmentScore}% Breath Alignment
          </div>
          <p className="text-xs text-sand-400 leading-relaxed pt-1">
            Detected {analysis.pauseCountUser} pauses (Master observed {analysis.pauseCountMaster}).
          </p>
        </div>

        {/* Madd Harakat Accuracy */}
        <div className="p-4 bg-slate-mineral/30 border border-slate-800/60 space-y-1">
          <span className="text-[10px] uppercase font-ceremonial text-gold-muted tracking-wider block">
            Madd Elongation Integrity
          </span>
          <div className="text-sm font-sans font-medium text-gold-antique">
            {analysis.maddFlags.filter((f) => f.status === 'optimal').length} of {analysis.maddFlags.length} Met
          </div>
          <p className="text-xs text-sand-400 leading-relaxed pt-1">
            Evaluates 2, 4, and 6 harakat counts against canonical vowel durations.
          </p>
        </div>
      </div>

      {/* Madd Harakat Duration Detail Flags */}
      {analysis.maddFlags.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800/60">
            <h4 className="text-xs font-ceremonial uppercase tracking-wider text-gold-antique">
              Madd Elongation Verification (2, 4, 6 Counts)
            </h4>
            <span className="text-[11px] text-sand-400 font-sans">
              1 count &asymp; 0.45s at moderate tarteel
            </span>
          </div>

          <div className="space-y-3">
            {analysis.maddFlags.map((flag, idx) => (
              <div
                key={idx}
                className="p-3.5 bg-obsidian-800 border border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        flag.status === 'optimal'
                          ? 'bg-emerald-400'
                          : flag.status === 'under_elongated'
                          ? 'bg-amber-400'
                          : 'bg-rose-400'
                      }`}
                    />
                    <span className="font-sans font-medium text-sand-100">
                      {flag.ruleName}
                    </span>
                    <span className="text-slate-700">•</span>
                    <span className="text-gold-muted font-ceremonial text-[11px]">
                      Required: {flag.expectedCounts} counts (~{flag.expectedDurationSeconds.toFixed(1)}s)
                    </span>
                  </div>
                  <p className="text-sand-400 text-[11px] mt-1 pl-4">
                    {flag.recommendation}
                  </p>
                </div>

                <div className="text-right">
                  <span className="text-[10px] text-sand-400 block uppercase font-mono">
                    Observed
                  </span>
                  <span
                    className={`font-mono text-xs ${
                      flag.status === 'optimal' ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    {flag.observedDurationSeconds.toFixed(2)}s
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Pedagogical Guidance Banner */}
      <div className="p-4 bg-slate-mineral/20 border-l-2 border-gold-antique space-y-1">
        <span className="text-[10px] uppercase font-ceremonial text-gold-antique tracking-widest block">
          Tarteel Recommendation
        </span>
        <p className="text-xs text-sand-200 leading-relaxed font-sans">
          {analysis.overallTajweedRecommendation}
        </p>
      </div>

      {/* Action Footer */}
      <div className="pt-4 border-t border-slate-800/60 flex flex-wrap items-center justify-between gap-3">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="px-4 py-2 text-xs font-sans uppercase tracking-wider bg-slate-mineral border border-slate-800 hover:border-gold-antique/60 hover:text-gold-antique text-sand-200 transition-colors"
          >
            Record New Attempt
          </button>
        )}

        {onSaveProgress && (
          <button
            type="button"
            onClick={onSaveProgress}
            className="px-5 py-2 text-xs font-sans uppercase tracking-wider font-medium bg-gold-antique text-obsidian-900 hover:bg-gold-light transition-colors"
          >
            Log to Quranic Portfolio
          </button>
        )}
      </div>
    </article>
  );
};
