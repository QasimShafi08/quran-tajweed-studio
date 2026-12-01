import type { Metadata, Viewport } from 'next';
import { Newsreader, Plus_Jakarta_Sans, IBM_Plex_Mono, Amiri, Scheherazade_New } from 'next/font/google';
import './globals.css';
import { Providers } from './providers';
import { Navbar } from '@/components/layout/Navbar';
import { Toaster } from 'react-hot-toast';
import { SampleClipRunner } from '@/components/quranlab/SampleClipRunner';

const newsreader = Newsreader({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
});

const plusJakarta = Plus_Jakarta_Sans({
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
  title: { default: 'Tajweed Studio — Archival Mushaf & Acoustic Instrument', template: '%s | Tajweed Studio' },
  description: 'Archival Mushaf reading and on-device 20ms Tajweed recitation instrument powered by TajweedFormer V4.',
  manifest: '/manifest.json',
  keywords: ['Quran', 'Tajweed', 'Mushaf', 'Makharij', 'Hifz', 'Arabic'],
  authors: [{ name: 'Tajweed Studio' }],
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'Tajweed Studio' },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#121110' },
    { media: '(prefers-color-scheme: light)', color: '#F6F3EC' },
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
      className={`${newsreader.variable} ${plusJakarta.variable} ${ibmPlexMono.variable} ${amiri.variable} ${scheherazade.variable}`}
    >
      <body className="font-sans antialiased bg-[#F6F3EC] dark:bg-[#121110] text-[#181715] dark:text-[#EDE8DE] min-h-screen">
        <Providers>
          <Navbar />
          <main className="pb-20 md:pb-12">{children}</main>
          <Toaster
            position="top-center"
            toastOptions={{
              className: 'bg-[#EFECE3] dark:bg-[#1A1816] text-[#181715] dark:text-[#EDE8DE] border border-[#DCD6C8] dark:border-[#2B2824]',
              style: { borderRadius: '2px', fontSize: '13px', boxShadow: 'none' },
            }}
          />
          {process.env.NODE_ENV === 'development' && <SampleClipRunner />}
        </Providers>
      </body>
    </html>
  );
}
