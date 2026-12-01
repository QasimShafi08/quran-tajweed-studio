import assert from 'node:assert/strict';
import test from 'node:test';
import type { TajweedChunk, TajweedHead, TajweedHeads } from '@quran-lab/tajweedformer';
import {
  analyzeAyahTajweed,
  detectWordTajweedRules,
  extract20msFrameTelemetry,
  computeCompositeWordScore,
} from '../tajweedRules';

function makeHead(
  name: string,
  kind: 'ctc' | 'attribute',
  frameMs: number,
  frames: number,
  classes: number,
  fillFn: (frame: number, cls: number) => number
): TajweedHead {
  const values = new Float32Array(frames * classes);
  for (let f = 0; f < frames; f++) {
    for (let c = 0; c < classes; c++) {
      values[f * classes + c] = fillFn(f, c);
    }
  }
  return { name, kind, frameMs, frames, classes, values };
}

function makeMockChunk(headsMap: Record<string, TajweedHead | null>): TajweedChunk {
  const heads = {
    names: Object.keys(headsMap),
    get: (name: string) => headsMap[name] ?? null,
    greedy: () => [],
    decoded: () => ({
      text: '',
      tokens: [],
      words: [],
      frames: [],
      settled: 0,
      isFinal: false,
    }),
  } as unknown as TajweedHeads;

  return {
    index: 0,
    startMs: 0,
    endMs: 320,
    firstFrame: 0,
    backend: { kind: 'cpu', name: 'wasm', stage: 'cpu', reason: null },
    speech: true,
    heads,
    decoded: {
      text: '',
      tokens: [],
      words: [],
      frames: [],
      settled: 0,
      isFinal: false,
    },
  };
}

test('detectWordTajweedRules detects all 10 orthographic Tajweed rule categories', () => {
  // 1. Ghunnah (Noon & Meem Mushaddadah)
  assert.ok(detectWordTajweedRules('إِنَّ', 0, 'اللَّهَ').some((r) => r.kind === 'ghunnah'));
  assert.ok(detectWordTajweedRules('ثُمَّ', 0, 'كَلَّا').some((r) => r.kind === 'ghunnah'));

  // 2. Iqlab (Noon Sakinah / Tanween before Ba)
  assert.ok(detectWordTajweedRules('لَيُنبَذَنَّ', 0, 'فِي').some((r) => r.kind === 'iqlab'));
  assert.ok(detectWordTajweedRules('مِنْ', 0, 'بَعْدِ').some((r) => r.kind === 'iqlab'));

  // 3. Idgham with Ghunnah (Noon Sakinah / Tanween before ي ن م و)
  assert.ok(detectWordTajweedRules('مَنْ', 0, 'يَقُولُ').some((r) => r.kind === 'idgham_ghunnah'));
  assert.ok(detectWordTajweedRules('لَهَبٍ', 0, 'وَتَبَّ').some((r) => r.kind === 'idgham_ghunnah'));

  // 4. Idgham Bila Ghunnah (Noon Sakinah / Tanween before ل ر)
  assert.ok(detectWordTajweedRules('مِنْ', 0, 'رَّبِّهِمْ').some((r) => r.kind === 'idgham_bila_ghunnah'));
  assert.ok(detectWordTajweedRules('غَفُورٌ', 0, 'رَّحِيمٌ').some((r) => r.kind === 'idgham_bila_ghunnah'));

  // 5. Ikhfa Haqiqi (Noon Sakinah / Tanween before 15 letters)
  assert.ok(detectWordTajweedRules('مِنْ', 0, 'شَرِّ').some((r) => r.kind === 'ikhfa'));
  assert.ok(detectWordTajweedRules('كُنتُمْ', 0, 'بِهِ').some((r) => r.kind === 'ikhfa'));
  assert.ok(detectWordTajweedRules('مِنْكُمْ', 0, 'مَنْ').some((r) => r.kind === 'ikhfa'));

  // 6. Izhar Halqi (Noon Sakinah / Tanween before throat letters ء ه ع ح غ خ)
  assert.ok(detectWordTajweedRules('وَانْحَرْ', 0, undefined).some((r) => r.kind === 'izhar'));
  assert.ok(detectWordTajweedRules('مِنْ', 0, 'خَوْفٍ').some((r) => r.kind === 'izhar'));

  // 7. Qalqalah (Sughra mid-word & Kubra at end of ayah)
  const sughra = detectWordTajweedRules('يَدْخُلُونَ', 0, 'فِي', undefined, false);
  assert.ok(sughra.some((r) => r.kind === 'qalqalah' && r.nameEn.includes('Sughra')));
  const kubra = detectWordTajweedRules('أَحَدٌ', 3, undefined, 'اللَّهُ', true);
  assert.ok(kubra.some((r) => r.kind === 'qalqalah' && r.nameEn.includes('Kubra')));

  // 8. Tafkheem (Isti'la letters & heavy Raa / Allah)
  assert.ok(detectWordTajweedRules('الصِّرَاطَ', 0).some((r) => r.kind === 'tafkheem'));
  assert.ok(detectWordTajweedRules('اللَّهُ', 0, 'الصَّمَدُ', 'هُوَ').some((r) => r.kind === 'tafkheem'));

  // 9. Madd Tabi'i (2 beats)
  assert.ok(detectWordTajweedRules('قَالَ', 0).some((r) => r.kind === 'madd_tabii'));
  assert.ok(detectWordTajweedRules('فِي', 0).some((r) => r.kind === 'madd_tabii'));

  // 10. Madd Far'i (4-6 beats)
  assert.ok(detectWordTajweedRules('جَاءَ', 0).some((r) => r.kind === 'madd_farai'));
  assert.ok(detectWordTajweedRules('الضَّالِّينَ', 0).some((r) => r.kind === 'madd_farai'));
});

test('analyzeAyahTajweed summarizes ayah word rules and counts', () => {
  const analysis = analyzeAyahTajweed(['بِسْمِ', 'اللَّهِ', 'الرَّحْمَٰنِ', 'الرَّحِيمِ']);
  assert.equal(analysis.words.length, 4);
  assert.ok(analysis.countsByKind.tafkheem >= 1);
  assert.ok(analysis.countsByKind.madd_tabii >= 1 || analysis.countsByKind.madd_farai >= 1);
});

test('extract20msFrameTelemetry computes Ghunnah, Tafkheem, 120ms Madd beats, and Makhraj hints', () => {
  // 12 consecutive frames of long vowel aa (token 34) at 20ms/frame = 240ms = 2.0 beats
  const timingHead = makeHead('timing_log_probs', 'ctc', 20, 16, 38, (f, c) => {
    if (f < 12) return c === 34 ? -0.05 : -10;
    return c === 0 ? -0.05 : -10;
  });

  // High ghunnah (0.85) and low tafkheem (0.15)
  const ghunnahHead = makeHead('attr_ghunna', 'attribute', 20, 10, 2, (_f, c) =>
    c === 1 ? 0.85 : 0.15
  );
  const tafkheemHead = makeHead('attr_tafkheem', 'attribute', 20, 10, 2, (_f, c) =>
    c === 1 ? 0.15 : 0.85
  );

  // inter1_log_probs: top1 = س (id 13, lp = -0.3), runner-up = ص (id 15, lp = -0.9) -> margin 0.6 < 1.2
  const inter1Head = makeHead('inter1_log_probs', 'ctc', 40, 4, 38, (_f, c) => {
    if (c === 13) return -0.3;
    if (c === 15) return -0.9;
    return -12;
  });

  const chunk = makeMockChunk({
    attr_ghunna: ghunnahHead,
    attr_tafkheem: tafkheemHead,
    timing_log_probs: timingHead,
    inter1_log_probs: inter1Head,
  });

  const rules = detectWordTajweedRules('الصِّرَاطَ', 0);
  const ghunnahRules = detectWordTajweedRules('إِنَّ', 0);

  const tel1 = extract20msFrameTelemetry(chunk, ghunnahRules);
  assert.equal(tel1.ghunnahPct, 85);
  assert.equal(tel1.ghunnahAssessment, 'on_target');
  assert.equal(tel1.maddBeats, 2);
  assert.equal(tel1.consonantClarityPct, Math.round(Math.exp(-0.3) * 100));
  assert.ok(tel1.makhrajHint?.includes('ص'));

  // Test tafkheem too light on الصراط
  const tel2 = extract20msFrameTelemetry(chunk, rules);
  assert.equal(tel2.tafkheemPct, 15);
  assert.equal(tel2.tafkheemAssessment, 'too_light');

  // Test EMA smoothing across two chunks
  const tel3 = extract20msFrameTelemetry(chunk, rules, { ghunnah: 0.25, tafkheem: 0.75 });
  // EMA: 0.45 * 0.85 + 0.55 * 0.25 = 0.52 -> 52%
  assert.equal(tel3.ghunnahPct, 52);
});

test('computeCompositeWordScore produces accurate status and human-readable reasons', () => {
  const maddRule = detectWordTajweedRules('قَالَ', 0).find((r) => r.kind === 'madd_tabii')!;
  const res = computeCompositeWordScore({
    wordIndex: 0,
    rules: [maddRule],
    phonemeSettled: true,
    engineWordFlagged: false,
    engineSiteReasons: [],
    engineMaddRatio: 1.1,
    engineMaddFlagged: true,
    engineQalqalahFlagged: false,
    telemetrySnapshot: null,
  });

  assert.equal(res.status, 'needs_polish');
  assert.equal(res.score, 75);
  assert.ok(res.reasons[0].includes('Madd'));
});
