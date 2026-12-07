# Itqan (إِتْقَان) — Real-Time Quran Reading, Recitation & Arabic Mastery

An offline-capable, local-first and self-hostable Quranic reading, recitation, *Hifz* memorization, *Tajweed* diagnostics, and Quranic Arabic comprehension studio built with Next.js 14, TypeScript, `@tilawa/core`, `onnxruntime-web`, `TajweedFormer V4`, and a FastAPI compute backend.

**Live Deployment:** https://quran-app-eight.vercel.app

---

## 1. Core Reading, Recitation & Verse Study

- **604-Page Madani Mushaf (`/surah/[id]`):**
  - Archival *"Raw Cotton Paper & Sumi Ink"*, *Sepia*, and *"Lampblack & Warm Vellum"* themes, Juz scrubber, bookmarks, live word-by-word recitation highlighting, ayah auto-scroll, *Waqf* & *Ibtida* guidance, and shareable verse cards.
  - **Ayah Study Sheet:** Sahih International translation, concise **Al-Mukhtasar Tafsir**, and per-word morphology/root lookup.
  - **Khatmah Tracker & Range Player:** Daily Khatmah reading progress tracker alongside range playback with pause-between-ayahs shadowing.
- **Real-Time Recitation, Tajweed & Maqam Feedback:**
  - Single shared `MediaStream` architecture (`micStreamManager.ts`) with everyday plain-language feedback on normal screens and a rich **Developer X-Ray Technical Glossary** (`DevTelemetryDrawer`) for technical inspection.
  - Modular `VoiceRecorder` studio (`VoiceCoachingGauges`, `VoiceTakeSummaryPanel`, `VoiceFloatingMicDock`), 20 ms `TajweedFormer V4` acoustic telemetry, ZCR-gated `pitchEngine` with relative cent interval tracking for *Maqam* analysis, and confidence-gated separation between word/ayah alignment and rule-specific Tajweed cues plus non-PII weak-spot tracking (`unifiedRecitationEvaluator.ts`).
- **Hifz, Spot-Test & Mutashabihat Drills (`/learn`, `/hifz`):**
  - Blind recall modes (*First-Word Anchor*, *First-Letter Cue*, *Pure Blind*), Qari reference playback (`0.75x / 1.0x / 1.25x` with `1x / 3x` loop), self-recitation replay with 2-second mistake clips, Spot-Test prompts, and *Mutashabihat* similar-verse diff highlighting.

---

## 2. Arabic Learning & Comprehension Studio

- **Unified Learn Arabic Pathways (`/arabic`, `/learn`):**
  - Connected via `LearnArabicModeBar` across **High-Yield Vocab & Roots**, **Grammar & Pattern Foundations**, **Comprehension & Recall**, and **FSRS Review Queue**.
- **Word-by-Word Glosses, Triliteral Roots & Recall Toggles:**
  - Interactive study cards and verse breakdowns with `showWordGloss`, `showRootFamilies`, `showPartOfSpeech`, and `hideTranslationForRecall` scaffolding toggles (`QuranicComprehensionView.tsx`).
- **High-Yield Vocabulary & Unified FSRS Mastery:**
  - 320 high-frequency Quranic words and roots (`HighYieldVocabStudio`, `QuranicArabicStudio`) backed by unified `fsrsEngine.ts` + `arabicComprehensionStore.ts` persistence with automatic legacy `localStorage` migration.

---

## 3. Real-World & Accessibility Modes

- **Tarawih Mode (`tarawihTracker.ts`, `TarawihModeView.tsx`):** Hands-free 30-night Ramadan tracker (8/20 Raka'at) with live Imam auto-following across Surahs and zero mistake alerts.
- **Live Khutbah Mode (`khutbahLiveEngine.ts`):** Rolling voiced audio slices over the shared `MediaStream` sent to `/v1/khutbah/transcribe-chunk` for real-time Arabic transcription/translation and automatic Quran verse detection (`quranIndex.ts`).
- **Senior Comfort Mode:** Dedicated high-legibility accessibility controls for comfortable reading and navigation.

---

## 4. Reliability, Offline & Engine Architecture

- **Offline / No-Wi-Fi Support:**
  - PWA service worker registration (`registerServiceWorker.ts`) in `AppShell` keeps saved Mushaf pages, Arabic vocabulary, FSRS/comprehension progress, and browser-side audio/study features working offline, shows a clear offline notice, and automatically re-checks backend connectivity when `'online'` returns.
- **Browser + Server Engine Verification (`/engines`):**
  - Verifies both **Browser** engines (`/ort/` WASM, `AudioContext`, `CacheStorage`, `@tilawa/core`, `TajweedFormer V4`, Qari singleton playback) and **Server** `/v1/health` with round-trip timing.
  - Displays clear partial/fallback notices explaining which side is unavailable and noting that accuracy, features, or speed may differ while allowing continued use.
- **Off-Thread Audio & Frontend Hardening:**
  - `AudioWorkerClient` offloads VAD/DSP frames in `SimpleReciteView` with automatic main-thread fallback and clean worker/timer disposal on stop and unmount.
  - SSR-safe `localStorage` hydration (`MushafPage`, `KhatmahProgressBar`) and top-level Next.js error boundaries (`src/app/error.tsx`, `src/app/global-error.tsx`).
- **FastAPI Backend Guardrails (`server/app/main.py`):**
  - Lazy `WhisperModel` loading with idle unloading, per-IP sliding-window rate limiting, audio payload size limits, optional HMAC-protected `/v1/fsrs-sync`, and bounded TTL/LRU + disk caching (`content_cache.py`) for Quran.com v4 Mushaf layouts (`/v1/mushaf/page/{page}`) and Al-Mukhtasar Tafsir (`/v1/tafsir/mukhtasar/{surah}/{ayah}`).

---

## 5. Privacy, Ethics, Support & Self-Hosting

- **Privacy & Non-PII Telemetry:**
  - Optional cookie-free Umami page views and sanitized non-PII event aggregation (`usageMetrics.ts`, `POST /v1/telemetry/events`, `telemetry_store.py`) surfaced in `/metrics/summary` and `/v1/metrics/summary` without storing user IDs, audio, or raw text.
- **Legal Disclosures & Support (`/legal`, `/about`):**
  - Dedicated `/legal` page covering Sharia & *Adab al-Quran* methodology, microphone audio policy, data attributions, and terms, plus an App Store–compliant **Support Itqan** modal (`SupportItqanModal.tsx`) using optional `NEXT_PUBLIC_DONATE_URL` or share/GitHub fallbacks.
- **Stack, CI/CD & Multi-Arch Deployment:**
  - Next.js 14 (App Router), TypeScript, Capacitor iOS support, FastAPI (`server/`), Docker, `.github/workflows/ci.yml` (`type-check`, `test`, `build`), and `.github/workflows/docker-publish.yml` (multi-arch `linux/amd64` + `linux/arm64` GHCR publishing).

### Local Verification & Readiness Commands

```bash
# Frontend
npm install
npm run dev
npm run type-check
npm test
npm run build

# Backend (server/)
python3 -m py_compile server/app/main.py server/app/content_cache.py server/app/telemetry_store.py
python3 -m unittest discover -s server/tests -v

# Readiness check (optional --server URL)
./scripts/check-itqan-status.sh
./scripts/check-itqan-status.sh --server https://your-api-host.example.com
```

---

## Documentation & License

- **[ARCHITECTURE.md](./ARCHITECTURE.md)** — Detailed v2 unified audio, Tilawa + TajweedFormer V4 consensus, post-take Harakah analyzer, and cross-reference planner architecture.
- **[SELF_HOSTING.md](./SELF_HOSTING.md)** — Self-hosted Docker Compose + HTTPS deployment guide.
- **[CHANGELOG.md](./CHANGELOG.md)** — Release notes and architectural milestones.
- **[LICENSE](./LICENSE)** — MIT © Qasim Shafi
