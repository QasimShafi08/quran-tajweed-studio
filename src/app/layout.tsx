import React, { Suspense } from 'react';
import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import localFont from 'next/font/local';
import './globals.css';
import { Providers } from './providers';
import { AppShell } from '@/components/layout/AppShell';
import { Toaster } from 'react-hot-toast';
import { SampleClipRunner } from '@/components/quranlab/SampleClipRunner';
import { APP_DESCRIPTION, APP_NAME, APP_TAGLINE } from '@/config/brand';

const cormorant = localFont({
  src: '../../public/fonts/cormorant-latin-variable.woff2',
  weight: '400 700',
  variable: '--font-serif',
  display: 'swap',
});

const inter = localFont({
  src: '../../public/fonts/inter-latin-variable.woff2',
  weight: '400 700',
  variable: '--font-ui',
  display: 'swap',
});

const ibmPlexMono = localFont({
  src: [
    { path: '../../public/fonts/ibm-plex-mono-latin-400.woff2', weight: '400', style: 'normal' },
    { path: '../../public/fonts/ibm-plex-mono-latin-500.woff2', weight: '500', style: 'normal' },
    { path: '../../public/fonts/ibm-plex-mono-latin-600.woff2', weight: '600', style: 'normal' },
  ],
  variable: '--font-mono',
  display: 'swap',
});

const notoNaskh = localFont({
  src: '../../public/fonts/noto-naskh-arabic-variable.woff2',
  weight: '400 700',
  variable: '--font-naskh',
  display: 'swap',
});

const amiri = localFont({
  src: [
    { path: '../../public/fonts/amiri-arabic-400.woff2', weight: '400', style: 'normal' },
    { path: '../../public/fonts/amiri-latin-400.woff2', weight: '400', style: 'normal' },
    { path: '../../public/fonts/amiri-arabic-700.woff2', weight: '700', style: 'normal' },
    { path: '../../public/fonts/amiri-latin-700.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-amiri',
  display: 'swap',
});

const scheherazade = localFont({
  src: [
    { path: '../../public/fonts/scheherazade-new-arabic-400.woff2', weight: '400', style: 'normal' },
    { path: '../../public/fonts/scheherazade-new-arabic-600.woff2', weight: '600', style: 'normal' },
    { path: '../../public/fonts/scheherazade-new-arabic-700.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-scheherazade',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: `${APP_NAME} — ${APP_TAGLINE}`,
    template: `%s | ${APP_NAME}`,
  },
  applicationName: APP_NAME,
  description: APP_DESCRIPTION,
  manifest: '/manifest.json',
  icons: {
    icon: '/icons/icon-192x192.svg',
    apple: '/icons/icon-192x192.svg',
  },
  keywords: ['Itqan', 'Quran', 'Tajweed', 'Mushaf', 'Makharij', 'Hifz', 'Arabic', 'Maqam', 'FSRS'],
  authors: [{ name: APP_NAME }],
  openGraph: {
    title: `${APP_NAME} — ${APP_TAGLINE}`,
    description: APP_DESCRIPTION,
    siteName: APP_NAME,
    type: 'website',
  },
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: APP_NAME },
  other: {
    'mobile-web-app-capable': 'yes',
  },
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
  const umamiScriptUrl = process.env.NEXT_PUBLIC_UMAMI_SCRIPT_URL?.trim();
  const umamiWebsiteId = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID?.trim();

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
        {umamiScriptUrl && umamiWebsiteId ? (
          <Script
            src={umamiScriptUrl}
            data-website-id={umamiWebsiteId}
            strategy="afterInteractive"
          />
        ) : null}
      </body>
    </html>
  );
}
