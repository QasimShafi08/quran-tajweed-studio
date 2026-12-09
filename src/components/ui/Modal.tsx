'use client';
import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './Button';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  className?: string;
  hideClose?: boolean;
}

const sizeClasses: Record<string, string> = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-2xl',
  full: 'max-w-5xl',
};

export function Modal({ isOpen, onClose, title, children, size = 'md', className, hideClose }: ModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handler);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handler);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div dir="ltr" className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-[#161513]/65" onClick={onClose} aria-hidden="true" />
      <div
        className={cn(
          'relative w-full bg-[var(--bg-elevated)] text-[var(--ink-primary)] border border-[var(--border-hairline)] rounded-[6px] overflow-hidden max-h-[90dvh] flex flex-col',
          sizeClasses[size],
          className
        )}
      >
        {(title || !hideClose) && (
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
            {title && <h2 className="font-serif text-lg font-semibold text-[var(--ink-primary)]">{title}</h2>}
            {!hideClose && (
              <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close modal" className="ml-auto -mr-1">
                <X className="w-4 h-4" />
              </Button>
            )}
          </div>
        )}
        <div className="overflow-y-auto flex-1 min-h-0">{children}</div>
      </div>
    </div>
  );
}

interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  children: React.ReactNode;
  position?: 'left' | 'right';
  width?: string;
}

export function Drawer({ isOpen, onClose, title, children, position = 'right', width = 'max-w-md' }: DrawerProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [isOpen, onClose]);

  return (
    <div dir="ltr" className={cn('fixed inset-0 z-50', !isOpen && 'pointer-events-none')}>
      <div
        className={cn(
          'absolute inset-0 bg-[#161513]/60 transition-opacity duration-200',
          isOpen ? 'opacity-100' : 'opacity-0'
        )}
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          'absolute top-0 bottom-0 w-full bg-[var(--bg-elevated)] text-[var(--ink-primary)] border-[var(--border-hairline)] flex flex-col transition-transform duration-200 ease-in-out pb-[env(safe-area-inset-bottom)]',
          position === 'right' ? 'border-l right-0' : 'border-r left-0',
          width,
          isOpen ? 'translate-x-0' : position === 'right' ? 'translate-x-full' : '-translate-x-full'
        )}
      >
        {title && (
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
            <div className="font-serif text-lg font-semibold text-[var(--ink-primary)]">{title}</div>
            <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close drawer">
              <X className="w-4 h-4" />
            </Button>
          </div>
        )}
        <div className="flex-1 min-h-0 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
