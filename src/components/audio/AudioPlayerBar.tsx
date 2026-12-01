'use client';

// ============================================================================
// components/audio/AudioPlayerBar.tsx — Grounded Sacred Audio Bar
// ============================================================================

import React, { useState } from 'react';
import { useAudioStore, type RepeatMode } from '@/store/audioStore';
import { useQuranStore } from '@/store/quranStore';
import { audioEngine } from '@/lib/audio/audioEngine';
import { MaqamBadge } from './MaqamBadge';
import { RECITERS, type QiraatType } from '@/types/quran';

const QIRAAT_OPTIONS: Array<{ id: QiraatType; name: string; riwayahArabic: string }> = [
  { id: 'hafs_asim', name: "Hafs 'an 'Asim", riwayahArabic: 'حفص عن عاصم' },
  { id: 'warsh_nafi', name: "Warsh 'an Nafi'", riwayahArabic: 'ورش عن نافع' },
  { id: 'qalun_nafi', name: "Qalun 'an Nafi'", riwayahArabic: 'قالون عن نافع' },
  { id: 'duri_abu_amr', name: "Ad-Duri 'an Abi 'Amr", riwayahArabic: 'الدوري عن أبي عمرو' },
  { id: 'susi_abu_amr', name: "As-Sousi 'an Abi 'Amr", riwayahArabic: 'السوسي عن أبي عمرو' },
  { id: 'shubaah_asim', name: "Shu'bah 'an 'Asim", riwayahArabic: 'شعبة عن عاصم' },
];

function formatTime(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const AudioPlayerBar: React.FC = () => {
  const {
    isPlaying,
    isBuffering,
    autoplayBlocked,
    currentSurah,
    currentAyah,
    currentTime,
    duration,
    volume,
    playbackSpeed,
    autoAdvance,
    repeatMode,
    activeReciter,
    activeQiraat,
    setAutoAdvance,
    setRepeatMode,
    setReciter,
  } = useAudioStore();

  const { currentSurah: quranSurahObj, setSelectedQiraat } = useQuranStore();

  const [isReciterMenuOpen, setIsReciterMenuOpen] = useState(false);
  const [isQiraatMenuOpen, setIsQiraatMenuOpen] = useState(false);

  const handlePlayToggle = () => {
    if (audioEngine) {
      audioEngine.togglePlay();
    }
  };

  const handleNext = () => {
    if (audioEngine) {
      audioEngine.nextAyah();
    }
  };

  const handlePrev = () => {
    if (audioEngine) {
      audioEngine.previousAyah();
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    if (audioEngine) {
      audioEngine.seek(val);
    }
  };

  const handleVolume = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    if (audioEngine) {
      audioEngine.setVolume(val);
    }
  };

  const cyclePlaybackSpeed = () => {
    const speeds = [0.75, 1.0, 1.25, 1.5];
    const nextIdx = (speeds.indexOf(playbackSpeed) + 1) % speeds.length;
    if (audioEngine) {
      audioEngine.setPlaybackRate(speeds[nextIdx]);
    }
  };

  const cycleLoopMode = () => {
    const modes: RepeatMode[] = ['off', 'ayah', 'surah'];
    const nextIdx = (modes.indexOf(repeatMode) + 1) % modes.length;
    setRepeatMode(modes[nextIdx]);
  };

  const handleSelectReciter = (reciterId: string) => {
    setReciter(reciterId);
    setIsReciterMenuOpen(false);
    const found = RECITERS.find((r) => r.id === reciterId);
    if (found && audioEngine) {
      audioEngine.loadAndPlay(currentSurah, currentAyah, found.subfolder, isPlaying);
    }
  };

  const handleSelectQiraat = (qiraatId: QiraatType) => {
    setSelectedQiraat(qiraatId);
    setIsQiraatMenuOpen(false);
    // Find reciter matching this qira'at if available
    const matchingReciter = RECITERS.find((r) => r.qiraat === qiraatId);
    if (matchingReciter) {
      handleSelectReciter(matchingReciter.id);
    }
  };

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <footer
      className="fixed bottom-[calc(3.25rem+env(safe-area-inset-bottom))] md:bottom-0 left-0 right-0 z-40 bg-obsidian-900 border-t border-slate-800/80 shadow-2xl text-sand-100"
      dir="ltr"
    >
      {/* Precision Progress Track with Antique Gold Fill */}
      <div className="relative w-full h-1 bg-slate-mineral/80 cursor-pointer group">
        <div
          className="h-full bg-gold-antique transition-all duration-100"
          style={{ width: `${progressPercent}%` }}
        />
        <input
          type="range"
          min="0"
          max={duration || 100}
          step="0.1"
          value={currentTime}
          onChange={handleSeek}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          aria-label="Seek audio position"
        />
      </div>

      <div className="max-w-7xl mx-auto px-3 sm:px-4 py-2 sm:py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-4">
        {/* Track Designation & Maqam Classification */}
        <div className="flex items-center gap-2 sm:gap-4 min-w-0 flex-1 sm:flex-none sm:min-w-[200px]">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-ceremonial text-xs uppercase tracking-wider text-sand-100">
                {quranSurahObj ? quranSurahObj.englishName : `Surah ${currentSurah}`}
              </span>
              <span className="text-slate-700">•</span>
              <span className="text-xs font-sans text-gold-muted font-medium">
                Ayah {currentAyah}
              </span>
            </div>
            <div className="text-[11px] font-sans text-sand-400/80 truncate max-w-[220px]">
              {activeReciter.name}
            </div>
          </div>

          <MaqamBadge />
        </div>

        {/* Core Playback Control Buttons */}
        <div className="flex flex-col items-center gap-1">
          <div className="flex items-center gap-3">
            {/* Previous Ayah */}
            <button
              type="button"
              onClick={handlePrev}
              title="Previous Ayah"
              className="p-1.5 text-sand-400 hover:text-gold-antique transition-colors focus:outline-none"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" />
              </svg>
            </button>

            {/* Play / Pause / Buffering */}
            <button
              type="button"
              onClick={handlePlayToggle}
              className="w-10 h-10 flex items-center justify-center bg-slate-mineral border border-slate-800 hover:border-gold-antique/60 text-sand-100 hover:text-gold-antique transition-all focus:outline-none focus:ring-1 focus:ring-gold-antique"
              aria-label={isPlaying ? 'Pause recitation' : 'Play recitation'}
            >
              {isBuffering ? (
                <div className="w-4 h-4 border-2 border-gold-antique border-t-transparent rounded-full animate-spin" />
              ) : isPlaying ? (
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
                </svg>
              ) : (
                <svg className="w-4 h-4 ml-0.5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
              )}
            </button>

            {/* Next Ayah */}
            <button
              type="button"
              onClick={handleNext}
              title="Next Ayah"
              className="p-1.5 text-sand-400 hover:text-gold-antique transition-colors focus:outline-none"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
              </svg>
            </button>
          </div>

          {/* Time Clock / Tap to Play inline prompt */}
          {autoplayBlocked && !isPlaying ? (
            <button
              type="button"
              onClick={handlePlayToggle}
              className="px-2 py-0.5 border border-[#C2A670] text-[#C2A670] font-mono text-[10px] uppercase tracking-wider rounded-[4px]"
            >
              Tap to Play
            </button>
          ) : (
            <div className="text-[10px] font-sans text-sand-400/80 tracking-wider">
              {formatTime(currentTime)} / {formatTime(duration)}
            </div>
          )}
        </div>

        {/* Right Tools: Continuous/Single, Repeat, Speed, Riwayah, Reciter */}
        <div className="flex items-center gap-1.5 sm:gap-3 text-xs shrink-0 flex-wrap sm:flex-nowrap justify-end">
          {/* Continuous vs Single Ayah Pill */}
          <button
            type="button"
            onClick={() => setAutoAdvance(!autoAdvance)}
            className={`px-2 py-1 text-[11px] font-sans uppercase tracking-wider border transition-colors whitespace-nowrap ${
              autoAdvance
                ? 'border-[#236B4E] bg-[#236B4E]/20 text-sand-100'
                : 'border-slate-800 text-sand-400 hover:text-sand-200'
            }`}
            title={autoAdvance ? 'Continuous Surah playback' : 'Stop after single ayah'}
          >
            {autoAdvance ? 'Continuous' : 'Single Ayah'}
          </button>

          {/* Repeat Mode Pill */}
          <button
            type="button"
            onClick={cycleLoopMode}
            className={`px-2 py-1 text-[11px] font-sans uppercase tracking-wider border transition-colors whitespace-nowrap ${
              repeatMode !== 'off'
                ? 'border-gold-antique/60 bg-gold-antique/10 text-gold-antique'
                : 'border-slate-800 text-sand-400 hover:text-sand-200'
            }`}
            title={`Repeat: ${repeatMode}`}
          >
            {repeatMode === 'ayah'
              ? 'Repeat: 1 Ayah'
              : repeatMode === 'surah'
              ? 'Repeat: Surah'
              : 'Repeat: Off'}
          </button>

          {/* Speed Toggle */}
          <button
            type="button"
            onClick={cyclePlaybackSpeed}
            className="px-2 py-1 text-[11px] font-sans border border-slate-800 text-sand-400 hover:text-sand-200 transition-colors"
            title="Playback Speed"
          >
            {playbackSpeed}x
          </button>

          {/* Qira'at Riwayah Selector */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setIsQiraatMenuOpen((prev) => !prev);
                setIsReciterMenuOpen(false);
              }}
              className="px-2.5 py-1 text-[11px] font-ceremonial uppercase tracking-wider border border-slate-800 text-sand-300 hover:border-gold-antique/60 hover:text-gold-antique transition-all"
            >
              Riwayah
            </button>

            {isQiraatMenuOpen && (
              <div className="absolute right-0 bottom-full mb-2 w-[min(14rem,calc(100vw-2rem))] bg-obsidian-900 border border-slate-800 shadow-2xl p-2 space-y-1">
                <div className="text-[10px] uppercase font-ceremonial text-gold-muted px-2 py-1 border-b border-slate-800/60">
                  Select Qira'at
                </div>
                {QIRAAT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectQiraat(opt.id)}
                    className={`w-full text-left px-2 py-1.5 text-xs flex items-center justify-between transition-colors ${
                      activeQiraat === opt.id
                        ? 'bg-slate-mineral text-gold-antique font-medium'
                        : 'text-sand-300 hover:bg-slate-mineral/40'
                    }`}
                  >
                    <span>{opt.name}</span>
                    <span dir="rtl" lang="ar" className="font-uthmani text-xs text-sand-400">
                      {opt.riwayahArabic}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Reciter Selector */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setIsReciterMenuOpen((prev) => !prev);
                setIsQiraatMenuOpen(false);
              }}
              className="px-2.5 py-1 text-[11px] font-sans border border-slate-800 text-sand-300 hover:border-gold-antique/60 hover:text-gold-antique transition-all truncate max-w-[140px]"
            >
              {activeReciter.name.split(' ')[0]}...
            </button>

            {isReciterMenuOpen && (
              <div className="absolute right-0 bottom-full mb-2 w-[min(16rem,calc(100vw-2rem))] bg-obsidian-900 border border-slate-800 shadow-2xl p-2 space-y-1">
                <div className="text-[10px] uppercase font-ceremonial text-gold-muted px-2 py-1 border-b border-slate-800/60">
                  Reciters (Qurra')
                </div>
                {RECITERS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => handleSelectReciter(r.id)}
                    className={`w-full text-left px-2 py-2 text-xs flex flex-col transition-colors ${
                      activeReciter.id === r.id
                        ? 'bg-slate-mineral text-gold-antique font-medium'
                        : 'text-sand-300 hover:bg-slate-mineral/40'
                    }`}
                  >
                    <span className="font-sans">{r.name}</span>
                    <span dir="rtl" lang="ar" className="font-uthmani text-[11px] text-sand-400">
                      {r.arabicName}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Minimal Volume Slider */}
          <div className="hidden sm:flex items-center gap-1.5 pl-2 border-l border-slate-800/60">
            <svg className="w-3.5 h-3.5 text-sand-400" fill="currentColor" viewBox="0 0 24 24">
              <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z" />
            </svg>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={volume}
              onChange={handleVolume}
              className="w-16 h-1 bg-slate-mineral accent-gold-antique cursor-pointer"
              aria-label="Recitation volume"
            />
          </div>
        </div>
      </div>
    </footer>
  );
};
