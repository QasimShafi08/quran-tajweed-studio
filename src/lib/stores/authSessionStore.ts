import { create } from 'zustand';
import type { AuthSessionDto, UserProfileBackup } from '../auth/portalAuth';
import { useDevConsoleStore } from './devConsoleStore';
import {
  loadFsrsDeck,
  saveFsrsDeck,
  type FsrsDeckState,
} from '../arabic/fsrsEngine';
import {
  MISTAKE_HISTORY_STORAGE_KEY,
} from './mistakeHistoryStore';
import {
  COMPUTE_LOCATION_MODE_STORAGE_KEY,
  RECITATION_REVIEW_MODE_STORAGE_KEY,
} from './engineSettingsStore';

const DEFAULT_GUEST_SESSION: AuthSessionDto = {
  authenticated: false,
  role: 'guest',
  devUnlocked: false,
};

export interface AuthSessionStoreState {
  session: AuthSessionDto;
  loading: boolean;
  syncing: boolean;
  lastSyncedAtMs: number | null;
  syncError: string | null;
  setSession: (session: AuthSessionDto) => void;
  refreshSession: () => Promise<AuthSessionDto>;
  syncProfileNow: () => Promise<boolean>;
  restoreProfileFromServer: () => Promise<boolean>;
  logout: () => Promise<void>;
}

function collectLocalStudyBackup(): UserProfileBackup {
  let bookmarks: unknown = null;
  let khatmah: unknown = null;
  let mistakeHistory: unknown = null;
  const preferences: Record<string, unknown> = {};

  if (typeof window !== 'undefined') {
    try {
      const bm = window.localStorage.getItem('quran_bookmarks_v1');
      if (bm) bookmarks = JSON.parse(bm);
      const kh = window.localStorage.getItem('qts_khatmah_planner_v1');
      if (kh) khatmah = JSON.parse(kh);
      const mh = window.localStorage.getItem(MISTAKE_HISTORY_STORAGE_KEY);
      if (mh) mistakeHistory = JSON.parse(mh);
      preferences.reviewMode = window.localStorage.getItem(RECITATION_REVIEW_MODE_STORAGE_KEY);
      preferences.computeMode = window.localStorage.getItem(COMPUTE_LOCATION_MODE_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }

  return {
    fsrsDeck: loadFsrsDeck(),
    bookmarks,
    mistakeHistory,
    khatmah,
    preferences,
    updatedAtMs: Date.now(),
  };
}

function applyRestoredBackup(profile: UserProfileBackup | null | undefined): void {
  if (!profile || typeof window === 'undefined') return;
  try {
    if (profile.fsrsDeck && typeof profile.fsrsDeck === 'object') {
      saveFsrsDeck(profile.fsrsDeck as FsrsDeckState);
    }
    if (profile.bookmarks !== undefined && profile.bookmarks !== null) {
      window.localStorage.setItem('quran_bookmarks_v1', JSON.stringify(profile.bookmarks));
    }
    if (profile.khatmah !== undefined && profile.khatmah !== null) {
      window.localStorage.setItem('qts_khatmah_planner_v1', JSON.stringify(profile.khatmah));
    }
    if (profile.mistakeHistory !== undefined && profile.mistakeHistory !== null) {
      window.localStorage.setItem(
        MISTAKE_HISTORY_STORAGE_KEY,
        JSON.stringify(profile.mistakeHistory)
      );
    }
  } catch {
    // ignore storage errors
  }
}

export const useAuthSessionStore = create<AuthSessionStoreState>((set, get) => ({
  session: DEFAULT_GUEST_SESSION,
  loading: false,
  syncing: false,
  lastSyncedAtMs: null,
  syncError: null,

  setSession: (session) => {
    set({ session });
    if (session.role === 'developer' && session.devUnlocked) {
      useDevConsoleStore.getState().setXrayUnlocked(true);
    } else if (!session.authenticated) {
      useDevConsoleStore.getState().setXrayUnlocked(false);
    }
  },

  refreshSession: async () => {
    if (typeof fetch === 'undefined') return DEFAULT_GUEST_SESSION;
    set({ loading: true });
    try {
      const res = await fetch('/api/auth/session', { method: 'GET' });
      if (!res.ok) {
        get().setSession(DEFAULT_GUEST_SESSION);
        return DEFAULT_GUEST_SESSION;
      }
      const data = (await res.json()) as AuthSessionDto;
      get().setSession(data);
      return data;
    } catch {
      return get().session;
    } finally {
      set({ loading: false });
    }
  },

  syncProfileNow: async () => {
    const { session } = get();
    if (!session.authenticated || typeof fetch === 'undefined') return false;
    set({ syncing: true, syncError: null });
    try {
      const backup = collectLocalStudyBackup();
      const res = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(backup),
      });
      if (!res.ok) {
        set({ syncError: 'Unable to sync study profile right now.' });
        return false;
      }
      set({ lastSyncedAtMs: Date.now(), syncError: null });
      return true;
    } catch {
      set({ syncError: 'Network error while syncing profile.' });
      return false;
    } finally {
      set({ syncing: false });
    }
  },

  restoreProfileFromServer: async () => {
    if (typeof fetch === 'undefined') return false;
    try {
      const res = await fetch('/api/auth/profile', { method: 'GET' });
      if (!res.ok) return false;
      const data = (await res.json()) as { ok?: boolean; profile?: UserProfileBackup | null };
      if (data.profile) {
        applyRestoredBackup(data.profile);
        set({ lastSyncedAtMs: data.profile.updatedAtMs ?? Date.now() });
      }
      return true;
    } catch {
      return false;
    }
  },

  logout: async () => {
    const { session, syncProfileNow } = get();
    if (session.authenticated) {
      await syncProfileNow().catch(() => false);
    }
    if (typeof fetch !== 'undefined') {
      await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    }
    get().setSession(DEFAULT_GUEST_SESSION);
    set({ lastSyncedAtMs: null, syncError: null });
  },
}));
