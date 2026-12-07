# Itqan (إِتْقَان) — Real-Time Quran Recitation, Hifz & Comprehension Studio

An offline-capable, local-first and self-hostable Quranic recitation, *Hifz* memorization, *Tajweed* diagnostics, and Quranic Arabic comprehension studio built with Next.js 14, TypeScript, `@tilawa/core`, `onnxruntime-web`, `TajweedFormer V4`, and a FastAPI compute backend.

**Live Deployment:** https://quran-app-eight.vercel.app

---

## Core Capabilities

- **604-Page Madani Mushaf & Study Sheet:**
  - Archival *"Raw Cotton Paper & Sumi Ink"* and *"Lampblack & Warm Vellum"* themes with live word-by-word recitation highlighting, ayah auto-scroll, *Waqf* & *Ibtida* guidance, **Khatmah Progress Tracker**, and **Range Player** with pause-between-ayahs shadowing.
  - **Ayah Study Sheet** displaying vetted Sahih International translation, concise **Al-Mukhtasar Tafsir**, and per-word morphology/root inspection.
- **Real-Time Recitation & Tajweed Coaching:**
  - Single shared `MediaStream` architecture (`micStreamManager.ts`) with off-thread `AudioWorkerClient` DSP/VAD processing (and automatic main-thread fallback).
  - Modular `VoiceRecorder` studio (`VoiceCoachingGauges`, `VoiceTakeSummaryPanel`, `VoiceFloatingMicDock`) with 20 ms `TajweedFormer V4` acoustic feedback (*Ghunnah*, *Tafkheem*, 6-segment *Madd* beat timing, consonant clarity), `Maqam` pitch contour analysis, and Ustadh-ready take summaries.
- **Tarawih & Live Khutbah Modes:**
  - **Tarawih Mode** (`tarawihTracker.ts`, `TarawihModeView.tsx`): Hands-free 30-night Ramadan tracker (8/20 Raka'at) and live Imam auto-following across Surahs without mistake alerts.
  - **Live Khutbah Mode** (`khutbahLiveEngine.ts`): Rolling voiced audio slices over the shared `MediaStream` sent to `/v1/khutbah/transcribe-chunk` with automatic Quran verse detection (`quranIndex.ts`).
- **Hifz, Spot-Test & Mutashabihat Drills (`/learn`, `/hifz`):**
  - Multi-mode blind recall (*First-Word Anchor*, *First-Letter Cue*, *Pure Blind*), Qari reference playback (`0.75x / 1.0x / 1.25x` with `1x / 3x` loop), self-recitation replay with 2-second mistake clips, Spot-Test prompts, and *Mutashabihat* similar-verse diff highlighting.
- **Quranic Comprehension Studio (`/arabic`):**
  - High-frequency Quranic vocabulary, triliteral root families, word-by-word glosses, recall scaffolding toggles, and unified FSRS spaced-repetition mastery (`fsrsEngine.ts` + `arabicComprehensionStore.ts` with automatic legacy migration).
- **Accessibility, Legal Disclosures & Support (`/about`, `/legal`):**
  - Senior Comfort accessibility controls, dedicated `/legal` disclosures (Sharia & *Adab al-Quran* methodology, microphone audio policy, data attributions, and terms), and an App Store–compliant **Support Itqan** modal (`SupportItqanModal.tsx`) supporting optional `NEXT_PUBLIC_DONATE_URL` or share/GitHub fallbacks.

---

## Full-Stack Architecture

### 1. Frontend (`src/`)
- **Next.js 14 (App Router) & TypeScript** with top-level error boundaries (`src/app/error.tsx`, `src/app/global-error.tsx`) and Capacitor iOS support.
- **On-Device Audio & Alignment (`src/lib/audio/`):**
  - `@tilawa/core` + `onnxruntime-web` streaming word/phoneme alignment with self-hosted WASM/MJS runtimes in `/ort/` (`scripts/copy-ort-wasm.mjs`).
  - `TajweedFormer V4` + LPC formant extraction (`pitchEngine.ts`) and 12-bucket *Ḥafṣ ʿan ʿĀṣim* rule classification (`tajweedRules.ts`).
  - Lock-screen PWA Qari playback (`qariPlaybackController.ts`) with multi-CDN failover and Media Session API controls.
- **Privacy-Safe Telemetry (`src/lib/telemetry/usageMetrics.ts`):**
  - Optional cookie-free Umami page views (`NEXT_PUBLIC_UMAMI_SCRIPT_URL`, `NEXT_PUBLIC_UMAMI_WEBSITE_ID`) and sanitized non-PII event counters (`NEXT_PUBLIC_ANALYTICS_ENDPOINT`) that strip user text, audio, and personal identifiers.

### 2. FastAPI Backend (`server/`)
- **Recitation, Khutbah & Alignment (`server/app/main.py`):**
  - `/v1/analyze`, `/v1/reverify-take`, `/v1/khutbah/transcribe-chunk`, `/v1/stream-asr`, `/v1/tajweed-oracle/{surah}/{ayah}`, `/v1/segment-waqf`, and `/v1/align-qari`.
  - Lazy `WhisperModel` loading with idle unloading, per-IP sliding-window rate limiting, explicit audio payload size validation, and optional token/HMAC protection on `/v1/fsrs-sync`.
- **Bounded Content Caching (`server/app/content_cache.py`):**
  - Thread-safe bounded TTL/LRU + optional disk caching for Quran.com v4 Mushaf page layouts (`/v1/mushaf/page/{page}`) and Al-Mukhtasar Tafsir (`/v1/tafsir/mukhtasar/{surah}/{ayah}`), plus Qari/model caching proxies (`/v1/proxy/qari/...`, `/v1/proxy/models/...`).
- **Non-PII Telemetry & Operational Metrics (`server/app/telemetry_store.py`):**
  - `POST /v1/telemetry/events` aggregates allow-listed study modes and events (with PII stripping and optional JSON persistence) and surfaces aggregate stats in `/metrics/summary`, `/v1/metrics/summary`, and `/v1/health`.

### 3. CI/CD & Container Publishing (`.github/workflows/`)
- **`ci.yml`:** Runs `npm run type-check`, `npm test`, and `npm run build` on pushes and pull requests to `main`.
- **`docker-publish.yml`:** Runs after CI succeeds on `main` (or via manual dispatch) to build and push multi-architecture (`linux/amd64` and `linux/arm64`) Docker images for both `quran-tajweed-studio-web` and `quran-tajweed-studio-api` to GitHub Container Registry (`ghcr.io`).

---

## Local Development & Verification

### Frontend
```bash
# Install dependencies
npm install

# Run development server (predev copies ORT WASM/MJS assets to public/ort/)
npm run dev

# Type-check, unit tests, and production build
npm run type-check
npm test
npm run build
```

### Backend (`server/`)
```bash
# Syntax check and pure-Python backend unit tests
python3 -m py_compile server/app/main.py server/app/content_cache.py server/app/telemetry_store.py
python3 -m unittest discover -s server/tests -v

# Run FastAPI server locally (requires server/requirements.txt dependencies)
cd server && uvicorn app.main:app --host 0.0.0.0 --port 8000
```

### Readiness Check (`scripts/check-itqan-status.sh`)
```bash
# Verify git state, type-check, unit tests, and optional live backend health
./scripts/check-itqan-status.sh
./scripts/check-itqan-status.sh --server https://your-api-host.example.com
```

---

## Documentation

- **[ARCHITECTURE.md](./ARCHITECTURE.md)** — Detailed v2 unified audio, Tilawa + TajweedFormer V4 consensus, post-take Harakah analyzer, and cross-reference planner architecture.
- **[SELF_HOSTING.md](./SELF_HOSTING.md)** — Self-hosted Docker Compose + HTTPS deployment guide.
- **[CHANGELOG.md](./CHANGELOG.md)** — Release notes and architectural milestones.

## License

[MIT](./LICENSE) © Qasim Shafi
