'use client';

import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, Mic, Upload, Volume2, Wrench } from 'lucide-react';
import { Drawer } from '@/components/ui/Modal';
import { RECITERS } from '@/types/quran';
import { useAudioStore } from '@/store/audioStore';
import { diagnoseTajweedClient } from '@/lib/quranlab/client';
import { OnnxAsrOptInCard } from '@/components/audio/OnnxAsrOptInCard';
import { getDetectedAudioSampleRate } from '@/lib/audio/iosUnlock';
import {
  AUDIO_INPUT_DEVICE_KEY,
  enumerateAudioInputDevices,
  loadMicPreferences,
  saveMicPreferences,
  type MicNoiseMode,
} from '@/lib/audio/micStreamManager';
import {
  exportFsrsDeckJson,
  importFsrsDeckJson,
  loadFsrsDeck,
  saveFsrsDeck,
} from '@/lib/arabic/fsrsEngine';
import { cn } from '@/lib/utils';

export { AUDIO_INPUT_DEVICE_KEY };

interface SettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SettingsDrawer({ isOpen, onClose }: SettingsDrawerProps) {
  const { activeReciter, setReciter } = useAudioStore();

  const [audioInputs, setAudioInputs] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [noiseMode, setNoiseMode] = useState<MicNoiseMode>('studio');
  const [inputGain, setInputGain] = useState<number>(1.4);
  const [dspStatus, setDspStatus] = useState<string>('Checking TajweedFormer V4...');
  const [dspDetail, setDspDetail] = useState<string>('');
  const [sampleRateHz, setSampleRateHz] = useState<number | null>(null);
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [copiedDiag, setCopiedDiag] = useState(false);

  const praatUrl = process.env.NEXT_PUBLIC_DSP_URL || 'Offline Local YIN + Levinson-Durbin LPC';

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    const prefs = loadMicPreferences();
    setSelectedDeviceId(prefs.deviceId);
    setNoiseMode(prefs.noiseMode);
    setInputGain(prefs.inputGain);
    setSampleRateHz(getDetectedAudioSampleRate());

    enumerateAudioInputDevices().then(setAudioInputs);

    diagnoseTajweedClient()
      .then((diag) => {
        setDspStatus(
          diag.lastError
            ? `Notice (${diag.lastError})`
            : diag.model
              ? `Ready (${diag.model.version} · ${diag.backend ?? 'wasm'})`
              : `SDK v${diag.sdk.version} Initialized`
        );
        setDspDetail(`mic=${diag.microphone} · keyAccepted=${String(diag.key.accepted)}`);
      })
      .catch(() => {
        setDspStatus('Local Offline Acoustic Engine Active');
      });
  }, [isOpen]);

  const handleDeviceChange = (id: string) => {
    setSelectedDeviceId(id);
    saveMicPreferences({ deviceId: id });
  };

  const handleNoiseModeChange = (mode: MicNoiseMode) => {
    setNoiseMode(mode);
    saveMicPreferences({ noiseMode: mode });
  };

  const handleGainChange = (gain: number) => {
    const saved = saveMicPreferences({ inputGain: gain });
    setInputGain(saved.inputGain);
  };

  const handleExportFsrs = () => {
    const deck = loadFsrsDeck();
    const json = exportFsrsDeckJson(deck);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quranlab-fsrs-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupMessage('Exported FSRS deck JSON backup.');
  };

  const handleImportFsrs = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    file
      .text()
      .then((text) => {
        const imported = importFsrsDeckJson(text);
        saveFsrsDeck(imported);
        setBackupMessage('Restored FSRS deck successfully across all views.');
      })
      .catch(() => {
        setBackupMessage('Invalid FSRS JSON backup file.');
      });
  };

  const handleCopyDiag = () => {
    const summary = [
      'Tajweed & Quranic Arabic Learning Institute — Diagnostics',
      `Qari: ${activeReciter.name}`,
      `Audio Sample Rate: ${sampleRateHz ? `${sampleRateHz} Hz` : 'Default / Uninitialized'}`,
      `DSP Backend: ${praatUrl}`,
      `TajweedFormer V4: ${dspStatus}`,
      dspDetail ? `Detail: ${dspDetail}` : null,
      `Timestamp: ${new Date().toISOString()}`,
    ]
      .filter(Boolean)
      .join('\n');
    navigator.clipboard?.writeText(summary).then(() => {
      setCopiedDiag(true);
      setTimeout(() => setCopiedDiag(false), 2000);
    });
  };

  return (
    <Drawer isOpen={isOpen} onClose={onClose} title="Institute Settings & DSP" position="right" width="max-w-md">
      <div className="p-5 space-y-6">
        {/* 1. Reference Qari Selection */}
        <section className="space-y-2.5">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-[var(--accent-brass)] font-semibold">
            <Volume2 className="w-3.5 h-3.5" />
            <span>Global Reference Qari</span>
          </div>
          <div className="space-y-1.5">
            {RECITERS.slice(0, 6).map((qari) => {
              const isSelected = activeReciter.id === qari.id;
              return (
                <button
                  key={qari.id}
                  type="button"
                  onClick={() => setReciter(qari.id)}
                  className={cn(
                    'w-full text-left px-3 py-2.5 min-h-[44px] border rounded-[4px] flex items-center justify-between gap-2 transition-colors',
                    isSelected
                      ? 'border-[var(--accent-brass)] bg-[var(--bg-subtle)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--ink-secondary)]'
                  )}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{qari.name}</div>
                    <div className="font-mono text-[10px] text-[var(--ink-muted)] uppercase">
                      {qari.style} · Maqam {qari.maqam}
                    </div>
                  </div>
                  <span dir="rtl" lang="ar" className="font-arabic text-sm shrink-0">
                    {qari.arabicName}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* 2. Microphone Input Device & Vocal-Focus DSP */}
        <section className="space-y-3 border-t border-[var(--border-hairline)] pt-5">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-[var(--ink-secondary)]">
            <Mic className="w-3.5 h-3.5" />
            <span>Audio Input &amp; Vocal Focus</span>
          </div>
          <select
            value={selectedDeviceId}
            onChange={(e) => handleDeviceChange(e.target.value)}
            aria-label="Audio Input Device"
            className="w-full px-3 py-2 min-h-[44px] text-[16px] md:text-xs bg-[var(--bg-canvas)] border border-[var(--border-hairline)] rounded-[4px] text-[var(--ink-primary)]"
          >
            <option value="">System Default Microphone</option>
            {audioInputs.map((d, i) => (
              <option key={d.deviceId || i} value={d.deviceId}>
                {d.label || `Microphone ${i + 1}`}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => handleNoiseModeChange('studio')}
              className={cn(
                'px-3 py-2 min-h-[38px] border rounded-[4px] font-mono text-[11px] transition-colors',
                noiseMode === 'studio'
                  ? 'border-[#236B4E] bg-[#236B4E]/15 text-[#236B4E] font-semibold'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]'
              )}
            >
              Studio (Madd Safe)
            </button>
            <button
              type="button"
              onClick={() => handleNoiseModeChange('noisy-room')}
              className={cn(
                'px-3 py-2 min-h-[38px] border rounded-[4px] font-mono text-[11px] transition-colors',
                noiseMode === 'noisy-room'
                  ? 'border-[#B57C24] bg-[#B57C24]/15 text-[#B57C24] font-semibold'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]'
              )}
            >
              Noisy Room
            </button>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between font-mono text-[10px] text-[var(--ink-secondary)] tabular-nums">
              <span>Mic Input Gain Boost</span>
              <span>{inputGain.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min="1.0"
              max="2.5"
              step="0.1"
              value={inputGain}
              onChange={(e) => handleGainChange(parseFloat(e.target.value))}
              aria-label="Microphone Input Gain Boost"
              className="w-full accent-[#236B4E]"
            />
          </div>
        </section>

        {/* 3. Acoustic Engine & Praat DSP Diagnostics */}
        <section className="space-y-2.5 border-t border-[var(--border-hairline)] pt-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-[#236B4E]">
              <Wrench className="w-3.5 h-3.5" />
              <span>DSP &amp; WASM Runtime</span>
            </div>
            <button
              type="button"
              onClick={handleCopyDiag}
              className="inline-flex items-center gap-1 font-mono text-[10px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              {copiedDiag ? <Check className="w-3 h-3 text-[#236B4E]" /> : <Copy className="w-3 h-3" />}
              <span>{copiedDiag ? 'Copied' : 'Copy Log'}</span>
            </button>
          </div>
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] rounded-[4px] p-3 font-mono text-[11px] space-y-1.5">
            <div className="flex justify-between gap-2">
              <span className="text-[var(--ink-muted)]">TajweedFormer:</span>
              <span className="text-right font-medium">{dspStatus}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--ink-muted)]">Praat / Pitch DSP:</span>
              <span className="text-right truncate max-w-[200px]">{praatUrl}</span>
            </div>
            <div className="flex justify-between gap-2 tabular-nums">
              <span className="text-[var(--ink-muted)]">Hardware Rate:</span>
              <span>{sampleRateHz ? `${sampleRateHz} Hz` : 'Auto (unlock on tap)'}</span>
            </div>
          </div>
          <OnnxAsrOptInCard compact />
        </section>

        {/* 4. Local-First JSON Backup & Restore */}
        <section className="space-y-2.5 border-t border-[var(--border-hairline)] pt-5">
          <div className="font-mono text-[10px] uppercase tracking-widest text-[var(--ink-secondary)]">
            FSRS Memory Deck Backup (Local JSON)
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleExportFsrs}
              className="px-3 py-2.5 min-h-[44px] inline-flex items-center justify-center gap-1.5 font-mono text-xs border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-brass)] rounded-[4px]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export JSON</span>
            </button>
            <label className="px-3 py-2.5 min-h-[44px] inline-flex items-center justify-center gap-1.5 font-mono text-xs border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-brass)] rounded-[4px] cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Restore JSON</span>
              <input type="file" accept="application/json" onChange={handleImportFsrs} className="sr-only" />
            </label>
          </div>
          {backupMessage && (
            <p className="font-mono text-[11px] text-[#236B4E]">{backupMessage}</p>
          )}
        </section>
      </div>
    </Drawer>
  );
}
