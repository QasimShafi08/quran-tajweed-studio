import React from 'react';
import Link from 'next/link';
import { ArrowLeft, BookOpen, Database, Mic, Moon, Scale } from 'lucide-react';
import { SupportItqanTrigger } from '../../components/about/SupportItqanModal';

export default function LegalPage() {
  return (
    <div dir="ltr" className="max-w-4xl mx-auto px-4 sm:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[var(--ink-primary)]">
            Legal, Privacy &amp; Adab al-Quran
          </h1>
          <p className="text-xs text-[var(--ink-secondary)] mt-1">
            Methodology, microphone audio policy, open-data attributions, and terms of use.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <SupportItqanTrigger />
          <Link
            href="/about"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs text-[var(--ink-primary)] hover:border-[#236B4E]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to About</span>
          </Link>
        </div>
      </div>

      {/* 1. Sharia & Adab al-Quran Methodology */}
      <section className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[8px] p-6 space-y-2.5">
        <div className="flex items-center gap-2 text-[#236B4E]">
          <BookOpen className="w-4 h-4 shrink-0" />
          <h2 className="text-base font-semibold text-[var(--ink-primary)]">
            1. Sharia &amp; Adab al-Quran Methodology
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed">
          Itqan presents the Noble Quran in the <strong>Hafs &apos;an &apos;Asim</strong> transmission
          using Uthmani script, paired with vetted English translations (including{' '}
          <strong>Sahih International</strong>) and concise Tafsir summaries. Optional audio alert
          cues use pure single-frequency sine tones without musical instruments.
        </p>
        <p className="text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed">
          All AI Tajweed, Maqam pitch, and speech-alignment feedback is strictly an assistive
          self-study aid that complements—and never replaces—direct{' '}
          <strong>Talaqqi / Ijazah</strong> study with a qualified Quran teacher.
        </p>
      </section>

      {/* 2. Privacy & Microphone Audio Policy */}
      <section className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[8px] p-6 space-y-2.5">
        <div className="flex items-center gap-2 text-[#236B4E]">
          <Mic className="w-4 h-4 shrink-0" />
          <h2 className="text-base font-semibold text-[var(--ink-primary)]">
            2. Privacy &amp; Microphone Audio Policy
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed">
          Microphone audio is used solely for real-time recitation alignment, Maqam pitch feedback,
          local self-playback, and optional transient server verification. Audio is{' '}
          <strong>never sold, never used for advertising, and never permanently retained</strong>{' '}
          on our servers.
        </p>
        <p className="text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed">
          Your recitation progress, Khatmah plan, Tarawih log, bookmarks, and study notes are
          stored locally on your device and can be cleared at any time from your browser or device
          settings.
        </p>
      </section>

      {/* 3. Live Khutbah & Masjid Etiquette Notice */}
      <section className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[8px] p-6 space-y-2.5">
        <div className="flex items-center gap-2 text-[#B57C24]">
          <Moon className="w-4 h-4 shrink-0" />
          <h2 className="text-base font-semibold text-[var(--ink-primary)]">
            3. Live Khutbah &amp; Masjid Etiquette Notice
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed">
          When using Live Khutbah or Tarawih Mode in the masjid, please silence all device chimes,
          notifications, and haptics so you do not disturb fellow worshippers during Jumu&apos;ah or
          Qiyam, and only transcribe public sermons where permitted by the masjid.
        </p>
      </section>

      {/* 4. Open-Data & Qari Attributions */}
      <section className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[8px] p-6 space-y-2.5">
        <div className="flex items-center gap-2 text-[#236B4E]">
          <Database className="w-4 h-4 shrink-0" />
          <h2 className="text-base font-semibold text-[var(--ink-primary)]">
            4. Open-Data &amp; Qari Attributions
          </h2>
        </div>
        <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-[var(--ink-secondary)]">
          <li>
            <strong>Quran.com API v4 &amp; King Fahd Glorious Quran Printing Complex:</strong>{' '}
            604-page Madani Mushaf line layout, Uthmani text, Sahih International translation, and
            Tafsir.
          </li>
          <li>
            <strong>EveryAyah.com &amp; AlQuran Cloud:</strong> Qari recitation audio streams and
            Tajweed-encoded Quran text.
          </li>
          <li>
            <strong>@tilawa/core &amp; ONNX Runtime:</strong> On-device Quran recitation alignment
            and neural Tajweed acoustic inference.
          </li>
        </ul>
      </section>

      {/* 5. Terms of Use & Limitation of Liability */}
      <section className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[8px] p-6 space-y-2.5">
        <div className="flex items-center gap-2 text-[var(--ink-primary)]">
          <Scale className="w-4 h-4 shrink-0 text-[#B57C24]" />
          <h2 className="text-base font-semibold text-[var(--ink-primary)]">
            5. Terms of Use &amp; Limitation of Liability
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed">
          Itqan is provided on an &ldquo;as-is&rdquo; basis for personal worship, memorization, and
          educational self-study. To the fullest extent permitted by law, the maintainers disclaim
          implied warranties and are not liable for indirect or incidental damages arising from use
          of the application.
        </p>
      </section>
    </div>
  );
}
