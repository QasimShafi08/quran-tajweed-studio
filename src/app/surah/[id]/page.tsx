'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { notFound, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { getEveryAyahAyahUrl } from '@/lib/audio/qariAudioResolver';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Mic,
  PanelLeftClose,
  PanelLeftOpen,
  Settings2,
} from 'lucide-react';
import { MushafViewer } from '@/components/mushaf/MushafViewer';
import { SimpleReciteView } from '@/components/simple/SimpleReciteView';
import { useUiMode } from '@/context/UiModeContext';
import { WordInspectorDrawer } from '@/components/mushaf/WordInspectorDrawer';
import { AudioPlayer } from '@/components/audio/AudioPlayer';
import { VoiceRecorder } from '@/components/voice/VoiceRecorder';
import { Drawer } from '@/components/ui/Modal';
import { useQuranStore } from '@/store/quranStore';
import { useAudioStore } from '@/store/audioStore';
import { clampAyahToSurah } from '@/lib/audio/unifiedRecitationEvaluator';
import { useDevConsoleStore } from '@/lib/stores/devConsoleStore';
import { cn } from '@/lib/utils';
import {
  buildInitialFsrsDeck,
  FSRS_UPDATED_EVENT,
  loadFsrsDeck,
  type FsrsDeckState,
} from '@/lib/arabic/fsrsEngine';
import { calculateSurahComprehension } from '@/lib/arabic/comprehensionEngine';
import { findMutashabihatForAyah } from '@/data/mutashabihat';

type MushafMode = 'reading' | 'learning' | 'recitation';

function SurahQuerySync({
  onSync,
}: {
  onSync: (params: { ayah: number | null; mode: MushafMode | null }) => void;
}) {
  const searchParams = useSearchParams();
  const ayahStr = searchParams.get('ayah');
  const modeStr = searchParams.get('mode');
  const studioStr = searchParams.get('studio');
  const onSyncRef = React.useRef(onSync);
  onSyncRef.current = onSync;

  useEffect(() => {
    const ayahNum = parseInt(ayahStr ?? '', 10);
    const ayah = !Number.isNaN(ayahNum) && ayahNum >= 1 ? ayahNum : null;
    let mode: MushafMode | null = null;
    if (studioStr === '1' || modeStr === 'recitation' || modeStr === 'recite') {
      mode = 'recitation';
    } else if (modeStr === 'learning') {
      mode = 'learning';
    } else if (modeStr === 'reading') {
      mode = 'reading';
    }
    onSyncRef.current({ ayah, mode });
  }, [ayahStr, modeStr, studioStr]);

  return null;
}

interface PageProps {
  params: { id: string };
}

export default function SurahPage({ params }: PageProps) {
  const surahNumber = parseInt(params.id, 10);
  if (isNaN(surahNumber) || surahNumber < 1 || surahNumber > 114) notFound();

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [navRailOpen, setNavRailOpen] = useState(false);
  const [mode, setMode] = useState<MushafMode>('reading');
  const [studioAyahOverride, setStudioAyahOverride] = useState<number | null>(null);
  const [fsrsDeck, setFsrsDeck] = useState<FsrsDeckState>(() => buildInitialFsrsDeck(0));

  const {
    currentSurah,
    currentAyahs,
    showTranslation,
    showTafsir,
    showTajweed,
    showComprehension,
    showWordByWord,
    fontSize,
    selectedTranslation,
    toggleTranslation,
    toggleTafsir,
    toggleTajweed,
    toggleComprehension,
    toggleWordByWord,
    setFontSize,
    setSelectedTranslation,
    setSelectedAyah,
    addBookmark,
    bookmarks,
    playback,
  } = useQuranStore();

  useEffect(() => {
    setFsrsDeck(loadFsrsDeck());
    const onFsrsUpdate = () => setFsrsDeck(loadFsrsDeck());
    window.addEventListener(FSRS_UPDATED_EVENT, onFsrsUpdate);
    useAudioStore.getState().setAutoAdvance(true);

    const search = new URLSearchParams(window.location.search);
    const ayahParam = parseInt(search.get('ayah') ?? '', 10);
    if (!Number.isNaN(ayahParam) && ayahParam >= 1) {
      setStudioAyahOverride(ayahParam);
    }
    if (search.get('studio') === '1' || search.get('mode') === 'recitation') {
      setMode('recitation');
    } else if (search.get('mode') === 'learning') {
      setMode('learning');
    }
    return () => window.removeEventListener(FSRS_UPDATED_EVENT, onFsrsUpdate);
  }, []);

  useEffect(() => {
    const qStore = useQuranStore.getState();
    const aStore = useAudioStore.getState();
    if (!qStore.playback.isPlaying || qStore.playback.currentSurah !== surahNumber) {
      qStore.updatePlayback({ currentSurah: surahNumber, currentAyah: 1, currentTime: 0 });
      aStore.setCurrentTrack(surahNumber, 1);
    }
  }, [surahNumber]);

  useEffect(() => {
    const total = currentSurah?.numberOfAyahs || currentAyahs.length;
    if (total > 0) {
      useAudioStore.getState().setTotalAyahsInSurah(total);
    }
  }, [currentSurah?.numberOfAyahs, currentAyahs.length]);

  // Mode transitions keep UI crisp: Reading hides noise; Learning surfaces Tajweed + Inspector Rail; Recitation opens VoiceRecorder
  const handleModeSwitch = (nextMode: MushafMode) => {
    setMode(nextMode);
    if (nextMode === 'reading') {
      setNavRailOpen(false);
      if (showComprehension) toggleComprehension();
    } else if (nextMode === 'learning') {
      if (!showTajweed) toggleTajweed();
    } else if (nextMode === 'recitation') {
      setNavRailOpen(false);
    }
  };

  const surahComp = useMemo(
    () => calculateSurahComprehension(surahNumber, fsrsDeck, 5),
    [surahNumber, fsrsDeck]
  );
  const drillRootsParam = surahComp.unlearnedTopRoots.map((r) => r.id).join(',');

  const totalAyahsInThisSurah = currentSurah?.numberOfAyahs || currentAyahs.length || 1;
  const rawStudioAyah =
    studioAyahOverride ??
    (playback.currentSurah === surahNumber ? playback.currentAyah : 1) ??
    1;
  const studioAyah = clampAyahToSurah(rawStudioAyah, totalAyahsInThisSurah);
  const activeAyahObj = currentAyahs.find((a) => a.numberInSurah === studioAyah);

  useEffect(() => {
    useDevConsoleStore.getState().updateIntegrity({
      selectedSurah: surahNumber,
      surahAyahCount: totalAyahsInThisSurah,
      selectedAyah: studioAyah,
    });
  }, [surahNumber, totalAyahsInThisSurah, studioAyah]);
  const studioAyahText = activeAyahObj?.text ?? '';

  const mutashabihatAlerts = useMemo(
    () => findMutashabihatForAyah(surahNumber, studioAyah),
    [surahNumber, studioAyah]
  );

  // Unique Madani Mushaf pages covered in this Surah for direct jump
  const surahPages = useMemo(() => {
    const map = new Map<number, number>();
    for (const a of currentAyahs) {
      if (a.page && !map.has(a.page)) {
        map.set(a.page, a.numberInSurah);
      }
    }
    return Array.from(map.entries()).map(([page, firstAyah]) => ({ page, firstAyah }));
  }, [currentAyahs]);

  const isBookmarked = bookmarks.some(
    (b) => b.surah === surahNumber && b.ayah === studioAyah
  );

  const handleBookmark = () => {
    if (!isBookmarked) addBookmark(surahNumber, studioAyah);
  };

  const handleJumpToAyah = (ayahNum: number) => {
    setStudioAyahOverride(ayahNum);
    setSelectedAyah(ayahNum);
  };

  const prevSurah = surahNumber > 1 ? surahNumber - 1 : null;
  const nextSurah = surahNumber < 114 ? surahNumber + 1 : null;
  const { uiMode } = useUiMode();

  if (uiMode === 'simple') {
    return <SimpleReciteView initialSurah={surahNumber} initialAyah={studioAyah || 1} />;
  }

  return (
    <div
      dir="ltr"
      className="min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--ink-primary)] pb-[calc(6rem+env(safe-area-inset-bottom))]"
    >
      {/* Unified 3-Mode Mushaf Toolbar */}
      <div className="sticky top-12 z-20 bg-[var(--bg-elevated)] border-b border-[var(--border-hairline)]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-12 flex items-center justify-between gap-2">
          {/* Left: Surah / Juz / Page Navigator Toggle + Steppers */}
          <div className="flex items-center gap-1.5">
            {mode !== 'recitation' && (
              <button
                type="button"
                onClick={() => setNavRailOpen((v) => !v)}
                aria-label="Toggle Surah Page and Mutashabihat Navigator"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] font-mono text-[11px] text-[var(--ink-secondary)] hover:border-[var(--accent-brass)]"
              >
                {navRailOpen ? (
                  <PanelLeftClose className="w-3.5 h-3.5" strokeWidth={1.5} />
                ) : (
                  <PanelLeftOpen className="w-3.5 h-3.5" strokeWidth={1.5} />
                )}
                <span className="hidden sm:inline">Pages &amp; Alerts</span>
              </button>
            )}

            {prevSurah && (
              <Link
                href={`/surah/${prevSurah}`}
                aria-label="Previous Surah"
                className="inline-flex items-center gap-1 px-2 py-1.5 min-h-[34px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] font-mono text-[11px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              >
                <ArrowLeft className="w-3 h-3 pointer-events-none" strokeWidth={1.5} />
                <span className="hidden md:inline">{String(prevSurah).padStart(3, '0')}</span>
              </Link>
            )}
            {nextSurah && (
              <Link
                href={`/surah/${nextSurah}`}
                aria-label="Next Surah"
                className="inline-flex items-center gap-1 px-2 py-1.5 min-h-[34px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] font-mono text-[11px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              >
                <span className="hidden md:inline">{String(nextSurah).padStart(3, '0')}</span>
                <ArrowRight className="w-3 h-3 pointer-events-none" strokeWidth={1.5} />
              </Link>
            )}
          </div>

          {/* Center: Three Distinct Modes Segmented Switch */}
          <div
            role="tablist"
            aria-label="Mushaf Studio Modes"
            className="inline-flex border border-[var(--border-hairline)] rounded-[4px] overflow-hidden bg-[var(--bg-canvas)]"
          >
            {(
              [
                { id: 'reading', label: 'Reading' },
                { id: 'learning', label: 'Learning' },
                { id: 'recitation', label: 'Recitation' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={mode === m.id}
                onClick={() => handleModeSwitch(m.id)}
                className={cn(
                  'px-2.5 sm:px-3.5 py-1.5 min-h-[34px] text-xs font-medium transition-colors',
                  mode === m.id
                    ? m.id === 'recitation'
                      ? 'bg-[#236B4E] text-[#FAF8F2]'
                      : 'bg-[var(--ink-primary)] text-[var(--bg-elevated)]'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                )}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Right: Comprehension Badge + Bookmark + Reading Settings */}
          <div className="flex items-center gap-1.5">
            {currentSurah && (
              <span className="hidden lg:inline font-serif text-sm text-[var(--ink-secondary)] mr-1">
                {currentSurah.englishName}
              </span>
            )}
            {mode !== 'reading' && (
              <button
                type="button"
                onClick={toggleComprehension}
                aria-pressed={showComprehension}
                title="Highlight mastered vs unseen Quranic roots in Ayah text"
                className={cn(
                  'hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] border rounded-[4px] font-mono text-[10px] uppercase tracking-wider transition-colors',
                  showComprehension
                    ? 'border-[#236B4E] bg-[#236B4E] text-[#FAF8F2]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]'
                )}
              >
                <span>Root Map</span>
                <span className="tabular-nums">{surahComp.comprehensionPct}%</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleBookmark}
              aria-label="Bookmark Ayah"
              className="p-2 min-h-[34px] min-w-[34px] inline-flex items-center justify-center border border-[var(--border-hairline)] rounded-[4px] bg-[var(--bg-canvas)]"
            >
              {isBookmarked ? (
                <BookmarkCheck className="w-3.5 h-3.5 text-[#B57C24] pointer-events-none" strokeWidth={1.6} />
              ) : (
                <Bookmark className="w-3.5 h-3.5 text-[var(--ink-secondary)] pointer-events-none" strokeWidth={1.6} />
              )}
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Reading Settings"
              className="p-2 min-h-[34px] min-w-[34px] inline-flex items-center justify-center border border-[var(--border-hairline)] rounded-[4px] bg-[var(--bg-canvas)]"
            >
              <Settings2 className="w-3.5 h-3.5 text-[var(--ink-secondary)] pointer-events-none" strokeWidth={1.6} />
            </button>
          </div>
        </div>
      </div>

      {/* LEARNING MODE TOP BANNER: Top 5 Unlearned Roots */}
      {mode === 'learning' && surahComp.unlearnedTopRoots.length > 0 && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4">
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-4 py-3 rounded-[4px] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] uppercase tracking-widest text-[var(--accent-brass)] mr-1">
                {surahComp.comprehensionPct}% Understood · Top 5 Unlearned Roots:
              </span>
              {surahComp.unlearnedTopRoots.map((root) => (
                <span
                  key={root.id}
                  className="inline-flex items-center gap-1.5 px-2 py-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] text-[11px]"
                >
                  <span dir="rtl" lang="ar" className="font-quran text-base leading-none">
                    {root.arabic}
                  </span>
                  <span className="font-mono text-[10px] text-[var(--ink-secondary)]">
                    {root.meaning.split('/')[0].trim()} ({root.countInSurah}×)
                  </span>
                </span>
              ))}
            </div>
            <Link
              href={`/learn?tab=arabic&stage=3&roots=${encodeURIComponent(drillRootsParam)}`}
              className="inline-flex items-center justify-center min-h-[38px] px-3 py-1.5 bg-[#236B4E] text-[#FAF8F2] font-mono text-[11px] uppercase tracking-wider rounded-[4px] shrink-0 hover:opacity-90 whitespace-nowrap"
            >
              Drill These {surahComp.unlearnedTopRoots.length} Roots →
            </Link>
          </div>
        </div>
      )}

      {/* MAIN WORKSPACE: Optional Collapsible Left Rail + Center Mushaf / Live Studio */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5">
        {mode === 'recitation' ? (
          <div>
            <VoiceRecorder
              surahNumber={surahNumber}
              ayahNumber={studioAyah}
              totalAyahs={currentSurah?.numberOfAyahs ?? currentAyahs.length}
              ayahText={studioAyahText}
              surahAyahs={currentAyahs}
              masterAudioUrl={getEveryAyahAyahUrl(playback.reciterId || 'Alafasy_128kbps', surahNumber, studioAyah)}
              onNavigateAyah={(nextAyah) => setStudioAyahOverride(nextAyah)}
            />
            {currentAyahs.length === 0 && (
              <div className="sr-only">
                <MushafViewer surahNumber={surahNumber} />
              </div>
            )}
          </div>
        ) : (
          <div className="flex gap-6 items-start">
            {/* Collapsible Left 240px Navigator Rail (Desktop inline) */}
            {navRailOpen && (
              <aside
                aria-label="Surah Page and Mutashabihat Navigator"
                className="hidden md:block w-[240px] shrink-0 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[4px] p-3.5 space-y-4 sticky top-28 max-h-[calc(100dvh-10rem)] overflow-y-auto scrollbar-thin"
              >
                <div className="space-y-1.5">
                  <div className="font-mono text-[10px] uppercase tracking-widest text-[var(--accent-brass)]">
                    Madani Pages ({surahPages.length})
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {surahPages.slice(0, 24).map(({ page, firstAyah }) => (
                      <button
                        key={page}
                        type="button"
                        onClick={() => handleJumpToAyah(firstAyah)}
                        className={cn(
                          'px-2 py-1 font-mono text-[11px] tabular-nums border rounded-[4px]',
                          activeAyahObj?.page === page
                            ? 'border-[var(--accent-brass)] bg-[var(--bg-subtle)] font-semibold'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-brass)]'
                        )}
                      >
                        p.{page}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Mutashabihat Similar-Verse Alerts */}
                <div className="space-y-1.5 border-t border-[var(--border-hairline)] pt-3">
                  <div className="font-mono text-[10px] uppercase tracking-widest text-[#B57C24]">
                    Mutashabihat · Ayah {studioAyah}
                  </div>
                  {mutashabihatAlerts.length > 0 ? (
                    <div className="space-y-2">
                      {mutashabihatAlerts.map((match) => (
                        <Link
                          key={match.id}
                          href={`/surah/${match.twin.surah}?ayah=${match.twin.ayah}&mode=learning`}
                          className="block p-2.5 border border-[#B57C24]/40 bg-[var(--bg-canvas)] rounded-[4px] space-y-1 hover:border-[#B57C24]"
                        >
                          <div className="font-mono text-[10px] text-[#B57C24] font-semibold">
                            Twin: {match.twin.surah}:{match.twin.ayah} · {match.topic}
                          </div>
                          <p className="text-[11px] text-[var(--ink-secondary)] leading-snug">
                            {match.note}
                          </p>
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] font-mono text-[var(--ink-muted)]">
                      No similar-verse confusion traps logged on Ayah {studioAyah}.
                    </p>
                  )}
                </div>

                {/* Quick Ayah Jump */}
                {currentAyahs.length > 0 && (
                  <div className="space-y-1.5 border-t border-[var(--border-hairline)] pt-3">
                    <div className="font-mono text-[10px] uppercase tracking-widest text-[var(--ink-muted)]">
                      Jump to Ayah ({currentAyahs.length})
                    </div>
                    <div className="grid grid-cols-5 gap-1">
                      {currentAyahs.slice(0, 40).map((a) => (
                        <button
                          key={a.numberInSurah}
                          type="button"
                          onClick={() => handleJumpToAyah(a.numberInSurah)}
                          className={cn(
                            'py-1 font-mono text-[10px] tabular-nums border rounded-[3px]',
                            studioAyah === a.numberInSurah
                              ? 'border-[#236B4E] bg-[#236B4E] text-[#FAF8F2]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
                          )}
                        >
                          {a.numberInSurah}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </aside>
            )}

            {/* Center Balanced Madani Mushaf Canvas */}
            <div className="flex-1 min-w-0">
              <div className="max-w-[740px] mx-auto">
                <MushafViewer
                  surahNumber={surahNumber}
                  externalActiveAyah={studioAyah}
                  onSelectAyahExternal={(nextAyah) => setStudioAyahOverride(nextAyah)}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Centered Floating Primary Recite Dock in Reading/Learning Modes */}
      {mode !== 'recitation' && (
        <div className="fixed bottom-[calc(7.6rem+env(safe-area-inset-bottom))] lg:bottom-[4.8rem] left-1/2 -translate-x-1/2 z-30 pointer-events-none">
          <button
            type="button"
            onClick={() => handleModeSwitch('recitation')}
            className="pointer-events-auto inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] bg-[#236B4E] text-[#FAF8F2] border border-[#FAF8F2]/20 rounded-[6px] font-mono text-xs uppercase tracking-wider hover:opacity-95 transition-opacity"
          >
            <Mic className="w-4 h-4" strokeWidth={1.75} />
            <span>Recite · Ayah {studioAyah}</span>
          </button>
        </div>
      )}

      {mode !== 'recitation' && <AudioPlayer />}

      <WordInspectorDrawer />

      {/* Reading Settings Slide-Over Drawer */}
      <Drawer
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Mushaf Display & Reading Options"
        position="right"
        width="max-w-sm"
      >
        <div className="p-5 space-y-6">
          <div>
            <label className="text-xs font-mono uppercase tracking-widest text-[var(--ink-secondary)] mb-3 block">
              Uthmani Script Size
            </label>
            <div className="grid grid-cols-4 gap-2">
              {(['sm', 'md', 'lg', 'xl'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setFontSize(s)}
                  className={cn(
                    'py-2 min-h-[40px] rounded-[4px] text-xs font-mono border',
                    fontSize === s
                      ? 'bg-[#236B4E] text-[#FAF8F2] border-[#236B4E]'
                      : 'bg-[var(--bg-canvas)] text-[var(--ink-secondary)] border-[var(--border-hairline)]'
                  )}
                >
                  {s.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
            {[
              { label: 'Show Translation', value: showTranslation, toggle: toggleTranslation },
              { label: 'Show Tafsir', value: showTafsir, toggle: toggleTafsir },
              { label: 'Tajweed Colors', value: showTajweed, toggle: toggleTajweed },
              { label: 'Comprehension Overlay', value: showComprehension, toggle: toggleComprehension },
              { label: 'Word-by-Word', value: showWordByWord, toggle: toggleWordByWord },
            ].map((opt) => (
              <div key={opt.label} className="flex items-center justify-between py-3">
                <span className="text-xs font-medium">{opt.label}</span>
                <button
                  type="button"
                  onClick={opt.toggle}
                  className={cn(
                    'px-2.5 py-1 min-h-[32px] font-mono text-[10px] uppercase border rounded-[4px]',
                    opt.value
                      ? 'border-[#236B4E] text-[#236B4E] bg-[#236B4E]/10'
                      : 'border-[var(--border-hairline)] text-[var(--ink-secondary)]'
                  )}
                >
                  {opt.value ? 'On' : 'Off'}
                </button>
              </div>
            ))}
          </div>

          <div>
            <label className="text-xs font-mono uppercase tracking-widest text-[var(--ink-secondary)] mb-2 block">
              Translation Edition
            </label>
            <select
              value={selectedTranslation}
              onChange={(e) => setSelectedTranslation(e.target.value)}
              className="w-full px-3 py-2 min-h-[44px] text-[16px] md:text-xs bg-[var(--bg-canvas)] border border-[var(--border-hairline)] rounded-[4px]"
            >
              <option value="en.sahih">Saheeh International (EN)</option>
              <option value="en.pickthall">Pickthall (EN)</option>
              <option value="en.yusufali">Yusuf Ali (EN)</option>
              <option value="ur.ahmedali">Ahmed Ali (UR)</option>
              <option value="ur.jalandhry">Jalandhri (UR)</option>
              <option value="fr.hamidullah">Hamidullah (FR)</option>
              <option value="id.indonesian">Indonesian Ministry (ID)</option>
            </select>
          </div>
        </div>
      </Drawer>

      <Suspense fallback={null}>
        <SurahQuerySync
          onSync={({ ayah, mode: nextMode }) => {
            if (ayah !== null) setStudioAyahOverride(ayah);
            if (nextMode !== null) setMode(nextMode);
          }}
        />
      </Suspense>
    </div>
  );
}
