'use client';
import React from 'react';
import { cn } from '@/lib/utils';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'default' | 'gold' | 'emerald' | 'purple' | 'blue' | 'red' | 'orange' | 'outline';
  size?: 'sm' | 'md';
  className?: string;
}

const variantClasses: Record<string, string> = {
  default: 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] border border-[var(--border-hairline)]',
  gold: 'bg-[#B57C24]/10 text-[#B57C24] dark:text-[#C2A670] border border-[#B57C24]/40',
  emerald: 'bg-[#236B4E]/10 text-[#236B4E] dark:text-[#6EE7B7] border border-[#236B4E]/40',
  purple: 'bg-[#2B5B84]/10 text-[#2B5B84] dark:text-[#93C5FD] border border-[#2B5B84]/40',
  blue: 'bg-[#2B5B84]/10 text-[#2B5B84] dark:text-[#93C5FD] border border-[#2B5B84]/40',
  red: 'bg-[#A8382B]/10 text-[#A8382B] dark:text-[#FCA5A5] border border-[#A8382B]/40',
  orange: 'bg-[#B57C24]/10 text-[#B57C24] dark:text-[#C2A670] border border-[#B57C24]/40',
  outline: 'border border-[var(--border-hairline)] text-[var(--ink-secondary)] bg-transparent',
};

export function Badge({ children, variant = 'default', size = 'sm', className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center font-mono rounded-[4px] uppercase tracking-wider',
        size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs',
        variantClasses[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

interface TabsProps {
  tabs: Array<{ id: string; label: React.ReactNode; icon?: React.ReactNode }>;
  activeTab: string;
  onChange: (id: string) => void;
  className?: string;
  variant?: 'underline' | 'pill';
}

export function Tabs({ tabs, activeTab, onChange, className, variant = 'underline' }: TabsProps) {
  if (variant === 'pill') {
    return (
      <div
        className={cn(
          'inline-flex items-center border border-[var(--border-hairline)] bg-[var(--bg-subtle)] rounded-[4px] overflow-hidden',
          className
        )}
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={cn(
              'flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium transition-colors',
              activeTab === tab.id
                ? 'bg-[var(--ink-primary)] text-[var(--bg-elevated)]'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            )}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className={cn('flex items-center border-b border-[var(--border-hairline)]', className)}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          onClick={() => onChange(tab.id)}
          className={cn(
            'flex items-center gap-1.5 px-4 py-3 min-h-[44px] text-xs font-mono uppercase tracking-wider border-b-2 transition-colors -mb-px',
            activeTab === tab.id
              ? 'border-[var(--accent-brass)] text-[var(--ink-primary)] font-semibold'
              : 'border-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
          )}
        >
          {tab.icon}
          {tab.label}
        </button>
      ))}
    </div>
  );
}

interface ProgressBarProps {
  value: number; // 0-100
  variant?: 'emerald' | 'gold' | 'blue' | 'purple';
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  label?: string;
  className?: string;
}

const progressVariants: Record<string, string> = {
  emerald: 'bg-[#236B4E]',
  gold: 'bg-[#B57C24]',
  blue: 'bg-[#2B5B84]',
  purple: 'bg-[#A58A58]',
};

export function ProgressBar({ value, variant = 'emerald', size = 'md', showLabel, label, className }: ProgressBarProps) {
  const h = size === 'sm' ? 'h-1' : size === 'md' ? 'h-1.5' : 'h-2';
  return (
    <div className={cn('w-full', className)}>
      {(showLabel || label) && (
        <div className="flex justify-between font-mono text-[11px] tabular-nums text-[var(--ink-secondary)] mb-1">
          <span>{label}</span>
          {showLabel && <span>{Math.round(value)}%</span>}
        </div>
      )}
      <div className={cn('w-full bg-[var(--bg-subtle)] rounded-[2px] overflow-hidden', h)}>
        <div
          className={cn('h-full transition-all duration-300', progressVariants[variant])}
          style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
        />
      </div>
    </div>
  );
}

export function Spinner({ size = 'md', className }: { size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const s = size === 'sm' ? 'w-4 h-4' : size === 'md' ? 'w-6 h-6' : 'w-8 h-8';
  return (
    <svg className={cn('animate-spin text-[#236B4E]', s, className)} fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  );
}
