import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  HeartHandshake,
  Mic,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { APP_ARABIC_NAME, APP_NAME } from '../../config/brand';
import { SupportItqanTrigger } from '../../components/about/SupportItqanModal';
import { AboutFeedbackTrigger } from '../../components/about/AboutFeedbackTrigger';

const MISSION_PILLARS = [
  {
    title: 'Mastery Meets Simplicity',
    description:
      'Built for every stage of the journey, with a calm Simple Mode for daily practice and a deep Studio Mode for advanced Tajweed and Hifz work.',
    icon: Sparkles,
  },
  {
    title: 'Supporting—Never Replacing—Real Teachers',
    description:
      'Bridges the gap between classes with instant, patient pronunciation and Tajweed feedback inspired by the tradition of Talaqqi.',
    icon: Users,
  },
  {
    title: 'Privacy & Respect for Your Recitation',
    description:
      'Real-time audio analysis with zero ads, zero data selling, and no accounts required to start reciting.',
    icon: ShieldCheck,
  },
  {
    title: 'Open & Built for Benefit (Sadaqah Jariyah)',
    description:
      'Non-profit, community-driven technology dedicated to helping people recite the Quran with clarity and confidence.',
    icon: HeartHandshake,
  },
] as const;

const HOW_IT_WORKS_STEPS = [
  {
    step: '1',
    title: 'Choose a Passage',
    detail: 'Pick any Surah and Ayah range—or enable Hide Words to test your memorization.',
    icon: BookOpen,
  },
  {
    step: '2',
    title: 'Recite Aloud',
    detail: 'Tap Start Reciting and read at your natural pace while words track live.',
    icon: Mic,
  },
  {
    step: '3',
    title: 'Receive Real-Time Tajweed Guidance',
    detail: 'Get clear, plain-English tips and listen to a Qari whenever you want to refine a rule.',
    icon: Sparkles,
  },
] as const;

export default function AboutPage() {
  return (
    <div dir="ltr" className="max-w-4xl mx-auto px-4 sm:px-8 py-10 space-y-12">
      {/* Hero Section */}
      <section className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[8px] p-6 sm:p-10 space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--ink-primary)]">
            {APP_NAME}
          </span>
          <span className="font-arabic text-xl sm:text-2xl px-2.5 py-0.5 rounded-[6px] bg-[var(--accent-brass)]/10 text-[var(--accent-brass)]">
            {APP_ARABIC_NAME}
          </span>
        </div>

        <h1 className="font-serif text-xl sm:text-2xl font-medium text-[var(--ink-primary)] leading-snug">
          Excellence, precision, and heartfelt mastery in reciting the Book of Allah.
        </h1>

        <p className="text-sm sm:text-base text-[var(--ink-secondary)] leading-relaxed max-w-2xl">
          In Arabic, <strong>Itqan (إِتْقَان)</strong> means perfecting one’s craft with care,
          sincerity, and consistency—rooted in the Prophetic encouragement to do every worthy deed
          with excellence, and the Quranic call to recite with measured <em>Tarteel</em>.
        </p>

        <div className="pt-1">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#236B4E] text-[#FAF8F2] text-sm font-medium hover:opacity-95 transition-opacity"
          >
            <span>Start Reciting</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* What We Stand For */}
      <section className="space-y-4">
        <h2 className="font-serif text-xl font-semibold text-[var(--ink-primary)]">
          What We Stand For
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {MISSION_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[8px] p-5 space-y-2"
              >
                <div className="flex items-center gap-2 text-[#236B4E]">
                  <Icon className="w-4 h-4 shrink-0" />
                  <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                    {pillar.title}
                  </h3>
                </div>
                <p className="text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed">
                  {pillar.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section className="space-y-4">
        <h2 className="font-serif text-xl font-semibold text-[var(--ink-primary)]">
          How It Works
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {HOW_IT_WORKS_STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-[8px] p-5 space-y-2"
              >
                <div className="flex items-center justify-between text-xs font-mono text-[var(--accent-brass)]">
                  <span>STEP {item.step}</span>
                  <Icon className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-semibold text-[var(--ink-primary)]">{item.title}</h3>
                <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">{item.detail}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Methodology & Adab al-Quran */}
      <section className="border border-[#236B4E]/30 bg-[#236B4E]/5 rounded-[8px] p-6 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-lg font-semibold text-[var(--ink-primary)]">
            Methodology &amp; Adab al-Quran
          </h2>
          <Link
            href="/legal"
            className="text-xs font-medium text-[#236B4E] hover:underline inline-flex items-center gap-1"
          >
            <span>Privacy, Terms &amp; Attributions</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <p className="text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed">
          Mushaf text follows the <strong>Hafs &apos;an &apos;Asim</strong> Uthmani script with
          vetted translations (Sahih International). Microphone audio is used strictly for
          self-study alignment and never sold or permanently stored—built to support, never
          replace, direct <em>Talaqqi</em> with a qualified teacher.
        </p>
      </section>

      {/* Feedback & Footer */}
      <section className="border-t border-[var(--border-hairline)] pt-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[var(--ink-secondary)]">
        <div className="flex flex-wrap items-center gap-3">
          <p>Have an idea or spotted an issue? Share feedback directly with the developer.</p>
          <Link href="/legal" className="text-[#236B4E] hover:underline">
            Privacy, Terms &amp; Attributions
          </Link>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SupportItqanTrigger />
          <AboutFeedbackTrigger />
        </div>
      </section>
    </div>
  );
}
