export interface XRayGlossaryEntry {
  id: string;
  term: string;
  shortTag: string;
  definition: string;
}

export const XRAY_TECH_GLOSSARY: XRayGlossaryEntry[] = [
  {
    id: 'sample_rate',
    term: 'Sample Rate (Hz)',
    shortTag: 'DSP',
    definition:
      'Number of audio snapshots captured per second. Itqan resamples microphone input to 16,000 Hz mono PCM for speech alignment.',
  },
  {
    id: 'vad',
    term: 'Voice Activity Detection (VAD)',
    shortTag: 'AUDIO',
    definition:
      'Adaptive energy and zero-crossing gate that separates active recitation from silence, room noise, and breath pauses.',
  },
  {
    id: 'f0_pitch',
    term: 'Fundamental Frequency (F0 / Pitch Tracking)',
    shortTag: 'MAQAM',
    definition:
      'YIN-based estimation of vocal fold vibration in Hz, converted to relative cents for Maqam melody tracking.',
  },
  {
    id: 'ctc_phoneme',
    term: 'Phoneme / CTC Scoring',
    shortTag: 'ASR',
    definition:
      'Connectionist Temporal Classification alignment that compares spoken acoustic frames against expected Arabic letters and Tajweed durations.',
  },
  {
    id: 'rtt',
    term: 'Round-Trip Time (RTT)',
    shortTag: 'NET',
    definition:
      'Total milliseconds for a verification request to leave the browser, run on the server, and return.',
  },
  {
    id: 'cache_hit_miss',
    term: 'Cache Hit / Miss',
    shortTag: 'CACHE',
    definition:
      'Whether a Mushaf page, Tafsir entry, or audio asset was served immediately from local/server cache (HIT) or fetched upstream (MISS).',
  },
  {
    id: 'fallback_mode',
    term: 'Fallback Mode',
    shortTag: 'RESILIENCE',
    definition:
      'Automatic switch to on-device browser engines or main-thread processing when the server is offline or Web Workers are unavailable.',
  },
];

export const PLAIN_LANGUAGE_NOTICES = {
  offlineReady:
    'No Wi-Fi needed: saved Mushaf pages, Arabic vocabulary, Hifz review, and on-device recitation stay available offline.',
  reconnected:
    'Connection restored — checking backend engines and syncing cached study updates.',
} as const;
