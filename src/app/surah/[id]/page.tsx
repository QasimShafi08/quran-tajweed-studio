'use client';
import React, { useState, useEffect } from 'react';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, Bookmark, BookmarkCheck, Settings2 } from 'lucide-react';
import Link from 'next/link';
import { MushafViewer } from '@/components/mushaf/MushafViewer';
import { AudioPlayer } from '@/components/audio/AudioPlayer';
import { VoiceRecorder } from '@/components/voice/VoiceRecorder';
import { Drawer } from '@/components/ui/Modal';
import { useQuranStore } from '@/store/quranStore';
import { cn } from '@/lib/utils';

interface PageProps {
  params: { id: string };
}

export default function SurahPage({ params }: PageProps) {
  const surahNumber = parseInt(params.id, 10);
  if (isNaN(surahNumber) || surahNumber < 1 || surahNumber > 114) notFound();

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'read' | 'recite'>('read');
  const [studioAyahOverride, setStudioAyahOverride] = useState<number | null>(null);

  const {
    currentSurah,
    currentAyahs,
    showTranslation,
    showTafsir,
    showTajweed,
    showWordByWord,
    fontSize,
    selectedTranslation,
    toggleTranslation,
    toggleTafsir,
    toggleTajweed,
    toggleWordByWord,
    setFontSize,
    setSelectedTranslation,
    addBookmark,
    bookmarks,
    playback,
  } = useQuranStore();

  useEffect(() => {
    const search = new URLSearchParams(window.location.search);
    const ayahParam = parseInt(search.get('ayah') ?? '', 10);
    if (!Number.isNaN(ayahParam) && ayahParam >= 1) {
      setStudioAyahOverride(ayahParam);
    }
    if (search.get('studio') === '1') {
      setActiveTab('recite');
    }
  }, []);

  const studioAyah = studioAyahOverride ?? playback.currentAyah;
  const studioAyahText =
    currentAyahs.find((a) => a.numberInSurah === studioAyah)?.text ?? '';

  const isBookmarked = bookmarks.some(
    (b) => b.surah === surahNumber && b.ayah === studioAyah
  );

  const handleBookmark = () => {
    if (!isBookmarked) addBookmark(surahNumber, studioAyah);
  };

  const prevSurah = surahNumber > 1 ? surahNumber - 1 : null;
  const nextSurah = surahNumber < 114 ? surahNumber + 1 : null;

  return (
    <div
      dir="ltr"
      className="min-h-screen bg-[#F6F3EC] dark:bg-[#121110] text-[#181715] dark:text-[#EDE8DE]"
    >
      {/* Sub-Header */}
      <div className="sticky top-12 z-30 bg-[#EFECE3] dark:bg-[#1A1816] border-b border-[#DCD6C8] dark:border-[#2B2824]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-12 flex items-center justify-between gap-3">
          {/* Surah Steppers */}
          <div className="flex items-center gap-2">
            {prevSurah && (
              <Link
                href={`/surah/${prevSurah}`}
                className="inline-flex items-center gap-1 px-2 py-1 border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] font-mono text-[11px] text-[#635E56] dark:text-[#968E82] hover:text-[#181715] dark:hover:text-[#EDE8DE]"
              >
                <ArrowLeft className="w-3 h-3 pointer-events-none" strokeWidth={1.5} />
                <span className="hidden sm:inline">{String(prevSurah).padStart(3, '0')}</span>
              </Link>
            )}
            {nextSurah && (
              <Link
                href={`/surah/${nextSurah}`}
                className="inline-flex items-center gap-1 px-2 py-1 border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] font-mono text-[11px] text-[#635E56] dark:text-[#968E82] hover:text-[#181715] dark:hover:text-[#EDE8DE]"
              >
                <span className="hidden sm:inline">{String(nextSurah).padStart(3, '0')}</span>
                <ArrowRight className="w-3 h-3 pointer-events-none" strokeWidth={1.5} />
              </Link>
            )}
          </div>

          {/* Segmented Reader / Studio Switch */}
          <div className="inline-flex border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] overflow-hidden">
            <button
              type="button"
              onClick={() => setActiveTab('read')}
              className={cn(
                'px-3 py-1 text-xs font-medium transition-colors cursor-pointer',
                activeTab === 'read'
                  ? 'bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110]'
                  : 'bg-[#F6F3EC] dark:bg-[#121110] text-[#635E56] dark:text-[#968E82]'
              )}
            >
              Mushaf
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('recite')}
              className={cn(
                'px-3 py-1 text-xs font-medium transition-colors cursor-pointer',
                activeTab === 'recite'
                  ? 'bg-[#236B4E] text-[#F6F3EC]'
                  : 'bg-[#F6F3EC] dark:bg-[#121110] text-[#635E56] dark:text-[#968E82]'
              )}
            >
              Recitation Studio
            </button>
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-2">
            {currentSurah && (
              <span className="hidden md:inline font-display text-sm text-[#635E56] dark:text-[#968E82]">
                {currentSurah.englishName}
              </span>
            )}
            <button
              type="button"
              onClick={handleBookmark}
              aria-label="Bookmark"
              className="p-1.5 border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] bg-[#F6F3EC] dark:bg-[#121110] cursor-pointer"
            >
              {isBookmarked ? (
                <BookmarkCheck className="w-3.5 h-3.5 text-[#B57C24] pointer-events-none" strokeWidth={1.5} />
              ) : (
                <Bookmark className="w-3.5 h-3.5 text-[#635E56] dark:text-[#968E82] pointer-events-none" strokeWidth={1.5} />
              )}
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Reading Settings"
              className="p-1.5 border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] bg-[#F6F3EC] dark:bg-[#121110] cursor-pointer"
            >
              <Settings2 className="w-3.5 h-3.5 text-[#635E56] dark:text-[#968E82] pointer-events-none" strokeWidth={1.5} />
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area: Full Two-Zone Studio or Mushaf Reader */}
      {activeTab === 'recite' ? (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
          <VoiceRecorder
            surahNumber={surahNumber}
            ayahNumber={studioAyah}
            totalAyahs={currentSurah?.numberOfAyahs ?? currentAyahs.length}
            ayahText={studioAyahText}
            masterAudioUrl={`https://everyayah.com/data/Alafasy_128kbps/${String(surahNumber).padStart(3, '0')}${String(studioAyah).padStart(3, '0')}.mp3`}
            onNavigateAyah={(nextAyah) => setStudioAyahOverride(nextAyah)}
          />
          {/* Hidden Mushaf query loader if ayahs aren't hydrated yet */}
          {currentAyahs.length === 0 && (
            <div className="sr-only">
              <MushafViewer surahNumber={surahNumber} />
            </div>
          )}
        </div>
      ) : (
        <div className="max-w-4xl mx-auto px-4 py-6">
          <MushafViewer surahNumber={surahNumber} />
        </div>
      )}

      {activeTab === 'read' && <AudioPlayer />}

      {/* Settings Drawer */}
      <Drawer isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} title="Reading Settings" position="right" width="max-w-sm">
        <div className="p-6 space-y-6">
          <div>
            <label className="text-xs font-mono uppercase tracking-widest text-[#635E56] dark:text-[#968E82] mb-3 block">
              Font Size
            </label>
            <div className="grid grid-cols-4 gap-2">
              {(['sm', 'md', 'lg', 'xl'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setFontSize(s)}
                  className={cn(
                    'py-2 rounded-[2px] text-xs font-mono border cursor-pointer',
                    fontSize === s
                      ? 'bg-[#236B4E] text-[#F6F3EC] border-[#236B4E]'
                      : 'bg-[#EFECE3] dark:bg-[#1A1816] text-[#635E56] dark:text-[#968E82] border-[#DCD6C8] dark:border-[#2B2824]'
                  )}
                >
                  {s.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-[#DCD6C8] dark:divide-[#2B2824] border-y border-[#DCD6C8] dark:border-[#2B2824]">
            {[
              { label: 'Show Translation', value: showTranslation, toggle: toggleTranslation },
              { label: 'Show Tafsir', value: showTafsir, toggle: toggleTafsir },
              { label: 'Tajweed Colors', value: showTajweed, toggle: toggleTajweed },
              { label: 'Word-by-Word', value: showWordByWord, toggle: toggleWordByWord },
            ].map((opt) => (
              <div key={opt.label} className="flex items-center justify-between py-3">
                <span className="text-xs font-medium">{opt.label}</span>
                <button
                  type="button"
                  onClick={opt.toggle}
                  className={cn(
                    'px-2.5 py-0.5 font-mono text-[10px] uppercase border rounded-[2px] cursor-pointer',
                    opt.value
                      ? 'border-[#236B4E] text-[#236B4E]'
                      : 'border-[#DCD6C8] dark:border-[#2B2824] text-[#635E56] dark:text-[#968E82]'
                  )}
                >
                  {opt.value ? 'On' : 'Off'}
                </button>
              </div>
            ))}
          </div>

          <div>
            <label className="text-xs font-mono uppercase tracking-widest text-[#635E56] dark:text-[#968E82] mb-2 block">
              Translation
            </label>
            <select
              value={selectedTranslation}
              onChange={(e) => setSelectedTranslation(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#EFECE3] dark:bg-[#1A1816] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px]"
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
    </div>
  );
}
