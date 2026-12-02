# Quran Tajweed Studio — v2 Unified Architecture

## 1. Single-Stream Microphone Capture (`src/lib/audio/micStreamManager.ts`)
- All live voice capture flows through `getFocusedVocalStream()` and `createVocalFocusChain()` (zero duplicate `getUserMedia` calls).
- **Vocal-Preserving Constraints:** `noiseSuppression: false`, `autoGainControl: false` in `studio` mode (`echoCancellation: true` only during active Qari playback) so sustained 2/4/6-beat *Madd* vowels and nasal *Ghunnah* are never suppressed.
- **Web Audio Conditioning Chain:** `85 Hz` high-pass filter (`Q=0.7`) -> `+3 dB @ 2800 Hz` consonant presence boost (`Q=1.2`) -> `AdaptiveRmsNormalizer` (`targetRMS = 0.22`) -> `SpeechHangoverGate` (`300ms` tail) -> `16,000 Hz` `Float32Array` chunks.
- **Parallel Broadcast:** Each 16 kHz PCM frame is fed simultaneously to:
  1. `@tilawa/core` (`tilawaSession.pushAudio(pcm16k, 16000)` via `tilawaEngine.ts`)
  2. `TajweedFormer V4` (`tajweedRules.ts`)
  3. Rolling 16 kHz PCM ring buffer (`RollingPCMRingBuffer`) for post-take replay and deep pronunciation analysis.

## 2. Self-Hosted ONNX Runtime (`/public/ort/` & `src/lib/audio/tilawaEngine.ts`)
- `scripts/copy-ort-wasm.mjs` (wired into `predev` and `prebuild`) copies `ort-wasm-*.wasm` and `ort-wasm-*.mjs` from `node_modules/onnxruntime-web/dist/` into `public/ort/`.
- `tilawaEngine.ts` sets `ort.env.wasm.wasmPaths = '/ort/'`, sets `ort.env.wasm.numThreads = 1` when `!globalThis.crossOriginIsolated`, evicts stale `v1` Whisper/Transformers caches (`evictLegacyAsrCaches()`), and caches `@tilawa/core` weights under the `quran-studio-v2-tilawa` `CacheStorage` namespace.

## 3. Dual-Engine Consensus & Live Word Highlight (`audioStore.ts` & `unifiedRecitationEvaluator.ts`)
- **Live Cursor (`liveRecitedWord`):** Tilawa `position` events (`locked` and `acquiring` with `confidence >= 0.45`) update `useAudioStore.getState().setLiveRecitedWord(...)` immediately with zero batching delay, driving real-time word-by-word Mushaf highlighting (`TajweedWord.tsx`), ayah auto-scroll (`MushafViewer.tsx`), and Hifz masked-word unlocking (`HifzBlindReviewStudio.tsx`).
- **Cross-Referenced Evaluation (`crossReferenceTilawaAndTajweedFormer`):**
  - Tilawa `position` word `timeMs` spans slice 20 ms `TajweedFormer V4` telemetry (`aggregateWindowedTelemetryFromTilawaSpans`).
  - Tilawa `checker` events (`suspected -> confirmed`, auto-retracted on `resolved`) are cross-referenced with `TajweedFormer V4` acoustic/consonant detectors:
    - **Both agree on mismatch:** High-confidence **`Lahn Jali`** (`Expected X · Heard Y`).
    - **Tilawa passes (`locked`) + TajweedFormer flags articulation:** **`Lahn Khafi` Tajweed Note** (*Madd* beat count, *Ghunnah* hold, *Qalqalah* burst, or *Tafkheem* cavity depth).

## 4. Post-Take Deep Harakah & Makhraj Analyzer (`src/lib/audio/postTakePronunciationAnalyzer.ts`)
- Runs **strictly after pressing Stop** (`0ms` live tracking overhead).
- Classifies *Fatḥah* (`ـَ`), *Kasrah* (`ـِ`), *Ḍammah* (`ـُ`), *Sukūn* (`ـْ`), and *Shaddah* (`ـّ` gemination closure `≥ 120ms` / `1.6x–2.2x` target) via speaker-normalized LPC $F_1/F_2$ formants and envelope segmentation, honoring *Ḥafṣ* exceptions (e.g., *Imālah* in `11:41` `مَجْر۪ىٰهَا`).
- Surfaces clickable findings in `RecitationFeedbackCard.tsx` and `WordInspectorDrawer.tsx` with 1-click **Hear Qari Pronunciation**.

## 5. Qari Playback, Hifz, Maqam & Learning Graph
- **Qari Reception (`qariPlaybackController.ts`):** Singleton `HTMLAudioElement` (`window.__quranSingletonAudio`) + preload element with 3-CDN failover, lock-screen `MediaSession` controls, and `userPaused` guard.
- **Hifz Blind Review (`HifzBlindReviewStudio.tsx`):** Tilawa memorization session (`confirm: { after: 'next-word' }`), live engine/mic diagnostic strip, Qari reference loop (`0.75x / 1.0x / 1.25x`), and 2-second mistake audio replay.
- **Maqam Melodic Revision (`MaqamTeacherStudio.tsx`):** Live pitch contour comparison (`cents` deviation + tetrachord *Jins* intervals) and passage-type *Maqam* cadence suggestions.
- **Cross-Reference Planner (`studyPlannerEngine.ts`):** Aggregates logged *Lahn Jali*, *Lahn Khafi*, *Harakah* drift, and Hifz/FSRS weaknesses into daily time-boxed drills.

## 6. Password-Gated Dev X-Ray Console (`devConsoleStore.ts` & `DevTelemetryDrawer.tsx`)
- Accessible via **Dev X-Ray** (`Ctrl+\`` / `Cmd+\``), gated by `NEXT_PUBLIC_DEV_XRAY_SHA256` (Web Crypto SHA-256 verification; defaults to SHA-256 of `"tilawa2026"` when unset) and persisted per tab in `sessionStorage` (`quran-studio-v2-xray-unlocked`).
- Provides a 1-click **Copy AI Debug Report** Markdown exporter summarizing environment, 5-stage pipeline pulse, reader/Hifz bounds, and the last 25 `ERRORS`/`STATE`/`TILAWA` events.
