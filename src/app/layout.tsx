import React, { Suspense } from 'react';
import type { Metadata, Viewport } from 'next';
import {
  Cormorant_Garamond,
  Inter,
  IBM_Plex_Mono,
  Noto_Naskh_Arabic,
  Amiri,
  Scheherazade_New,
} from 'next/font/google';
import './globals.css';
import { Providers } from './providers';
import { AppShell } from '@/components/layout/AppShell';
import { Toaster } from 'react-hot-toast';
import { SampleClipRunner } from '@/components/quranlab/SampleClipRunner';

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-serif',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-ui',
  display: 'swap',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
  display: 'swap',
});

const notoNaskh = Noto_Naskh_Arabic({
  subsets: ['arabic'],
  weight: ['400', '600', '700'],
  variable: '--font-naskh',
  display: 'swap',
});

const amiri = Amiri({
  subsets: ['arabic', 'latin'],
  weight: ['400', '700'],
  variable: '--font-amiri',
  display: 'swap',
});

const scheherazade = Scheherazade_New({
  subsets: ['arabic'],
  weight: ['400', '600', '700'],
  variable: '--font-scheherazade',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'Tajweed & Quranic Arabic Institute — Local-First Learning Workstation',
    template: '%s | Tajweed & Arabic Institute',
  },
  description:
    'Editorial, local-first Quranic recitation and Arabic learning workstation powered by TajweedFormer V4 WASM, YIN pitch tracking, and FSRS spaced repetition.',
  manifest: '/manifest.json',
  keywords: ['Quran', 'Tajweed', 'Mushaf', 'Makharij', 'Hifz', 'Arabic', 'Maqam', 'FSRS'],
  authors: [{ name: 'Tajweed & Quranic Arabic Institute' }],
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'Tajweed Institute' },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#161513' },
    { media: '(prefers-color-scheme: light)', color: '#F4F0E6' },
  ],
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="ar"
      dir="rtl"
      suppressHydrationWarning
      className={`${cormorant.variable} ${inter.variable} ${ibmPlexMono.variable} ${notoNaskh.variable} ${amiri.variable} ${scheherazade.variable}`}
    >
      <body className="font-sans antialiased bg-[var(--bg-canvas)] text-[var(--ink-primary)] min-h-[100dvh] overflow-x-hidden pt-[env(safe-area-inset-top)]">
        <Providers>
          <Suspense fallback={<div className="min-h-[100dvh] bg-[var(--bg-canvas)]" />}>
            <AppShell>{children}</AppShell>
          </Suspense>
          <Toaster
            position="top-center"
            toastOptions={{
              className:
                'bg-[var(--bg-elevated)] text-[var(--ink-primary)] border border-[var(--border-hairline)]',
              style: { borderRadius: '4px', fontSize: '13px', boxShadow: 'none' },
            }}
          />
          {process.env.NODE_ENV === 'development' && <SampleClipRunner />}
        </Providers>
      </body>
    </html>
  );
}
