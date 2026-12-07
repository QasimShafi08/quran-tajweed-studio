'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bookmark, BookOpen, ChevronDown, ChevronUp, Share2, Sparkles, Volume2, X } from 'lucide-react';
import type { MushafWord } from '../../lib/quran/mushafLoader';
import {
  fetchAyahTafsirAndTranslation,
  type AyahStudyContent,
} from '../../lib/api/tafsirService';
import {
  lookupWordMorphology,
  type WordMorphologyAnalysis,
} from '../../lib/arabic/morphologyService';
import { useMushafStudyStore } from '../../lib/stores/mushafStudyStore';
import {
  shareOrDownloadVerseCard,
  type VerseCardStyleId,
} from '../../lib/mushaf/verseCardRenderer';
import { resolveSurahMeta } from '../../lib/hifz/hifzReviewEngine';

export interface AyahStudyTarget {
  surah: number;
  ayah: number;
  words: MushafWord[];
}

export interface AyahStudySheetProps {
  target: AyahStudyTarget | null;
  isReciting: boolean;
  onPlayAyah: (surah: number, ayah: number) => void;
  onClose: () => void;
}

export function AyahStudySheet({
  target,
  isReciting,
  onPlayAyah,
  onClose,
}: AyahStudySheetProps) {
  const [studyContent, setStudyContent] = useState<AyahStudyContent | null>(null);
  const [loadingStudy, setLoadingStudy] = useState(false);
  const [showTafsir, setShowTafsir] = useState(true);
  const [wordMorphs, setWordMorphs] = useState<
    Array<{ word: string; analysis: WordMorphologyAnalysis }>
  >([]);
  const [cardStyle, setCardStyle] = useState<VerseCardStyleId>('sepia');
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const bookmarks = useMushafStudyStore((s) => s.bookmarks);
  const notes = useMushafStudyStore((s) => s.notes);
  const toggleBookmark = useMushafStudyStore((s) => s.toggleBookmark);
  const setNote = useMushafStudyStore((s) => s.setNote);

  useEffect(() => {
    if (isReciting && target) {
      onClose();
    }
  }, [isReciting, target, onClose]);

  useEffect(() => {
    if (!target) return;
    let cancelled = false;
    setLoadingStudy(true);

    void fetchAyahTafsirAndTranslation(target.surah, target.ayah)
      .then((res) => {
        if (!cancelled) setStudyContent(res);
      })
      .finally(() => {
        if (!cancelled) setLoadingStudy(false);
      });

    void Promise.all(
      target.words.map(async (w, idx) => ({
        word: w.plainText || w.text,
        analysis: await lookupWordMorphology(
          target.surah,
          target.ayah,
          idx + 1,
          w.plainText || w.text,
          { skipRemote: true }
        ),
      }))
    ).then((items) => {
      if (!cancelled) setWordMorphs(items);
    });

    return () => {
      cancelled = true;
    };
  }, [target]);

  if (!target || isReciting) return null;

  const key = `${target.surah}:${target.ayah}`;
  const isBookmarked = Boolean(bookmarks[key]);
  const noteVal = notes[key] ?? '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-label={`Study Ayah ${key}`}
        dir="ltr"
        className="w-full max-w-2xl max-h-[82dvh] overflow-y-auto rounded-t-[14px] border-t border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-5 space-y-4 shadow-2xl text-xs"
      >
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#236B4E]" />
            <span className="font-semibold text-sm text-[var(--ink-primary)]">
              Ayah Study · {key}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onPlayAyah(target.surah, target.ayah)}
              className="px-2.5 py-1.5 rounded-[4px] bg-[#236B4E] text-[#FAF8F2] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Play Ayah</span>
            </button>
            <button
              type="button"
              aria-pressed={isBookmarked}
              onClick={() => toggleBookmark(target.surah, target.ayah)}
              className={`px-2.5 py-1.5 rounded-[4px] border inline-flex items-center gap-1 cursor-pointer ${
                isBookmarked
                  ? 'border-[#B57C24] bg-[#B57C24]/15 text-[#B57C24]'
                  : 'border-[var(--border-hairline)] text-[var(--ink-secondary)]'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>{isBookmarked ? 'Bookmarked' : 'Bookmark'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close study sheet"
              className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Translation & Collapsible Al-Mukhtasar Tafsir */}
        <div className="space-y-2 p-3 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)] font-semibold">
                Translation &amp; Concise Commentary
              </span>
              {studyContent?.cachedOffline && (
                <span className="px-1.5 py-0.5 rounded-[3px] bg-[#236B4E]/15 text-[#236B4E] text-[10px] font-medium">
                  Available offline
                </span>
              )}
            </div>
            <button
              type="button"
              aria-expanded={showTafsir}
              onClick={() => setShowTafsir((prev) => !prev)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-emerald)] hover:underline cursor-pointer"
            >
              <span>{showTafsir ? 'Hide Tafsir' : 'Show Tafsir'}</span>
              {showTafsir ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
          {loadingStudy ? (
            <p className="text-[var(--ink-muted)]">Loading translation &amp; commentary...</p>
          ) : (
            <>
              <p className="text-[var(--ink-primary)] leading-relaxed">
                {studyContent?.translationText}
              </p>
              {showTafsir && (
                <div className="pt-2 border-t border-[var(--border-hairline)] space-y-1">
                  <p className="text-[var(--ink-secondary)] leading-relaxed">
                    {studyContent?.tafsirText}
                  </p>
                  <p className="text-[10px] text-[var(--ink-muted)]">
                    Source: {studyContent?.editionLabel ?? 'Al-Mukhtasar fi Tafsir · Sahih International'}
                  </p>
                </div>
              )}
            </>
          )}
        </div>

        {/* Word-by-Word Root Breakdown */}
        {wordMorphs.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)] font-semibold">
                Word-by-Word Root Breakdown
              </span>
              <Link
                href={`/arabic?surah=${target.surah}&ayah=${target.ayah}`}
                onClick={onClose}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#236B4E] hover:underline"
              >
                <Sparkles className="w-3 h-3" />
                <span>Study Vocabulary &amp; Roots</span>
              </Link>
            </div>
            <div className="flex flex-wrap gap-2" dir="rtl">
              {wordMorphs.map((item, idx) => (
                <div
                  key={`${item.word}-${idx}`}
                  className="px-2.5 py-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-center space-y-0.5"
                >
                  <div className="font-quran text-base text-[var(--ink-primary)]">
                    {item.word}
                  </div>
                  <div dir="ltr" className="text-[10px] font-mono text-[#B57C24]">
                    {item.analysis.rootSpaced || item.analysis.compactRoot || '—'}
                  </div>
                  <div dir="ltr" className="text-[10px] text-[var(--ink-muted)]">
                    {item.analysis.grammarLabel || 'word'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Personal Note */}
        <div className="space-y-1.5">
          <label
            htmlFor="ayah-study-note"
            className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)] font-semibold block"
          >
            Personal Study Note
          </label>
          <textarea
            id="ayah-study-note"
            rows={2}
            value={noteVal}
            onChange={(e) => setNote(target.surah, target.ayah, e.target.value)}
            placeholder="Write a reflection or memorization cue for this ayah..."
            className="w-full p-2.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] text-xs"
          />
        </div>

        {/* Shareable Verse Card Generator */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-hairline)]">
          <div className="inline-flex rounded-[4px] border border-[var(--border-hairline)] overflow-hidden">
            {(
              [
                { id: 'sepia', label: 'Sepia' },
                { id: 'emerald_dark', label: 'Emerald Dark' },
                { id: 'ivory', label: 'Ivory' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setCardStyle(opt.id)}
                className={`px-2 py-1 text-[10px] cursor-pointer ${
                  cardStyle === opt.id
                    ? 'bg-[#B57C24] text-[#FAF8F2] font-semibold'
                    : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={async () => {
              const arabicText = target.words.map((w) => w.plainText || w.text).join(' ');
              const meta = resolveSurahMeta(target.surah);
              const res = await shareOrDownloadVerseCard({
                arabicText,
                translationText: studyContent?.translationText ?? '',
                surahName: meta.englishName,
                surahNumber: target.surah,
                ayahNumber: target.ayah,
                style: cardStyle,
              });
              setShareFeedback(
                res === 'shared'
                  ? 'Shared verse card'
                  : res === 'downloaded'
                    ? 'Downloaded PNG card'
                    : 'Canvas unavailable'
              );
              setTimeout(() => setShareFeedback(null), 2200);
            }}
            className="px-3 py-1.5 rounded-[4px] border border-[#236B4E]/50 bg-[#236B4E]/15 text-[#236B4E] inline-flex items-center gap-1.5 font-medium cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>{shareFeedback ?? 'Share Verse Card'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
