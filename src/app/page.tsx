'use client';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Search, Mic, ArrowRight } from 'lucide-react';
import { fetchSurahList } from '@/lib/api/quran';
import { useQuranStore } from '@/store/quranStore';
import { cn } from '@/lib/utils';
import type { Surah } from '@/types/quran';
import { AudioPlayer } from '@/components/audio/AudioPlayer';

interface WeakAyahItem {
  surah: number;
  ayah: number;
  accuracy: number;
  mistakes: number;
  status: string;
}

const MASTERY_STORAGE_KEY = 'quranlab_ayah_mastery_v1';

const JUZ_START_SURAHS = [
  { label: 'All Juz', min: 1, max: 114 },
  { label: 'Juz 1–10', min: 1, max: 9 },
  { label: 'Juz 11–20', min: 10, max: 29 },
  { label: 'Juz 21–29', min: 30, max: 77 },
  { label: "Juz 'Amma (30)", min: 78, max: 114 },
];

export default function HomePage() {
  const [filter, setFilter] = useState<'all' | 'Meccan' | 'Medinan'>('all');
  const [juzRangeIdx, setJuzRangeIdx] = useState(0);
  const [search, setSearch] = useState('');
  const [weakAyahs, setWeakAyahs] = useState<WeakAyahItem[]>([]);
  const [masteredBySurah, setMasteredBySurah] = useState<Record<number, number>>({});

  const { setSurahList, surahList, readingProgress, lastRead } = useQuranStore();

  const { data: surahs, isLoading } = useQuery<Surah[]>({
    queryKey: ['surahList'],
    queryFn: fetchSurahList,
    staleTime: Infinity,
  });

  useEffect(() => {
    if (surahs) setSurahList(surahs);
  }, [surahs, setSurahList]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(MASTERY_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      const weak = parsed
        .filter((r: WeakAyahItem) => r && r.status === 'needs_review')
        .sort((a: WeakAyahItem, b: WeakAyahItem) => a.accuracy - b.accuracy);
      setWeakAyahs(weak);

      const counts: Record<number, number> = {};
      for (const item of parsed) {
        if (item.status === 'mastered') {
          counts[item.surah] = (counts[item.surah] ?? 0) + 1;
        }
      }
      setMasteredBySurah(counts);
    } catch {
      // ignore storage errors
    }
  }, []);

  const juzRange = JUZ_START_SURAHS[juzRangeIdx] ?? JUZ_START_SURAHS[0];

  const displayList: Surah[] = (surahs ?? surahList).filter((s: Surah) => {
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      s.englishName.toLowerCase().includes(q) ||
      s.englishNameTranslation.toLowerCase().includes(q) ||
      s.name.includes(search.trim()) ||
      String(s.number) === q;
    const matchFilter = filter === 'all' || s.revelationType === filter;
    const matchJuz = s.number >= juzRange.min && s.number <= juzRange.max;
    return matchSearch && matchFilter && matchJuz;
  });

  const weakestTop = weakAyahs[0] ?? null;

  return (
    <div
      dir="ltr"
      className="min-h-screen bg-[#F6F3EC] dark:bg-[#121110] text-[#181715] dark:text-[#EDE8DE]"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Editorial Study Desk Top Strip */}
        <section className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#DCD6C8] dark:divide-[#2B2824]">
          {/* Continue Reciting */}
          <div className="p-5 flex items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <div className="font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
                Study Desk · Continue Reciting
              </div>
              <h1 className="font-display text-xl font-medium tracking-[-0.02em] truncate">
                {lastRead ? `Surah ${lastRead.surah} · Ayah ${lastRead.ayah}` : 'Al-Fatihah · 001:001'}
              </h1>
            </div>
            <Link
              href={
                lastRead
                  ? `/surah/${lastRead.surah}?ayah=${lastRead.ayah}&studio=1`
                  : '/surah/1?ayah=1&studio=1'
              }
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#236B4E] text-[#F6F3EC] text-xs font-medium rounded-[2px] shrink-0 hover:opacity-90 transition-opacity"
            >
              <Mic className="w-3.5 h-3.5 pointer-events-none" strokeWidth={1.5} />
              <span>Open Studio</span>
            </Link>
          </div>

          {/* Weakest Ayahs Drill */}
          <div className="p-5 flex items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <div className="font-mono text-[10px] uppercase tracking-widest text-[#B57C24]">
                Weakest Ayahs Drill
              </div>
              {weakestTop ? (
                <div className="text-sm font-medium truncate">
                  <span className="font-mono tabular-nums">{weakAyahs.length}</span> flagged ·{' '}
                  <span className="font-mono tabular-nums text-[#B57C24]">
                    {String(weakestTop.surah).padStart(3, '0')}:
                    {String(weakestTop.ayah).padStart(3, '0')} ({weakestTop.accuracy}%)
                  </span>
                </div>
              ) : (
                <div className="text-sm text-[#635E56] dark:text-[#968E82]">
                  No flagged ayahs queued
                </div>
              )}
            </div>
            <Link
              href={
                weakestTop
                  ? `/surah/${weakestTop.surah}?ayah=${weakestTop.ayah}&studio=1`
                  : '/tajweed-atlas'
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] text-xs font-medium rounded-[2px] shrink-0 hover:border-[#B57C24] transition-colors"
            >
              <span>{weakestTop ? 'Drill Weakest' : 'Tajweed Atlas'}</span>
              <ArrowRight className="w-3.5 h-3.5 pointer-events-none" strokeWidth={1.5} />
            </Link>
          </div>
        </section>

        {/* Instant Filter & Juz Controls */}
        <section className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between pb-4 border-b border-[#DCD6C8] dark:border-[#2B2824]">
          <div className="relative flex-1 max-w-md">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#635E56] dark:text-[#968E82] pointer-events-none"
              strokeWidth={1.5}
            />
            <input
              type="text"
              placeholder="Search Surah by number, English title, or Arabic..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#EFECE3] dark:bg-[#1A1816] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] text-[#181715] dark:text-[#EDE8DE] placeholder:text-[#635E56] dark:placeholder:text-[#968E82] focus:outline-none focus:border-[#236B4E]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Juz Range Filter */}
            <select
              aria-label="Filter by Juz"
              value={juzRangeIdx}
              onChange={(e) => setJuzRangeIdx(Number(e.target.value))}
              className="px-2.5 py-1.5 text-xs font-mono bg-[#EFECE3] dark:bg-[#1A1816] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] text-[#181715] dark:text-[#EDE8DE] focus:outline-none focus:border-[#236B4E] cursor-pointer"
            >
              {JUZ_START_SURAHS.map((j, idx) => (
                <option key={j.label} value={idx}>
                  {j.label}
                </option>
              ))}
            </select>

            {/* Revelation Filter */}
            <div className="inline-flex border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] overflow-hidden">
              {(['all', 'Meccan', 'Medinan'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={cn(
                    'px-3 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer',
                    filter === f
                      ? 'bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110]'
                      : 'bg-[#EFECE3] dark:bg-[#1A1816] text-[#635E56] dark:text-[#968E82] hover:text-[#181715] dark:hover:text-[#EDE8DE]'
                  )}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* 114-Surah Editorial Index Ledger */}
        <section aria-label="Surah Index Ledger">
          {/* Ledger Column Header */}
          <div className="hidden sm:grid grid-cols-12 gap-4 px-3 py-2 border-b border-[#DCD6C8] dark:border-[#2B2824] font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
            <div className="col-span-1">No.</div>
            <div className="col-span-4">Surah</div>
            <div className="col-span-2">Origin</div>
            <div className="col-span-2">Ayahs &amp; Mastery</div>
            <div className="col-span-3 text-right">Script</div>
          </div>

          {isLoading ? (
            <div className="py-16 text-center font-mono text-xs text-[#635E56] dark:text-[#968E82]">
              Loading index...
            </div>
          ) : (
            <div className="divide-y divide-[#DCD6C8] dark:divide-[#2B2824] border-b border-[#DCD6C8] dark:border-[#2B2824]">
              {displayList.map((surah) => {
                const progress = readingProgress.find((p) => p.surah === surah.number);
                const masteredCount = masteredBySurah[surah.number] ?? 0;
                const pct =
                  masteredCount > 0
                    ? Math.min(100, Math.round((masteredCount / surah.numberOfAyahs) * 100))
                    : progress?.percentage ?? 0;

                return (
                  <Link
                    key={surah.number}
                    href={`/surah/${surah.number}`}
                    className="grid grid-cols-12 gap-3 sm:gap-4 px-3 py-3 items-center hover:bg-[#EFECE3] dark:hover:bg-[#1A1816] transition-colors"
                  >
                    <div className="col-span-2 sm:col-span-1 font-mono text-xs tabular-nums text-[#635E56] dark:text-[#968E82]">
                      {String(surah.number).padStart(3, '0')}
                    </div>

                    <div className="col-span-6 sm:col-span-4 min-w-0">
                      <div className="text-sm font-medium truncate">{surah.englishName}</div>
                      <div className="text-[11px] text-[#635E56] dark:text-[#968E82] truncate">
                        {surah.englishNameTranslation}
                      </div>
                    </div>

                    <div className="hidden sm:block sm:col-span-2 font-mono text-[11px] text-[#635E56] dark:text-[#968E82]">
                      {surah.revelationType}
                    </div>

                    <div className="hidden sm:block sm:col-span-2 space-y-1">
                      <div className="font-mono text-xs tabular-nums text-[#635E56] dark:text-[#968E82]">
                        {surah.numberOfAyahs} ayahs
                      </div>
                      <div className="h-[2px] w-24 bg-[#DCD6C8] dark:bg-[#2B2824] overflow-hidden">
                        <div
                          className="h-full bg-[#236B4E]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <div
                      className="col-span-4 sm:col-span-3 text-right font-quran text-2xl leading-relaxed text-[#181715] dark:text-[#EDE8DE]"
                      dir="rtl"
                      lang="ar"
                    >
                      {surah.name}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <AudioPlayer />
      </div>
    </div>
  );
}
