'use client';
import React, { useState, useEffect } from 'react';
import { MapPin, RefreshCw } from 'lucide-react';
import { usePrayerStore } from '@/store/prayerStore';
import { usePrayerTimes, useQibla } from '@/lib/hooks/usePrayer';
import { CALCULATION_METHODS, type CalculationMethodId } from '@/types/prayer';
import { cn, convertTo12Hour } from '@/lib/utils';

const PRAYER_META: Record<string, { arabic: string }> = {
  Fajr: { arabic: 'الفجر' },
  Sunrise: { arabic: 'الشروق' },
  Dhuhr: { arabic: 'الظهر' },
  Asr: { arabic: 'العصر' },
  Maghrib: { arabic: 'المغرب' },
  Isha: { arabic: 'العشاء' },
};

const DISPLAYED_PRAYERS = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const;

function formatCountdown(secs: number): string {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = Math.floor(secs % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function LocationForm({
  onSave,
  onCancel,
}: {
  onSave: (city: string, country: string) => void;
  onCancel: () => void;
}) {
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');

  return (
    <div className="p-4 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] space-y-3">
      <div className="font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82]">
        Set City &amp; Country
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <input
          type="text"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="City (e.g. Medina)"
          className="px-3 py-1.5 text-xs bg-[#EFECE3] dark:bg-[#1A1816] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] focus:outline-none focus:border-[#236B4E]"
        />
        <input
          type="text"
          value={country}
          onChange={(e) => setCountry(e.target.value)}
          placeholder="Country (e.g. Saudi Arabia)"
          className="px-3 py-1.5 text-xs bg-[#EFECE3] dark:bg-[#1A1816] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] focus:outline-none focus:border-[#236B4E]"
        />
      </div>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-3 py-1 border border-[#DCD6C8] dark:border-[#2B2824] text-xs rounded-[2px] cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={!city.trim()}
          onClick={() => onSave(city.trim(), country.trim())}
          className="px-3 py-1 bg-[#236B4E] text-[#F6F3EC] text-xs rounded-[2px] disabled:opacity-40 cursor-pointer"
        >
          Apply
        </button>
      </div>
    </div>
  );
}

export default function PrayerTimer() {
  const {
    prayerTimes,
    settings,
    isLoading,
    error,
    currentPrayer,
    nextPrayer,
    setCalculationMethod,
    updateSettings,
    setCoordinates,
  } = usePrayerStore();

  const { refetch, detectLocation } = usePrayerTimes();
  const { data: qiblaData } = useQibla();

  const [showLocationForm, setShowLocationForm] = useState(false);
  const [countdownSecs, setCountdownSecs] = useState<number>(nextPrayer?.countdown ?? 0);

  useEffect(() => {
    setCountdownSecs(nextPrayer?.countdown ?? 0);
  }, [nextPrayer?.countdown]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdownSecs((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  function handleLocationSave(city: string, country: string) {
    setCoordinates({
      latitude: settings.coordinates?.latitude ?? 0,
      longitude: settings.coordinates?.longitude ?? 0,
      city,
      country,
    });
    setShowLocationForm(false);
    refetch();
  }

  const displayTime = (time: string) => {
    if (!time) return '--:--';
    return settings.use24Hour ? time : convertTo12Hour(time);
  };

  if (error && !prayerTimes) {
    return (
      <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] p-6 space-y-4">
        <p className="text-xs text-[#A8382B]">{error}</p>
        <LocationForm onSave={handleLocationSave} onCancel={() => {}} />
      </div>
    );
  }

  const timings = prayerTimes?.timings;
  const hijri = prayerTimes?.date?.hijri;
  const gregorian = prayerTimes?.date?.gregorian;

  return (
    <div className="border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] divide-y divide-[#DCD6C8] dark:divide-[#2B2824]">
      {/* Minimal Location Bar */}
      <div className="px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0 font-mono text-xs">
          <MapPin className="w-3.5 h-3.5 text-[#236B4E] shrink-0 pointer-events-none" strokeWidth={1.5} />
          <span className="truncate">
            {settings.coordinates?.city
              ? `${settings.coordinates.city}${settings.coordinates.country ? `, ${settings.coordinates.country}` : ''}`
              : settings.coordinates
              ? `${settings.coordinates.latitude.toFixed(3)}°, ${settings.coordinates.longitude.toFixed(3)}°`
              : 'Location not set'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              detectLocation();
              refetch();
            }}
            aria-label="Refresh location"
            className="p-1 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] rounded-[2px] cursor-pointer"
          >
            <RefreshCw className="w-3 h-3 pointer-events-none" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={() => setShowLocationForm((v) => !v)}
            className="px-2.5 py-1 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] font-mono text-[11px] rounded-[2px] cursor-pointer"
          >
            Change Location
          </button>
        </div>
      </div>

      {showLocationForm && (
        <div className="p-5">
          <LocationForm
            onSave={handleLocationSave}
            onCancel={() => setShowLocationForm(false)}
          />
        </div>
      )}

      {/* Large Tabular Countdown Display */}
      <div className="p-6 sm:p-8 bg-[#F6F3EC] dark:bg-[#121110] flex flex-col sm:flex-row sm:items-end justify-between gap-6">
        <div className="space-y-1.5">
          <div className="font-mono text-[10px] uppercase tracking-widest text-[#B57C24]">
            Next Prayer · {nextPrayer ? nextPrayer.name : 'Pending'}
          </div>
          <div className="font-mono tabular-nums text-4xl sm:text-5xl font-medium tracking-tight">
            {formatCountdown(countdownSecs)}
          </div>
          <div className="font-mono text-xs text-[#635E56] dark:text-[#968E82]">
            {nextPrayer ? `Adhan at ${displayTime(nextPrayer.time)}` : 'Detect location for schedule'}
            {qiblaData ? ` · Qibla ${(qiblaData.bearing ?? qiblaData.direction).toFixed(1)}°` : ''}
          </div>
        </div>

        <div className="text-left sm:text-right space-y-1">
          {hijri && (
            <div className="font-quran text-xl text-[#B57C24]" dir="rtl" lang="ar">
              {hijri.day} {hijri.month.ar} {hijri.year}
            </div>
          )}
          {gregorian && (
            <div className="font-mono text-xs text-[#635E56] dark:text-[#968E82]">
              {gregorian.weekday.en}, {gregorian.day} {gregorian.month.en} {gregorian.year}
            </div>
          )}
        </div>
      </div>

      {/* Crisp 6-Row Schedule Ledger */}
      <div className="divide-y divide-[#DCD6C8] dark:divide-[#2B2824]">
        {DISPLAYED_PRAYERS.map((prayer) => {
          const isActive = currentPrayer === prayer;
          const isNext = nextPrayer?.name === prayer;
          const time = timings?.[prayer] ?? '';
          const meta = PRAYER_META[prayer];

          return (
            <div
              key={prayer}
              className={cn(
                'px-5 py-3 flex items-center justify-between gap-4',
                isActive ? 'bg-[#236B4E]/10 border-l-2 border-l-[#236B4E]' : ''
              )}
            >
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium w-20">{prayer}</span>
                <span className="font-quran text-lg text-[#635E56] dark:text-[#968E82]" dir="rtl" lang="ar">
                  {meta.arabic}
                </span>
                {isActive && (
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#236B4E]">
                    Current
                  </span>
                )}
                {isNext && !isActive && (
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#B57C24]">
                    Next
                  </span>
                )}
              </div>

              <span className="font-mono tabular-nums text-sm font-medium">
                {displayTime(time)}
              </span>
            </div>
          );
        })}
      </div>

      {/* Minimal Calculation Method & School Controls */}
      <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div className="space-y-1">
          <label className="font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82] block">
            Calculation Method
          </label>
          <select
            value={settings.calculationMethod}
            onChange={(e) => {
              setCalculationMethod(Number(e.target.value) as CalculationMethodId);
              refetch();
            }}
            className="w-full px-2.5 py-1.5 bg-[#F6F3EC] dark:bg-[#121110] border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] text-xs"
          >
            {CALCULATION_METHODS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.region})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <span className="font-mono text-[10px] uppercase tracking-widest text-[#635E56] dark:text-[#968E82] block">
            Asr School
          </span>
          <div className="inline-flex border border-[#DCD6C8] dark:border-[#2B2824] rounded-[2px] overflow-hidden">
            {(['Shafi', 'Hanafi'] as const).map((school, idx) => (
              <button
                key={school}
                type="button"
                onClick={() => {
                  updateSettings({ school: idx as 0 | 1 });
                  refetch();
                }}
                className={cn(
                  'px-3 py-1.5 text-xs cursor-pointer',
                  settings.school === idx
                    ? 'bg-[#181715] dark:bg-[#EDE8DE] text-[#F6F3EC] dark:text-[#121110]'
                    : 'bg-[#F6F3EC] dark:bg-[#121110] text-[#635E56] dark:text-[#968E82]'
                )}
              >
                {school}
              </button>
            ))}
          </div>
        </div>
      </div>

      {isLoading && (
        <div className="px-5 py-2 font-mono text-[10px] text-[#635E56] dark:text-[#968E82]">
          Updating schedule...
        </div>
      )}
    </div>
  );
}
