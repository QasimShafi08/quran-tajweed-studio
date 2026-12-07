import type { MaqamType } from '../../types/quran';
import { median } from './dspUtils';

export interface MaqamRunnerUp {
  id: MaqamType;
  maqam: string;
  arabicName: string;
  confidence: number;
}

export interface MaqamIdentificationResult {
  id: MaqamType;
  primaryMaqam: string;
  arabicName: string;
  confidence: number;
  runnerUp: MaqamRunnerUp;
  tonicHz: number;
  jinsDegreesCents: number[];
  characterNote: string;
  histogram24: number[];
  stabilityPct?: number;
  voicedFrameCount?: number;
}

export interface MaqamJinsTemplate {
  id: MaqamType;
  primaryMaqam: string;
  arabicName: string;
  jinsDegreesCents: number[];
  characterNote: string;
  phrasingGuidance: string;
}

export const MAQAM_JINS_TEMPLATES: MaqamJinsTemplate[] = [
  {
    id: 'bayati',
    primaryMaqam: 'Bayati',
    arabicName: 'بياتي',
    jinsDegreesCents: [0, 150, 300, 500],
    characterNote: 'Balanced meditative step with tender half-flat 2nd cadence',
    phrasingGuidance:
      'Settle gently on the tonic (Qarar 0¢), step softly into the half-flat second (+150¢) on sustained vowels, and resolve phrases downward back to 0¢.',
  },
  {
    id: 'rast',
    primaryMaqam: 'Rast',
    arabicName: 'راست',
    jinsDegreesCents: [0, 200, 350, 500],
    characterNote: 'Measured upright poise anchored around neutral 3rd (+350¢) & 4th (+500¢)',
    phrasingGuidance:
      'Maintain a clear whole-step rise (+200¢), poise steadily on the neutral third (+350¢) without pulling flat to +300¢, and close Ayah endings calmly at the Qarar.',
  },
  {
    id: 'hijaz',
    primaryMaqam: 'Hijaz',
    arabicName: 'حجاز',
    jinsDegreesCents: [0, 100, 400, 500],
    characterNote: 'Expressive augmented-2nd phrasing (+100¢ to +400¢ leap) with solemn gravity',
    phrasingGuidance:
      'Hold the compressed minor second (+100¢) cleanly before stepping across the wide gap (+400¢) during emphatic Madd syllables, then descend smoothly through +100¢ to 0¢.',
  },
  {
    id: 'nahawand',
    primaryMaqam: 'Nahawand',
    arabicName: 'نهاوند',
    jinsDegreesCents: [0, 200, 300, 500],
    characterNote: 'Reflective minor-mode contour around +200¢ whole-step & +300¢ minor third',
    phrasingGuidance:
      'Establish the crisp +200¢ second above the Qarar before leaning expressively into +300¢ on contemplative phrases, keeping Waqf endings grounded on 0¢.',
  },
  {
    id: 'saba',
    primaryMaqam: 'Saba',
    arabicName: 'صبا',
    jinsDegreesCents: [0, 150, 300, 400],
    characterNote: 'Compressed plaintive span ending on diminished 4th (+400¢) with heart-rending poignancy',
    phrasingGuidance:
      'Keep upper excursions compact within +300¢ to +400¢ (avoiding a high +500¢ fourth), inflectionally returning through the tender +150¢ half-flat second.',
  },
  {
    id: 'sikah',
    primaryMaqam: 'Sikah',
    arabicName: 'سيكاه',
    jinsDegreesCents: [0, 150, 350, 500],
    characterNote: 'Elevated floating neutral-interval ascent (+150¢ & +350¢) with luminous clarity',
    phrasingGuidance:
      'Anchor phrases on an unhurried tonic, suspend lightly at +150¢ and +350¢ rather than locking to tempered semitones, and taper breath evenly toward phrase stops.',
  },
  {
    id: 'ajam',
    primaryMaqam: 'Ajam',
    arabicName: 'عجم',
    jinsDegreesCents: [0, 200, 400, 500],
    characterNote: 'Bright declamatory tetrachord (+200¢, +400¢, +500¢) with crisp vocal openness',
    phrasingGuidance:
      'Project the wide major third (+400¢) cleanly without sagging flat, rising clearly to +500¢ on emphasized syllables and landing decisively back on 0¢.',
  },
  {
    id: 'kurd',
    primaryMaqam: 'Kurd',
    arabicName: 'كرد',
    jinsDegreesCents: [0, 100, 300, 500],
    characterNote: 'Gentle descending stepwise phrasing anchored on minor 2nd (+100¢) & minor 3rd (+300¢)',
    phrasingGuidance:
      'Begin calmly around +300¢ or +500¢ and step downward through the soft +100¢ half-step into the Qarar without forced vibrato.',
  },
];

const MAQAM_DESCRIPTORS: Record<MaqamType, { label: string; descriptor: string }> = Object.fromEntries(
  MAQAM_JINS_TEMPLATES.map((t) => [t.id, { label: t.primaryMaqam, descriptor: t.characterNote }])
) as Record<MaqamType, { label: string; descriptor: string }>;

/**
 * 24-bin quarter-tone pitch-class histogram (50-cent resolution) and lower-Jins
 * Arabic Maqam identifier over raw voiced F0 frames. Runs 100% browser-native.
 */
export function identifyMaqam(f0Frames: (number | null)[]): MaqamIdentificationResult {
  const voiced = f0Frames.filter(
    (f): f is number => typeof f === 'number' && Number.isFinite(f) && f >= 55 && f <= 620
  );

  if (voiced.length < 4) {
    const bayati = MAQAM_JINS_TEMPLATES[0];
    const rast = MAQAM_JINS_TEMPLATES[1];
    return {
      id: bayati.id,
      primaryMaqam: bayati.primaryMaqam,
      arabicName: bayati.arabicName,
      confidence: 0,
      runnerUp: {
        id: rast.id,
        maqam: rast.primaryMaqam,
        arabicName: rast.arabicName,
        confidence: 0,
      },
      tonicHz: voiced.length > 0 ? Number(median(voiced).toFixed(1)) : 150,
      jinsDegreesCents: bayati.jinsDegreesCents,
      characterNote: bayati.characterNote,
      histogram24: new Array<number>(24).fill(0),
      stabilityPct: 0,
      voicedFrameCount: voiced.length,
    };
  }

  const absCentsList = voiced.map((f) => (((1200 * Math.log2(f)) % 1200) + 1200) % 1200);
  const absBins = absCentsList.map((c) => Math.round(c / 50) % 24);

  // Build weighted duration histogram + final cadential resting histogram (Qarar cue)
  const durationHist = new Array<number>(24).fill(0);
  const cadenceHist = new Array<number>(24).fill(0);
  const tailStart = Math.max(0, voiced.length - Math.max(3, Math.round(voiced.length * 0.18)));

  let totalDurWeight = 0;
  let totalCadenceWeight = 0;

  for (let i = 0; i < voiced.length; i++) {
    const bin = absBins[i];
    // Slightly higher weight for steady held pitches vs fleeting pitch-glide transitions
    const isSteady =
      i > 0 && Math.abs(voiced[i] - voiced[i - 1]) / Math.max(1, voiced[i]) < 0.035;
    const durW = isSteady ? 1.15 : 0.85;
    durationHist[bin] += durW;
    totalDurWeight += durW;

    if (i >= tailStart) {
      const progress = (i - tailStart) / Math.max(1, voiced.length - 1 - tailStart);
      const cadW = 1.0 + progress * 1.4; // Final resting pitch receives highest Qarar weight
      cadenceHist[bin] += cadW;
      totalCadenceWeight += cadW;
    }
  }

  if (totalDurWeight > 0) {
    for (let b = 0; b < 24; b++) durationHist[b] /= totalDurWeight;
  }
  if (totalCadenceWeight > 0) {
    for (let b = 0; b < 24; b++) cadenceHist[b] /= totalCadenceWeight;
  }

  // Estimate Tonic (Qarar) combining overall weighted duration + final cadential resting pitch
  let bestTonicBin = 0;
  let bestQararScore = -1;
  for (let b = 0; b < 24; b++) {
    const qararScore = 0.44 * durationHist[b] + 0.56 * cadenceHist[b];
    if (qararScore > bestQararScore) {
      bestQararScore = qararScore;
      bestTonicBin = b;
    }
  }

  // Compute tonicHz cleanly from voiced frames matching the Qarar bin (in primary vocal register)
  const tonicFreqs = voiced.filter((_, idx) => absBins[idx] === bestTonicBin);
  const tonicHz = Number(median(tonicFreqs.length > 0 ? tonicFreqs : voiced).toFixed(1));

  // Rotate 24-bin histogram so bin 0 = Qarar (tonic) and bin k = k * 50 cents above Qarar
  const alignedHist = new Array<number>(24).fill(0);
  for (let k = 0; k < 24; k++) {
    alignedHist[k] = Number(durationHist[(bestTonicBin + k) % 24].toFixed(4));
  }

  // Focus lower-Jins comparison on [0..550¢] (bins 0..11) where all 8 canonical Ajnas live
  const jinsVec = alignedHist.slice(0, 12);
  let obsNormSq = 0;
  for (let k = 0; k < 12; k++) obsNormSq += jinsVec[k] * jinsVec[k];
  const obsNorm = Math.sqrt(Math.max(1e-12, obsNormSq));

  const scored = MAQAM_JINS_TEMPLATES.map((tpl) => {
    const templateBins = new Set(tpl.jinsDegreesCents.map((c) => Math.round(c / 50) % 24));
    const vec = new Array<number>(12).fill(0);

    for (const tb of templateBins) {
      if (tb < 12) {
        // Shared root tonic (0¢) carries slightly lower discriminant weight than unique upper Jins steps
        vec[tb] = tb === 0 ? 0.65 : 1.0;
      }
    }
    // Gentle ±50¢ halo for slight natural vibrato tolerances without collapsing quarter-tone distinctions
    for (const tb of templateBins) {
      for (const delta of [-1, 1]) {
        const nb = tb + delta;
        if (nb >= 1 && nb < 12 && vec[nb] === 0) {
          vec[nb] = 0.16;
        }
      }
    }

    let dot = 0;
    let tplNormSq = 0;
    for (let k = 0; k < 12; k++) {
      dot += jinsVec[k] * vec[k];
      tplNormSq += vec[k] * vec[k];
    }
    const cosine = dot / (obsNorm * Math.sqrt(Math.max(1e-12, tplNormSq)));

    let hitDegrees = 0;
    for (const tb of templateBins) {
      if (tb < 12 && jinsVec[tb] >= 0.025) hitDegrees++;
    }
    const coverage = hitDegrees / Math.max(1, templateBins.size);
    const rawScore = 0.82 * cosine + 0.18 * coverage;

    return { tpl, cosine, rawScore };
  });

  scored.sort((a, b) => b.rawScore - a.rawScore);

  const best = scored[0];
  const second = scored[1] ?? scored[0];

  // Calibrated softmax confidence scaled by absolute match quality
  const temp = 9.0;
  const maxRaw = best.rawScore;
  const exps = scored.map((s) => Math.exp((s.rawScore - maxRaw) * temp));
  const expSum = exps.reduce((a, b) => a + b, 0);
  const prob1 = exps[0] / Math.max(1e-9, expSum);
  const prob2 = (exps[1] ?? 0) / Math.max(1e-9, expSum);

  const primaryConf = Math.round(
    Math.max(25, Math.min(99, best.cosine * 68 + prob1 * 38))
  );
  const runnerConf = Math.round(
    Math.max(5, Math.min(primaryConf - 2, second.cosine * 58 + prob2 * 34))
  );

  const maqamDeltas: number[] = [];
  for (let i = 1; i < voiced.length; i++) {
    maqamDeltas.push(Math.abs(12 * Math.log2(voiced[i] / Math.max(1, voiced[i - 1]))));
  }
  const maqamMeanDelta =
    maqamDeltas.length > 0 ? maqamDeltas.reduce((a, b) => a + b, 0) / maqamDeltas.length : 1;
  const maqamStabilityPct = Math.round(Math.max(25, Math.min(100, 100 - maqamMeanDelta * 22)));

  return {
    id: best.tpl.id,
    primaryMaqam: best.tpl.primaryMaqam,
    arabicName: best.tpl.arabicName,
    confidence: primaryConf,
    runnerUp: {
      id: second.tpl.id,
      maqam: second.tpl.primaryMaqam,
      arabicName: second.tpl.arabicName,
      confidence: runnerConf,
    },
    tonicHz,
    jinsDegreesCents: best.tpl.jinsDegreesCents,
    characterNote: best.tpl.characterNote,
    histogram24: alignedHist,
    stabilityPct: maqamStabilityPct,
    voicedFrameCount: voiced.length,
  };
}

/**
 * Computes acoustic similarity (0-100%) between a Qari's Maqam profile and a learner's Maqam profile
 * using 24-bin quarter-tone histogram cosine similarity + primary Jins agreement.
 */
export function computeMaqamMatchPct(
  refMaqam: MaqamIdentificationResult,
  userMaqam: MaqamIdentificationResult
): number {
  const a = refMaqam.histogram24;
  const b = userMaqam.histogram24;
  if (a.length !== 24 || b.length !== 24) {
    return refMaqam.id === userMaqam.id ? Math.min(96, userMaqam.confidence) : 52;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < 12; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const cos = dot / Math.sqrt(Math.max(1e-12, normA * normB));
  const exactBonus = refMaqam.id === userMaqam.id ? 0.14 : 0;
  return Math.round(Math.max(15, Math.min(99, (cos * 0.86 + exactBonus) * 100)));
}

/**
 * Classifies predominant analytical Arabic Maqam character from normalized semitone intervals
 * relative to the reciter's own vocal tonic (0 st). Descriptive only; no musical synthesis.
 */
export function classifyMaqamFromSemitones(
  semitones: (number | null)[]
): { id: MaqamType; label: string; descriptor: string } {
  const voiced = semitones.filter((v): v is number => v !== null);
  if (voiced.length < 8) {
    return { id: 'bayati', ...MAQAM_DESCRIPTORS.bayati };
  }

  let hasHalfFlat2 = 0;
  let hasFlat2 = 0;
  let hasMajor3 = 0;
  let hasMinor3 = 0;
  let hasAug4Leap = 0;
  let hasNeutral3 = 0;

  for (const st of voiced) {
    if (st >= 0.7 && st <= 1.35) hasFlat2++;
    if (st > 1.35 && st <= 1.85) hasHalfFlat2++;
    if (st >= 2.6 && st <= 3.35) hasMinor3++;
    if (st > 3.35 && st <= 3.8) hasNeutral3++;
    if (st >= 3.8 && st <= 4.45) hasMajor3++;
  }

  // Check consecutive or local steps of 2.6..3.4 semitones typical of Hijaz (+1 -> +4)
  for (let i = 2; i < voiced.length; i++) {
    if (Math.abs(voiced[i] - voiced[i - 2]) >= 2.7 && Math.abs(voiced[i] - voiced[i - 2]) <= 3.4) {
      hasAug4Leap++;
    }
  }

  let detected: MaqamType = 'bayati';
  if (hasFlat2 >= voiced.length * 0.08 && hasMajor3 >= voiced.length * 0.06 && hasAug4Leap > 0) {
    detected = 'hijaz';
  } else if (hasHalfFlat2 >= voiced.length * 0.07 && hasMinor3 > hasMajor3) {
    detected = 'bayati';
  } else if (hasFlat2 >= voiced.length * 0.12 && hasMinor3 > hasMajor3) {
    detected = Math.max(...voiced) < 5.5 ? 'saba' : 'kurd';
  } else if (hasNeutral3 >= voiced.length * 0.08) {
    detected = hasHalfFlat2 > 0 ? 'rast' : 'sikah';
  } else if (hasMinor3 > hasMajor3 * 1.3) {
    detected = 'nahawand';
  } else if (hasMajor3 > hasMinor3 * 1.3) {
    detected = 'ajam';
  } else {
    detected = 'rast';
  }

  return { id: detected, ...MAQAM_DESCRIPTORS[detected] };
}

// ============================================================================
// "Who Do You Sound Like?" 10-Qari Calibrated Vocal Matcher
// ============================================================================

export interface QariVocalProfile {
  reciterId: string;
  name: string;
  arabicName: string;
  medianF0Hz: number;
  semitoneRange: number;
  f1MeanHz: number;
  f2MeanHz: number;
  harakahMsPerBeat: number;
  vocalStyleNote: string;
}

export interface QariVocalMatchInput {
  medianF0Hz: number;
  semitoneRange: number;
  f1MeanHz?: number | null;
  f2MeanHz?: number | null;
  harakahMsPerBeat?: number | null;
}

export interface QariVocalMatchResult {
  reciterId: string;
  name: string;
  arabicName: string;
  matchPct: number;
  vocalStyleNote: string;
  registerDeltaSt: number;
  tempoDeltaMs: number;
  matchingTraits: string[];
}

export const QARI_VOCAL_PROFILES: QariVocalProfile[] = [
  {
    reciterId: 'mahmoud_khalil_husary',
    name: 'Mahmoud Khalil Al-Husary',
    arabicName: 'محمود خليل الحصري',
    medianF0Hz: 122,
    semitoneRange: 6.5,
    f1MeanHz: 480,
    f2MeanHz: 1280,
    harakahMsPerBeat: 155,
    vocalStyleNote: 'Measured Classical Tahqiq · Dark, anchored baritone register',
  },
  {
    reciterId: 'muhammad_minshawi',
    name: 'Muhammad Siddiq Al-Minshawi',
    arabicName: 'محمد صديق المنشاوي',
    medianF0Hz: 138,
    semitoneRange: 9.2,
    f1MeanHz: 495,
    f2MeanHz: 1360,
    harakahMsPerBeat: 145,
    vocalStyleNote: 'Warm Contemplative Murattal · Deep emotional breath modulation',
  },
  {
    reciterId: 'mishary_rashid',
    name: 'Mishary Rashid Alafasy',
    arabicName: 'مشاري راشد العفاسي',
    medianF0Hz: 148,
    semitoneRange: 9.8,
    f1MeanHz: 455,
    f2MeanHz: 1520,
    harakahMsPerBeat: 125,
    vocalStyleNote: 'Agile Fluid Tenor · Expressive wide maqam transitions',
  },
  {
    reciterId: 'abdul_basit_murattal',
    name: 'Abdul Basit Abdul Samad',
    arabicName: 'عبد الباسط عبد الصمد',
    medianF0Hz: 168,
    semitoneRange: 10.5,
    f1MeanHz: 445,
    f2MeanHz: 1580,
    harakahMsPerBeat: 140,
    vocalStyleNote: 'Luminous High Tenor · Long breath stamina & crystalline clarity',
  },
  {
    reciterId: 'abdurrahman_alsudais',
    name: 'Abdul Rahman Al-Sudais',
    arabicName: 'عبد الرحمن السديس',
    medianF0Hz: 176,
    semitoneRange: 8.8,
    f1MeanHz: 440,
    f2MeanHz: 1600,
    harakahMsPerBeat: 112,
    vocalStyleNote: 'Lofty Haram Declamation · High radiant projection & brisk tempo',
  },
  {
    reciterId: 'maher_almuaiqly',
    name: 'Maher Al-Muaiqly',
    arabicName: 'ماهر المعيقلي',
    medianF0Hz: 142,
    semitoneRange: 7.2,
    f1MeanHz: 470,
    f2MeanHz: 1410,
    harakahMsPerBeat: 118,
    vocalStyleNote: 'Calm Serene Tarteel · Smooth melodic continuity with warm core',
  },
  {
    reciterId: 'yasser_aldossari',
    name: 'Yasser Al-Dossari',
    arabicName: 'ياسر الدوسري',
    medianF0Hz: 134,
    semitoneRange: 9.4,
    f1MeanHz: 510,
    f2MeanHz: 1330,
    harakahMsPerBeat: 122,
    vocalStyleNote: 'Poignant Baritone Resonance · Expressive Sikah & Saba phrasing',
  },
  {
    reciterId: 'ali_hudhaify',
    name: 'Ali Al-Hudhaify',
    arabicName: 'علي الحذيفي',
    medianF0Hz: 112,
    semitoneRange: 5.6,
    f1MeanHz: 515,
    f2MeanHz: 1230,
    harakahMsPerBeat: 160,
    vocalStyleNote: 'Stately Deep Madani Register · Tight disciplined Tarteel intervals',
  },
  {
    reciterId: 'muhammad_ayyub',
    name: 'Muhammad Ayyub',
    arabicName: 'محمد أيوب',
    medianF0Hz: 154,
    semitoneRange: 8.5,
    f1MeanHz: 465,
    f2MeanHz: 1450,
    harakahMsPerBeat: 136,
    vocalStyleNote: 'Warm Classical Tenor · Sweet balanced Hijazi articulation',
  },
  {
    reciterId: 'saud_shuraim',
    name: 'Saud Al-Shuraim',
    arabicName: 'سعود الشريم',
    medianF0Hz: 146,
    semitoneRange: 7.0,
    f1MeanHz: 460,
    f2MeanHz: 1490,
    harakahMsPerBeat: 105,
    vocalStyleNote: 'Crisp Upright Rast Pace · Brisk focused recitation flow',
  },
];

/**
 * Matches a learner's extracted vocal biometrics (Al-Fatihah 1-7 or sample recitation)
 * against 10 calibrated Qari vocal profiles across F0 register, dynamic range,
 * LPC F1/F2 vocal warmth (F2-F1), and harakah pace (ms/beat).
 */
export function matchVoiceToQaris(input: QariVocalMatchInput): QariVocalMatchResult[] {
  const userF0 = Math.max(65, Math.min(450, input.medianF0Hz || 140));
  const userRange = Math.max(1.5, Math.min(18, input.semitoneRange || 7.0));
  const userPace = Math.max(70, Math.min(240, input.harakahMsPerBeat ?? 125));
  const userFormantSpacing =
    input.f1MeanHz && input.f2MeanHz ? Math.max(300, input.f2MeanHz - input.f1MeanHz) : null;

  const ranked = QARI_VOCAL_PROFILES.map((qari) => {
    // 1. Register match (semitone distance between median F0)
    const regSt = 12 * Math.log2(userF0 / qari.medianF0Hz);
    const regScore = Math.exp(-Math.abs(regSt) / 5.5);

    // 2. Dynamic range match (melodic inflection span in semitones)
    const rangeDiff = Math.abs(userRange - qari.semitoneRange);
    const rangeScore = Math.exp(-rangeDiff / 4.0);

    // 3. Harakah tempo match (ms/beat)
    const tempoDiff = Math.abs(userPace - qari.harakahMsPerBeat);
    const tempoScore = Math.exp(-tempoDiff / 36);

    // 4. LPC F2 - F1 vocal warmth similarity (or neutral 0.8 when unavailable)
    const qariSpacing = qari.f2MeanHz - qari.f1MeanHz;
    const warmthScore =
      userFormantSpacing !== null
        ? Math.exp(-Math.abs(userFormantSpacing - qariSpacing) / 340)
        : 0.78;

    const total = 0.34 * regScore + 0.24 * rangeScore + 0.22 * tempoScore + 0.2 * warmthScore;
    const matchPct = Math.round(Math.max(25, Math.min(99, total * 100)));

    const matchingTraits: string[] = [];
    if (Math.abs(regSt) <= 2.2) matchingTraits.push('Vocal pitch register');
    if (rangeDiff <= 1.8) matchingTraits.push('Melodic inflection span');
    if (tempoDiff <= 18) matchingTraits.push('Harakah pace');
    if (userFormantSpacing !== null && Math.abs(userFormantSpacing - qariSpacing) <= 180) {
      matchingTraits.push('Timbre & vowel warmth');
    }
    if (matchingTraits.length === 0) {
      matchingTraits.push(regScore >= tempoScore ? 'Compatible tone center' : 'Compatible phrasing cadence');
    }

    return {
      reciterId: qari.reciterId,
      name: qari.name,
      arabicName: qari.arabicName,
      matchPct,
      vocalStyleNote: qari.vocalStyleNote,
      registerDeltaSt: Number(regSt.toFixed(1)),
      tempoDeltaMs: Math.round(userPace - qari.harakahMsPerBeat),
      matchingTraits,
    };
  });

  return ranked.sort((a, b) => b.matchPct - a.matchPct);
}
