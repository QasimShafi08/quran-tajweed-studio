# Itqan (إِتْقَان) — Real-Time Quran Reading, Recitation & Arabic Mastery

An offline-capable, local-first and self-hostable Quranic reading, recitation, *Hifz* memorization, *Tajweed* diagnostics, and Quranic Arabic comprehension studio built with Next.js 14, TypeScript, `@tilawa/core`, `onnxruntime-web`, `TajweedFormer V4`, and a FastAPI compute backend.

**Live Deployment:** https://quran-app-eight.vercel.app

---

## 1. Core Reading, Recitation & Verse Study

- **604-Page Madani Mushaf (`/surah/[id]`):**
  - Rendered via `MushafPage.tsx`, `MushafViewer.tsx`, and `MushafLineLayout.tsx` with archival themes, bookmarks, and daily reading progress (`KhatmahProgressBar.tsx`, `khatmahPlanner.ts`).
  - **Ayah Study Sheet (`AyahStudySheet.tsx`):** Displays Sahih International translation, collapsible **Al-Mukhtasar Tafsir**, per-word morphology/root lookup, and shareable verse card export.
- **Real-Time Recitation, Tajweed & Maqam Feedback:**
  - `SimpleReciteView.tsx` and modular `VoiceRecorder.tsx` (`VoiceCoachingGauges.tsx`, `VoiceTakeSummaryPanel.tsx`, `VoiceFloatingMicDock.tsx`, `VoiceMutashabihDrawer.tsx`, `VoiceHeardTranscriptPanel.tsx`).
  - `pitchEngine.ts` provides YIN $F_0$ estimation, zero-crossing rate (ZCR) gating, octave-outlier smoothing, relative cent interval tracking, Maqam identification, and LPC formants.
  - `unifiedRecitationEvaluator.ts` separates word/ayah `alignmentStatus` from confidence-gated `ruleCues` (*Ghunnah*, *Tafkheem*, *Madd*, *Qalqalah*) and tracks non-PII per-rule/per-ayah weak-spot stats.
- **Hifz & Study Planning (`/learn`, `/hifz`):**
  - `HifzBlindReviewStudio.tsx`, `hifzReviewEngine.ts`, and `studyPlannerEngine.ts` support blind recall modes, Qari playback, self-recitation replay, Spot-Test prompts, and *Mutashabihat* comparisons.

---

## 2. Arabic Learning & Comprehension Studio

- **Unified Pathways (`/learn`, `/arabic`):**
  - `LearnArabicModeBar.tsx` and `learnArabicModes.ts` connect **High-Yield Vocab & Roots**, **Grammar & Pattern Foundations**, **Comprehension & Recall**, and **FSRS Review Queue**.
- **Interactive Studios & Morphology:**
  - `QuranicComprehensionView.tsx`, `QuranicArabicStudio.tsx`, `HighYieldVocabStudio.tsx`, and `morphologyService.ts` provide word-by-word glosses, triliteral root families, and active recall toggles.
- **Unified Spaced-Repetition Mastery:**
  - `fsrsEngine.ts` and `arabicComprehensionStore.ts` share a bidirectional mastery adapter with automatic legacy `localStorage` migration.

---

## 3. Real-World & Accessibility Modes

- **Tarawih Mode (`TarawihModeView.tsx`, `tarawihTracker.ts`):** Hands-free 30-night Ramadan tracker (8/20 Raka'at) with live Imam auto-following across Surahs and zero mistake alerts.
- **Live Khutbah Mode (`LiveKhutbahView.tsx`, `khutbahLiveEngine.ts`):** Captures rolling voiced audio slices over the shared `MediaStream` for `/v1/khutbah/transcribe-chunk` transcription/translation and automatic Quran verse detection.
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
- **FastAPI Compute & Cache Guardrails (`server/app/main.py`):**
  - `ModelLifecycleManager` (CUDA/MPS/CPU detection, `MAX_CONCURRENT_INFERENCE` semaphore, `MIN_FREE_DISK_GB` check, lazy `WhisperModel` loading under `model_lock`, `IDLE_UNLOAD_SECONDS`).
  - `_SlidingWindowRateLimiter`, `MAX_AUDIO_BASE64_BYTES` payload guards, optional `FSRS_SYNC_TOKEN` HMAC verification, and `BoundedTTLCache` (`content_cache.py`) for `/v1/mushaf/page/{page}`, `/v1/tafsir/mukhtasar/{surah}/{ayah}`, and `/v1/tafsir/{edition}/{surah}/{ayah}`.

---

## 5. Privacy, Ethics, Support & Self-Hosting

- **Legal, Ethics & Support (`/about`, `/legal`):**
  - `/legal` documents Sharia & *Adab al-Quran* methodology, microphone audio policy, data attributions, and terms; `SupportItqanModal.tsx` provides optional `NEXT_PUBLIC_DONATE_URL` or share/GitHub fallbacks.
- **Non-PII Telemetry:**
  - `usageMetrics.ts` forwards sanitized aggregate events (including `beta_report_exported` without report contents) to `POST /v1/telemetry/events` (`NonPiiTelemetryAggregator` in `telemetry_store.py`), surfaced in `/metrics/summary` and `/v1/metrics/summary`.
- **Stack, CI/CD & Self-Hosting:**
  - Next.js 14 + FastAPI (`server/app/main.py`) with `Dockerfile`, `server/Dockerfile`, `docker-compose.yml`, `.github/workflows/ci.yml`, and `.github/workflows/docker-publish.yml` (`linux/amd64` + `linux/arm64` images published to `ghcr.io`).
  - Helper scripts: `scripts/deploy-itqan.sh` (adaptive main `3000`/`8000` or non-conflicting fallback port deployment on shared hosts), `scripts/check-itqan-status.sh`, `scripts/copy-ort-wasm.mjs`, and `scripts/dev-mac.sh`.

```bash
# Adaptive self-hosted deployment (uses 3000/8000 if free, else picks fallback ports)
./scripts/deploy-itqan.sh

# Frontend checks & build
npm install
npm run type-check
npm test
npm run build

# Backend checks
python3 -m py_compile server/app/main.py server/app/content_cache.py server/app/telemetry_store.py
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
