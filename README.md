# Tajweed Studio — Hafs 'an 'Asim Recitation & Acoustic Phonetics Studio

An editorial **Mushaf, Tajweed Diagnostic, and A Cappella Vocal Imitation Studio** powered by `@quran-lab/tajweedformer` V4 (`20ms` frame-level acoustic heads) and client-side Web Audio YIN pitch extraction. Designed in the **Raw Cotton Paper & Sumi Ink** archival aesthetic with zero musical instruments or synthesized tones.

---

## Core Modules

- **Voice Recitation Studio (`/surah/[id]?studio=1`)**: Real-time 320ms word-by-word phoneme alignment, 20ms acoustic telemetry (*Ghunnah*, *Tafkheem*, *Madd harakat* duration meter, early-layer Makhraj clarity), Hifz blind modes (*Hide Harakat* / *Hide Words*), tap-to-replay word slices, and local Review Queue.
- **Comprehensive Tajweed Diagnostic Test (`/tajweed-test`)**:
  - **Quick Diagnostic (6 Stages / ~3 mins)** & **Full Comprehensive Exam (12 Stages)** covering every canonical Hafs 'an 'Asim (*Tariq ash-Shatibiyyah*) rule category (*Makharij*, *Izhar Mutlaq*, *Idgham*, *Iqlab*, *Ikhfa*, *Meem Sakinah*, *Mushaddadah*, *Qalqalah*, *Tafkheem & Raa*, *Lam Sakinah*, *Madd Tabi'i/Muttasil/Lazim Harfi*, and *Hafs Saktat / Imalah / Tashil*).
  - Outputs a **Rule-by-Rule Mastery Ledger (`0–100%`)**, pinpoints exact weak points, and launches one-click targeted drills.
- **Baseline Diagnostic (`/baseline`)**: 6-stage cold benchmark ledger (`quranlab_baseline_v1`) comparing initial attempt vs progress over time.
- **Recitation & Imitation Training Ground (`/training-ground`)**:
  - **100% Pure Human A Cappella Analysis**: Uses authentic Qari recordings (*Al-Husary*, *Al-Minshawi*, *Mishary Alafasy*, *Abdul Basit*, *Sudais*), never synthesized tones or musical instruments.
  - Client-side **YIN $F_0$ Pitch Engine (`src/lib/audio/pitchEngine.ts`)** computes normalized semitone curves (`12 * log2(f / f_tonic)`), DTW alignment, pacing ratio, vocal stability, breath/waqf pause alignment, and analytical *Maqam* phrasing descriptors.
- **Tajweed Atlas (`/tajweed-atlas`) & Curriculum (`/learn`)**: Interactive theory atlas, SRS vocabulary, and baseline-prioritized study plan.

---

## Local Setup (macOS / Apple Silicon & Windows RTX 4060)

### 1. MacBook Air (Local Standalone — Works 100% Offline in Browser)
```bash
git clone <your-repo-url> quran-app
cd quran-app
cp .env.example .env.local   # add your Quran Lab publishable key if needed
npm install
npm run dev
```
Open [http://localhost:3000](http://localhost:3000). Pitch contours run natively in the browser via Web Audio (`pitchEngine.ts`) without requiring Python/Docker.

### 2. Optional Windows / CUDA (RTX 4060) Praat DSP Server
If you run a local Python FastAPI/Praat microservice on `:8000` (for optional formant enrichment):
```bash
# In .env.local:
NEXT_PUBLIC_DSP_URL=http://localhost:8000
```
If `:8000` is stopped or unreachable, the UI falls back silently to the built-in browser YIN pitch engine.

---

## Self-Hosting on `tajweed.shafi.org`

Complete reverse-proxy & container deployment files live under [`deploy/shafi.org/`](deploy/shafi.org/):
- `deploy/shafi.org/Caddyfile` & `deploy/shafi.org/nginx.conf` (configured with `proxy_buffering off;` and microphone permissions policy)
- `deploy/shafi.org/docker-compose.yml` & `deploy/shafi.org/Dockerfile`
- **Important:** Register `https://tajweed.shafi.org` in your Quran Lab SDK Allowed Origins dashboard (`https://sdk.quranlab.ai/keys/keg4fuuwgv5i`) before going live.

---

## iOS App Integration (`org.shafi.tajweedstudio`)

See [`ios-integration/INTEGRATION.md`](ios-integration/INTEGRATION.md) for:
- `ios-integration/TajweedStudioWebView.swift` (`WKWebView` with mic permissions & inline playback)
- `ios-integration/TajweedStudioEmbed.tsx` (React / iframe host bridge)
- `capacitor.config.ts` & `IS_NATIVE=true npm run build` static export configuration.

---

## License & Compliance (NPL-1.3)

`@quran-lab/tajweedformer` models and SDK are licensed under the **Non-Profit Public License (NPL-1.3)**. Any hosted instance (`tajweed.shafi.org`), GitHub fork, or embedded iOS app using Tajweed Studio must remain **free of charge** for learners with no commercial monetization or paywalls on Tajweed grading features.
