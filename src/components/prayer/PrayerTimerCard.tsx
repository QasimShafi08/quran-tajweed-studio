'use client';

// ============================================================================
// components/prayer/PrayerTimerCard.tsx — Celestial Timeline & Prayer Countdown
// ============================================================================

import React, { useState, useEffect } from 'react';
import type {
  PrayerTimings,
  CalculationMethodId,
  CanonicalPrayerName,
  ActivePrayerCycle,
} from '@/types/prayer';
import {
  CALCULATION_METHODS,
  type CalculationMethodDescription,
} from '@/types/prayer';
import { getActivePrayerCycle } from '@/lib/api/aladhan';
import { AdhanAudioModal } from './AdhanAudioModal';

export interface PrayerTimerCardProps {
  timings: PrayerTimings;
  activeMethodId: CalculationMethodId;
  onMethodChange: (methodId: CalculationMethodId) => void;
  locationName: string;
  isGeolocationFallback?: boolean;
}

const PRAYER_SEQUENCE: Array<{ id: CanonicalPrayerName; en: string; ar: string; twilight?: string }> = [
  { id: 'Fajr', en: 'Fajr', ar: 'الفَجْر', twilight: 'Astronomical Twilight' },
  { id: 'Sunrise', en: 'Shuruq', ar: 'الشُّرُوق' },
  { id: 'Dhuhr', en: 'Dhuhr', ar: 'الظُّهْر' },
  { id: 'Asr', en: "'Asr", ar: 'العَصْر' },
  { id: 'Maghrib', en: 'Maghrib', ar: 'المَغْرِب', twilight: 'Civil Twilight' },
  { id: 'Isha', en: "'Isha", ar: 'العِشَاء', twilight: 'Nightfall Darkness' },
];

function formatCountdown(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export const PrayerTimerCard: React.FC<PrayerTimerCardProps> = ({
  timings,
  activeMethodId,
  onMethodChange,
  locationName,
  isGeolocationFallback = false,
}) => {
  const [cycle, setCycle] = useState<ActivePrayerCycle>(() => getActivePrayerCycle(timings));
  const [isAdhanModalOpen, setIsAdhanModalOpen] = useState(false);
  const [isMethodDropdownOpen, setIsMethodDropdownOpen] = useState(false);

  // Update real-time countdown every second
  useEffect(() => {
    const timer = setInterval(() => {
      setCycle(getActivePrayerCycle(timings));
    }, 1000);
    return () => clearInterval(timer);
  }, [timings]);

  const selectedMethodObj =
    CALCULATION_METHODS.find((m) => m.id === activeMethodId) || CALCULATION_METHODS[0];

  return (
    <section
      className="relative w-full max-w-4xl mx-auto bg-obsidian-900 border border-slate-800/80 p-6 sm:p-10 text-sand-100 shadow-2xl"
      dir="ltr"
    >
      {/* Subtle Corner Brackets */}
      <div className="absolute top-0 left-0 w-3 h-3 border-t border-l border-gold-antique/60" />
      <div className="absolute top-0 right-0 w-3 h-3 border-t border-r border-gold-antique/60" />
      <div className="absolute bottom-0 left-0 w-3 h-3 border-b border-l border-gold-antique/60" />
      <div className="absolute bottom-0 right-0 w-3 h-3 border-b border-r border-gold-antique/60" />

      {/* Top Meta Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-800/60">
        <div>
          <span className="text-[10px] uppercase font-ceremonial tracking-widest text-gold-muted block">
            Astrometry & Sacred Times
          </span>
          <div className="flex items-center gap-2 mt-1">
            <h2 className="text-lg font-sans font-medium text-sand-50">
              {locationName}
            </h2>
            {isGeolocationFallback && (
              <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 bg-slate-mineral text-sand-300 border border-slate-800">
                Default Sanctuary
              </span>
            )}
          </div>
        </div>

        {/* Adhan Sound & Method Triggers */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsAdhanModalOpen(true)}
            className="px-3 py-1.5 text-xs font-sans uppercase tracking-wider text-sand-200 bg-slate-mineral border border-slate-800 hover:border-gold-antique/60 hover:text-gold-antique transition-all focus:outline-none focus:ring-1 focus:ring-gold-antique"
          >
            Adhan Audio &bull; المُنَادِي
          </button>

          {/* Method Selector Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsMethodDropdownOpen((prev) => !prev)}
              className="px-3 py-1.5 text-xs font-sans uppercase tracking-wider text-gold-antique bg-obsidian-800 border border-slate-800 hover:border-gold-antique/60 transition-all focus:outline-none"
            >
              Method: {selectedMethodObj.region.split(',')[0]}
            </button>

            {isMethodDropdownOpen && (
              <div className="absolute right-0 top-full mt-2 w-72 bg-obsidian-900 border border-slate-800 shadow-2xl p-2 z-30 space-y-1">
                <div className="text-[10px] uppercase font-ceremonial text-gold-muted px-2 py-1 border-b border-slate-800/60">
                  Calculation Standards
                </div>
                {CALCULATION_METHODS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      onMethodChange(m.id);
                      setIsMethodDropdownOpen(false);
                    }}
                    className={`w-full text-left px-2.5 py-2 text-xs transition-colors ${
                      m.id === activeMethodId
                        ? 'bg-slate-mineral text-gold-antique font-medium'
                        : 'text-sand-300 hover:bg-slate-mineral/40'
                    }`}
                  >
                    <div className="font-sans font-medium">{m.name}</div>
                    <div className="text-[10px] text-sand-400 mt-0.5">
                      Fajr: {m.fajrAngle} &bull; {m.region}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Countdown Centerpiece */}
      <div className="py-10 text-center space-y-3">
        <div className="flex items-center justify-center gap-2 text-xs uppercase font-ceremonial tracking-widest text-gold-antique">
          <span>Upcoming: {cycle.nextPrayer}</span>
          <span className="text-slate-700">•</span>
          <span>At {cycle.nextPrayerTime}</span>
        </div>

        {/* Minimalist Typographic Time Display */}
        <div className="font-mono text-5xl sm:text-7xl text-sand-50 tracking-tight font-light">
          {formatCountdown(cycle.remainingSeconds)}
        </div>

        <p className="text-xs text-sand-400 font-sans tracking-wide">
          Currently concluding <span className="text-sand-200">{cycle.currentPrayer}</span> window
        </p>
      </div>

      {/* Linear Celestial Solar Timeline Indicator */}
      <div className="space-y-4 my-8">
        <div className="relative w-full h-1.5 bg-slate-mineral/80">
          {/* Progress bar fill */}
          <div
            className="h-full bg-gold-antique transition-all duration-1000"
            style={{ width: `${cycle.percentageElapsed}%` }}
          />

          {/* Marker Nodes for Each Prayer */}
          {PRAYER_SEQUENCE.map((p, idx) => {
            const isCurrent = p.id === cycle.currentPrayer;
            const isNext = p.id === cycle.nextPrayer;
            const posPercent = (idx / (PRAYER_SEQUENCE.length - 1)) * 100;

            return (
              <div
                key={p.id}
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 flex flex-col items-center"
                style={{ left: `${posPercent}%` }}
              >
                <span
                  className={`w-3 h-3 rounded-full border transition-all ${
                    isNext
                      ? 'bg-gold-antique border-sand-50 scale-125'
                      : isCurrent
                      ? 'bg-emerald-deep border-emerald-tint'
                      : 'bg-obsidian-900 border-slate-700'
                  }`}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Horizontal Timings Schedule */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 pt-6 border-t border-slate-800/60">
        {PRAYER_SEQUENCE.map((p) => {
          const isNext = p.id === cycle.nextPrayer;
          const isCurrent = p.id === cycle.currentPrayer;
          const time = timings[p.id];

          return (
            <div
              key={p.id}
              className={`p-3 text-center border transition-colors ${
                isNext
                  ? 'border-gold-antique/70 bg-slate-mineral/50 text-gold-antique'
                  : isCurrent
                  ? 'border-emerald-deep/60 bg-emerald-deep/15 text-sand-100'
                  : 'border-slate-800/40 bg-obsidian-800/50 text-sand-300'
              }`}
            >
              <span
                dir="rtl"
                lang="ar"
                className="font-uthmani text-base block text-sand-200 mb-0.5"
              >
                {p.ar}
              </span>
              <div className="font-ceremonial text-xs uppercase tracking-wider text-sand-400">
                {p.en}
              </div>
              <div className="font-mono text-sm sm:text-base font-medium mt-1 text-sand-100">
                {time ? time.split(' ')[0] : '—'}
              </div>
              {p.twilight && (
                <span className="text-[9px] text-sand-400/80 block mt-1 tracking-tight truncate">
                  {p.twilight}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Modal for Regional Adhan Sounds */}
      <AdhanAudioModal
        isOpen={isAdhanModalOpen}
        onClose={() => setIsAdhanModalOpen(false)}
      />
    </section>
  );
};
