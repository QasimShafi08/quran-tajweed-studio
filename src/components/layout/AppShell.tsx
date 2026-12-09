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
  EyeOff,
  Home,
  Layers,
  Menu,
  MessageSquare,
  Mic,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  Search,
  Settings,
  Sliders,
  Sparkles,
  Sun,
  WifiOff,
  X,
} from 'lucide-react';
import { APP_ARABIC_NAME, APP_NAME } from '@/config/brand';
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
import { installGlobalAudioGestureUnlock } from '@/lib/audio/iosUnlock';
import { MistakeSnippetCompareList } from '@/components/coach/RecitationFeedbackCard';
import { CommandPalette } from './CommandPalette';
import { SettingsDrawer } from './SettingsDrawer';
import { AccountHeaderPill } from './AccountHeaderPill';
import { useUiMode } from '@/context/UiModeContext';
import { DevTelemetryDrawer, DevXRaySidebarPill } from '@/components/dev/DevTelemetryDrawer';
import { registerServiceWorker } from '@/lib/pwa/registerServiceWorker';
import {
  checkServerHealth,
  resetServerCircuitBreaker,
} from '@/lib/api/serverComputeClient';
import { PLAIN_LANGUAGE_NOTICES } from '@/lib/diagnostics/xrayGlossary';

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
  const { uiMode, setUiMode } = useUiMode();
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
    const uninstallAudioUnlock = installGlobalAudioGestureUnlock();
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
    void registerServiceWorker();

    const handleOnline = () => {
      syncNetworkAndMic();
      syncMetrics();
      resetServerCircuitBreaker();
      void checkServerHealth();
    };

    window.addEventListener(FSRS_UPDATED_EVENT, syncMetrics);
    window.addEventListener(PLANNER_UPDATED_EVENT, syncMetrics);
    window.addEventListener('storage', syncMetrics);
    window.addEventListener('tajweed:mistake-snippets-updated', syncSnippets);
    window.addEventListener('online', handleOnline);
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
      uninstallAudioUnlock();
      window.removeEventListener(FSRS_UPDATED_EVENT, syncMetrics);
      window.removeEventListener(PLANNER_UPDATED_EVENT, syncMetrics);
      window.removeEventListener('storage', syncMetrics);
      window.removeEventListener('tajweed:mistake-snippets-updated', syncSnippets);
      window.removeEventListener('online', handleOnline);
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

  const navItems = useMemo(
    () => [
      { href: '/', label: 'Home', icon: Home },
      { href: activeSurahHref, label: 'Mushaf', icon: BookOpen },
      { href: '/hifz', label: 'Hifz', icon: EyeOff },
      { href: '/arabic', label: 'Arabic', icon: BookOpen },
      { href: '/tajweed-test', label: 'Tajweed Lab', icon: ClipboardCheck },
      { href: '/maqam', label: 'Maqam Detector', icon: Radio },
      { href: '/training-ground', label: 'Vocal Studio', icon: AudioLines },
      { href: '/conversation', label: 'Speak', icon: MessageSquare },
      { href: '/learn', label: 'Academy', icon: Layers },
      { href: '/engines', label: 'Engines', icon: Sliders },
    ],
    [activeSurahHref]
  );

  return (
    <div dir="ltr" className="min-h-[100dvh] flex bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      {/* DESKTOP COLLAPSIBLE LEFT SIDEBAR (>= 1024px, Studio mode only) */}
      {uiMode === 'studio' && (
        <aside
        aria-label="Primary Navigation Sidebar"
        className={cn(
          'hidden lg:flex flex-col shrink-0 sticky top-0 h-[100dvh] border-r border-[var(--border-hairline)] bg-[var(--bg-elevated)] transition-[width] duration-200 select-none z-30 overflow-hidden',
          sidebarCollapsed ? 'w-[64px]' : 'w-[224px]'
        )}
      >
        {/* Wordmark */}
        <div className="h-12 px-3 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2 shrink-0 overflow-hidden">
          <Link href="/" className="flex items-center gap-2.5 min-w-0 whitespace-nowrap">
            <span className="w-7 h-7 shrink-0 border border-[var(--accent-brass)] rounded-[4px] flex items-center justify-center font-arabic text-base text-[var(--accent-brass)]">
              ق
            </span>
            {!sidebarCollapsed && (
              <span className="flex items-center gap-1.5 min-w-0">
                <span className="font-serif text-base font-semibold tracking-tight truncate">
                  {APP_NAME}
                </span>
                <span className="font-arabic text-[11px] px-1.5 py-0.5 rounded-[4px] bg-[var(--accent-brass)]/10 text-[var(--accent-brass)] shrink-0">
                  {APP_ARABIC_NAME}
                </span>
              </span>
            )}
          </Link>
        </div>

        {/* Clean 6-Item Primary Navigation */}
        <nav className="flex-1 overflow-y-auto py-4 px-2.5 space-y-1 scrollbar-thin">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.label}
                href={item.href}
                title={sidebarCollapsed ? item.label : undefined}
                className={cn(
                  'flex items-center justify-between gap-2 px-2.5 py-2.5 min-h-[42px] rounded-[4px] text-xs font-medium transition-colors',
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
                {!sidebarCollapsed && item.label === 'Academy' && dueFsrsCount > 0 && (
                  <span className="font-mono text-[10px] tabular-nums text-[var(--ink-muted)]">
                    {dueFsrsCount}
                  </span>
                )}
                {!sidebarCollapsed && item.label === 'Engines' && (
                  <span
                    className="w-2 h-2 rounded-full bg-[#236B4E] shrink-0"
                    title="Engines Active"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Bottom Subtle Settings, Dev X-Ray & Collapse Strip */}
        <div className="px-2.5 py-2.5 border-t border-[var(--border-hairline)] flex items-center justify-between gap-1">
          <DevXRaySidebarPill collapsed={sidebarCollapsed} />
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Settings and Diagnostics"
            title="Settings & Diagnostics"
            className="flex-1 flex items-center gap-2 px-2.5 py-2 min-h-[38px] rounded-[4px] text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]/60 transition-colors"
          >
            <Settings className="w-4 h-4 shrink-0" strokeWidth={1.5} />
            {!sidebarCollapsed && <span>Settings</span>}
          </button>
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-2 min-h-[38px] rounded-[4px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>
      </aside>
      )}

      {/* MAIN WORKSPACE COLUMN */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Global Top Utility Bar (48px) */}
        <header className="sticky top-0 z-30 h-12 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 sm:px-5 flex items-center justify-between gap-3 min-w-0 overflow-x-clip">
          {/* Left: Mobile Brand OR Desktop Sidebar Toggle + Quick Search */}
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            {uiMode === 'studio' && (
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
            )}

            <Link
              href="/"
              className={cn(
                'flex items-center gap-2 shrink-0 whitespace-nowrap mr-1',
                uiMode === 'studio' ? 'lg:hidden' : ''
              )}
            >
              <span className="w-7 h-7 shrink-0 border border-[var(--accent-brass)] rounded-[4px] flex items-center justify-center font-arabic text-base text-[var(--accent-brass)]">
                ق
              </span>
              <span className="font-serif text-sm font-semibold tracking-tight hidden sm:inline-flex items-center gap-1.5">
                <span>{APP_NAME}</span>
                <span className="font-arabic text-[11px] px-1.5 py-0.5 rounded-[4px] bg-[var(--accent-brass)]/10 text-[var(--accent-brass)]">
                  {APP_ARABIC_NAME}
                </span>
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

          {/* Right: Learn + About + Simple | Studio Mode Toggle + Status Strip + Theme Toggle */}
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/learn"
              className="px-2 py-1 text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors hidden sm:inline"
            >
              Learn
            </Link>
            <Link
              href="/about"
              className="px-2 py-1 text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors"
            >
              About
            </Link>
            <AccountHeaderPill />
            <div
              role="group"
              aria-label="Interface Mode"
              className="inline-flex items-center p-0.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] font-mono text-[10px]"
            >
              <button
                type="button"
                onClick={() => setUiMode('simple')}
                className={cn(
                  'px-2.5 py-1 rounded-[3px] transition-colors cursor-pointer',
                  uiMode === 'simple'
                    ? 'bg-[#236B4E] text-[#FAF8F2] font-semibold'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                )}
              >
                Simple
              </button>
              <button
                type="button"
                onClick={() => setUiMode('studio')}
                className={cn(
                  'px-2.5 py-1 rounded-[3px] transition-colors cursor-pointer',
                  uiMode === 'studio'
                    ? 'bg-[#B57C24] text-[#FAF8F2] font-semibold'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                )}
              >
                Studio
              </button>
            </div>

            {uiMode === 'studio' && (
              <>
                <span
                  title="Active study days streak"
                  className="hidden sm:inline-flex items-center px-2 py-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] font-mono text-[10px] tabular-nums text-[var(--ink-secondary)]"
                >
                  {streakDays}d Streak
                </span>

                <span
                  title={isOnline ? 'Online · Offline Ready' : 'Offline Mode'}
                  className="inline-flex items-center gap-1.5 px-2 py-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] font-mono text-[10px] text-[var(--ink-muted)]"
                >
                  <span
                    className={cn(
                      'w-1.5 h-1.5 rounded-full',
                      isOnline ? 'bg-[#236B4E]' : 'bg-[#B57C24]'
                    )}
                  />
                  <span className="hidden md:inline">{isOnline ? 'Online' : 'Offline'}</span>
                </span>
              </>
            )}

            <button
              type="button"
              onClick={() => setTheme(isDark ? 'light' : 'dark')}
              aria-label={isDark ? 'Switch to Paper Light mode' : 'Switch to Lampblack Dark mode'}
              className="min-h-[34px] px-2.5 py-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-brass)] rounded-[4px] inline-flex items-center gap-1.5 font-mono text-[10px] text-[var(--ink-secondary)]"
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
        <main className="flex-1 min-w-0 min-h-0 pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-8">
          {!isOnline && (
            <div
              role="status"
              className="mx-4 mt-3 mb-1 px-3.5 py-2 border border-[#B57C24]/50 bg-[#B57C24]/10 rounded-[4px] text-xs text-[var(--ink-primary)]"
            >
              {PLAIN_LANGUAGE_NOTICES.offlineReady}
            </div>
          )}
          {children}
        </main>
      </div>

      {/* MOBILE & TABLET FIXED BOTTOM DOCK (< 1024px, Studio mode only) */}
      {uiMode === 'studio' && (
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
      )}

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
            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-5">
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
      {uiMode === 'studio' && <DevTelemetryDrawer />}
    </div>
  );
}
