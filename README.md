# Itqan (إِتْقَان) — Real-Time Quran Recitation & Tajweed Mastery

An offline-capable, local-first Quranic recitation, *Hifz* memorization, and *Tajweed* diagnostics studio built with Next.js, TypeScript, `@tilawa/core`, `onnxruntime-web`, and `TajweedFormer V4`.

**Live Deployment:** https://quran-app-eight.vercel.app

---

## Architecture

Itqan combines **on-device neural word/phoneme alignment** with **real-time acoustic DSP** over a single shared microphone stream (`micStreamManager.ts`):

- **Streaming Neural Alignment (`@tilawa/core` + `onnxruntime-web`):**
  - Opt-in on-device Quranic ASR (`full` 68 MB / `lite` 25 MB cached in `CacheStorage`) with self-hosted WASM/MJS runtimes served same-origin from `/ort/` (`scripts/copy-ort-wasm.mjs`).
  - Streams 16 kHz PCM frames directly into `@tilawa/core` sessions and broadcasts `position` & `checker` events immediately to the global `audioStore` (`liveRecitedWord`) for zero-delay word-by-word Mushaf highlighting and ayah auto-scrolling.
- **20 ms Acoustic Tajweed Grading (`TajweedFormer V4`):**
  - Real-time LPC $F_1/F_2$ formant extraction for *Tafkheem* vs. *Tarqeeq*, *Madd* beat timing, *Ghunnah* nasalization resonance, *Qalqalah* burst detection, and *Hafs ʿan ʿĀṣim* exception checks.
- **12-Bucket *Ḥafṣ ʿan ʿĀṣim* Rule Engine & *Maqam* Coaching:**
  - Deterministic Uthmani rule classification across 12 canonical Tajweed buckets, plus 24-quarter-tone pitch contour analysis (*Bayati*, *Hijaz*, *Rast*, *Saba*, etc.) and Qari voice matching.

---

## Key Features

- **Mushaf Studio (`/surah/[id]`):** Archival *"Raw Cotton Paper & Sumi Ink"* / *"Lampblack & Warm Vellum"* reader with live word-by-word recitation highlighting, ayah auto-scroll, *Waqf* & *Ibtida* guidance, and per-word morphology/root lookup.
- **Hifz Blind Review (`/learn?tab=hifz`):** Multi-mode recall (*First-Word Anchor*, *First-Letter Cue*, *Pure Blind*), Qari reference playback (`0.75x / 1.0x / 1.25x` with `1x / 3x` loop), and self-recitation replay with mistake clip scrubbing.
- **Tajweed Lab (`/tajweed-test`):** Interactive rule diagnostics, contrast-pair Qari audio examples, and acoustic vs. hybrid DSP + neural ASR telemetry.
- **Vocal Training Ground (`/training-ground` & `/maqam`):** Live $F_0$ pitch contour comparison, LPC formant feedback, and Maqam drills.
- **Lock-Screen PWA Qari Audio:** Singleton `HTMLAudioElement` (`qariPlaybackController.ts`) with multi-CDN failover and Media Session API lock-screen controls.

---

## Local Development

```bash
# Install dependencies
npm install

# Run development server (predev automatically copies ORT WASM/MJS assets to public/ort/)
npm run dev
```

### Verification & Build

```bash
# Type-check
npm run type-check

# Run unit tests
npm test

# Production build (prebuild copies ORT assets to public/ort/)
npm run build
```

---

## Documentation

- **[ARCHITECTURE.md](./ARCHITECTURE.md)** — Detailed v2 unified audio, Tilawa V2 + TajweedFormer V4 consensus, post-take Harakah analyzer, and cross-reference planner architecture.
- **[SELF_HOSTING.md](./SELF_HOSTING.md)** — 3-step Docker Compose + Caddy HTTPS + Watchtower auto-updating self-hosted production guide.
- **[CHANGELOG.md](./CHANGELOG.md)** — v2 Master Architectural Remigration release notes.

## License

[MIT](./LICENSE) © Qasim Shafi
