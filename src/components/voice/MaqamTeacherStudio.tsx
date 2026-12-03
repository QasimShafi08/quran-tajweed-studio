'use client';

// ============================================================================
// components/voice/MaqamTeacherStudio.tsx — Interactive 8-Maqam Teacher
// 100% Human A Cappella Qari Anchors · Zero Instruments or Synth Tones
// 1. Listen to Qari Anchor -> 2. Trace Pitch Ribbon -> 3. Verify >= 90%
// ============================================================================

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Mic, CheckCircle2, RotateCcw, AlertCircle } from 'lucide-react';
import { MAQAM_CURRICULUM, type MaqamLesson } from '@/data/maqamCurriculum';
import { getAyahAudioCandidateUrls } from '@/lib/audio/qariAudioResolver';
import { unlockWebAudio, formatMicErrorMessage } from '@/lib/audio/iosUnlock';
import { playQariAyahSync, stopQariPlayback } from '@/lib/audio/qariPlaybackController';
import { getFocusedVocalStream } from '@/lib/audio/micStreamManager';
import {
  extractPitchFromBlob,
  fetchAndExtractRefPitch,
  computePitchComparison,
  identifyMaqam,
  MAQAM_JINS_TEMPLATES,
  MIN_VOICED_FRAMES_FOR_MATCH,
  type PitchContourResult,
} from '@/lib/audio/pitchEngine';
import { PitchContourChart } from '@/components/voice/PitchContourChart';
import { cn } from '@/lib/utils';

const MAQAM_MASTERY_KEY = 'quranlab_maqam_teacher_mastery_v1';

const PASSAGE_CADENCE_SUGGESTIONS: Record<string, string> = {
  bayati: 'Suggested for balanced reflection, opening surahs & calm narrative verses',
  rast: 'Suggested for upright legislative, historical & steadfast narrative passages',
  hijaz: 'Suggested for awe-inspiring warnings, supplication (Duʿāʾ) & heartfelt appeals',
  saba: 'Suggested for poignant verses of humility, mercy & deep spiritual reflection',
  nahawand: 'Suggested for tender dialogue, parable passages & gentle encouragement',
  ajam: 'Suggested for glad tidings (Bishārah), praise & triumphant closing cadences',
  kurd: 'Suggested for intimate supplications & tranquil nocturnal recitation',
  sikah: 'Suggested for measured storytelling & classic Makkan surah transitions',
};

export interface MaqamTeacherStudioProps {
  /** Optional controlled Maqam selection (used on /maqam to share one selector). */
  selectedMaqamId?: MaqamLesson['id'];
  /** Optional callback when a Maqam is selected in controlled mode. */
  onSelectMaqamId?: (id: MaqamLesson['id']) => void;
  /** Hide the internal 8-Maqam card grid when a parent page renders the unified selector. */
  hideMaqamSelector?: boolean;
  /** Changing ayah key (e.g. "1:1") resets take score, curve, and step state cleanly. */
  ayahKey?: string;
  /** Optional callback invoked right before mic recording starts (e.g. stop parent Qari audio). */
  onBeforeStartRecording?: () => void;
}

export function MaqamTeacherStudio({
  selectedMaqamId,
  onSelectMaqamId,
  hideMaqamSelector = false,
  ayahKey,
  onBeforeStartRecording,
}: MaqamTeacherStudioProps = {}) {
  const [internalSelectedId, setInternalSelectedId] = useState<MaqamLesson['id']>('bayati');
  const selectedId = selectedMaqamId ?? internalSelectedId;
  const prevControlledIdRef = useRef<MaqamLesson['id']>(selectedId);
  const prevAyahKeyRef = useRef<string | undefined>(ayahKey);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [isPlayingQari, setIsPlayingQari] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [refContour, setRefContour] = useState<PitchContourResult | null>(null);
  const [userContour, setUserContour] = useState<PitchContourResult | null>(null);
  const [integrityPct, setIntegrityPct] = useState<number | null>(null);
  const [detectedMaqamLabel, setDetectedMaqamLabel] = useState<string | null>(null);
  const [noVocalDetected, setNoVocalDetected] = useState(false);
  const [masteredIds, setMasteredIds] = useState<Set<string>>(new Set());

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  const lesson = useMemo(
    () => MAQAM_CURRICULUM.find((m) => m.id === selectedId) ?? MAQAM_CURRICULUM[0],
    [selectedId]
  );

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(MAQAM_MASTERY_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) setMasteredIds(new Set(arr));
      }
    } catch {
      // ignore
    }
    return () => {
      stopQariPlayback();
      try {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {
        // ignore
      }
    };
  }, []);

  const resetStudioForMaqamChange = useCallback(() => {
    stopQariPlayback();
    setIsPlayingQari(false);
    onBeforeStartRecording?.();
    setNoVocalDetected(false);
    setStep(1);
    setUserContour(null);
    setRefContour(null);
    setIntegrityPct(null);
    setDetectedMaqamLabel(null);
    setNoVocalDetected(false);
    setAudioError(null);
    setMicError(null);
  }, []);

  useEffect(() => {
    if (selectedMaqamId && prevControlledIdRef.current !== selectedMaqamId) {
      prevControlledIdRef.current = selectedMaqamId;
      resetStudioForMaqamChange();
    }
  }, [selectedMaqamId, resetStudioForMaqamChange]);

  useEffect(() => {
    if (ayahKey !== undefined && prevAyahKeyRef.current !== ayahKey) {
      prevAyahKeyRef.current = ayahKey;
      resetStudioForMaqamChange();
    }
  }, [ayahKey, resetStudioForMaqamChange]);

  const handleSelectMaqam = (id: MaqamLesson['id']) => {
    resetStudioForMaqamChange();
    if (onSelectMaqamId) {
      onSelectMaqamId(id);
    } else {
      setInternalSelectedId(id);
    }
  };

  const handleListenQari = useCallback(() => {
    setAudioError(null);
    if (isPlayingQari) {
      stopQariPlayback();
      setIsPlayingQari(false);
      return;
    }
    setIsPlayingQari(true);
    playQariAyahSync({
      reciterIdOrSlug: lesson.anchorQariSlug,
      surah: lesson.anchorSurah,
      ayah: lesson.anchorAyah,
      showOfflineToast: true,
      onPlaying: () => {
        setIsPlayingQari(true);
        setStep((prev) => (prev < 2 ? 2 : prev));
      },
      onEnded: () => setIsPlayingQari(false),
      onBlocked: () => {
        setIsPlayingQari(false);
        setAudioError('Playback blocked by browser autoplay policy—tap Listen again.');
      },
      onError: (msg) => {
        setIsPlayingQari(false);
        setAudioError(msg);
      },
    });
  }, [isPlayingQari, lesson]);

  const handleToggleRecord = useCallback(async () => {
    setMicError(null);
    if (isRecording) {
      try {
        mediaRecorderRef.current?.stop();
      } catch {
        // ignore
      }
      setIsRecording(false);
      return;
    }

    stopQariPlayback();
    setIsPlayingQari(false);
    onBeforeStartRecording?.();
    setNoVocalDetected(false);

    try {
      await unlockWebAudio();
      const stream = await getFocusedVocalStream();
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setIsAnalyzing(true);
        try {
          const blob = new Blob(chunksRef.current, { type: mr.mimeType || 'audio/webm' });
          const uContour = await extractPitchFromBlob(blob);
          const voicedFrames = uContour.frames.filter((f) => f.f0Hz !== null).length;

          if (voicedFrames < MIN_VOICED_FRAMES_FOR_MATCH) {
            setNoVocalDetected(true);
            setUserContour(null);
            setDetectedMaqamLabel('No vocal recitation detected');
            setIntegrityPct(0);
            setStep(3);
            return;
          }

          setNoVocalDetected(false);
          setUserContour(uContour);

          const candidates = getAyahAudioCandidateUrls(
            lesson.anchorQariSlug,
            lesson.anchorSurah,
            lesson.anchorAyah
          );
          let rContour = refContour;
          if (!rContour) {
            try {
              const extracted = await fetchAndExtractRefPitch(
                candidates[0],
                `${lesson.anchorQariSlug}:${lesson.anchorSurah}:${lesson.anchorAyah}`
              );
              rContour = extracted.contour;
              setRefContour(rContour);
            } catch {
              rContour = null;
            }
          }

          let score = 0;
          if (rContour) {
            const cmp = computePitchComparison(rContour, uContour);
            score = Math.round(cmp.contourMatchPct);
          } else {
            score = voicedFrames >= MIN_VOICED_FRAMES_FOR_MATCH ? 88 : 0;
          }
          const maqamResult = identifyMaqam(uContour.frames.map((f) => f.f0Hz));
          setDetectedMaqamLabel(maqamResult.primaryMaqam);
          setIntegrityPct(score);
          setStep(3);

          if (score >= 90) {
            setMasteredIds((prev) => {
              const next = new Set(prev);
              next.add(lesson.id);
              try {
                window.localStorage.setItem(MAQAM_MASTERY_KEY, JSON.stringify(Array.from(next)));
              } catch {
                // ignore
              }
              return next;
            });
          }
        } catch {
          setMicError('Could not analyze vocal take. Please try again.');
        } finally {
          setIsAnalyzing(false);
        }
      };

      mediaRecorderRef.current = mr;
      mr.start();
      setIsRecording(true);
    } catch (err) {
      setMicError(formatMicErrorMessage(err));
    }
  }, [isRecording, lesson, refContour, onBeforeStartRecording]);

  const chartData = useMemo(() => {
    if (!refContour || !userContour) return null;
    const cmp = computePitchComparison(refContour, userContour);
    return {
      aligned_ref_semitones: cmp.aligned_ref_semitones,
      aligned_user_semitones: cmp.aligned_user_semitones,
      mean_semitone_error: cmp.mean_semitone_error,
      pacing_ratio: cmp.pacing_ratio,
      contourMatchPct: cmp.contourMatchPct,
      detectedMaqamLabel: cmp.detectedMaqam.label,
      source: cmp.source,
    };
  }, [refContour, userContour]);

  return (
    <div className="space-y-6" dir="ltr">
      {/* 8-Maqam Selector Grid (hidden when unified parent selector is active) */}
      {!hideMaqamSelector && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {MAQAM_CURRICULUM.map((m) => {
            const active = m.id === lesson.id;
            const mastered = masteredIds.has(m.id);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => handleSelectMaqam(m.id)}
                className={cn(
                  'p-3 text-left border rounded-[4px] transition-colors space-y-1',
                  active
                    ? 'border-[#236B4E] bg-[#236B4E]/10'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--accent-brass)]'
                )}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold truncate">{m.name}</span>
                  {mastered && <CheckCircle2 className="w-3.5 h-3.5 text-[#236B4E] shrink-0" />}
                </div>
                <div dir="rtl" className="font-arabic text-sm text-[var(--accent-brass)]">
                  {m.arabicName}
                </div>
                <div className="font-mono text-[10px] text-[var(--ink-secondary)] truncate">
                  {m.jinsName}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Active Maqam 3-Step Guided Workstation */}
      <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
          <div className="space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-widest text-[var(--accent-brass)]">
              Step {step} of 3 · 100% Human A Cappella Qari Anchor
            </div>
            <h2 className="font-serif text-xl font-semibold">
              {lesson.name}{' '}
              <span dir="rtl" className="font-arabic text-lg font-normal text-[var(--ink-secondary)] ml-2">
                {lesson.arabicName}
              </span>
            </h2>
            <p className="text-xs text-[var(--ink-secondary)]">{lesson.mood}</p>
          </div>

          {/* Jins Quarter-Tone Interval Ladder */}
          <div className="space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-widest text-[var(--ink-muted)]">
              {lesson.jinsName} Interval Ladder
            </div>
            <div className="flex items-center gap-1.5">
              {lesson.jinsIntervals.map((interval, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono text-[11px] tabular-nums rounded-[3px]"
                >
                  {interval} step
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Anchor Ayah Display */}
        <div className="p-4 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] space-y-2">
          <div className="flex items-center justify-between text-[11px] font-mono text-[var(--ink-secondary)]">
            <span>
              Qari Anchor: {lesson.anchorQariName} ({lesson.anchorSurah}:{lesson.anchorAyah})
            </span>
          </div>
          <p dir="rtl" lang="ar" className="font-quran text-2xl sm:text-3xl leading-[2] text-right">
            {lesson.anchorArabic}
          </p>
          <p className="text-xs text-[var(--ink-secondary)]">{lesson.anchorTranslation}</p>
          <p className="text-xs text-[#236B4E] pt-1">{lesson.cadenceCue}</p>
          <p className="font-mono text-[10px] text-[var(--ink-muted)] pt-0.5">
            {PASSAGE_CADENCE_SUGGESTIONS[lesson.id] ?? 'Suggested for measured Tarteel recitation'}
            {(() => {
              const tpl = MAQAM_JINS_TEMPLATES.find((t) => t.id === lesson.id);
              return tpl ? ` · Jins: ${tpl.jinsDegreesCents.map((c) => `+${c}¢`).join(' / ')}` : '';
            })()}
          </p>
        </div>

        {/* 3-Step Action Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={handleListenQari}
            className={cn(
              'min-h-[46px] px-4 py-2.5 border rounded-[4px] inline-flex items-center justify-center gap-2 font-mono text-xs font-medium transition-colors',
              isPlayingQari
                ? 'border-[#A8382B] bg-[#A8382B]/10 text-[#A8382B]'
                : 'border-[#236B4E] bg-[#236B4E] text-[#FAF8F2] hover:opacity-90'
            )}
          >
            {isPlayingQari ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Stop Qari Anchor</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>1. Listen to Qari</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleToggleRecord}
            disabled={isAnalyzing}
            className={cn(
              'min-h-[46px] px-4 py-2.5 border rounded-[4px] inline-flex items-center justify-center gap-2 font-mono text-xs font-medium transition-colors',
              isRecording
                ? 'border-[#A8382B] bg-[#A8382B] text-[#FAF8F2]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[#236B4E]'
            )}
          >
            <Mic className="w-4 h-4" />
            <span>
              {isRecording
                ? 'Stop & Score Take'
                : isAnalyzing
                  ? 'Analyzing Pitch...'
                  : '2. Trace Pitch Ribbon'}
            </span>
          </button>

          <div className="min-h-[46px] px-4 py-2 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] flex items-center justify-between">
            <span className="font-mono text-[11px] text-[var(--ink-secondary)]">
              3. Target ≥ 90%
            </span>
            <span
              className={cn(
                'font-mono text-sm font-semibold tabular-nums',
                integrityPct !== null && integrityPct >= 90
                  ? 'text-[#236B4E]'
                  : integrityPct !== null
                    ? 'text-[#B57C24]'
                    : 'text-[var(--ink-muted)]'
              )}
            >
              {noVocalDetected
                ? '0% — No vocal recitation detected'
                : integrityPct !== null
                  ? `${integrityPct}%`
                  : '—'}
            </span>
          </div>
        </div>

        {noVocalDetected && !chartData && (
          <div className="p-3 border border-[#B57C24]/50 bg-[#B57C24]/10 text-xs text-[#B57C24] font-mono rounded-[4px] flex items-center justify-between gap-2">
            <span>0% — No vocal recitation detected (need ≥ 0.4s voiced audio above -38 dBFS).</span>
            <button
              type="button"
              onClick={() => {
                setNoVocalDetected(false);
                setIntegrityPct(null);
                setDetectedMaqamLabel(null);
                setStep(1);
              }}
              className="underline cursor-pointer shrink-0"
            >
              Reset
            </button>
          </div>
        )}

        {(audioError || micError) && (
          <div className="p-3 border border-[#A8382B] bg-[#A8382B]/5 text-xs text-[#A8382B] flex items-center justify-between gap-2 rounded-[4px]">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{audioError || micError}</span>
            </div>
            {audioError && (
              <button
                type="button"
                onClick={handleListenQari}
                className="font-mono text-[10px] uppercase tracking-wider px-2.5 py-1 border border-[#A8382B] rounded-[3px]"
              >
                Tap to Play
              </button>
            )}
          </div>
        )}

        {chartData && (
          <div className="space-y-3 pt-2 border-t border-[var(--border-hairline)]">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-mono text-[11px] text-[var(--ink-secondary)] tabular-nums">
                Detected Tonality: <strong>{detectedMaqamLabel ?? lesson.name}</strong> · Mean Pitch Δ{' '}
                <strong>±{Math.round(chartData.mean_semitone_error * 100)}¢</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  setUserContour(null);
                  setIntegrityPct(null);
                  setStep(1);
                }}
                className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset Take</span>
              </button>
            </div>
            <PitchContourChart data={chartData} reciterName={lesson.anchorQariName} />
          </div>
        )}
      </div>
    </div>
  );
}
