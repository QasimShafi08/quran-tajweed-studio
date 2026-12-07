'use client';

import React, { useState } from 'react';
import { MessageSquarePlus } from 'lucide-react';
import { SimpleBugReportModal } from '../simple/SimpleBugReportModal';
import { type SimpleReadinessSnapshot } from '../../lib/ui/simpleDiagnostics';

const ABOUT_READINESS_SNAPSHOT: SimpleReadinessSnapshot = {
  mic: 'ready',
  micDetail: 'Checked in recitation view',
  tajweed: 'ready',
  tajweedDetail: 'Available in recitation view',
  wordTracker: 'ready',
  wordTrackerDetail: 'Available in recitation view',
  cloudBoost: 'on-device',
  cloudBoostDetail: 'About page feedback',
};

export function AboutFeedbackTrigger() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="px-3.5 py-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--ink-primary)] hover:border-[#236B4E] inline-flex items-center gap-1.5 cursor-pointer"
      >
        <MessageSquarePlus className="w-3.5 h-3.5 text-[#236B4E]" />
        <span>Suggest an improvement / Report a problem</span>
      </button>

      <SimpleBugReportModal
        open={open}
        onClose={() => setOpen(false)}
        surah={1}
        ayah={1}
        uiMode="about"
        readiness={ABOUT_READINESS_SNAPSHOT}
      />
    </>
  );
}
