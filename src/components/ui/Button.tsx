'use client';
import React from 'react';
import { cn } from '@/lib/utils';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'gold' | 'emerald' | 'outline' | 'danger';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const variantClasses: Record<string, string> = {
  primary: 'bg-[#24231F] text-[#FAF8F2] dark:bg-[#EDE8DC] dark:text-[#161513] border border-transparent hover:opacity-90',
  secondary: 'bg-[var(--bg-subtle)] text-[var(--ink-primary)] border border-[var(--border-hairline)] hover:border-[var(--accent-brass)]',
  ghost: 'bg-transparent text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] border border-transparent',
  gold: 'bg-[#B57C24] text-[#FAF8F2] border border-transparent hover:opacity-90',
  emerald: 'bg-[#236B4E] text-[#FAF8F2] border border-transparent hover:opacity-90',
  outline: 'bg-[var(--bg-elevated)] text-[var(--ink-primary)] border border-[var(--border-hairline)] hover:border-[var(--accent-brass)]',
  danger: 'bg-[#A8382B] text-[#FAF8F2] border border-transparent hover:opacity-90',
};

const sizeClasses: Record<string, string> = {
  xs: 'min-h-[32px] px-2.5 text-xs rounded-[4px] gap-1',
  sm: 'min-h-[38px] px-3 text-xs rounded-[4px] gap-1.5',
  md: 'min-h-[44px] px-4 text-sm rounded-[4px] gap-2',
  lg: 'min-h-[48px] px-6 text-sm rounded-[6px] gap-2',
};

export function Button({
  variant = 'primary',
  size = 'md',
  isLoading,
  leftIcon,
  rightIcon,
  className,
  children,
  disabled,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center font-medium transition-colors duration-150 disabled:opacity-45 disabled:pointer-events-none touch-manipulation',
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
      ) : (
        leftIcon
      )}
      {children}
      {!isLoading && rightIcon}
    </button>
  );
}
