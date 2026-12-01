'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useTheme } from 'next-themes';
import {
  Activity,
  AudioLines,
  Bookmark,
  BookOpen,
  CalendarCheck,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Home,
  Layers,
  Menu,
  MessageSquare,
  Mic,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Sparkles,
  Sun,
  WifiOff,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useQuranStore } from '@/store/quranStore';
import {
  FSRS_UPDATED_EVENT,
  getDeckSummaryStats,
  loadFsrsDeck,
} from '@/lib/arabic/fsrsEngine';
import {
  collectUnifiedTelemetry,
  PLANNER_UPDATED_EVENT,
} from '@/lib/planner/studyPlannerEngine';
import {
  deleteMistakeSnippet,
  getMistakeSnippets,
  type MistakeAudioSnippet,
} from '@/lib/offline/storage';
import { MistakeSnippetCompareList } from '@/components/coach/RecitationFeedbackCard';
import { CommandPalette } from './CommandPalette';
import { SettingsDrawer } from './SettingsDrawer';

const SIDEBAR_COLLAPSED_KEY = 'quranlab_sidebar_collapsed_v1';
const MASTERY_STORAGE_KEY = 'quranlab_ayah_mastery_v1';

interface WeakMasteryRecord {
  surah: number;
  ayah: number;
  accuracy: number;
  mistakes: number;
  status: string;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { resolvedTheme, setTheme } = useTheme();
  const { lastRead } = useQuranStore();

  const [mounted, setMounted] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandVoiceMode, setCommandVoiceMode] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [reviewDrawerOpen, setReviewDrawerOpen] = useState(false);
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);

  const [dueFsrsCount, setDueFsrsCount] = useState(0);
  const [streakDays, setStreakDays] = useState(0);
  const [isOnline, setIsOnline] = useState(true);
  const [micPermission, setMicPermission] = useState<'ready' | 'prompt' | 'denied'>('ready');
  const [weakList, setWeakList] = useState<WeakMasteryRecord[]>([]);
  const [mistakeSnippets, setMistakeSnippets] = useState<MistakeAudioSnippet[]>([]);

  useEffect(() => {
    setMounted(true);
    try {
      setSidebarCollapsed(window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1');
    } catch {
      // ignore
    }

    const syncMetrics = () => {
      try {
        const deck = loadFsrsDeck();
        const stats = getDeckSummaryStats(deck);
        setDueFsrsCount(stats.dueCount);
        const telemetry = collectUnifiedTelemetry(deck);
        setStreakDays(telemetry.currentStreakDays);

        const raw = window.localStorage.getItem(MASTERY_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setWeakList(
              parsed
                .filter((r: WeakMasteryRecord) => r && r.status === 'needs_review')
                .sort((a: WeakMasteryRecord, b: WeakMasteryRecord) => a.accuracy - b.accuracy)
            );
          }
        }
      } catch {
        // ignore storage errors
      }
    };

    const syncSnippets = () => {
      getMistakeSnippets()
        .then(setMistakeSnippets)
        .catch(() => {});
    };

    const syncNetworkAndMic = () => {
      setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
      if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
        navigator.permissions
          .query({ name: 'microphone' as PermissionName })
          .then((status) => {
            setMicPermission(
              status.state === 'denied'
                ? 'denied'
                : status.state === 'granted'
                  ? 'ready'
                  : 'prompt'
            );
          })
          .catch(() => {});
      }
    };

    syncMetrics();
    syncSnippets();
    syncNetworkAndMic();

    window.addEventListener(FSRS_UPDATED_EVENT, syncMetrics);
    window.addEventListener(PLANNER_UPDATED_EVENT, syncMetrics);
    window.addEventListener('storage', syncMetrics);
    window.addEventListener('tajweed:mistake-snippets-updated', syncSnippets);
    window.addEventListener('online', syncNetworkAndMic);
    window.addEventListener('offline', syncNetworkAndMic);

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandVoiceMode(false);
        setCommandOpen((v) => !v);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setSidebarCollapsed((prev) => {
          const next = !prev;
          try {
            window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? '1' : '0');
          } catch {
            // ignore
          }
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener(FSRS_UPDATED_EVENT, syncMetrics);
      window.removeEventListener(PLANNER_UPDATED_EVENT, syncMetrics);
      window.removeEventListener('storage', syncMetrics);
      window.removeEventListener('tajweed:mistake-snippets-updated', syncSnippets);
      window.removeEventListener('online', syncNetworkAndMic);
      window.removeEventListener('offline', syncNetworkAndMic);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const activeSurahHref = lastRead
    ? `/surah/${lastRead.surah}?ayah=${lastRead.ayah}`
    : '/surah/1';

  const currentLearnTab = searchParams.get('tab');

  const isActive = (itemHref: string) => {
    if (itemHref === '/') return pathname === '/';
    if (itemHref.startsWith('/surah')) return pathname.startsWith('/surah');
    if (itemHref === '/learn?tab=planner') {
      return pathname === '/learn' && (currentLearnTab === 'planner' || currentLearnTab === 'plan');
    }
    if (itemHref === '/learn?tab=analytics') {
      return pathname === '/learn' && currentLearnTab === 'analytics';
    }
    if (itemHref === '/learn?tab=vocab&mode=due') {
      return pathname === '/learn' && currentLearnTab === 'vocab';
    }
    if (itemHref === '/learn') {
      return (
        pathname.startsWith('/learn') &&
        currentLearnTab !== 'planner' &&
        currentLearnTab !== 'plan' &&
        currentLearnTab !== 'analytics' &&
        currentLearnTab !== 'vocab'
      );
    }
    if (itemHref === '/tajweed-test') {
      return pathname.startsWith('/tajweed-test') || pathname.startsWith('/baseline');
    }
    return pathname.startsWith(itemHref);
  };

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const isDark = mounted && resolvedTheme === 'dark';

  const sidebarSections = useMemo(
    () => [
      {
        title: 'PERSONAL',
        items: [
          { href: '/', label: 'Home', icon: Home },
          { href: '/learn?tab=planner', label: "Today's Plan", icon: CalendarCheck },
        ],
      },
      {
        title: 'FIVE STUDIOS',
        items: [
          { href: activeSurahHref, label: 'Mushaf & Recitation', icon: BookOpen },
          { href: '/tajweed-test', label: 'Tajweed Lab', icon: ClipboardCheck },
          { href: '/training-ground', label: 'Vocal Studio', icon: AudioLines },
          { href: '/conversation', label: 'Arabic Conversation', icon: MessageSquare },
          { href: '/learn', label: 'Academy', icon: Layers },
        ],
      },
      {
        title: 'PERSONAL PROGRESS',
        items: [
          { href: '/learn?tab=analytics', label: 'Mastery & Analytics', icon: Activity },
          {
            href: '/learn?tab=vocab&mode=due',
            label: 'Review Deck',
            icon: Sparkles,
            badge: dueFsrsCount > 0 ? dueFsrsCount : undefined,
          },
        ],
      },
    ],
    [activeSurahHref, dueFsrsCount]
  );

  const reviewCount = weakList.length + mistakeSnippets.length;

  return (
    <div dir="ltr" className="min-h-[100dvh] flex bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      {/* DESKTOP COLLAPSIBLE LEFT SIDEBAR (>= 1024px) */}
      <aside
        aria-label="Primary Institute Sidebar"
        className={cn(
          'hidden lg:flex flex-col shrink-0 sticky top-0 h-[100dvh] border-r border-[var(--border-hairline)] bg-[var(--bg-elevated)] transition-[width] duration-200 select-none z-30',
          sidebarCollapsed ? 'w-[64px]' : 'w-[240px]'
        )}
      >
        {/* Wordmark / Rail Header */}
        <div className="h-12 px-3 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 shrink-0 border border-[var(--accent-brass)] rounded-[4px] flex items-center justify-center font-arabic text-base text-[var(--accent-brass)]">
              ق
            </span>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <div className="font-serif text-sm font-semibold tracking-tight truncate">
                  Tajweed Institute
                </div>
                <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-[var(--ink-muted)] truncate">
                  Local-First Workstation
                </div>
              </div>
            )}
          </Link>
        </div>

        {/* Navigation Groups */}
        <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-5 scrollbar-thin">
          {sidebarSections.map((group) => (
            <div key={group.title} className="space-y-1">
              {!sidebarCollapsed && (
                <div className="px-2.5 pb-1 font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--ink-muted)]">
                  {group.title}
                </div>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={sidebarCollapsed ? item.label : undefined}
                    className={cn(
                      'flex items-center justify-between gap-2 px-2.5 py-2 min-h-[38px] rounded-[4px] text-xs font-medium transition-colors',
                      active
                        ? 'bg-[var(--bg-subtle)] text-[var(--ink-primary)] border border-[var(--border-hairline)]'
                        : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]/60 hover:text-[var(--ink-primary)] border border-transparent'
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={cn(
                          'w-4 h-4 shrink-0',
                          active ? 'text-[var(--accent-brass)]' : 'text-[var(--ink-muted)]'
                        )}
                        strokeWidth={1.6}
                      />
                      {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                    </div>
                    {!sidebarCollapsed && item.badge !== undefined && (
                      <span className="font-mono text-[10px] tabular-nums px-1.5 py-0.5 border border-[var(--accent-brass)]/50 text-[var(--accent-brass)] rounded-[4px]">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}

          {/* Settings Item under Personal Progress */}
          <div className="pt-1 border-t border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title={sidebarCollapsed ? 'Settings' : undefined}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 min-h-[38px] rounded-[4px] text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]/60 hover:text-[var(--ink-primary)] transition-colors"
            >
              <Settings className="w-4 h-4 shrink-0 text-[var(--ink-muted)]" strokeWidth={1.6} />
              {!sidebarCollapsed && <span>Settings</span>}
            </button>
          </div>
        </nav>

        {/* Bottom Shortcut Hint */}
        <div className="px-3 py-2.5 border-t border-[var(--border-hairline)] flex items-center justify-between">
          {!sidebarCollapsed ? (
            <span className="font-mono text-[10px] text-[var(--ink-muted)]">Hafs &lsquo;an &lsquo;Asim</span>
          ) : (
            <span className="font-mono text-[10px] text-[var(--ink-muted)] mx-auto">Hafs</span>
          )}
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-[4px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>
      </aside>

      {/* MAIN WORKSPACE COLUMN */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Global Top Utility Bar (48px) */}
        <header className="sticky top-0 z-30 h-12 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 sm:px-5 flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Mobile Brand OR Desktop Sidebar Toggle + Quick Search */}
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Toggle navigation sidebar"
              className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-[4px] border border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] shrink-0"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" strokeWidth={1.5} />
              ) : (
                <PanelLeftClose className="w-4 h-4" strokeWidth={1.5} />
              )}
            </button>

            <Link href="/" className="lg:hidden flex items-center gap-2 shrink-0">
              <span className="w-7 h-7 border border-[var(--accent-brass)] rounded-[4px] flex items-center justify-center font-arabic text-base text-[var(--accent-brass)]">
                ق
              </span>
              <span className="font-serif text-sm font-semibold tracking-tight hidden sm:inline">
                Tajweed Institute
              </span>
            </Link>

            {/* Cmd/Ctrl+K Command Palette & Voice Search Trigger */}
            <button
              type="button"
              onClick={() => {
                setCommandVoiceMode(false);
                setCommandOpen(true);
              }}
              aria-label="Open Command Search (Cmd+K)"
              className="flex-1 min-w-0 max-w-md min-h-[34px] px-2.5 py-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-brass)] rounded-[4px] flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)] transition-colors"
            >
              <span className="inline-flex items-center gap-2 min-w-0 truncate">
                <Search className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
                <span className="sm:hidden truncate">Search...</span>
                <span className="hidden sm:inline truncate">Jump to Surah, 67:14, Root, or Recite...</span>
              </span>
              <kbd className="hidden sm:inline-block font-mono text-[10px] px-1.5 py-0.5 border border-[var(--border-hairline)] rounded-[3px] bg-[var(--bg-elevated)] shrink-0">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => {
                setCommandVoiceMode(true);
                setCommandOpen(true);
              }}
              title="Recite 3–5 seconds of any Ayah to jump to it"
              aria-label="Recite to Find Ayah"
              className="min-h-[34px] min-w-[34px] px-2 sm:px-2.5 py-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[#236B4E] rounded-[4px] inline-flex items-center justify-center gap-1.5 text-[11px] font-mono text-[#236B4E] shrink-0"
            >
              <Mic className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
              <span className="hidden md:inline">Voice Search</span>
            </button>
          </div>

          {/* Right: Compact Live Telemetry & Theme Status Strip */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <span
              className={cn(
                'hidden xl:inline-flex items-center gap-1 px-2 py-1 border border-[var(--border-hairline)] rounded-[4px] font-mono text-[10px] tabular-nums',
                micPermission === 'denied' ? 'text-[#A8382B]' : 'text-[#236B4E]'
              )}
            >
              <span
                className={cn(
                  'w-1.5 h-1.5 rounded-full',
                  micPermission === 'denied' ? 'bg-[#A8382B]' : 'bg-[#236B4E]'
                )}
              />
              {micPermission === 'denied' ? 'Mic Blocked' : 'Mic Ready'}
            </span>

            <span
              title="Active study days streak"
              className="hidden sm:inline-flex items-center px-2 py-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] font-mono text-[10px] tabular-nums text-[var(--ink-secondary)]"
            >
              {streakDays}d Streak
            </span>

            <span
              className="hidden md:inline-flex items-center gap-1 px-2 py-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] font-mono text-[10px] text-[var(--ink-muted)]"
            >
              {!isOnline && <WifiOff className="w-3 h-3 text-[#B57C24]" />}
              <span>{isOnline ? 'Offline Ready' : 'Offline Mode'}</span>
            </span>

            <button
              type="button"
              onClick={() => setReviewDrawerOpen(true)}
              aria-label="Open Flagged Mistakes and WAV Snippets"
              className={cn(
                'min-h-[34px] px-2 py-1 border rounded-[4px] inline-flex items-center gap-1 font-mono text-[10px] tabular-nums transition-colors',
                reviewCount > 0
                  ? 'border-[#B57C24]/50 text-[#B57C24] bg-[#B57C24]/10'
                  : 'border-[var(--border-hairline)] text-[var(--ink-secondary)] bg-[var(--bg-canvas)]'
              )}
            >
              <Bookmark className="w-3 h-3" strokeWidth={1.6} />
              <span className="hidden sm:inline">Mistakes</span>
              <span>({reviewCount})</span>
            </button>

            <button
              type="button"
              onClick={() => setTheme(isDark ? 'light' : 'dark')}
              aria-label={isDark ? 'Switch to Paper Light mode' : 'Switch to Lampblack Dark mode'}
              className="min-h-[34px] px-2 py-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-brass)] rounded-[4px] inline-flex items-center gap-1.5 font-mono text-[10px] text-[var(--ink-secondary)]"
            >
              {isDark ? (
                <>
                  <Sun className="w-3.5 h-3.5" strokeWidth={1.6} />
                  <span className="hidden sm:inline">Paper</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5" strokeWidth={1.6} />
                  <span className="hidden sm:inline">Night</span>
                </>
              )}
            </button>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 min-w-0 pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-8">
          {children}
        </main>
      </div>

      {/* MOBILE & TABLET FIXED BOTTOM DOCK (< 1024px) */}
      <nav
        dir="ltr"
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[var(--border-hairline)] bg-[var(--bg-elevated)] pb-[max(0.45rem,env(safe-area-inset-bottom))]"
      >
        <div className="grid grid-cols-5 min-h-[52px]">
          {[
            { href: '/', label: 'Home', icon: Home },
            { href: activeSurahHref, label: 'Mushaf', icon: BookOpen },
            { href: '/tajweed-test', label: 'Tajweed', icon: ClipboardCheck },
            { href: '/training-ground', label: 'Vocal', icon: AudioLines },
          ].map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.label}
                href={item.href}
                className={cn(
                  'min-h-[52px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors',
                  active ? 'text-[#236B4E] dark:text-[#C2A670]' : 'text-[var(--ink-secondary)]'
                )}
              >
                <Icon className="w-4 h-4 pointer-events-none" strokeWidth={1.6} />
                <span>{item.label}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreSheetOpen(true)}
            className={cn(
              'min-h-[52px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors',
              moreSheetOpen ? 'text-[#236B4E] dark:text-[#C2A670]' : 'text-[var(--ink-secondary)]'
            )}
          >
            <Menu className="w-4 h-4 pointer-events-none" strokeWidth={1.6} />
            <span>More</span>
          </button>
        </div>
      </nav>

      {/* MOBILE "MORE" BOTTOM SHEET */}
      {moreSheetOpen && (
        <div
          dir="ltr"
          role="dialog"
          aria-modal="true"
          aria-label="More Studios and Tools"
          className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end"
        >
          <div
            className="fixed inset-0 bg-[#161513]/60"
            onClick={() => setMoreSheetOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 bg-[var(--bg-elevated)] border-t border-[var(--border-hairline)] rounded-t-[8px] p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-3 max-h-[80dvh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-2.5">
              <span className="font-serif text-base font-semibold">Institute Directory</span>
              <button
                type="button"
                onClick={() => setMoreSheetOpen(false)}
                aria-label="Close menu"
                className="p-2 min-h-[40px] min-w-[40px] inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {[
                { href: '/conversation', label: 'Arabic Conversation', sub: '6 offline Fusha scenarios', icon: MessageSquare },
                { href: '/learn', label: 'Academy & Grammar', sub: '3-stage track & Tajweed concepts', icon: Layers },
                { href: '/arabic-diagnostic', label: 'Arabic Placement Diagnostic', sub: '18-question FSRS calibrator', icon: Sparkles },
                {
                  href: '/learn?tab=vocab&mode=due',
                  label: `FSRS Review Deck (${dueFsrsCount} due)`,
                  sub: '320 high-yield roots active recall',
                  icon: BookOpen,
                },
                { href: '/learn?tab=analytics', label: 'Mastery & Analytics', sub: 'Heatmap & rule accuracy ledger', icon: Activity },
                { href: '/prayer-times', label: 'Prayer Times & Qibla', sub: 'Adhan schedule & compass', icon: Clock },
              ].map((link) => {
                const Icon = link.icon;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMoreSheetOpen(false)}
                    className="px-3 py-3 min-h-[48px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 text-[var(--accent-brass)] shrink-0" strokeWidth={1.6} />
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">{link.label}</div>
                        <div className="font-mono text-[10px] text-[var(--ink-muted)] truncate">{link.sub}</div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
                  </Link>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setMoreSheetOpen(false);
                  setSettingsOpen(true);
                }}
                className="px-3 py-3 min-h-[48px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] flex items-center justify-between gap-3 text-left"
              >
                <div className="flex items-center gap-3">
                  <Settings className="w-4 h-4 text-[var(--accent-brass)] shrink-0" strokeWidth={1.6} />
                  <div>
                    <div className="text-sm font-medium">Settings, Qari &amp; FSRS Backup</div>
                    <div className="font-mono text-[10px] text-[var(--ink-muted)]">Mic input, DSP status &amp; JSON export</div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MISTAKE AUDIO SNIPPETS & FLAGGED AYAHS SLIDE-OVER DRAWER */}
      {reviewDrawerOpen && (
        <div
          dir="ltr"
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Review Mistakes and 2-Second WAV Snippets"
        >
          <div
            className="fixed inset-0 bg-[#161513]/65"
            onClick={() => setReviewDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-full max-w-md h-full bg-[var(--bg-elevated)] border-l border-[var(--border-hairline)] flex flex-col">
            <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] flex items-center justify-between">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#B57C24] block">
                  Review Ledger · Offline WAV Cache
                </span>
                <h2 className="font-serif text-lg font-semibold">Mistakes &amp; 2s Audio Snippets</h2>
              </div>
              <button
                type="button"
                onClick={() => setReviewDrawerOpen(false)}
                aria-label="Close Review Drawer"
                className="p-2 min-h-[40px] min-w-[40px] inline-flex items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              <MistakeSnippetCompareList
                snippets={mistakeSnippets}
                onDelete={(id) => {
                  deleteMistakeSnippet(id)
                    .then(() => {
                      setMistakeSnippets((prev) => prev.filter((s) => s.id !== id));
                    })
                    .catch(() => {});
                }}
              />

              {weakList.length > 0 && (
                <div className="space-y-2 border-t border-[var(--border-hairline)] pt-4">
                  <div className="font-mono text-[10px] uppercase tracking-widest text-[var(--ink-secondary)]">
                    Flagged Ayahs for Remediation
                  </div>
                  <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] rounded-[4px]">
                    {weakList.map((item) => (
                      <Link
                        key={`${item.surah}:${item.ayah}`}
                        href={`/surah/${item.surah}?ayah=${item.ayah}&studio=1`}
                        onClick={() => setReviewDrawerOpen(false)}
                        className="px-3.5 py-2.5 flex items-center justify-between hover:bg-[var(--bg-subtle)] transition-colors"
                      >
                        <span className="font-mono text-xs tabular-nums">
                          Surah {item.surah} · Ayah {item.ayah}
                        </span>
                        <span className="font-mono text-xs tabular-nums text-[#B57C24]">
                          {item.accuracy}% ({item.mistakes} flagged)
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* GLOBAL MODALS */}
      <CommandPalette
        isOpen={commandOpen}
        onClose={() => {
          setCommandOpen(false);
          setCommandVoiceMode(false);
        }}
        startInVoiceMode={commandVoiceMode}
        onOpenSettings={() => setSettingsOpen(true)}
      />
      <SettingsDrawer isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
