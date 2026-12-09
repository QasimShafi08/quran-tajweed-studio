import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KhutbahLiveController,
  buildKhutbahSegment,
  formatKhutbahMarkdown,
  interceptQuranQuotation,
  isKhutbahChunkSilent,
  loadKhutbahSessions,
  resolveKhutbahEndpoint,
  type KhutbahSegment,
  type KhutbahSession,
  type SpeechRecognitionLike,
} from '../audio/khutbahLiveEngine';
import { buildQuranIndexFromSurahs } from '../quran/quranIndex';

test('isKhutbahChunkSilent gates silent frames and passes voiced frames', () => {
  const silent = new Float32Array(1024);
  assert.equal(isKhutbahChunkSilent(silent, 0.003), true);

  const voiced = new Float32Array(1024);
  for (let i = 0; i < voiced.length; i += 1) {
    voiced[i] = 0.12 * Math.sin((2 * Math.PI * 200 * i) / 16000);
  }
  assert.equal(isKhutbahChunkSilent(voiced, 0.003), false);
});

test('interceptQuranQuotation and buildKhutbahSegment cite >=3 matching Quran words', async () => {
  const index = await buildQuranIndexFromSurahs(
    [
      {
        number: 112,
        ayahs: [
          {
            numberInSurah: 1,
            page: 604,
            text: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ قُلْ هُوَ اللَّهُ أَحَدٌ',
          },
        ],
      },
    ],
    false
  );

  const quranSeg = buildKhutbahSegment({
    arabicText: 'قال الله تعالى قل هو الله احد',
    translatedText: '[EN] Allah says...',
    quranIndex: index,
    quranTranslation: 'Say, "He is Allah, [who is] One,"',
    atMs: 1000,
  });
  assert.equal(quranSeg.isQuranQuote, true);
  assert.equal(quranSeg.citation?.surah, 112);
  assert.equal(quranSeg.citation?.ayah, 1);
  assert.equal(quranSeg.citation?.page, 604);

  const nonQuran = interceptQuranQuotation('أيها الإخوة الكرام اتقوا الله في أعمالكم', index);
  assert.equal(nonQuran.isQuranQuote, false);
});

test('formatKhutbahMarkdown formats quotes and translations and SSR loadKhutbahSessions is safe', () => {
  assert.deepEqual(loadKhutbahSessions(), []);

  const session: KhutbahSession = {
    id: 'khutbah-1',
    date: '2026-12-06',
    title: "Jumu'ah Khutbah (2026-12-06)",
    targetLang: 'en',
    segments: [
      {
        id: 's1',
        atMs: 1000,
        arabicText: 'اتقوا الله حق تقاته',
        translatedText: '[EN] Reminder on Taqwa',
        isQuranQuote: false,
      },
      {
        id: 's2',
        atMs: 2000,
        arabicText: 'قل هو الله احد',
        translatedText: '',
        isQuranQuote: true,
        citation: { surah: 112, ayah: 1, page: 604 },
        quranTranslation: 'Say, He is Allah, One.',
      },
    ],
  };

  const md = formatKhutbahMarkdown(session);
  assert.match(md, /# Jumu'ah Khutbah/);
  assert.match(md, /\[Quran 112:1\]/);
  assert.match(md, /Say, He is Allah, One\./);
});

test('resolveKhutbahEndpoint returns same-origin /v1 path when server mode is active and null in browser_only', () => {
  assert.equal(resolveKhutbahEndpoint(undefined, 'browser_only'), null);
  assert.equal(resolveKhutbahEndpoint('', 'server_connected'), '/v1/khutbah/transcribe-chunk');
  assert.equal(
    resolveKhutbahEndpoint('https://api.example.com/', 'server_connected'),
    'https://api.example.com/v1/khutbah/transcribe-chunk'
  );
});

test('KhutbahLiveController emits interim and final Web Speech segments, handles permission error, and restarts on end', async () => {
  const g = globalThis as unknown as Record<string, unknown>;
  const prevWindow = g.window;
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

  let lastRecognition: SpeechRecognitionLike | null = null;
  let startCount = 0;

  class MockSpeechRecognition implements SpeechRecognitionLike {
    lang = '';
    continuous = false;
    interimResults = false;
    maxAlternatives = 1;
    onresult: SpeechRecognitionLike['onresult'] = null;
    onerror: SpeechRecognitionLike['onerror'] = null;
    onend: SpeechRecognitionLike['onend'] = null;
    start() {
      startCount += 1;
    }
    stop() {}
    constructor() {
      lastRecognition = this;
    }
  }

  const fakeTrack = { stop() {} };
  const fakeStream = { getTracks: () => [fakeTrack] };
  Object.defineProperty(globalThis, 'navigator', {
    value: {
      mediaDevices: {
        getUserMedia: async () => fakeStream,
      },
    },
    configurable: true,
    writable: true,
  });
  g.window = {
    SpeechRecognition: MockSpeechRecognition,
    localStorage: {
      getItem: () => 'browser_only',
      setItem: () => {},
      removeItem: () => {},
    },
  };

  try {
    const controller = new KhutbahLiveController();
    const segments: KhutbahSegment[] = [];
    const interims: string[] = [];
    const errors: string[] = [];

    const started = await controller.start({
      targetLang: 'en',
      onSegment: (seg) => segments.push(seg),
      onInterimText: (text) => interims.push(text),
      onError: (msg) => errors.push(msg),
    });

    assert.equal(started, true);
    assert.ok(lastRecognition);
    const rec = lastRecognition as SpeechRecognitionLike;
    assert.equal(rec.lang, 'ar-SA');
    assert.equal(rec.continuous, true);
    assert.equal(rec.interimResults, true);
    assert.equal(startCount, 1);

    // Emit interim result
    rec.onresult?.({
      resultIndex: 0,
      results: {
        length: 1,
        0: { isFinal: false, 0: { transcript: 'الحمد لله' } },
      },
    });
    assert.deepEqual(interims, ['الحمد لله']);

    // Emit final result
    rec.onresult?.({
      resultIndex: 0,
      results: {
        length: 1,
        0: { isFinal: true, 0: { transcript: 'الحمد لله رب العالمين' } },
      },
    });
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(segments.length, 1);
    assert.equal(segments[0].arabicText, 'الحمد لله رب العالمين');

    // Simulate onend auto-restart while active
    rec.onend?.();
    await new Promise((r) => setTimeout(r, 300));
    assert.equal(startCount, 2);

    // Simulate permission denied error
    rec.onerror?.({ error: 'not-allowed' });
    assert.equal(errors.length, 1);
    assert.match(errors[0], /denied/i);

    controller.stop();
  } finally {
    g.window = prevWindow;
    if (prevNavDesc) {
      Object.defineProperty(globalThis, 'navigator', prevNavDesc);
    } else {
      delete g.navigator;
    }
  }
});
