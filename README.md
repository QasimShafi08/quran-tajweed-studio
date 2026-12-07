# Itqan (إِتْقَان) — Real-Time Quran Reading, Recitation & Arabic Mastery

An offline-capable, local-first and self-hostable Quranic reading, recitation, *Hifz* memorization, *Tajweed* diagnostics, and Quranic Arabic comprehension studio built with Next.js 14, TypeScript, `@tilawa/core`, `onnxruntime-web`, `TajweedFormer V4`, and a modular FastAPI compute backend.

**Live Deployment:** https://quran-app-eight.vercel.app

---

## 1. Core Reading, Recitation & Verse Study

- **604-Page Madani Mushaf (`/surah/[id]`):**
  - Rendered via `MushafPage.tsx`, `MushafViewer.tsx`, and `MushafLineLayout.tsx` with archival themes, bookmarks, and daily reading progress (`KhatmahProgressBar.tsx`, `khatmahPlanner.ts`).
  - **Ayah Study Sheet (`AyahStudySheet.tsx`):** Displays Sahih International translation, collapsible **Al-Mukhtasar Tafsir**, per-word morphology/root lookup, and shareable verse card export.
- **Real-Time Recitation, Tajweed & Maqam Feedback:**
  - `SimpleReciteView.tsx` (with `useSimpleReciteTimers.ts` and `simpleSessionSummary.ts`) and modular `VoiceRecorder.tsx` (`useVoiceCaptureSession.ts`, `voiceTakeSummaryHelper.ts`, `VoiceCoachingGauges.tsx`, `VoiceTakeSummaryPanel.tsx`, `VoiceFloatingMicDock.tsx`, `VoiceMutashabihDrawer.tsx`, `VoiceHeardTranscriptPanel.tsx`).
  - `pitchEngine.ts` coordinates pure DSP modules (`yinPitchTracker.ts` for YIN $F_0$ / ZCR gating / octave-outlier smoothing / DTW comparison, `maqamIntervalAnalyzer.ts` for 24-bin quarter-tone Maqam & Qari matching, `lpcFormantAnalyzer.ts` for 14th-order LPC formants & Tafkheem index, and `dspUtils.ts`).
  - `unifiedRecitationEvaluator.ts` orchestrates `recitationAlignmentScorer.ts` (`alignmentStatus`), `tajweedRuleCueEvaluator.ts` (confidence-gated `ruleCues` for *Ghunnah*, *Tafkheem*, *Madd*, *Qalqalah*), and `recitationWeakSpotAggregator.ts` (non-PII per-rule/per-ayah weak-spot stats and trend summaries).
- **Hifz & Study Planning (`/learn`, `/hifz`):**
  - `HifzBlindReviewStudio.tsx`, `hifzReviewEngine.ts`, and `studyPlannerEngine.ts` support blind recall modes, Qari playback, self-recitation replay, Spot-Test prompts, and *Mutashabihat* comparisons.

---

## 2. Arabic Learning & Comprehension Studio

- **Unified Pathways (`/learn`, `/arabic`):**
  - `LearnArabicModeBar.tsx` and `learnArabicModes.ts` connect **High-Yield Vocab & Roots**, **Grammar & Pattern Foundations**, **Comprehension & Recall**, and **FSRS Review Queue**.
- **Interactive Studios, Shared Drill State & Cards:**
  - `QuranicComprehensionView.tsx`, `QuranicArabicStudio.tsx`, `HighYieldVocabStudio.tsx`, and `morphologyService.ts` provide word-by-word glosses, triliteral root families, and active recall toggles.
  - Shared FSRS drill state and card UI via `useArabicDrillState.ts`, `ArabicRootCard.tsx`, and `HighYieldVocabCard.tsx`.
- **Unified Spaced-Repetition Mastery:**
  - `fsrsEngine.ts` and `arabicComprehensionStore.ts` share a bidirectional mastery adapter with automatic legacy `localStorage` migration.

---

## 3. Real-World & Accessibility Modes

- **Tarawih Mode (`TarawihModeView.tsx`, `tarawihTracker.ts`):** Hands-free 30-night Ramadan tracker (8/20 Raka'at) with live Imam auto-following across Surahs and zero mistake alerts.
- **Live Khutbah Mode (`LiveKhutbahView.tsx`, `khutbahLiveEngine.ts`):** Captures rolling voiced audio slices over the shared `MediaStream` for `POST /v1/khutbah/transcribe-chunk` transcription/translation and automatic Quran verse detection.
- **Everyday Clarity & Developer X-Ray:** Plain-language everyday notices across normal views paired with `XRAY_TECH_GLOSSARY` inside `DevTelemetryDrawer.tsx`.
- **Password-Gated Beta Mode (`BetaModePanel.tsx` in `SettingsDrawer.tsx`):**
  - Backed by `betaModeStore.ts` and `snapshotReportGenerator.ts`, unlocking `abPhraseLoop`, `hideMeaningRecall`, and `experimentalTafsirControls`, plus non-PII JSON/Markdown snapshot & report exports.

---

## 4. Reliability, Offline & Engine Architecture

- **Offline / No-Wi-Fi Persistence:**
  - `AppShell.tsx` registers `/sw.js` (`registerServiceWorker.ts`), renders a plain-language offline banner when disconnected, and re-checks `/v1/health` automatically on reconnection.
  - IndexedDB and `localStorage` persistence via `offline/storage.ts`, `mushafLoader.ts`, and `tafsirService.ts` (with server-cache-first lookup and Quran.com v4 fallback).
- **Browser + Server Engine Verification (`/engines`):**
  - `evaluateVerificationSummary` (`engineVerification.ts`) classifies `full_hybrid`, `browser_only`, `server_only`, and `limited` states with clear partial/fallback notices.
  - `serverComputeClient.ts` uses a 4.5 s request timeout and 30 s circuit breaker to fall back cleanly to browser engines.
- **Single-Stream Audio, Workers & Error Boundaries:**
  - `micStreamManager.ts` enforces a single shared `MediaStream`; `audioWorkerClient.ts` + `createAudioWorker.ts` offload VAD/DSP frames with main-thread fallback and deterministic teardown.
  - Top-level Next.js error boundaries in `src/app/error.tsx` and `src/app/global-error.tsx`.
- **Modular FastAPI Compute & Cache Backend (`server/app/`):**
  - `server/app/main.py` wires `lifespan`, `CORSMiddleware`, operational metrics middleware, and three routers under `server/app/routers/`:
    - `compute.py`: `POST /v1/analyze`, `GET /v1/tajweed-oracle/{surah}/{ayah}`, `POST /v1/segment-waqf`, `POST /v1/align-qari`, `POST /v1/reverify-take`, `POST /v1/khutbah/transcribe-chunk`, and `WS /v1/stream-asr`.
    - `content.py`: `GET /v1/proxy/qari/{reciter}/{track}`, `GET /v1/proxy/models/{filename:path}`, `GET /v1/mushaf/page/{page}`, `GET /v1/tafsir/mukhtasar/{surah}/{ayah}`, and `GET /v1/tafsir/{edition}/{surah}/{ayah}`.
    - `system.py`: `POST /v1/telemetry/events`, `GET /metrics/summary`, `GET /v1/metrics/summary`, `GET /v1/health`, and `POST`/`GET` `/v1/sync/fsrs` + `/v1/fsrs-sync`.
  - `server/app/dependencies.py` centralizes `ModelLifecycleManager` (CUDA/MPS/CPU detection, `MAX_CONCURRENT_INFERENCE` semaphore, `MIN_FREE_DISK_GB` check, lazy `WhisperModel` loading under `model_lock`, `IDLE_UNLOAD_SECONDS`), `_SlidingWindowRateLimiter`, `MAX_AUDIO_BASE64_BYTES`, optional `FSRS_SYNC_TOKEN` HMAC verification, and `BoundedTTLCache` (`content_cache.py`).

---

## 5. Privacy, Ethics, Support & Adaptive Self-Hosting

- **Legal, Ethics & Support (`/about`, `/legal`):**
  - `/legal` documents Sharia & *Adab al-Quran* methodology, microphone audio policy, data attributions, and terms; `SupportItqanModal.tsx` provides optional `NEXT_PUBLIC_DONATE_URL` or share/GitHub fallbacks.
- **Non-PII Telemetry:**
  - `usageMetrics.ts` forwards sanitized aggregate events (including `beta_report_exported` without report contents) to `POST /v1/telemetry/events` (`NonPiiTelemetryAggregator` in `telemetry_store.py`), surfaced in `/metrics/summary` and `/v1/metrics/summary`.
- **Adaptive Main-Pathway vs. Shared-Server Deployment:**
  - Parameterized via `docker-compose.yml` and `.env.example` (`COMPOSE_PROJECT_NAME=itqan`, `ITQAN_NETWORK_NAME=itqan_net`, `WEB_HOST_PORT=3000`, `API_HOST_PORT=8000`, `NEXT_PUBLIC_API_BASE_URL`, `CORS_ALLOWED_ORIGINS`, `API_MEMORY_LIMIT`, `API_CPU_LIMIT`, `CUDA_MEMORY_FRACTION`, `IDLE_UNLOAD_SECONDS`).
  - `scripts/deploy-itqan.sh` uses main default ports (`3000` web / `8000` API) on a clean host and automatically selects isolated non-conflicting fallback ports if a shared host already has services listening (supports `--dry-run` and `--with-caddy` for optional Caddy edge TLS).
  - CI/CD & Docker images: `.github/workflows/ci.yml` and `.github/workflows/docker-publish.yml` (`linux/amd64` + `linux/arm64` images published to `ghcr.io`).
- **Local macOS Staging Workflow (Before Pushing to `main`):**
  - Isolate staging work on a branch or worktree (`git checkout -b dev` or `git worktree add ../quran-app-staging -b staging`).
  - Use `./scripts/dev-mac.sh` for fast local iteration, then verify full containerized builds locally on Apple Silicon or Intel Macs with `docker-compose.local.yml` (which builds `web` and CPU-mode `api` locally instead of pulling `ghcr.io` images while preserving port overrides, isolated volumes, and resource limits).

```bash
# 1. Isolate local staging branch or worktree
git checkout -b dev
# or: git worktree add ../quran-app-staging -b staging

# 2. Fast macOS local iteration
./scripts/dev-mac.sh

# 3. Full local container staging preview (macOS Apple Silicon / Intel)
docker compose -f docker-compose.yml -f docker-compose.local.yml up --build
docker compose -f docker-compose.yml -f docker-compose.local.yml down

# Adaptive self-hosted deployment (uses 3000/8000 if free, else picks isolated fallback ports)
./scripts/deploy-itqan.sh --dry-run
./scripts/deploy-itqan.sh

# Frontend checks & build
npm install
npm run type-check
npm test
npm run build

# Backend checks
python3 -m py_compile server/app/main.py server/app/dependencies.py server/app/routers/*.py
python3 -m unittest discover -s server/tests -v

# Readiness check
./scripts/check-itqan-status.sh
```

---

## Documentation & License

- **[ARCHITECTURE.md](./ARCHITECTURE.md)** — Detailed v2 unified audio, Tilawa + TajweedFormer V4 consensus, post-take Harakah analyzer, and cross-reference planner architecture.
- **[SELF_HOSTING.md](./SELF_HOSTING.md)** — Self-hosted Docker Compose + HTTPS deployment guide.
- **[CHANGELOG.md](./CHANGELOG.md)** — Release notes and architectural milestones.
- **[LICENSE](./LICENSE)** — MIT © Qasim Shafi
