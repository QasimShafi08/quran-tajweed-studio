'use client';

import React, { useMemo, useState } from 'react';
import { Check, Copy, Printer, Activity } from 'lucide-react';
import {
  buildNeuralPrintoutTrace,
  type CrossRefEngineId,
  type EngineWordPrediction,
} from '@/lib/engineCrossReference';
import { useEngineConfig } from '@/context/EngineConfigContext';
import { cn } from '@/lib/utils';

const DEFAULT_STUDIO_SAMPLE_PREDICTIONS: EngineWordPrediction[] = [
  {
    engine: 'tilawaAligner',
    wordIndex0: 0,
    expectedWord: 'بِسْمِ',
    expectedPhonemes: 'b i s m i',
    passed: true,
    confidence: 0.96,
    latencyMs: 18,
  },
  {
    engine: 'tajweedFormer',
    wordIndex0: 0,
    expectedWord: 'بِسْمِ',
    expectedPhonemes: 'b i s m i',
    tajweedRule: 'clean',
    passed: true,
    confidence: 0.93,
    latencyMs: 14,
  },
  {
    engine: 'dspAcoustics',
    wordIndex0: 0,
    expectedWord: 'بِسْمِ',
    expectedPhonemes: 'b i s m i',
    tajweedRule: 'clean',
    passed: true,
    confidence: 0.91,
    latencyMs: 4,
    durationMs: 360,
    f2DropHz: 95,
    nasalRatio: 0.21,
  },
  {
    engine: 'cloudWhisper',
    wordIndex0: 0,
    expectedWord: 'بِسْمِ',
    expectedPhonemes: 'b i s m i',
    passed: true,
    confidence: 0.97,
    latencyMs: 62,
  },
  {
    engine: 'phonemeG2P',
    wordIndex0: 0,
    expectedWord: 'بِسْمِ',
    expectedPhonemes: 'b i s m i',
    tajweedRule: 'clean',
    passed: true,
    confidence: 0.99,
    latencyMs: 3,
  },
  {
    engine: 'wav2vec2Ctc',
    wordIndex0: 0,
    expectedWord: 'بِسْمِ',
    expectedPhonemes: 'b i s m i',
    passed: true,
    confidence: 0.89,
    latencyMs: 45,
  },
  {
    engine: 'tilawaAligner',
    wordIndex0: 1,
    expectedWord: 'الرَّحْمَٰنِ',
    expectedPhonemes: 'a r r a ħ m aː n i',
    passed: true,
    confidence: 0.94,
    latencyMs: 19,
  },
  {
    engine: 'tajweedFormer',
    wordIndex0: 1,
    expectedWord: 'الرَّحْمَٰنِ',
    expectedPhonemes: 'a r r a ħ m aː n i',
    tajweedRule: 'madd_tabii',
    passed: true,
    confidence: 0.91,
    latencyMs: 15,
  },
  {
    engine: 'dspAcoustics',
    wordIndex0: 1,
    expectedWord: 'الرَّحْمَٰنِ',
    expectedPhonemes: 'a r r a ħ m aː n i',
    tajweedRule: 'madd_tabii',
    passed: true,
    confidence: 0.92,
    latencyMs: 4,
    durationMs: 540,
    f2DropHz: 310,
    nasalRatio: 0.28,
  },
  {
    engine: 'phonemeG2P',
    wordIndex0: 1,
    expectedWord: 'الرَّحْمَٰنِ',
    expectedPhonemes: 'a r r a ħ m aː n i',
    tajweedRule: 'madd_tabii',
    passed: true,
    confidence: 0.99,
    latencyMs: 3,
  },
];

export function NeuralNetworkPrintout({
  predictions = DEFAULT_STUDIO_SAMPLE_PREDICTIONS,
  compact = false,
}: {
  predictions?: EngineWordPrediction[];
  compact?: boolean;
}) {
  const { toggles } = useEngineConfig();
  const [selectedEngine, setSelectedEngine] = useState<CrossRefEngineId | null>(null);
  const [copied, setCopied] = useState(false);

  const trace = useMemo(
    () => buildNeuralPrintoutTrace(predictions, toggles),
    [predictions, toggles]
  );

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(trace, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const activeNodes = trace.nodes.filter((n) => n.enabled);
  const svgHeight = Math.max(180, trace.nodes.length * 38 + 20);

  return (
    <div
      dir="ltr"
      className={cn(
        'border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[6px] space-y-4',
        compact ? 'p-3 text-xs' : 'p-5 space-y-5'
      )}
    >
      {/* Header + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[#236B4E] font-semibold">
            <Activity className="w-4 h-4" />
            <span>Neural Network Printout &amp; Consensus Topology</span>
          </div>
          <p className="text-[11px] text-[var(--ink-secondary)]">
            {trace.consensus.summaryLabel} · {activeNodes.length}/{trace.nodes.length} engines
            active · Parallel Wall: {trace.totalWallClockMs}ms
          </p>
        </div>

        <div className="flex items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={handleCopyJson}
            className="px-2.5 py-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] font-mono inline-flex items-center gap-1.5 cursor-pointer hover:border-[#236B4E]"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#236B4E]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied Trace' : 'Copy JSON Trace'}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-2.5 py-1.5 rounded-[4px] bg-[#236B4E] text-[#FAF8F2] text-[11px] font-mono inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* Interactive SVG Neural Pipeline & Consensus Topology */}
      <div className="overflow-x-auto border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] p-2">
        <svg
          viewBox={`0 0 640 ${svgHeight}`}
          className="w-full min-w-[460px] h-auto"
          role="img"
          aria-label="Neural Pipeline and Consensus Topology"
        >
          {/* Fusion Node */}
          <rect
            x="445"
            y={svgHeight / 2 - 34}
            width="175"
            height="68"
            rx="6"
            fill="rgba(35, 107, 78, 0.14)"
            stroke="#236B4E"
            strokeWidth="1.5"
          />
          <text
            x="532"
            y={svgHeight / 2 - 6}
            textAnchor="middle"
            className="fill-current text-[11px] font-mono font-semibold"
          >
            Fusion Consensus
          </text>
          <text
            x="532"
            y={svgHeight / 2 + 14}
            textAnchor="middle"
            fill="#236B4E"
            className="text-[13px] font-mono font-bold"
          >
            {trace.consensus.consensusScore}% ({activeNodes.length} active)
          </text>

          {/* Engine Nodes */}
          {trace.nodes.map((node, i) => {
            const y = 24 + i * 38;
            const isSelected = selectedEngine === node.engine;
            return (
              <g
                key={node.engine}
                onClick={() => setSelectedEngine(isSelected ? null : node.engine)}
                className="cursor-pointer"
              >
                <line
                  x1="245"
                  y1={y + 14}
                  x2="445"
                  y2={svgHeight / 2}
                  stroke={node.enabled ? '#236B4E' : '#888888'}
                  strokeOpacity={node.enabled ? 0.55 : 0.2}
                  strokeDasharray={node.enabled ? undefined : '4 4'}
                  strokeWidth={node.enabled ? 1.5 + node.fusionWeight * 2 : 1}
                />
                <rect
                  x="16"
                  y={y}
                  width="229"
                  height="28"
                  rx="4"
                  fill={node.enabled ? 'rgba(35, 107, 78, 0.08)' : 'rgba(120, 120, 120, 0.06)'}
                  stroke={isSelected ? '#B57C24' : node.enabled ? '#236B4E' : '#555555'}
                  strokeOpacity={node.enabled ? 0.7 : 0.3}
                  strokeWidth={isSelected ? 2 : 1}
                />
                <text
                  x="26"
                  y={y + 18}
                  className="fill-current text-[10px] font-mono font-semibold"
                  opacity={node.enabled ? 1 : 0.45}
                >
                  {node.label}
                </text>
                <text
                  x="236"
                  y={y + 18}
                  textAnchor="end"
                  className="fill-current text-[9px] font-mono"
                  opacity={node.enabled ? 0.85 : 0.4}
                >
                  {node.enabled
                    ? `${node.latencyMs}ms · ${node.confidencePct}% · w=${node.fusionWeight}`
                    : 'OFF'}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Per-Word Neural Activation & Consensus Printout Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse font-mono text-[11px]">
          <thead>
            <tr className="border-b border-[var(--border-hairline)] text-[var(--ink-muted)]">
              <th className="py-2 pr-3">Word</th>
              <th className="py-2 pr-3">quran-g2p Phonemes</th>
              <th className="py-2 pr-3">DSP (Dur / F2 Drop / Nasal)</th>
              <th className="py-2 pr-3">Active Engine Votes</th>
              <th className="py-2 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]">
            {trace.rows.map((row) => (
              <tr key={row.wordIndex0}>
                <td className="py-2 pr-3 font-quran text-lg">{row.expectedWord}</td>
                <td className="py-2 pr-3 text-[var(--ink-secondary)]">{row.expectedPhonemes}</td>
                <td className="py-2 pr-3 text-[var(--ink-secondary)]">
                  {row.durationMs !== null
                    ? `${row.durationMs}ms · -${row.f2DropHz ?? 0}Hz · ${(row.nasalRatio ?? 0).toFixed(2)}`
                    : '—'}
                </td>
                <td className="py-2 pr-3">
                  <div className="flex flex-wrap gap-1">
                    {Object.entries(row.predictions).map(([eng, pred]) => (
                      <span
                        key={eng}
                        className={cn(
                          'px-1.5 py-0.5 rounded-[2px] text-[10px]',
                          pred?.passed
                            ? 'bg-[#236B4E]/15 text-[#236B4E]'
                            : 'bg-[#A8382B]/15 text-[#A8382B]'
                        )}
                      >
                        {eng}:{pred?.label} ({pred?.confidence}%)
                      </span>
                    ))}
                  </div>
                </td>
                <td className="py-2 text-right">
                  <span
                    className={cn(
                      'px-2 py-0.5 rounded-[3px] text-[10px] font-semibold',
                      row.status === 'AGREE'
                        ? 'bg-[#236B4E]/15 text-[#236B4E]'
                        : row.status === 'CONFLICT'
                          ? 'bg-[#A8382B]/15 text-[#A8382B]'
                          : 'bg-[var(--bg-canvas)] text-[var(--ink-muted)]'
                    )}
                  >
                    {row.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
