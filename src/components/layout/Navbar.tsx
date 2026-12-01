'use client';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTheme } from 'next-themes';
import { BookOpen, Clock, Layers, Compass, Sun, Moon, Bookmark } from 'lucide-react';
import { cn } from '@/lib/utils';

const MASTERY_STORAGE_KEY = 'quranlab_ayah_mastery_v1';

interface NavReviewSummary {
  count: number;
  weakestHref: string;
}

const navLinks = [
  { href: '/', labelEn: 'Recite', shortEn: 'Recite', icon: BookOpen },
  { href: '/learn', labelEn: 'Curriculum', shortEn: 'Curriculum', icon: Layers },
  { href: '/tajweed-atlas', labelEn: 'Tajweed Atlas', shortEn: 'Atlas', icon: Compass },
  { href: '/prayer-times', labelEn: 'Prayer Times', shortEn: 'Prayer', icon: Clock },
];

export function Navbar() {
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [reviewSummary, setReviewSummary] = useState<NavReviewSummary>({
    count: 0,
    weakestHref: '/surah/1?ayah=1&studio=1',
  });

  useEffect(() => {
    setMounted(true);

    function syncReviewCount() {
      try {
        const raw = window.localStorage.getItem(MASTERY_STORAGE_KEY);
        if (!raw) {
          setReviewSummary({ count: 0, weakestHref: '/surah/1?ayah=1&studio=1' });
          return;
        }
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return;
        const weak = parsed
          .filter((r: any) => r && r.status === 'needs_review')
          .sort((a: any, b: any) => (a.accuracy ?? 0) - (b.accuracy ?? 0));
        if (weak.length > 0) {
          setReviewSummary({
            count: weak.length,
            weakestHref: `/surah/${weak[0].surah}?ayah=${weak[0].ayah}&studio=1`,
          });
        } else {
          setReviewSummary({ count: 0, weakestHref: '/surah/1?ayah=1&studio=1' });
        }
      } catch {
        // ignore storage errors
      }
    }

    syncReviewCount();
    window.addEventListener('storage', syncReviewCount);
    const timer = window.setInterval(syncReviewCount, 4000);
    return () => {
      window.removeEventListener('storage', syncReviewCount);
      window.clearInterval(timer);
    };
  }, []);

  const isRouteActive = (href: string) => {
    if (href === '/') return pathname === '/' || pathname.startsWith('/surah');
    return pathname === href || pathname.startsWith(href);
  };

  const isDark = mounted && resolvedTheme === 'dark';

  return (
    <>
      {/* 48px Top Editorial Masthead */}
      <header
        dir="ltr"
        className="sticky top-0 z-40 w-full h-12 border-b border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-full flex items-center justify-between gap-4">
          {/* Wordmark */}
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <span className="font-display text-lg font-medium tracking-[-0.02em] text-[#181715] dark:text-[#EDE8DE]">
              Tajweed Studio
            </span>
            <span className="px-1.5 py-0.5 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] font-mono text-[10px] tracking-wider text-[#635E56] dark:text-[#968E82] rounded-[2px]">
              V4
            </span>
          </Link>

          {/* Desktop Navigation Links */}
          <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-6 h-full">
            {navLinks.map((link) => {
              const active = isRouteActive(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    'h-full inline-flex items-center text-xs font-medium transition-colors border-b-2',
                    active
                      ? 'border-[#236B4E] text-[#181715] dark:text-[#EDE8DE]'
                      : 'border-transparent text-[#635E56] dark:text-[#968E82] hover:text-[#181715] dark:hover:text-[#EDE8DE]'
                  )}
                >
                  {link.labelEn}
                </Link>
              );
            })}
          </nav>

          {/* Compact Review Counter & Paper/Night Toggle */}
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href={reviewSummary.weakestHref}
              aria-label={`Review Queue (${reviewSummary.count})`}
              className={cn(
                'inline-flex items-center gap-1.5 px-2.5 py-1 border rounded-[2px] font-mono text-[11px] tabular-nums transition-colors',
                reviewSummary.count > 0
                  ? 'border-[#B57C24] text-[#B57C24] bg-[#EFECE3] dark:bg-[#1A1816]'
                  : 'border-[#DCD6C8] dark:border-[#2B2824] text-[#635E56] dark:text-[#968E82] hover:text-[#181715] dark:hover:text-[#EDE8DE]'
              )}
            >
              <Bookmark className="w-3 h-3 pointer-events-none" strokeWidth={1.5} />
              <span>Review ({reviewSummary.count})</span>
            </Link>

            <button
              type="button"
              onClick={() => setTheme(isDark ? 'light' : 'dark')}
              aria-label="Toggle Paper or Night theme"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-[#DCD6C8] dark:border-[#2B2824] bg-[#EFECE3] dark:bg-[#1A1816] rounded-[2px] font-mono text-[11px] text-[#181715] dark:text-[#EDE8DE] cursor-pointer"
            >
              {isDark ? (
                <>
                  <Sun className="w-3 h-3 pointer-events-none" strokeWidth={1.5} />
                  <span className="hidden sm:inline">Paper</span>
                </>
              ) : (
                <>
                  <Moon className="w-3 h-3 pointer-events-none" strokeWidth={1.5} />
                  <span className="hidden sm:inline">Night</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Hairline Dock */}
      <nav
        dir="ltr"
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[#DCD6C8] dark:border-[#2B2824] bg-[#F6F3EC] dark:bg-[#121110] pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        <div className="grid grid-cols-4 h-12">
          {navLinks.map((link) => {
            const Icon = link.icon;
            const active = isRouteActive(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors',
                  active
                    ? 'text-[#236B4E]'
                    : 'text-[#635E56] dark:text-[#968E82]'
                )}
              >
                <Icon className="w-4 h-4 pointer-events-none" strokeWidth={1.5} />
                <span>{link.shortEn}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
