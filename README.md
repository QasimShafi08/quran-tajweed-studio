# Itqan (إِتْقَان) — Real-Time Quran Recitation, Hifz & Comprehension Studio

An offline-capable, local-first and self-hostable Quranic recitation, *Hifz* memorization, *Tajweed* diagnostics, and Quranic Arabic comprehension studio built with Next.js 14, TypeScript, `@tilawa/core`, `onnxruntime-web`, `TajweedFormer V4`, and a FastAPI compute backend.

**Live Deployment:** https://quran-app-eight.vercel.app

---

## Everyday-First Experience & Developer X-Ray

- **Plain-Language Everyday Interface:** Recitation, Mushaf, and study views use clear, everyday language without unexplained technical jargon or acronyms.
- **Developer X-Ray & Technical Glossary:** Switching into **Developer X-Ray** (`DevTelemetryDrawer`) reveals live pipeline stage health, hardware capabilities, and a built-in **X-Ray Technical Glossary** defining terms such as *Sample Rate (Hz)*, *Voice Activity Detection (VAD)*, *Fundamental Frequency (F0 / Pitch Tracking)*, *Phoneme / CTC Scoring*, *Round-Trip Time (RTT)*, *Cache Hit / Miss*, and *Fallback Mode*.
- **Accessibility, Privacy & Support (`/about`, `/legal`):** Senior Comfort accessibility controls, a dedicated `/legal` page (Sharia & *Adab al-Quran* methodology, microphone audio policy, data attributions, and terms), and an App Store–compliant **Support Itqan** modal (`SupportItqanModal.tsx`) with configurable `NEXT_PUBLIC_DONATE_URL` or share/GitHub fallbacks.

---

## Core Study & Recitation Modes

- **604-Page Madani Mushaf & Study Sheet (`/surah/[id]`):**
  - Archival *"Raw Cotton Paper & Sumi Ink"*, *Sepia*, and *"Lampblack & Warm Vellum"* themes with live word-by-word highlighting, ayah auto-scroll, *Waqf* & *Ibtida* guidance, **Khatmah Progress Tracker**, and **Range Player** with pause-between-ayahs shadowing.
  - **Ayah Study Sheet** displaying Sahih International translation, concise **Al-Mukhtasar Tafsir**, and per-word morphology/root inspection.
- **Real-Time Recitation, Maqam & Tajweed Coaching:**
  - Single shared `MediaStream` architecture (`micStreamManager.ts`) with off-thread `AudioWorkerClient` DSP/VAD processing and automatic main-thread fallback.
  - Modular `VoiceRecorder` studio (`VoiceCoachingGauges`, `VoiceTakeSummaryPanel`, `VoiceFloatingMicDock`), 20 ms `TajweedFormer V4` acoustic telemetry, voiced/unvoiced ZCR-gated `pitchEngine` with relative cent interval tracking for *Maqam* analysis, and confidence-gated separation between word/ayah alignment and rule-specific Tajweed cues (*Ghunnah*, *Madd*, *Qalqalah*, *Tafkheem*) plus non-PII weak-spot tracking (`unifiedRecitationEvaluator.ts`).
- **Tarawih & Live Khutbah Modes:**
  - **Tarawih Mode** (`tarawihTracker.ts`, `TarawihModeView.tsx`): Hands-free 30-night Ramadan tracker (8/20 Raka'at) and live Imam auto-following across Surahs without mistake alerts.
  - **Live Khutbah Mode** (`khutbahLiveEngine.ts`): Rolling voiced audio slices over the shared `MediaStream` sent to `/v1/khutbah/transcribe-chunk` with automatic Quran verse detection (`quranIndex.ts`).
- **Hifz, Spot-Test & Mutashabihat Drills (`/learn`, `/hifz`):**
  - Blind recall modes (*First-Word Anchor*, *First-Letter Cue*, *Pure Blind*), Qari reference playback (`0.75x / 1.0x / 1.25x` with `1x / 3x` loop), self-recitation replay with 2-second mistake clips, Spot-Test prompts, and *Mutashabihat* similar-verse diff highlighting.
- **Quranic Comprehension Studio & Learn Arabic (`/arabic`, `/learn`):**
  - Unified pathway bar (`LearnArabicModeBar`) connecting **High-Yield Vocab & Roots**, **Grammar & Pattern Foundations**, **Comprehension & Recall** (word-by-word glosses, triliteral roots, recall toggles), and **FSRS Review Queue**—backed by unified `fsrsEngine.ts` + `arabicComprehensionStore.ts` persistence with legacy migration.

---

## Engine Verification & Offline / No-Wi-Fi Usability

- **Browser + Server Engine Verification (`/engines`):**
  - Checks both **Browser** engines (`/ort/` WASM runtime, `AudioContext`, `CacheStorage`, `@tilawa/core`, `TajweedFormer V4`, Qari audio controller) and the **Server** backend (`/v1/health` with round-trip latency).
  - If either side is unavailable or times out, a clear status notice explains which engine is unavailable and notes that accuracy, features, or speed may differ—while allowing uninterrupted use of whichever engines remain active.
- **Offline / No-Wi-Fi Operation:**
  - Registers the PWA service worker (`registerServiceWorker.ts`) in `AppShell`, keeps saved Mushaf pages, Arabic vocabulary, FSRS/comprehension progress, and browser-side audio/study features working without Wi-Fi, shows a clear offline notice, and automatically re-checks server health and refreshes metrics when connectivity returns.

---

## Full-Stack Architecture & Deployment

- **Frontend (`src/`):** Next.js 14 (App Router), TypeScript, Zustand, Tailwind CSS, Capacitor iOS support, top-level `error.tsx` / `global-error.tsx` boundaries, and optional cookie-free Umami + non-PII `usageMetrics.ts` telemetry.
- **FastAPI Backend (`server/app/main.py`):**
  - Parallel audio/Tajweed/ASR endpoints (`/v1/analyze`, `/v1/reverify-take`, `/v1/khutbah/transcribe-chunk`, `/v1/stream-asr`, `/v1/tajweed-oracle/{surah}/{ayah}`, `/v1/segment-waqf`, `/v1/align-qari`) with lazy `WhisperModel` loading, idle model unloading, per-IP sliding-window rate limiting, audio payload size guards, and optional HMAC-protected `/v1/fsrs-sync`.
  - Bounded TTL/LRU + optional disk caching (`content_cache.py`) for Quran.com v4 Mushaf page layouts (`/v1/mushaf/page/{page}`) and Al-Mukhtasar Tafsir (`/v1/tafsir/mukhtasar/{surah}/{ayah}`), plus Qari/model caching proxies.
  - Non-PII aggregate telemetry (`POST /v1/telemetry/events`, `telemetry_store.py`) and operational metrics (`/metrics/summary`, `/v1/metrics/summary`, `/v1/health`).
- **CI/CD & Container Publishing (`.github/workflows/`):**
  - `ci.yml` runs `npm run type-check`, `npm test`, and `npm run build` on pushes/PRs to `main`.
  - `docker-publish.yml` builds and pushes multi-arch (`linux/amd64` and `linux/arm64`) `quran-tajweed-studio-web` and `quran-tajweed-studio-api` images to GHCR (`ghcr.io`) after CI passes.

---

## Local Verification & Readiness Commands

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

# Full readiness check (optional --server URL)
./scripts/check-itqan-status.sh
./scripts/check-itqan-status.sh --server https://your-api-host.example.com
```

---

## Documentation & License

- **[ARCHITECTURE.md](./ARCHITECTURE.md)** — Detailed v2 unified audio, Tilawa + TajweedFormer V4 consensus, post-take Harakah analyzer, and cross-reference planner architecture.
- **[SELF_HOSTING.md](./SELF_HOSTING.md)** — Self-hosted Docker Compose + HTTPS deployment guide.
- **[CHANGELOG.md](./CHANGELOG.md)** — Release notes and architectural milestones.
- **[LICENSE](./LICENSE)** — MIT © Qasim Shafi
