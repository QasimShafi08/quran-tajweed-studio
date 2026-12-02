'use client';
import React, { useState, useRef } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  Repeat,
  Repeat1,
  ChevronUp,
  Mic2,
  Music,
} from 'lucide-react';
import { useAudioPlayer } from '@/lib/hooks/useAudio';
import { useAudioStore } from '@/store/audioStore';
import { useQuranStore } from '@/store/quranStore';
import { RECITERS, MAQAM_INFO } from '@/types/quran';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { cn, formatTime } from '@/lib/utils';

// ─── Qiraat display labels ───────────────────────────────────────────────────
const QIRAAT_LABELS: Record<string, string> = {
  hafs_asim: 'Hafs ʿan ʿĀsim',
  warsh_nafi: 'Warsh ʿan Nāfiʿ',
  qalun_nafi: 'Qālūn ʿan Nāfiʿ',
  susi_abu_amr: 'Sūsī ʿan Abū ʿAmr',
  duri_abu_amr: 'Dūrī ʿan Abū ʿAmr',
  shubaah_asim: "Shuʿbah ʿan ʿĀsim",
  ibn_kathir: 'Ibn Kathīr',
  ibn_amir: 'Ibn ʿĀmir',
  hamza: 'Ḥamzah',
  kisaee: 'Al-Kisāʾī',
};

// ─── Maqam badge color map ───────────────────────────────────────────────────
const MAQAM_COLORS: Record<string, string> = {
  bayati: 'bg-[#B57C24]/15 text-[#FCD34D] border border-[#B57C24]/40',
  rast: 'bg-[#236B4E]/15 text-[#6EE7B7] border border-[#236B4E]/40',
  hijaz: 'bg-[#2B5B84]/15 text-[#93C5FD] border border-[#2B5B84]/40',
  nahawand: 'bg-[#2B5B84]/15 text-[#93C5FD] border border-[#2B5B84]/40',
  sikah: 'bg-[#A58A58]/15 text-[#DECBA3] border border-[#A58A58]/40',
  saba: 'bg-[#236B4E]/15 text-[#6EE7B7] border border-[#236B4E]/40',
  ajam: 'bg-[#B57C24]/15 text-[#FCD34D] border border-[#B57C24]/40',
  kurd: 'bg-[#A8382B]/15 text-[#FCA5A5] border border-[#A8382B]/40',
};

// ─── Waveform bar heights (pre-computed variety) ─────────────────────────────
const WAVEFORM_HEIGHTS = [30, 55, 70, 45, 85, 60, 40, 75, 50, 90, 35, 65, 80, 48, 72, 38, 62, 88, 42, 58];

export function AudioPlayer() {
  const { playback, updatePlayback, currentSurah, currentAyahs } = useQuranStore();
  const { isLoading, togglePlay, seek, setVolume, setRate, playAyah, playNextAyah, reciter } =
    useAudioPlayer();
  const autoplayBlocked = useAudioStore((s) => s.autoplayBlocked);
  const autoAdvance = useAudioStore((s) => s.autoAdvance);
  const repeatMode = useAudioStore((s) => s.repeatMode);
  const ayahRepeatTarget = useAudioStore((s) => s.ayahRepeatTarget);
  const setAutoAdvance = useAudioStore((s) => s.setAutoAdvance);
  const setRepeatMode = useAudioStore((s) => s.setRepeatMode);
  const setAyahRepeatTarget = useAudioStore((s) => s.setAyahRepeatTarget);

  const [showReciterDropdown, setShowReciterDropdown] = useState(false);
  const [showVolumeSlider, setShowVolumeSlider] = useState(false);
  const volumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);

  // ── Derived state ──────────────────────────────────────────────────────────
  const { isPlaying, currentAyah, currentSurah: currentSurahNum, currentTime, duration, volume, playbackRate, loopMode } = playback;

  const surahName = currentSurah?.englishName ?? 'Al-Fatiha';
  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;
  const currentMaqam = reciter.maqam ? MAQAM_INFO[reciter.maqam] : null;

  // ── Handlers ───────────────────────────────────────────────────────────────
  function handleProgressClick(e: React.MouseEvent<HTMLDivElement>) {
    if (!progressBarRef.current || duration === 0) return;
    const rect = progressBarRef.current.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    seek(Math.max(0, Math.min(duration, ratio * duration)));
  }

  function handlePrevAyah() {
    const prev = Math.max(1, currentAyah - 1);
    playAyah(currentSurahNum, prev);
  }

  function handleNextAyah() {
    playNextAyah(currentSurahNum, currentAyah);
  }

  function handleRewind() {
    seek(Math.max(0, currentTime - 5));
  }

  function handleForward() {
    seek(Math.min(duration, currentTime + 5));
  }

  function handleVolumeChange(e: React.ChangeEvent<HTMLInputElement>) {
    setVolume(parseFloat(e.target.value));
  }

  function handleSpeedChange(speed: number) {
    setRate(speed);
  }

  function cycleLoopMode() {
    const modes: Array<'off' | 'ayah' | 'surah'> = ['off', 'ayah', 'surah'];
    const idx = modes.indexOf(repeatMode);
    const nextRepeat = modes[(idx + 1) % modes.length];
    setRepeatMode(nextRepeat);
    updatePlayback({ loopMode: nextRepeat === 'off' ? 'none' : nextRepeat });
  }

  function handleVolumeMouseEnter() {
    if (volumeTimerRef.current) clearTimeout(volumeTimerRef.current);
    setShowVolumeSlider(true);
  }

  function handleVolumeMouseLeave() {
    volumeTimerRef.current = setTimeout(() => setShowVolumeSlider(false), 600);
  }

  function handleSelectReciter(reciterId: string) {
    updatePlayback({ reciterId });
    setShowReciterDropdown(false);
  }

  const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5];

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <>
      {/* Reciter Dropdown */}
      {showReciterDropdown && (
        <div
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-[76px] right-4 z-50 w-[min(20rem,calc(100vw-2rem))] max-h-[420px] overflow-y-auto rounded-[6px]
                     bg-[var(--bg-elevated)] text-[var(--ink-primary)] border border-[var(--border-hairline)]"
          onMouseLeave={() => setShowReciterDropdown(false)}
        >
          <div className="sticky top-0 bg-[var(--bg-subtle)] px-4 py-3 border-b border-[var(--border-hairline)]">
            <p className="font-mono text-xs uppercase tracking-wider text-[var(--accent-brass)] flex items-center gap-2">
              <Mic2 className="w-4 h-4" /> Select Reciter
            </p>
          </div>

          <ul className="p-2 space-y-1">
            {RECITERS.map((r) => {
              const maqamInfo = r.maqam ? MAQAM_INFO[r.maqam] : null;
              const isSelected = r.id === reciter.id;
              return (
                <li key={r.id}>
                  <button
                    onClick={() => handleSelectReciter(r.id)}
                    className={cn(
                      'w-full text-left px-3 py-2.5 rounded-xl transition-all group',
                      isSelected
                        ? 'bg-amber-900/30 border border-amber-700/50'
                        : 'hover:bg-gray-800 border border-transparent'
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <p className={cn('text-sm font-medium truncate', isSelected ? 'text-amber-300' : 'text-gray-200')}>
                          {r.name}
                        </p>
                        {r.arabicName && (
                          <p className="text-xs text-gray-500 font-arabic mt-0.5">{r.arabicName}</p>
                        )}
                        <div className="flex flex-wrap items-center gap-1 mt-1.5">
                          <span className={cn(
                            'text-xs px-1.5 py-0.5 rounded-full font-medium',
                            r.style === 'mujawwad'
                              ? 'bg-purple-900/60 text-purple-300'
                              : 'bg-emerald-900/60 text-emerald-300'
                          )}>
                            {r.style}
                          </span>
                          <span className="text-xs text-gray-500">
                            {QIRAAT_LABELS[r.qiraat] ?? r.qiraat}
                          </span>
                          {maqamInfo && (
                            <span className={cn('text-xs px-1.5 py-0.5 rounded-full', MAQAM_COLORS[r.maqam!])}>
                              {maqamInfo.nameEnglish}
                            </span>
                          )}
                        </div>
                        {maqamInfo && (
                          <p className="text-xs text-gray-600 mt-1 italic">{maqamInfo.emotionalCharacter}</p>
                        )}
                      </div>
                      {isSelected && (
                        <div className="mt-1 w-4 h-4 rounded-full bg-amber-500 flex items-center justify-center shrink-0">
                          <svg className="w-2.5 h-2.5 text-gray-900" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 00-1.414 0L8 12.586l-3.293-3.293a1 1 0 00-1.414 1.414l4 4a1 1 0 001.414 0l8-8a1 1 0 000-1.414z" clipRule="evenodd" />
                          </svg>
                        </div>
                      )}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Fixed Player Bar */}
      <div
        className="fixed bottom-[calc(3.4rem+env(safe-area-inset-bottom))] lg:bottom-0 inset-x-0 z-40 bg-[#1E1D1A] text-[#EDE8DC]
                   border-t border-[rgba(237,232,220,0.16)]"
      >
        {/* Progress Bar */}
        <div
          ref={progressBarRef}
          onClick={handleProgressClick}
          className="w-full h-1 bg-[#262420] cursor-pointer group relative"
          role="slider"
          aria-label="Seek"
          aria-valuenow={Math.round(progressPercent)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full bg-[#C2A670] transition-none relative"
            style={{ width: `${progressPercent}%` }}
          >
            {/* Scrubber thumb */}
            <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-amber-300
                            shadow-md opacity-0 group-hover:opacity-100 transition-opacity -mr-1.5" />
          </div>
        </div>

        {/* Main Controls Row */}
        <div className="flex items-center justify-between gap-2 sm:gap-4 px-3 sm:px-4 py-2 sm:py-3 min-h-[60px] sm:h-[72px]">

          {/* ── LEFT: Track info + waveform ── */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 sm:flex-none sm:w-56 sm:shrink-0">
            {/* Waveform */}
            <div className="hidden sm:flex items-end gap-px h-8 shrink-0">
              {WAVEFORM_HEIGHTS.map((h, i) => (
                <div
                  key={i}
                  className={cn(
                    'w-0.5 rounded-full bg-amber-500/70 origin-bottom',
                    isPlaying ? 'animate-pulse' : ''
                  )}
                  style={{
                    height: isPlaying ? `${h}%` : '30%',
                    animationDuration: `${0.6 + (i % 5) * 0.15}s`,
                    animationDelay: `${(i * 0.04) % 0.3}s`,
                    transition: 'height 0.3s ease',
                  }}
                />
              ))}
            </div>

            {/* Track name */}
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate leading-tight">
                {surahName}
              </p>
              <p className="text-xs text-amber-400/80 mt-0.5">
                Ayah {currentAyah}
              </p>
              {/* Maqam badge */}
              {currentMaqam && (
                <span className={cn(
                  'inline-block mt-1 text-[10px] px-1.5 py-0.5 rounded-full font-medium',
                  MAQAM_COLORS[reciter.maqam!]
                )}>
                  {currentMaqam.nameEnglish}
                </span>
              )}
            </div>
          </div>

          {/* ── CENTER: Playback controls ── */}
          <div className="flex flex-col items-center gap-0.5 sm:gap-1 shrink-0 sm:flex-1">
            <div className="flex items-center gap-1 sm:gap-2">
              {/* Previous Ayah */}
              <button
                onClick={handlePrevAyah}
                className="p-1.5 rounded-full text-gray-400 hover:text-white hover:bg-gray-800 transition-all"
                aria-label="Previous ayah"
              >
                <SkipBack className="w-4 h-4" />
              </button>

              {/* Rewind 5s */}
              <button
                onClick={handleRewind}
                className="hidden sm:inline-flex p-1.5 rounded-full text-gray-400 hover:text-white hover:bg-gray-800 transition-all"
                aria-label="Rewind 5 seconds"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              {/* Play/Pause */}
              <button
                onClick={togglePlay}
                disabled={isLoading}
                className={cn(
                  'w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center transition-all shadow-lg',
                  'ring-2 ring-amber-500 ring-offset-2 ring-offset-gray-950',
                  'bg-amber-500 hover:bg-amber-400 active:scale-95',
                  isLoading && 'opacity-60 cursor-not-allowed'
                )}
                aria-label={isPlaying ? 'Pause' : 'Play'}
              >
                {isLoading ? (
                  <svg className="w-5 h-5 text-gray-900 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                ) : isPlaying ? (
                  <Pause className="w-5 h-5 text-gray-900" fill="currentColor" />
                ) : (
                  <Play className="w-5 h-5 text-gray-900 ml-0.5" fill="currentColor" />
                )}
              </button>

              {/* Forward 5s */}
              <button
                onClick={handleForward}
                className="hidden sm:inline-flex p-1.5 rounded-full text-gray-400 hover:text-white hover:bg-gray-800 transition-all"
                aria-label="Forward 5 seconds"
              >
                <RotateCw className="w-4 h-4" />
              </button>

              {/* Next Ayah */}
              <button
                onClick={handleNextAyah}
                className="p-1.5 rounded-full text-gray-400 hover:text-white hover:bg-gray-800 transition-all"
                aria-label="Next ayah"
              >
                <SkipForward className="w-4 h-4" />
              </button>
            </div>

            {/* Time display / autoplay blocked prompt */}
            {autoplayBlocked && !isPlaying ? (
              <button
                type="button"
                onClick={togglePlay}
                className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#B54708] underline underline-offset-2 hover:text-[#111315]"
              >
                Tap to Play
              </button>
            ) : (
              <p className="text-[11px] text-gray-500 tabular-nums">
                {formatTime(currentTime)} / {formatTime(duration)}
              </p>
            )}
          </div>

          {/* ── RIGHT: Volume, speed, loop, reciter ── */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 sm:w-56 justify-end">
            {/* Volume */}
            <div
              className="hidden sm:block relative"
              onMouseEnter={handleVolumeMouseEnter}
              onMouseLeave={handleVolumeMouseLeave}
            >
              <button
                className="p-1.5 rounded-full text-gray-400 hover:text-white hover:bg-gray-800 transition-all"
                aria-label={volume === 0 ? 'Unmute' : 'Mute'}
                onClick={() => setVolume(volume === 0 ? 0.8 : 0)}
              >
                {volume === 0 ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>

              {/* Vertical volume slider */}
              {showVolumeSlider && (
                <div
                  className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 p-3 rounded-xl
                             bg-gray-800 border border-gray-700 shadow-xl flex flex-col items-center gap-2"
                  onMouseEnter={handleVolumeMouseEnter}
                  onMouseLeave={handleVolumeMouseLeave}
                >
                  <span className="text-xs text-gray-400 tabular-nums">{Math.round(volume * 100)}%</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={volume}
                    onChange={handleVolumeChange}
                    className="h-20 cursor-pointer accent-amber-500"
                    style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
                    aria-label="Volume"
                  />
                </div>
              )}
            </div>

            {/* Speed selector (compact single cycler on mobile, full row on desktop) */}
            <button
              type="button"
              onClick={() => {
                const idx = SPEEDS.indexOf(playbackRate);
                handleSpeedChange(SPEEDS[(idx + 1) % SPEEDS.length] ?? 1);
              }}
              className="sm:hidden text-[11px] font-mono tabular-nums px-2 py-1 min-h-[36px] border border-gray-700 rounded text-gray-200 hover:text-white whitespace-nowrap"
              aria-label={`Playback speed ${playbackRate}x — tap to cycle`}
            >
              {playbackRate}x
            </button>
            <div className="hidden sm:flex items-center gap-0.5">
              {SPEEDS.map((s) => (
                <button
                  key={s}
                  onClick={() => handleSpeedChange(s)}
                  className={cn(
                    'text-[10px] px-1.5 py-0.5 rounded font-medium transition-all',
                    playbackRate === s
                      ? 'bg-amber-500 text-gray-900'
                      : 'text-gray-500 hover:text-gray-300 hover:bg-gray-800'
                  )}
                  aria-label={`Speed ${s}x`}
                >
                  {s}x
                </button>
              ))}
            </div>

            {/* Continuous / Single Ayah Toggle */}
            <button
              type="button"
              onClick={() => setAutoAdvance(!autoAdvance)}
              className={cn(
                'px-2 py-1 text-[10px] font-mono uppercase tracking-wider border rounded transition-colors whitespace-nowrap',
                autoAdvance
                  ? 'border-[#236B4E] bg-[#236B4E]/25 text-emerald-300'
                  : 'border-gray-700 text-gray-400 hover:text-gray-200'
              )}
              title={autoAdvance ? 'Continuous Surah playback' : 'Stop after single ayah'}
            >
              {autoAdvance ? 'Continuous' : 'Single Ayah'}
            </button>

            {/* Ayah Repeat Count (1x / 3x / ∞) */}
            <button
              type="button"
              onClick={() => {
                const order: Array<1 | 3 | 'infinite'> = [1, 3, 'infinite'];
                const next = order[(order.indexOf(ayahRepeatTarget) + 1) % order.length];
                setAyahRepeatTarget(next);
              }}
              className={cn(
                'px-2 py-1 text-[10px] font-mono tabular-nums border rounded transition-colors whitespace-nowrap',
                ayahRepeatTarget !== 1
                  ? 'border-amber-500/60 bg-amber-900/30 text-amber-300'
                  : 'border-gray-700 text-gray-400 hover:text-gray-200'
              )}
              title="Cycle ayah repeat count: 1x, 3x, or infinite"
            >
              {ayahRepeatTarget === 'infinite' ? '∞' : `${ayahRepeatTarget}x`}
            </button>

            {/* Repeat mode */}
            <button
              type="button"
              onClick={cycleLoopMode}
              className={cn(
                'relative p-1.5 rounded-full transition-all',
                repeatMode !== 'off'
                  ? 'text-amber-400 bg-amber-900/30 hover:bg-amber-900/50'
                  : 'text-gray-500 hover:text-gray-300 hover:bg-gray-800'
              )}
              aria-label={`Repeat: ${repeatMode}`}
              title={`Repeat: ${repeatMode === 'ayah' ? '1 Ayah' : repeatMode === 'surah' ? 'Surah' : 'Off'}`}
            >
              {repeatMode === 'ayah' ? (
                <Repeat1 className="w-4 h-4" />
              ) : (
                <Repeat className="w-4 h-4" />
              )}
              {repeatMode === 'surah' && (
                <span className="absolute text-[8px] text-amber-400 font-bold" style={{ fontSize: 7 }}>S</span>
              )}
            </button>

            {/* Reciter button */}
            <button
              onClick={() => setShowReciterDropdown((v) => !v)}
              className={cn(
                'flex items-center gap-1.5 pl-2 pr-3 py-1.5 rounded-full text-xs font-medium transition-all',
                showReciterDropdown
                  ? 'bg-amber-500 text-gray-900'
                  : 'bg-gray-800 text-gray-300 hover:bg-gray-700 hover:text-white'
              )}
              aria-label="Select reciter"
            >
              <Mic2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline max-w-[80px] truncate">{reciter.name.split(' ')[0]}</span>
              <ChevronUp className={cn('w-3 h-3 transition-transform', showReciterDropdown ? 'rotate-180' : '')} />
            </button>
          </div>
        </div>
      </div>

      {/* Spacer so page content doesn't sit behind the fixed bar */}
      <div className="h-[124px] md:h-[88px]" aria-hidden="true" />
    </>
  );
}
