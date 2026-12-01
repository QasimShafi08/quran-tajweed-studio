'use client';
import React from 'react';
import { Check, Info } from 'lucide-react';
import { RECITERS, MAQAM_INFO } from '@/types/quran';
import type { QiraatType } from '@/types/quran';
import { useQuranStore } from '@/store/quranStore';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/utils';

// ─── Props ────────────────────────────────────────────────────────────────────
interface ReciterSelectorProps {
  isOpen: boolean;
  onClose: () => void;
}

// ─── Qiraat human-readable labels ────────────────────────────────────────────
const QIRAAT_LABELS: Record<QiraatType, string> = {
  hafs_asim: "Hafs ʿan ʿĀsim",
  warsh_nafi: "Warsh ʿan Nāfiʿ",
  qalun_nafi: "Qālūn ʿan Nāfiʿ",
  susi_abu_amr: "Sūsī ʿan Abū ʿAmr",
  duri_abu_amr: "Dūrī ʿan Abū ʿAmr",
  shubaah_asim: "Shuʿbah ʿan ʿĀsim",
  ibn_kathir: "Ibn Kathīr",
  ibn_amir: "Ibn ʿĀmir",
  hamza: "Ḥamzah",
  kisaee: "Al-Kisāʾī",
};

// ─── Maqam color tokens ───────────────────────────────────────────────────────
const MAQAM_COLORS: Record<string, string> = {
  bayati: 'bg-amber-900/50 text-amber-300 border border-amber-700/40',
  rast: 'bg-emerald-900/50 text-emerald-300 border border-emerald-700/40',
  hijaz: 'bg-purple-900/50 text-purple-300 border border-purple-700/40',
  nahawand: 'bg-blue-900/50 text-blue-300 border border-blue-700/40',
  sikah: 'bg-sky-900/50 text-sky-300 border border-sky-700/40',
  saba: 'bg-teal-900/50 text-teal-300 border border-teal-700/40',
  ajam: 'bg-yellow-900/50 text-yellow-300 border border-yellow-700/40',
  kurd: 'bg-pink-900/50 text-pink-300 border border-pink-700/40',
};

// ─── Group reciters by qiraat ─────────────────────────────────────────────────
function groupByQiraat(reciters: typeof RECITERS): Map<QiraatType, typeof RECITERS> {
  const map = new Map<QiraatType, typeof RECITERS>();
  for (const r of reciters) {
    const existing = map.get(r.qiraat) ?? [];
    map.set(r.qiraat, [...existing, r]);
  }
  return map;
}

// ─── Component ───────────────────────────────────────────────────────────────
export function ReciterSelector({ isOpen, onClose }: ReciterSelectorProps) {
  const { playback, updatePlayback } = useQuranStore();
  const selectedId = playback.reciterId;

  if (!isOpen) return null;

  const groups = groupByQiraat(RECITERS);

  function handleSelect(reciterId: string) {
    updatePlayback({ reciterId });
    onClose();
  }

  return (
    /* Overlay */
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#161513]/65"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      role="dialog"
      aria-modal="true"
      aria-label="Select Reciter"
    >
      <div className="relative w-full max-w-2xl max-h-[85vh] flex flex-col rounded-[6px]
                      bg-[var(--bg-elevated)] text-[var(--ink-primary)] border border-[var(--border-hairline)] overflow-hidden">

        {/* ── Header ──────────────────────────────────────────────────────── */}
        <div className="shrink-0 px-6 py-4 border-b border-gray-800 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-white">Select Reciter</h2>
            <p className="text-sm text-gray-400 mt-0.5">
              {RECITERS.length} reciters across {groups.size} Qirāʾāt traditions
            </p>
          </div>
          <button
            onClick={onClose}
            className="shrink-0 mt-0.5 p-1.5 rounded-full text-gray-500 hover:text-white hover:bg-gray-800 transition-all"
            aria-label="Close"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* ── Qira'at info blurb ───────────────────────────────────────────── */}
        <div className="shrink-0 mx-5 mt-4 mb-2 flex items-start gap-2.5 p-3 rounded-xl
                        bg-blue-950/50 border border-blue-800/40 text-blue-200">
          <Info className="w-4 h-4 mt-0.5 shrink-0 text-blue-400" />
          <p className="text-xs leading-relaxed">
            <span className="font-semibold text-blue-300">Qirāʾāt (قراءات)</span> are the
            authenticated modes of reciting the Quran, transmitted through chains of narration back
            to the Prophet ﷺ. Each Qirāʾa represents a valid variant in pronunciation, elongation
            (madd), and certain word-forms — all revealed and preserved as part of the Quran's
            miraculous preservation.
          </p>
        </div>

        {/* ── Reciter list ─────────────────────────────────────────────────── */}
        <div className="flex-1 overflow-y-auto px-5 pb-5 space-y-5 mt-2">
          {Array.from(groups.entries()).map(([qiraat, reciters]) => (
            <section key={qiraat}>
              {/* Section header */}
              <div className="sticky top-0 py-2 bg-gray-900/95 backdrop-blur-sm z-10">
                <div className="flex items-center gap-2">
                  <div className="h-px flex-1 bg-gray-800" />
                  <h3 className="text-xs font-semibold text-amber-400 uppercase tracking-widest whitespace-nowrap px-2">
                    {QIRAAT_LABELS[qiraat]}
                  </h3>
                  <div className="h-px flex-1 bg-gray-800" />
                </div>
              </div>

              {/* Reciter cards */}
              <ul className="space-y-2 mt-2">
                {reciters.map((r) => {
                  const isSelected = r.id === selectedId;
                  const maqamInfo = r.maqam ? MAQAM_INFO[r.maqam] : null;

                  return (
                    <li key={r.id}>
                      <button
                        onClick={() => handleSelect(r.id)}
                        className={cn(
                          'w-full text-left p-4 rounded-xl border transition-all group',
                          isSelected
                            ? 'bg-emerald-950/50 border-emerald-600/70 shadow-md shadow-emerald-900/20'
                            : 'bg-gray-800/50 border-gray-700/50 hover:bg-gray-800 hover:border-gray-600'
                        )}
                      >
                        <div className="flex items-start justify-between gap-3">
                          {/* Info */}
                          <div className="flex-1 min-w-0">
                            {/* Name row */}
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={cn(
                                'text-sm font-semibold',
                                isSelected ? 'text-emerald-300' : 'text-white'
                              )}>
                                {r.name}
                              </span>
                              {/* Style badge */}
                              <Badge
                                variant={r.style === 'mujawwad' ? 'purple' : 'emerald'}
                                size="sm"
                              >
                                {r.style === 'mujawwad' ? 'Mujawwad' : 'Murattal'}
                              </Badge>
                            </div>

                            {/* Arabic name */}
                            {r.arabicName && (
                              <p className="text-xs text-gray-500 mt-0.5 font-arabic" dir="rtl">
                                {r.arabicName}
                              </p>
                            )}

                            {/* Qiraat + maqam row */}
                            <div className="flex flex-wrap items-center gap-2 mt-2">
                              <span className="text-xs text-gray-400">
                                📖 {QIRAAT_LABELS[r.qiraat]}
                              </span>

                              {maqamInfo && (
                                <span className={cn(
                                  'text-xs px-2 py-0.5 rounded-full font-medium',
                                  MAQAM_COLORS[r.maqam!]
                                )}>
                                  {maqamInfo.nameEnglish} ({maqamInfo.nameArabic})
                                </span>
                              )}
                            </div>

                            {/* Maqam emotional character */}
                            {maqamInfo && (
                              <p className="text-xs text-gray-500 mt-1.5 italic leading-relaxed">
                                <span className="not-italic font-medium text-gray-400">Character: </span>
                                {maqamInfo.emotionalCharacter}
                              </p>
                            )}
                          </div>

                          {/* Checkmark */}
                          <div className={cn(
                            'shrink-0 mt-0.5 w-6 h-6 rounded-full flex items-center justify-center transition-all',
                            isSelected
                              ? 'bg-emerald-500 text-white'
                              : 'border border-gray-600 text-transparent group-hover:border-gray-500'
                          )}>
                            <Check className="w-3.5 h-3.5" />
                          </div>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
