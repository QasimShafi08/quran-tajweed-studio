'use client';

import React, { useEffect, useState } from 'react';
import { Share, X } from 'lucide-react';
import {
  IOS_INSTALL_DISMISSED_KEY,
  shouldShowIosInstallBanner,
} from '@/lib/ipad/ipadAndPencil';

export function IosSafariInstallBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const nav = window.navigator as Navigator & { standalone?: boolean };
      const dismissed = window.localStorage.getItem(IOS_INSTALL_DISMISSED_KEY) === '1';
      const show = shouldShowIosInstallBanner({
        userAgent: nav.userAgent || '',
        maxTouchPoints: nav.maxTouchPoints || 0,
        standalone: Boolean(nav.standalone),
        dismissed,
      });
      setVisible(show);
    } catch {
      setVisible(false);
    }
  }, []);

  if (!visible) return null;

  const handleDismiss = () => {
    setVisible(false);
    try {
      window.localStorage.setItem(IOS_INSTALL_DISMISSED_KEY, '1');
    } catch {
      // ignore
    }
  };

  return (
    <div
      dir="ltr"
      className="mx-auto max-w-4xl px-4 sm:px-8 pt-3"
    >
      <div className="p-3 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5 text-[var(--ink-secondary)]">
          <Share className="w-4 h-4 text-[#236B4E] shrink-0" />
          <span>
            <strong className="text-[var(--ink-primary)]">Install Itqan on iPhone / iPad:</strong>{' '}
            Tap the Safari Share icon and choose <em>Add to Home Screen</em>.
          </span>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss install banner"
          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
