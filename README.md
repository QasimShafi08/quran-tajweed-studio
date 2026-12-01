# القرآن الكريم — Modern Quran & Islamic Web Application

A production-ready Quran Web and Mobile Application built with modern UI/UX: clean Islamic geometric aesthetics, high-legibility Uthmani typography, dark/light modes, and responsive design.

---

## 🕌 Architecture & Tech Stack

- **Framework**: Next.js 14 (App Router), TypeScript, Tailwind CSS, Lucide icons
- **State & Data**: Zustand (persisted stores), TanStack React Query v5
- **Audio Recitation Engine**: Howler.js with ayah-by-ayah synchronization, active word tracking, and multi-reciter streaming
- **Voice & Speech Studio**: Web Audio API & MediaRecorder for live voice capture, decibel calculation, and waveform visualization
- **Offline / PWA**: next-pwa Service Worker + IndexedDB (`idb`) caching for surahs, prayer calculations, and offline study
- **Data Sources**:
  - **AlQuran Cloud API** & **Quran.com API v4**: Mushaf text, translations, word-by-word morphology, and recitation streams
  - **Aladhan API**: Prayer times, Qibla compass bearing, and calculation conventions

---

## 🌟 Core Features

### 1. Interactive Tajweed & Mushaf Engine
- Full 114 Surahs rendered in authentic Uthmani script font (`font-quran`).
- Dynamic Tajweed color-coding overlay covering:
  - **Madd** (Tabee'i, Munfasil, Muttasil, Lazim, Lin, 'Arid)
  - **Ghunnah** (Nasalization)
  - **Qalqalah** (Sughra & Kubra echoing)
  - **Idgham** (Kamil, Naqis, Shamsiyya)
  - **Ikhfa** (Concealment)
  - **Iqlab** (Conversion to Meem)
  - **Izhar** (Clear pronunciation)
  - **Tafkheem & Tarqeeq** (Heavy & Light letters)
- Interactive Word Inspection: Click any word to trigger a detailed Tajweed Rule drawer displaying rule classification, anatomical Makhraj point, Sifat (inherent characteristics), madd harakat counts, and textual examples.

### 2. Multi-Reciter Audio Player (10 Qira'at & Maqamat Melodic Modes)
- Ayah-by-ayah synchronized playback with auto-scrolling and current ayah highlighting.
- 10 Canonical Qira'at support (Hafs 'an 'Asim, Warsh 'an Nafi', Qalun, Al-Susi, Al-Duri, Shu'bah, etc.).
- Melodic Maqam categorization: Filter and identify recitations by mode (**Bayati**, **Rast**, **Hijaz**, **Nahawand**, **Sikah**, **Saba**, **Ajam**, **Kurd**), accompanied by explanations of each Maqam's emotional resonance.

### 3. Voice Recitation Studio & Pronunciation Coach
- Browser microphone access to record recitation per Ayah.
- Real-time 32-band audio visualizer and live dB meter.
- Audio comparison player to listen back and cross-check against master Qari recitation.
- Recitation feedback badges evaluating pace, detected pauses, and madd timing.

### 4. Surah Meanings & Tafsir Explorer
- Multi-language translation support: Saheeh International, Pickthall, Yusuf Ali, Ahmed Ali (Urdu), Jalandhry (Urdu), Hamidullah (French), Indonesian Ministry, and more.
- Classical & contemporary Tafsir reader (Ibn Kathir, Al-Jalalayn, Ma'ariful Quran).
- Word-by-word lexical examination and roots breakdown.

### 5. Quranic Arabic Learning Academy
- Top Quranic vocabulary powered by the **SM-2 Spaced Repetition Algorithm (SRS)**:
  - Automatically calculates review intervals (Again, Hard, Good, Easy).
  - Tracks vocabulary mastery across New, Learning, Review, and Mastered stages.
  - XP points, level progression, and daily review queues.
- Interactive Quiz Engine:
  - Translation matching
  - Arabic root identification
  - Fill-in-the-blank contextual Quranic sentences
  - Meaning-to-Arabic reverse selection

### 6. Built-in Adhan Clock & Qibla Compass
- Automatic browser geolocation with manual city/country fallback.
- Support for all major calculation conventions: ISNA, Muslim World League, Umm Al-Qura, Egyptian General Authority, Karachi, etc.
- Live countdown timer to the upcoming prayer with Fajr/Isha twilight indicators.
- Digital Qibla Compass with real-time device orientation alignment and bearing toward the Kaaba in Mecca.

---

## 🚀 Getting Started

Once Node.js (v18+) is installed on your system:

```bash
# Navigate to the project directory
cd ~/.gemini/antigravity/scratch/quran-app

# Install dependencies
npm install

# Run the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the application in your browser.
