'use client';

import React from 'react';

export type TajweedStudioRoute = '/' | '/tajweed-test' | '/training-ground' | '/baseline' | '/tajweed-atlas' | '/learn';

export interface TajweedStudioEmbedProps {
  baseUrl?: string;
  initialRoute?: TajweedStudioRoute | string;
  surah?: number;
  ayah?: number;
  className?: string;
  title?: string;
}

/**
 * Lightweight embed wrapper for rendering Tajweed Studio inside an external web portal,
 * desktop wrapper, or Expo/Capacitor shell. Requires host CSP / frame headers to permit framing.
 */
export function TajweedStudioEmbed({
  baseUrl = 'https://tajweed.shafi.org',
  initialRoute = '/tajweed-test',
  surah,
  ayah,
  className = 'w-full h-full min-h-[720px] border border-[#DCD6C8]',
  title = 'Tajweed Studio',
}: TajweedStudioEmbedProps) {
  const normalizedBase = baseUrl.replace(/\/+$/, '');
  const route =
    surah !== undefined
      ? `/surah/${surah}?ayah=${ayah ?? 1}&studio=1`
      : initialRoute.startsWith('/')
        ? initialRoute
        : `/${initialRoute}`;

  return (
    <iframe
      src={`${normalizedBase}${route}`}
      title={title}
      allow="microphone; autoplay; clipboard-read; clipboard-write"
      className={className}
    />
  );
}
