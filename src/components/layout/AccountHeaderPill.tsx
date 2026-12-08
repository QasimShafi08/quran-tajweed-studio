'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { CloudUpload, LogIn, LogOut, ShieldAlert, User } from 'lucide-react';
import { useAuthSessionStore } from '../../lib/stores/authSessionStore';

export function AccountHeaderPill() {
  const {
    session,
    syncing,
    refreshSession,
    syncProfileNow,
    logout,
  } = useAuthSessionStore();

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  if (!session.authenticated) {
    return (
      <div className="inline-flex items-center gap-1.5 shrink-0 font-mono text-[10px]">
        <span className="hidden md:inline-flex items-center gap-1 px-2 py-1 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-muted)]">
          <User className="w-3 h-3" />
          <span>Guest</span>
        </span>
        <Link
          href="/login"
          className="px-2.5 py-1 rounded-[4px] border border-[#236B4E]/50 bg-[#236B4E]/10 text-[#236B4E] hover:bg-[#236B4E] hover:text-[#FAF8F2] inline-flex items-center gap-1 transition-colors"
        >
          <LogIn className="w-3 h-3" />
          <span>Sign In</span>
        </Link>
      </div>
    );
  }

  if (session.role === 'developer' && session.devUnlocked) {
    return (
      <div className="inline-flex items-center gap-1.5 shrink-0 font-mono text-[10px]">
        <Link
          href="/dev"
          className="px-2 py-1 rounded-[4px] border border-[#B57C24] bg-[#B57C24]/15 text-[#B57C24] hover:bg-[#B57C24] hover:text-[#FAF8F2] inline-flex items-center gap-1 font-semibold transition-colors"
          title="Open Master Developer Portal"
        >
          <ShieldAlert className="w-3 h-3" />
          <span>DEV</span>
        </Link>
        <button
          type="button"
          onClick={() => void logout()}
          aria-label="Sign Out"
          title="Sign Out"
          className="px-2 py-1 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:text-[#A8382B] inline-flex items-center gap-1 cursor-pointer"
        >
          <LogOut className="w-3 h-3" />
          <span className="hidden sm:inline">Sign Out</span>
        </button>
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-1.5 shrink-0 font-mono text-[10px]">
      <span className="px-2 py-1 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] inline-flex items-center gap-1 max-w-[110px] truncate">
        <User className="w-3 h-3 text-[#236B4E] shrink-0" />
        <span className="truncate">{session.user?.displayName || 'Student'}</span>
      </span>
      <button
        type="button"
        disabled={syncing}
        onClick={() => void syncProfileNow()}
        title="Sync study progress now"
        className="px-2 py-1 rounded-[4px] border border-[#236B4E]/40 bg-[#236B4E]/10 text-[#236B4E] hover:bg-[#236B4E]/20 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
      >
        <CloudUpload className="w-3 h-3" />
        <span className="hidden md:inline">{syncing ? 'Syncing...' : 'Sync Now'}</span>
      </button>
      <button
        type="button"
        onClick={() => void logout()}
        aria-label="Sign Out"
        title="Sign Out"
        className="px-2 py-1 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:text-[#A8382B] inline-flex items-center gap-1 cursor-pointer"
      >
        <LogOut className="w-3 h-3" />
        <span className="hidden sm:inline">Sign Out</span>
      </button>
    </div>
  );
}
