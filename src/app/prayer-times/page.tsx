'use client';
import React, { useState } from 'react';
import PrayerTimer from '@/components/prayer/PrayerTimer';
import QiblaCompass from '@/components/prayer/QiblaCompass';
import { useQibla } from '@/lib/hooks/usePrayer';
import { cn } from '@/lib/utils';

export default function PrayerTimesPage() {
  const [activeTab, setActiveTab] = useState<'prayer' | 'qibla'>('prayer');
  const { data: qiblaData } = useQibla();

  return (
    <div
      dir="ltr"
      className="min-h-[100dvh] bg-[#F6F3EC] dark:bg-[#121110] text-[#181715] dark:text-[#EDE8DE]"
    >
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <header className="pb-5 border-b border-[#DCD6C8] dark:border-[#2B2824] flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-widest text-[#236B4E]">
              Horological Schedule
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-medium tracking-[-0.02em]">
              Prayer Times
            </h1>
          </div>
          <div
            className="font-quran text-2xl sm:text-3xl leading-[2.35] text-[#B57C24]"
            dir="rtl"
            lang="ar"
          >
            مواقيت الصلاة
          </div>
        </header>

        <div className="inline-flex border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] overflow-hidden">
          <button
            type="button"
            onClick={() => setActiveTab('prayer')}
            className={cn(
              'px-4 py-2 text-xs font-medium cursor-pointer',
              activeTab === 'prayer'
                ? 'bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110]'
                : 'bg-[#EFECE3] dark:bg-[#1A1816] text-[#635E56] dark:text-[#968E82]'
            )}
          >
            Schedule Ledger
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('qibla')}
            className={cn(
              'px-4 py-2 text-xs font-medium cursor-pointer',
              activeTab === 'qibla'
                ? 'bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110]'
                : 'bg-[#EFECE3] dark:bg-[#1A1816] text-[#635E56] dark:text-[#968E82]'
            )}
          >
            Qibla Bearing
          </button>
        </div>

        {activeTab === 'prayer' && <PrayerTimer />}

        {activeTab === 'qibla' && (
          <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] p-6">
            {qiblaData ? (
              <QiblaCompass bearing={qiblaData.bearing ?? qiblaData.direction} />
            ) : (
              <p className="text-center py-12 text-xs text-[#635E56] dark:text-[#968E82]">
                Enable location access to determine your Qibla direction.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
