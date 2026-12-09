'use client';

import React, { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight, Lock, ShieldCheck, User, UserPlus } from 'lucide-react';
import { useAuthSessionStore } from '@/lib/stores/authSessionStore';
import { cn } from '@/lib/utils';

function LoginPortalContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get('tab') === 'developer' ? 'developer' : 'user';

  const [activeTab, setActiveTab] = useState<'user' | 'developer'>(initialTab);
  const [isRegistering, setIsRegistering] = useState(false);

  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');

  const [devIdentifier, setDevIdentifier] = useState('');
  const [devPassword, setDevPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { setSession, restoreProfileFromServer } = useAuthSessionStore();

  const handleUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const endpoint = isRegistering ? '/api/auth/register' : '/api/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'user',
          email,
          password,
          ...(isRegistering ? { displayName } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.authenticated) {
        setErrorMsg(data.error || 'Authentication failed.');
        return;
      }
      setSession(data);
      if (!isRegistering) {
        await restoreProfileFromServer();
      }
      router.push('/');
    } catch {
      setErrorMsg('Unable to reach authentication server.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeveloperSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'developer',
          identifier: devIdentifier,
          password: devPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.authenticated) {
        setErrorMsg(data.error || 'Developer authentication failed.');
        return;
      }
      setSession(data);
      router.push('/dev');
    } catch {
      setErrorMsg('Unable to reach authentication server.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] shadow-lg overflow-hidden">
        <div className="p-5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-1">
          <div className="font-mono text-[10px] uppercase tracking-widest text-[#236B4E]">
            Itqan · Unified Access
          </div>
          <h1 className="font-serif text-xl font-semibold text-[var(--ink-primary)]">
            Sign In or Continue as Guest
          </h1>
          <p className="text-xs text-[var(--ink-secondary)]">
            Back up your FSRS cards, bookmarks, and mistake history — or recite immediately with zero
            sign-in.
          </p>
        </div>

        {/* Portal Tabs */}
        <div
          role="tablist"
          aria-label="Login portal role"
          className="grid grid-cols-2 border-b border-[var(--border-hairline)] font-mono text-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'user'}
            onClick={() => {
              setActiveTab('user');
              setErrorMsg(null);
            }}
            className={cn(
              'py-2.5 px-3 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors',
              activeTab === 'user'
                ? 'bg-[#236B4E]/10 text-[#236B4E] border-b-2 border-[#236B4E] font-semibold'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            )}
          >
            <User className="w-3.5 h-3.5" />
            <span>Student / Reciter</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'developer'}
            onClick={() => {
              setActiveTab('developer');
              setErrorMsg(null);
            }}
            className={cn(
              'py-2.5 px-3 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors',
              activeTab === 'developer'
                ? 'bg-[#B57C24]/10 text-[#B57C24] border-b-2 border-[#B57C24] font-semibold'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            )}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Developer Portal</span>
          </button>
        </div>

        <div className="p-5 space-y-4">
          {errorMsg && (
            <div className="p-2.5 rounded-[4px] border border-[#A8382B]/40 bg-[#A8382B]/10 text-xs text-[#A8382B]">
              {errorMsg}
            </div>
          )}

          {activeTab === 'user' ? (
            <>
              <form onSubmit={handleUserSubmit} className="space-y-3">
                {isRegistering && (
                  <div className="space-y-1">
                    <label htmlFor="auth-display-name" className="block font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                      Display Name
                    </label>
                    <input
                      id="auth-display-name"
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="e.g. Qasim"
                      className="w-full px-3 py-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <label htmlFor="auth-email" className="block font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                    Email
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3 py-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="auth-password" className="block font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                    Password
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3 py-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 rounded-[4px] bg-[#236B4E] text-[#FAF8F2] font-mono text-xs uppercase tracking-wider font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isRegistering ? <UserPlus className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                  <span>
                    {submitting
                      ? 'Please wait...'
                      : isRegistering
                      ? 'Create Account & Sync'
                      : 'Sign In'}
                  </span>
                </button>
              </form>

              <div className="flex items-center justify-between text-xs pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsRegistering((prev) => !prev);
                    setErrorMsg(null);
                  }}
                  className="text-[#236B4E] hover:underline cursor-pointer"
                >
                  {isRegistering
                    ? 'Already have an account? Sign In'
                    : 'New here? Create an account'}
                </button>
              </div>

              <div className="pt-3 border-t border-[var(--border-hairline)]">
                <Link
                  href="/"
                  className="w-full py-2.5 px-4 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[#236B4E] text-xs font-medium text-[var(--ink-primary)] inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <span>Continue as Guest (No Sign-In Needed)</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#236B4E]" />
                </Link>
              </div>
            </>
          ) : (
            <form onSubmit={handleDeveloperSubmit} className="space-y-3">
              <div className="space-y-1">
                <label htmlFor="dev-identifier" className="block font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                  Master Email / Username
                </label>
                <input
                  id="dev-identifier"
                  type="text"
                  value={devIdentifier}
                  onChange={(e) => setDevIdentifier(e.target.value)}
                  placeholder="developer@itqan.local"
                  className="w-full px-3 py-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="dev-password" className="block font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                  Master Password
                </label>
                <input
                  id="dev-password"
                  type="password"
                  required
                  value={devPassword}
                  onChange={(e) => setDevPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-[4px] bg-[#B57C24] text-[#FAF8F2] font-mono text-xs uppercase tracking-wider font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{submitting ? 'Verifying...' : 'Unlock Developer Portal'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs">Loading Login Portal...</div>}>
      <LoginPortalContent />
    </Suspense>
  );
}
