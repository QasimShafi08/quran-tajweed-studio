import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { TajweedChunk, TajweedHead } from '@quran-lab/tajweedformer';
import {
  detectWordTajweedRules,
  analyzeAyahTajweed,
  segmentWordByTajweedRules,
  TAJWEED_FAMILY_COLORS,
  extract20msFrameTelemetry,
  computeCompositeWordScore,
  detectWaqfMarksInAyah,
  computeIbtidaResumptionIndex,
  lookupMakhrajSubstitutionTip,
  detectAcousticMakhrajSlip,
  findCharIndexInArabicWord,
  assessBarkNormalizedTafkheem,
  PersonalHarakahBeatTimer,
  MAKHRAJ_MINIMAL_PAIR_DRILLS,
  TAJWEED_DRILL_DECKS,
  recordTajweedDrillResult,
} from '../tajweedRules';
import { getEveryAyahAyahUrl } from '../audio/qariAudioResolver';
import {
  normalizeArabicForSearch,
  matchRecitedAyah,
} from '../search/voiceSearch';
import {
  findMutashabihatForAyah,
  computeMutashabihDiffMask,
} from '../../data/mutashabihat';
import {
  DIAGNOSTIC_STAGES,
  buildBaselineReport,
  type StageCaptureResult,
} from '../baselineDiagnostic';
import {
  TAJWEED_TEST_STAGES,
  getStagesForMode,
  buildTajweedTestReport,
  type TajweedTestStageResult,
} from '../tajweedTest';

function makeHead(frames: number, classes: number, values: Float32Array, frameMs = 20): TajweedHead {
  return {
    frames,
    classes,
    frameMs,
    values,
  } as unknown as TajweedHead;
}

function makeFakeChunk(headEntries: Record<string, TajweedHead>): TajweedChunk {
  const map = new Map<string, TajweedHead>(Object.entries(headEntries));
  return {
    heads: {
      get: (name: string) => map.get(name) ?? null,
    },
    decoded: {
      text: '',
      tokens: [],
      settled: 0,
      isFinal: false,
      words: [],
    },
  } as unknown as TajweedChunk;
}

test('Noon/Meem Mushaddadah, Noon Sakinah, Tanween & Izhar Mutlaq detection', () => {
  // Ghunnah Mushaddadah
  assert.ok(
    detectWordTajweedRules('إِنَّ', 0, 'اللَّهَ').some((r) => r.kind === 'ghunnah_mushaddadah')
  );
  assert.ok(
    detectWordTajweedRules('ثُمَّ', 0, 'كَلَّا').some((r) => r.kind === 'ghunnah_mushaddadah')
  );

  // Idgham bi Ghunnah
  assert.ok(
    detectWordTajweedRules('مَنْ', 0, 'يَقُولُ').some((r) => r.kind === 'idgham_bi_ghunnah')
  );
  assert.ok(
    detectWordTajweedRules('لَهَبٍ', 0, 'وَتَبَّ').some((r) => r.kind === 'idgham_bi_ghunnah')
  );

  // Idgham bila Ghunnah
  assert.ok(
    detectWordTajweedRules('مِنْ', 0, 'رَبِّهِمْ').some((r) => r.kind === 'idgham_bila_ghunnah')
  );

  // Iqlab
  assert.ok(detectWordTajweedRules('مِنْ', 0, 'بَعْدِ').some((r) => r.kind === 'iqlab'));

  // Ikhfa Haqiqi (inter-word & intra-word)
  assert.ok(detectWordTajweedRules('مِنْ', 0, 'شَرِّ').some((r) => r.kind === 'ikhfa_haqiqi'));
  assert.ok(detectWordTajweedRules('مِنْكُمْ', 0, 'مَنْ').some((r) => r.kind === 'ikhfa_haqiqi'));

  // Izhar Halqi
  assert.ok(detectWordTajweedRules('وَانْحَرْ', 0, undefined).some((r) => r.kind === 'izhar_halqi'));
  assert.ok(detectWordTajweedRules('مِنْ', 0, 'خَوْفٍ').some((r) => r.kind === 'izhar_halqi'));

  // Izhar Mutlaq 4 exceptions (must stay Izhar despite ي/و after نْ inside word)
  for (const w of ['الدُّنْيَا', 'بُنْيَانٌ', 'صِنْوَانٌ', 'قِنْوَانٌ']) {
    const rules = detectWordTajweedRules(w, 0);
    assert.ok(
      rules.some((r) => r.kind === 'izhar_halqi' && r.nameEn === 'Izhar Mutlaq'),
      `Expected Izhar Mutlaq on ${w}`
    );
  }
});

test('Meem Sakinah rules: Ikhfa Shafawi, Idgham Shafawi, Izhar Shafawi', () => {
  assert.ok(
    detectWordTajweedRules('تَرْمِيهِمْ', 0, 'بِحِجَارَةٍ').some((r) => r.kind === 'ikhfa_shafawi')
  );
  assert.ok(
    detectWordTajweedRules('لَهُمْ', 0, 'مَا').some((r) => r.kind === 'idgham_mithlayn_saghir')
  );
  assert.ok(detectWordTajweedRules('أَنْتُمْ', 0, 'فِيهَا').some((r) => r.kind === 'izhar_shafawi'));
});

test('Qalqalah Sughra & Kubra / Akbar detection', () => {
  const sughra = detectWordTajweedRules('يَلِدْ', 0, 'وَلَمْ', undefined, false);
  assert.ok(sughra.some((r) => r.kind === 'qalqalah_sughra'));

  const kubra = detectWordTajweedRules('أَحَدٌ', 3, undefined, 'اللَّهُ', true);
  assert.ok(kubra.some((r) => r.kind === 'qalqalah_kubra'));

  const akbar = detectWordTajweedRules('وَتَبَّ', 2, undefined, 'لَهَبٍ', true);
  assert.ok(akbar.some((r) => r.kind === 'qalqalah_kubra' && r.nameEn === 'Qalqalah Akbar'));
});

test('Tafkheem, Lam Jalalah, and Raa Ahkam detection', () => {
  // Isti'la rank + heavy Alif Maddiyah
  const sirat = detectWordTajweedRules('الصِّرَاطَ', 0);
  assert.ok(sirat.some((r) => r.kind === 'tafkheem_istila'));
  assert.ok(sirat.some((r) => r.kind === 'lam_shamsiyyah'));
  assert.ok(sirat.some((r) => r.kind === 'raa_ahkam'));

  // Lam Jalalah heavy vs light
  const heavyLam = detectWordTajweedRules('اللَّهُ', 1, 'الصَّمَدُ', 'هُوَ');
  assert.ok(
    heavyLam.some((r) => r.kind === 'lam_jalalah' && r.nameEn.includes('Heavy'))
  );

  const lightLam = detectWordTajweedRules('اللَّهِ', 1, 'الرَّحْمَٰنِ', 'بِسْمِ');
  assert.ok(
    lightLam.some((r) => r.kind === 'lam_jalalah' && r.nameEn.includes('Light'))
  );
});

test('Al-Madd complete taxonomy detection', () => {
  assert.ok(detectWordTajweedRules('الم', 0).some((r) => r.kind === 'madd_lazim_harfi'));
  assert.ok(
    detectWordTajweedRules('الضَّالِّينَ', 0, undefined, undefined, true).some(
      (r) => r.kind === 'madd_lazim_kalimi'
    )
  );
  assert.ok(detectWordTajweedRules('جَاءَ', 0).some((r) => r.kind === 'madd_wajib_muttasil'));
  assert.ok(
    detectWordTajweedRules('قُوا', 0, 'أَنفُسَكُمْ').some((r) => r.kind === 'madd_jaiz_munfasil')
  );
  assert.ok(
    detectWordTajweedRules('الْعَالَمِينَ', 3, undefined, 'رَبِّ', true).some(
      (r) => r.kind === 'madd_arid_lissukun'
    )
  );
  assert.ok(
    detectWordTajweedRules('خَوْفٍ', 5, undefined, 'مِنْ', true).some(
      (r) => r.kind === 'madd_arid_lissukun' && r.nameEn === 'Madd Leen'
    )
  );
  assert.ok(detectWordTajweedRules('قَالُوا', 0).some((r) => r.kind === 'madd_tabii'));
});

test('Hafs special Riwayah rules: Istiadhah/Basmalah, Sakt, Imalah, Tashil, Ishmam', () => {
  assert.ok(
    detectWordTajweedRules('بِسْمِ', 0, 'اللَّهِ').some((r) => r.kind === 'istiadhah_basmalah')
  );
  assert.ok(detectWordTajweedRules('بَلْ', 1, 'رَانَ').some((r) => r.kind === 'sakt_hafs'));
  assert.ok(detectWordTajweedRules('مَجْر۪ىٰهَا', 2).some((r) => r.kind === 'imalah_kubra'));
  assert.ok(detectWordTajweedRules('ءَا۬عْجَمِيٌّ', 1).some((r) => r.kind === 'tashil'));
  assert.ok(detectWordTajweedRules('تَأْمَنَّا', 1).some((r) => r.kind === 'ishmam_rawm'));
});

test('analyzeAyahTajweed aggregates rule counts across an ayah', () => {
  const analysis = analyzeAyahTajweed([
    'صِرَاطَ',
    'الَّذِينَ',
    'أَنْعَمْتَ',
    'عَلَيْهِمْ',
    'غَيْرِ',
    'الْمَغْضُوبِ',
    'عَلَيْهِمْ',
    'وَلَا',
    'الضَّالِّينَ',
  ]);
  assert.equal(analysis.words.length, 9);
  assert.ok((analysis.countsByKind.tafkheem_istila ?? 0) >= 1);
  assert.ok((analysis.countsByKind.madd_lazim_kalimi ?? 0) >= 1);
  assert.ok((analysis.countsByKind.izhar_halqi ?? 0) >= 1);
});

test('20ms frame telemetry & composite scoring work cleanly', () => {
  const ghunnahRule = detectWordTajweedRules('إِنَّ', 0, 'اللَّهَ');

  // Strong Ghunnah prob (~0.85) -> on_target
  const ghunnahVals = new Float32Array([0.15, 0.85, 0.15, 0.85]);
  // Tafkheem prob (~0.20)
  const tafkheemVals = new Float32Array([0.8, 0.2, 0.8, 0.2]);
  // Timing head: 10 frames of token 31 (vowel), 10*20ms = 200ms => 1.7 beats
  const classes = 40;
  const timingVals = new Float32Array(10 * classes).fill(-10);
  for (let f = 0; f < 10; f++) {
    timingVals[f * classes + 31] = -0.1;
  }
  // Inter1 head: consonant token 5 (tha) vs 4 (ta) within close margin
  const inter1Vals = new Float32Array(classes).fill(-10);
  inter1Vals[12] = -0.2; // dominant consonant with high exp(-0.2) clarity

  const chunk = makeFakeChunk({
    attr_ghunna: makeHead(2, 2, ghunnahVals),
    attr_tafkheem: makeHead(2, 2, tafkheemVals),
    timing_log_probs: makeHead(10, classes, timingVals, 20),
    inter1_log_probs: makeHead(1, classes, inter1Vals),
  });

  const snap = extract20msFrameTelemetry(chunk, ghunnahRule);
  assert.equal(snap.ghunnahAssessment, 'on_target');
  assert.equal(snap.maddBeats, 1.7);
  assert.ok((snap.consonantClarityPct ?? 0) > 70);

  // Check weak Ghunnah triggers penalty in composite score
  const weakGhunnahChunk = makeFakeChunk({
    attr_ghunna: makeHead(2, 2, new Float32Array([0.9, 0.1, 0.9, 0.1])),
  });
  const weakSnap = extract20msFrameTelemetry(weakGhunnahChunk, ghunnahRule);
  assert.equal(weakSnap.ghunnahAssessment, 'needs_nasal');

  const composite = computeCompositeWordScore({
    wordIndex: 0,
    rules: ghunnahRule,
    phonemeSettled: true,
    engineWordFlagged: false,
    engineSiteReasons: [],
    engineMaddRatio: null,
    engineMaddFlagged: false,
    engineQalqalahFlagged: false,
    telemetrySnapshot: weakSnap,
  });
  assert.ok(composite.score < 90);
  assert.ok(composite.reasons.some((r) => r.includes('Ghunnah')));
});

test('Baseline Diagnostic stages and report builder aggregate 6 axes and weakest priority', () => {
  assert.equal(DIAGNOSTIC_STAGES.length, 6);

  const stages: StageCaptureResult[] = DIAGNOSTIC_STAGES.map((stage) => ({
    stageId: stage.id,
    skipped: stage.optionalForBeginners ?? false,
    overallScore: stage.id === 'stage-extended-madd' ? 62 : 88,
    makharijScore: stage.targetAxes.includes('makharij') ? 89 : null,
    ghunnahScore: stage.targetAxes.includes('ghunnah') ? 84 : null,
    maddScore: stage.targetAxes.includes('madd')
      ? stage.id === 'stage-extended-madd'
        ? 58
        : 74
      : null,
    tafkheemScore: stage.targetAxes.includes('tafkheem') ? 91 : null,
    qalqalahScore: stage.targetAxes.includes('qalqalah') ? 86 : null,
    hafsSpecialScore: null,
    heardText: stage.arabic,
    notes: [],
  }));

  const report = buildBaselineReport(stages, 1);
  assert.equal(report.attemptNumber, 1);
  assert.equal(report.axes.length, 6);
  assert.equal(report.weakestAxis, 'madd');
  const maddAxis = report.axes.find((a) => a.axis === 'madd');
  assert.equal(maddAxis?.score, 69);
  const hafsAxis = report.axes.find((a) => a.axis === 'hafs_special');
  assert.equal(hafsAxis?.score, null);
});

test('Comprehensive Tajweed Test modes, all 4 Hafs Saktat, and weak-point summary', () => {
  assert.equal(TAJWEED_TEST_STAGES.length, 12);
  assert.equal(getStagesForMode('quick').length, 6);
  assert.equal(getStagesForMode('comprehensive').length, 12);

  // Verify all 4 canonical Hafs Saktat detect sakt_hafs cleanly
  assert.ok(detectWordTajweedRules('عِوَجَا', 3, 'قَيِّمًا').some((r) => r.kind === 'sakt_hafs'));
  assert.ok(detectWordTajweedRules('مَرْقَدِنَا', 3, 'هَٰذَا').some((r) => r.kind === 'sakt_hafs'));
  assert.ok(detectWordTajweedRules('مَنْ', 1, 'رَاقٍ').some((r) => r.kind === 'sakt_hafs'));
  assert.ok(detectWordTajweedRules('بَلْ', 1, 'رَانَ').some((r) => r.kind === 'sakt_hafs'));

  const results: TajweedTestStageResult[] = TAJWEED_TEST_STAGES.map((st) => ({
    stageId: st.id,
    stageNumber: st.stageNumber,
    title: st.title,
    axis: st.axis,
    atlasAnchor: st.atlasAnchor,
    surah: st.surah,
    ayah: st.ayah,
    skipped: false,
    score: st.stageNumber === 11 ? 59 : 92,
    ghunnahPct: 75,
    tafkheemPct: 72,
    maddBeatsObserved: st.stageNumber === 11 ? 4.1 : 2.0,
    targetMaddBeats: st.stageNumber === 11 ? 6 : null,
    consonantClarityPct: 86,
    heardText: st.arabic,
    weakPoints:
      st.stageNumber === 11
        ? ['Madd Lazim Harfi cut short at 4.1/6 beats']
        : ['Clean rule execution across detected Tajweed sites.'],
  }));

  const report = buildTajweedTestReport('comprehensive', results, 1);
  assert.equal(report.weakPointsSummary.length, 1);
  assert.equal(report.weakPointsSummary[0].stageId, 'hafs-11-madd-extended');
  assert.equal(report.lowestStage?.surah, 2);
  assert.equal(report.lowestStage?.ayah, 1);
});

test('Waqf stopping symbols and Ibtida resumption calculation', () => {
  // Valid Waqf Awla (قلى / \u06D7) and Prohibited Waqf Mamnu' (لا / \u06D9)
  const words = ['ذَٰلِكَ', 'الْكِتَابُ', 'لَا', 'رَيْبَ\u06D9', 'فِيهِ\u06DA', 'هُدًى', 'لِّلْمُتَّقِينَ'];
  const waqfMap = detectWaqfMarksInAyah(words);
  assert.equal(waqfMap.get(3)?.mark, 'mamnu');
  assert.equal(waqfMap.get(4)?.mark, 'jaiz');

  // Stopping at permissible Waqf (ج at index 4) resumes cleanly at index 5 (هُدًى)
  const validStop = computeIbtidaResumptionIndex(words, 4);
  assert.equal(validStop.usedValidWaqf, true);
  assert.equal(validStop.resumeWordIndex, 5);

  // Stopping at prohibited Waqf (لا at index 3) must NOT resume after it — rewinds before it
  const badStop = computeIbtidaResumptionIndex(words, 3);
  assert.equal(badStop.usedValidWaqf, false);
  assert.ok(badStop.resumeWordIndex <= 2);

  // Mid-phrase pause before continuation particle rewinds past particle
  const particleWords = ['كَانَ', 'فِي', 'الْمَسْجِدِ', 'رَجُلٌ'];
  const midPause = computeIbtidaResumptionIndex(particleWords, 2); // paused at الْْمَسْجِدِ, prev word is فِي
  assert.equal(midPause.usedValidWaqf, false);
  assert.equal(midPause.resumeWordIndex, 0); // backs up before فِي
});

test('Mutashabihat lookup and differing-word diff mask', () => {
  const falaqMatches = findMutashabihatForAyah(113, 1);
  assert.equal(falaqMatches.length, 1);
  assert.equal(falaqMatches[0].twin.surah, 114);
  assert.equal(falaqMatches[0].twin.ayah, 1);

  const mask = computeMutashabihDiffMask(
    falaqMatches[0].current.arabic,
    falaqMatches[0].twin.arabic
  );
  // Words in 114:1 are ['قُلْ', 'أَعُوذُ', 'بِرَبِّ', 'النَّاسِ'] -> only the last word differs
  assert.deepEqual(mask, [false, false, false, true]);

  const baqarahSpring = findMutashabihatForAyah(2, 60);
  assert.equal(baqarahSpring.length, 1);
  assert.equal(baqarahSpring[0].twin.surah, 7);
  const springMask = computeMutashabihDiffMask(
    baqarahSpring[0].current.arabic,
    baqarahSpring[0].twin.arabic
  );
  assert.equal(springMask[0], true); // فَانبَجَسَتْ differs from فَانفَجَرَتْ
});

test('Letter-level Tajweed spans cover trigger grapheme clusters with exact colors & lossless joining', () => {
  // Word with Tafkheem (ص), Madd Tabi'i (ا), and Qalqalah Kubra (ط) at end of ayah: الصِّرَاطَ -> let's test يَخْلُقُ / قُلْ / صِرَاطَ / إِنَّا
  const words = ['إِنَّا', 'أَعْطَيْنَاكَ', 'الْكَوْثَرَ', 'قُلْ', 'أَحَدٌ', 'أَحَدْ'];
  const analysis = analyzeAyahTajweed(words);

  // إِنَّا -> Noon Mushaddadah in Emerald (#236B4E) + Jaiz Munfasil / Madd Tabii in Ochre (#B57C24)
  const innaSpans = analysis.words[0].letterSpans;
  const ghunnahSpan = innaSpans.find((s) => s.rule.kind === 'ghunnah_mushaddadah');
  assert.ok(ghunnahSpan);
  assert.equal(ghunnahSpan.colorHex, TAJWEED_FAMILY_COLORS.nasal);
  assert.equal(ghunnahSpan.colorHex, '#236B4E');
  assert.ok(words[0].slice(ghunnahSpan.startChar, ghunnahSpan.endChar).startsWith('ن'));

  // Reconstructing segments concatenated must reproduce the exact input word character-for-character
  const segs = segmentWordByTajweedRules(words[0], analysis.words[0].rules);
  assert.equal(segs.map((s) => s.text).join(''), words[0]);
  assert.ok(segs.some((s) => s.colorHex === '#236B4E'));
  assert.ok(segs.some((s) => s.colorHex === '#B57C24'));

  // Qalqalah Kubra on final دْ -> Vermilion (#A8382B)
  const qalSpan = analysis.words[5].letterSpans.find((s) => s.rule.kind === 'qalqalah_kubra');
  assert.ok(qalSpan);
  assert.equal(qalSpan.colorHex, '#A8382B');
  assert.ok(words[5].slice(qalSpan.startChar, qalSpan.endChar).includes('د'));

  // Tafkheem on صِرَاطَ -> Cobalt/Slate (#2B5B84) on ص/ط without coloring light ر/ا
  const siratRules = detectWordTajweedRules('صِرَاطَ', 0);
  const tafkheemRule = siratRules.find((r) => r.kind === 'tafkheem_istila');
  assert.ok(tafkheemRule);
  assert.equal(tafkheemRule.colorHex, '#2B5B84');
  assert.ok(tafkheemRule.span.charEnd < 'صِرَاطَ'.length);
});

test('Voice Search normalization and fuzzy trigram + Levenshtein matching across ayahs', () => {
  assert.equal(
    normalizeArabicForSearch('إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ'),
    'اياك نعبد واياك نستعين'
  );
  assert.equal(normalizeArabicForSearch('عَلَىٰ'), 'علي');

  // Exact/slightly noisy spoken excerpt matching Ayat al-Kursi (2:255)
  const kursiMatches = matchRecitedAyah('اللَّهُ لَا إِلَهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ');
  assert.ok(kursiMatches.length > 0);
  assert.equal(kursiMatches[0].surah, 2);
  assert.equal(kursiMatches[0].ayah, 255);
  assert.ok(kursiMatches[0].confidencePct >= 65);

  // Spoken phrase matching Surah Al-Fatihah 1:5 with minor ASR omission
  const fatihahMatches = matchRecitedAyah('اياك نعبد واياك نستعين');
  assert.ok(fatihahMatches.length > 0);
  assert.equal(fatihahMatches[0].surah, 1);
  assert.equal(fatihahMatches[0].ayah, 5);
});

test('Makhraj letter substitution rules cover Isti-la, Halq, Lathawiyyah & acoustic F2 thinning', () => {
  // 1. Emphatic-to-plain (ص->س, ق->ك, ط->ت)
  const sadRule = lookupMakhrajSubstitutionTip('ص', 'س');
  assert.ok(sadRule);
  assert.equal(sadRule.group, 'isti_la');
  assert.match(sadRule.tip, /Tafkheem/i);

  const qafRule = lookupMakhrajSubstitutionTip('ق', 'ك');
  assert.ok(qafRule);
  assert.match(qafRule.tip, /soft palate/i);

  const taaRule = lookupMakhrajSubstitutionTip('ط', 'ت');
  assert.ok(taaRule);
  assert.match(taaRule.tip, /Itbaq|Tafkheem/i);

  // Acoustic F2 > 1450 Hz on emphatic word flags Isti'la thinning
  const acousticSlip = detectAcousticMakhrajSlip('الصِّرَاطَ', { f1Hz: 480, f2Hz: 1620 });
  assert.ok(acousticSlip);
  assert.equal(acousticSlip.expectedChar, 'ص');
  assert.equal(acousticSlip.inferredHeardChar, 'س');

  // 2. Throat letters (ح->هـ, ع->أ)
  const haaRule = lookupMakhrajSubstitutionTip('ح', 'هـ');
  assert.ok(haaRule);
  assert.equal(haaRule.group, 'halq');

  const aynRule = lookupMakhrajSubstitutionTip('ع', 'أ');
  assert.ok(aynRule);
  assert.equal(aynRule.group, 'halq');

  // 3. Interdental swaps (ث->س, ذ->ز)
  const thaRule = lookupMakhrajSubstitutionTip('ث', 'س');
  assert.ok(thaRule);
  assert.equal(thaRule.group, 'lathawiyyah');

  const dhalRule = lookupMakhrajSubstitutionTip('ذ', 'ز');
  assert.ok(dhalRule);
  assert.equal(dhalRule.group, 'lathawiyyah');

  // 4. Exact character index lookup inside Uthmani word
  assert.equal(findCharIndexInArabicWord('صِرَاطَ', 'ص'), 0);
  assert.equal(findCharIndexInArabicWord('الْمُسْتَقِيمَ', 'ق'), 9);
});

test('Bark-scale normalization, adaptive Harakah beat scaling (2/4/6) & minimal-pair Makhraj drills', () => {
  // 1. Bark-scale vocal-tract normalization across adult male vs. female/younger voice
  const maleHeavy = assessBarkNormalizedTafkheem('الصِّرَاطَ', { f1Hz: 520, f2Hz: 1080 });
  const femaleHeavy = assessBarkNormalizedTafkheem('الصِّرَاطَ', { f1Hz: 650, f2Hz: 1260 });
  assert.ok(maleHeavy && femaleHeavy);
  assert.equal(maleHeavy.classification, 'on_target');
  assert.equal(femaleHeavy.classification, 'on_target');

  const thinnedIstiLa = assessBarkNormalizedTafkheem('الصِّرَاطَ', { f1Hz: 420, f2Hz: 1750 });
  assert.ok(thinnedIstiLa);
  assert.equal(thinnedIstiLa.classification, 'too_light');

  // 2. Adaptive Personal Harakah Beat Timer (clamped 110ms-220ms) & 2/4/6 beat scaling
  const timer = new PersonalHarakahBeatTimer();
  timer.observeShortVowelDuration(90); // clamps to 110ms
  assert.equal(timer.getHarakahMs(), 110);
  assert.equal(timer.getProportionalTargetMs(2), 220);
  assert.equal(timer.getProportionalTargetMs(4), 440);
  assert.equal(timer.getProportionalTargetMs(6), 660);

  const madd4 = timer.scoreSustainedDuration(440, 4);
  assert.equal(madd4.status, 'on_target');
  assert.equal(madd4.fillPct, 100);

  const madd6Short = timer.scoreSustainedDuration(330, 6);
  assert.equal(madd6Short.status, 'short');
  assert.equal(madd6Short.fillPct, 50);

  // 3. Minimal-pair Makhraj drills & persistent drill deck mastery
  assert.equal(MAKHRAJ_MINIMAL_PAIR_DRILLS.length, 9);
  assert.equal(TAJWEED_DRILL_DECKS.length, 5);
  const updated = recordTajweedDrillResult('qalqalah', true);
  assert.ok(updated.qalqalah.attempts >= 1);
  assert.equal(updated.qalqalah.accuracyPct, 100);
});

test('Tajweed Lab rule examples, drill decks, and Makhraj pairs map (surah, ayah) to exact EveryAyah SSSAAA.mp3 and verse text', () => {
  const indexPath = path.resolve(process.cwd(), 'public/data/quran-search-index.json');
  const verseRows = JSON.parse(fs.readFileSync(indexPath, 'utf8')) as Array<
    [number, number, string, string]
  >;
  const findVerseText = (surah: number, ayah: number): string | undefined =>
    verseRows.find((row) => row[0] === surah && row[1] === ayah)?.[3];

  const expectedKey = (s: number, a: number) =>
    `${String(s).padStart(3, '0')}${String(a).padStart(3, '0')}.mp3`;

  for (const stage of TAJWEED_TEST_STAGES) {
    const url = getEveryAyahAyahUrl('Husary_128kbps', stage.surah, stage.ayah);
    assert.ok(
      url.endsWith(`/Husary_128kbps/${expectedKey(stage.surah, stage.ayah)}`),
      `Stage ${stage.id} expected ${expectedKey(stage.surah, stage.ayah)}, got ${url}`
    );
    const indexText = findVerseText(stage.surah, stage.ayah);
    assert.ok(indexText, `Missing verse ${stage.surah}:${stage.ayah} in search index`);
    assert.ok(
      normalizeArabicForSearch(indexText).includes(
        normalizeArabicForSearch(stage.arabic).slice(0, 10)
      ),
      `Stage ${stage.id} text mismatch for ${stage.surah}:${stage.ayah}`
    );
  }

  for (const deck of TAJWEED_DRILL_DECKS) {
    for (const v of deck.sampleVerses) {
      assert.ok(v.arabicText.trim().length > 0, `Missing arabicText on ${deck.id} ${v.surah}:${v.ayah}`);
      const url = getEveryAyahAyahUrl('Husary_128kbps', v.surah, v.ayah);
      assert.ok(
        url.endsWith(`/Husary_128kbps/${expectedKey(v.surah, v.ayah)}`),
        `Deck ${deck.id} expected ${expectedKey(v.surah, v.ayah)}, got ${url}`
      );
      const indexText = findVerseText(v.surah, v.ayah);
      assert.ok(indexText, `Missing verse ${v.surah}:${v.ayah} in search index`);
      assert.ok(
        normalizeArabicForSearch(indexText).includes(
          normalizeArabicForSearch(v.arabicText).slice(0, 10)
        ),
        `Deck ${deck.id} text mismatch for ${v.surah}:${v.ayah}`
      );
    }
  }

  for (const drill of MAKHRAJ_MINIMAL_PAIR_DRILLS) {
    assert.ok(
      getEveryAyahAyahUrl('Husary_128kbps', drill.surah, drill.ayah).endsWith(
        `/Husary_128kbps/${expectedKey(drill.surah, drill.ayah)}`
      )
    );
    assert.ok(
      getEveryAyahAyahUrl('Husary_128kbps', drill.contrastSurah, drill.contrastAyah).endsWith(
        `/Husary_128kbps/${expectedKey(drill.contrastSurah, drill.contrastAyah)}`
      )
    );
  }
});
