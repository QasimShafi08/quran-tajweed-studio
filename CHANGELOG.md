# Changelog

## v2.0.0 — Master Architectural Remigration (2026-12-01)

**Live Production:** https://quran-app-eight.vercel.app

### Added
- **Self-Hosted ONNX Runtime (`/public/ort/`):** Added `scripts/copy-ort-wasm.mjs` (`predev` & `prebuild`) and configured `tilawaEngine.ts` + `next.config.js` to serve `onnxruntime-web` `.wasm`/`.mjs` assets same-origin from `/ort/` with safe single-thread fallback when `crossOriginIsolated` is false.
- **Real-Time Mushaf & Hifz Cursor:** Broadcast `@tilawa/core` `position` (`locked` & `acquiring >= 0.45`) and `checker` events directly to `audioStore.liveRecitedWord` for zero-delay word highlighting and ayah auto-scrolling.
- **Tilawa V2 + TajweedFormer V4 Cross-Referencing:** Added `aggregateWindowedTelemetryFromTilawaSpans` and `crossReferenceTilawaAndTajweedFormer` in `unifiedRecitationEvaluator.ts` to distinguish high-confidence `Lahn Jali` from `Lahn Khafi` Tajweed pronunciation notes.
- **Post-Take Deep Harakah & Makhraj Analyzer:** Added `postTakePronunciationAnalyzer.ts` (runs strictly post-stop with `0ms` live lag) and integrated it into `RecitationFeedbackCard.tsx`, `WordInspectorDrawer.tsx`, and `VoiceRecorder.tsx`.
- **Hifz & Maqam Upgrades:** Added live Tilawa/mic diagnostic strip and Qari/self-take replay in `HifzBlindReviewStudio.tsx`, plus live `cents` deviation, *Jins* intervals, and passage cadence suggestions in `MaqamTeacherStudio.tsx`.
- **Documentation & CI:** Added `ARCHITECTURE.md`, `CHANGELOG.md`, `LICENSE` (MIT), and `.github/workflows/ci.yml`.

### Changed & Purged
- **Purged Legacy ASR:** Removed `@huggingface/transformers` and `src/workers/quranAsr.worker.ts`; bumped engine `localStorage` / `CacheStorage` namespace to `quran-studio-v2` with automatic legacy cache eviction (`evictLegacyAsrCaches()`).
- **Unified Mic Capture:** Enforced `AdaptiveRmsNormalizer` (`targetRMS = 0.22`), `SpeechHangoverGate` (`300ms` tail), and playback-aware `echoCancellation` in `micStreamManager.ts`.
