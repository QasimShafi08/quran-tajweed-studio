'use client';

// ============================================================================
// components/prayer/AdhanAudioModal.tsx — Regional Adhan Selector & Auditory Preview
// ============================================================================

import React, { useState, useRef, useEffect } from 'react';

export interface RegionalAdhan {
  id: string;
  sanctuary: string;
  sanctuaryArabic: string;
  muadhin: string;
  region: string;
  maqam: string;
  audioUrl: string;
}

export const REGIONAL_ADHANS: RegionalAdhan[] = [
  {
    id: 'makkah',
    sanctuary: 'Al-Masjid al-Haram, Makkah',
    sanctuaryArabic: 'المسجد الحرام بمكة المكرمة',
    muadhin: 'Sheikh Ali Ahmed Mulla (Muadhin of the Kaaba)',
    region: 'Hijaz, Arabian Peninsula',
    maqam: 'Hijaz / Bayati',
    audioUrl: 'https://media.blubrry.com/muslim_central_quran/podcasts.qurancentral.com/adhan/makkah-ali-ahmed-mulla.mp3',
  },
  {
    id: 'madinah',
    sanctuary: 'Al-Masjid an-Nabawi, Madinah',
    sanctuaryArabic: 'المسجد النبوي الشريف بالمدينة',
    muadhin: 'Sheikh Essam Bukhari',
    region: 'Madinah, Arabian Peninsula',
    maqam: 'Bayati / Rast',
    audioUrl: 'https://media.blubrry.com/muslim_central_quran/podcasts.qurancentral.com/adhan/madinah-essam-bukhari.mp3',
  },
  {
    id: 'aqsa',
    sanctuary: 'Al-Masjid al-Aqsa, Al-Quds',
    sanctuaryArabic: 'المسجد الأقصى المبارك بالقدس الشريف',
    muadhin: 'Sheikh Naji Qazzaz',
    region: 'Levant / Palestine',
    maqam: 'Sikah / Saba',
    audioUrl: 'https://media.blubrry.com/muslim_central_quran/podcasts.qurancentral.com/adhan/alaqsa-jerusalem.mp3',
  },
  {
    id: 'cairo',
    sanctuary: 'Al-Azhar Mosque, Cairo',
    sanctuaryArabic: 'الجامع الأزهر بالقاهرة',
    muadhin: 'Traditional Egyptian Azharite Style',
    region: 'Egypt / North Africa',
    maqam: 'Rast / Nahawand',
    audioUrl: 'https://media.blubrry.com/muslim_central_quran/podcasts.qurancentral.com/adhan/egypt-cairo.mp3',
  },
  {
    id: 'istanbul',
    sanctuary: 'Sultanahmet (Blue Mosque), Istanbul',
    sanctuaryArabic: 'جامع السلطان أحمد بإسطنبول',
    muadhin: 'Ottoman Classical Style',
    region: 'Turkey / Balkans',
    maqam: 'Saba / Ussak',
    audioUrl: 'https://media.blubrry.com/muslim_central_quran/podcasts.qurancentral.com/adhan/turkey-istanbul.mp3',
  },
];

interface AdhanAudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedAdhanId?: string;
  onSelectAdhan?: (adhanId: string) => void;
}

export const AdhanAudioModal: React.FC<AdhanAudioModalProps> = ({
  isOpen,
  onClose,
  selectedAdhanId = 'makkah',
  onSelectAdhan,
}) => {
  const [activeAdhan, setActiveAdhan] = useState<string>(selectedAdhanId);
  const [playingAdhanId, setPlayingAdhanId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const handleTogglePreview = (adhan: RegionalAdhan) => {
    if (playingAdhanId === adhan.id) {
      audioRef.current?.pause();
      setPlayingAdhanId(null);
      return;
    }

    const { playAudioUrlSync } = require('@/lib/audio/iosUnlock') as typeof import('@/lib/audio/iosUnlock');
    setPlayingAdhanId(adhan.id);
    audioRef.current = playAudioUrlSync(adhan.audioUrl, {
      onEnded: () => setPlayingAdhanId(null),
      onError: () => setPlayingAdhanId(null),
      onBlocked: () => setPlayingAdhanId(null),
    });
  };

  const handleSelect = (id: string) => {
    setActiveAdhan(id);
    if (onSelectAdhan) {
      onSelectAdhan(id);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="adhan-modal-title"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-obsidian-900/85 backdrop-blur-sm transition-opacity"
        onClick={() => {
          if (audioRef.current) audioRef.current.pause();
          setPlayingAdhanId(null);
          onClose();
        }}
        aria-hidden="true"
      />

      <div className="flex min-h-full items-center justify-center p-4 text-center">
        <div
          className="relative w-full max-w-2xl bg-obsidian-900 border border-slate-800/80 p-6 sm:p-8 text-left shadow-2xl"
          dir="ltr"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-slate-800/60 mb-6">
            <div>
              <span className="text-[10px] uppercase font-ceremonial tracking-widest text-gold-muted block">
                Sanctuary Calls to Prayer &bull; نِدَاء الصَّلَاة
              </span>
              <h3 id="adhan-modal-title" className="text-xl font-ceremonial text-sand-50 mt-1">
                Regional Adhan Melodies
              </h3>
            </div>

            <button
              type="button"
              onClick={() => {
                if (audioRef.current) audioRef.current.pause();
                setPlayingAdhanId(null);
                onClose();
              }}
              className="p-1.5 text-sand-400 hover:text-sand-100 hover:bg-slate-mineral border border-slate-800 transition-colors"
              aria-label="Close Adhan dialog"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Regional Adhan Options List */}
          <div className="space-y-3 max-h-[60vh] overflow-y-auto scrollbar-thin pr-1">
            {REGIONAL_ADHANS.map((item) => {
              const isSelected = activeAdhan === item.id;
              const isPlayingThis = playingAdhanId === item.id;

              return (
                <div
                  key={item.id}
                  onClick={() => handleSelect(item.id)}
                  className={`p-4 border transition-all cursor-pointer flex flex-wrap items-center justify-between gap-4 ${
                    isSelected
                      ? 'border-gold-antique/70 bg-slate-mineral/40 text-sand-50'
                      : 'border-slate-800/60 bg-obsidian-800/50 hover:border-slate-700 text-sand-300'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-ceremonial text-sm font-medium text-sand-100">
                        {item.sanctuary}
                      </span>
                      {isSelected && (
                        <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 bg-gold-antique/20 text-gold-antique border border-gold-antique/40 font-mono">
                          Active Selection
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-gold-muted/90 font-sans">
                      {item.muadhin}
                    </p>

                    <div className="text-[11px] text-sand-400 font-sans flex items-center gap-2 pt-1">
                      <span>{item.region}</span>
                      <span className="text-slate-700">•</span>
                      <span>Cadence: {item.maqam}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {/* Arabic Sanctuary Calligraphy */}
                    <span
                      dir="rtl"
                      lang="ar"
                      className="hidden sm:inline font-uthmani text-base text-sand-400/80 mr-2"
                    >
                      {item.sanctuaryArabic}
                    </span>

                    {/* Preview Audio Play/Pause Button */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleTogglePreview(item);
                      }}
                      className="px-3 py-1.5 text-xs font-sans uppercase tracking-wider bg-slate-mineral border border-slate-800 hover:border-gold-antique hover:text-gold-antique text-sand-200 transition-colors focus:outline-none"
                    >
                      {isPlayingThis ? 'Pause' : 'Audition'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Modal Footer */}
          <div className="mt-8 pt-4 border-t border-slate-800/60 flex justify-end">
            <button
              type="button"
              onClick={() => {
                if (audioRef.current) audioRef.current.pause();
                setPlayingAdhanId(null);
                onClose();
              }}
              className="px-6 py-2 bg-gold-antique text-obsidian-900 font-sans text-xs uppercase tracking-wider font-medium hover:bg-gold-light transition-colors"
            >
              Confirm Selection
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
