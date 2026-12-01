import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  runFeedbackEngine,
  type HeadData,
  type SitePreset,
  type LengtheningPreset,
  type WordPreset,
} from './engine';

interface VectorHead {
  frames: number;
  classes: number;
  float32le_base64: string;
}

interface VectorCase {
  id: string;
  context: string;
  clip: string;
  kind: string;
  ayah: [number, number];
  input: {
    units: number[];
    words: number[];
    lengthening?: { unit: number; class: 'lazim' | 'muttasil' | 'free' | 'fixed2'; scoring: number[] }[];
    geminate?: number[];
  };
  calibration_changes?: Record<string, unknown>;
  opt_in?: string[];
  heads?: Record<string, VectorHead>;
  heads_from?: string | null;
  must_flag: Record<SitePreset, [number, string][]>;
  path: number[];
  path_word: number[];
  sites: any[];
  words: any[];
  spans: [number, number, number][];
  madd: any;
  qalqalah: any[];
  gemination: any[];
}

function decodeBase64Float32(b64: string): Float32Array {
  const buf = Buffer.from(b64, 'base64');
  return new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
}

function applyCalibrationChanges(base: Record<string, unknown>, changes?: Record<string, unknown>): Record<string, unknown> {
  const copy = JSON.parse(JSON.stringify(base)) as Record<string, unknown>;
  if (!changes) return copy;
  for (const [dotPath, value] of Object.entries(changes)) {
    const parts = dotPath.split('.');
    let cur: any = copy;
    for (let i = 0; i < parts.length - 1; i++) {
      if (cur[parts[i]] === undefined || cur[parts[i]] === null) {
        cur[parts[i]] = {};
      }
      cur = cur[parts[i]];
    }
    cur[parts[parts.length - 1]] = value;
  }
  return copy;
}

function assertClose(actual: number | null, expected: number | null, tol: number, msg: string) {
  if (expected === null || actual === null) {
    assert.equal(actual, expected, msg);
    return;
  }
  const diff = Math.abs(actual - expected);
  assert.ok(diff <= tol, `${msg}: expected ${expected} ± ${tol}, got ${actual} (diff=${diff})`);
}

const fixturePath = path.resolve(
  process.cwd(),
  'src/lib/feedback/__fixtures__/747b7b4cff040efbd46b2ef709f9344c35771b109a4ca1bee1e52b65a5bd991c.json'
);

const vectors = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
const baseCalibration = JSON.parse(vectors.calibration) as Record<string, unknown>;
const tol = vectors.tolerance as { llr: number; probability: number; ratio: number; spans: number };

const caseById = new Map<string, VectorCase>();
for (const c of vectors.cases as VectorCase[]) {
  caseById.set(c.id, c);
}

const casesWithHeads = (vectors.cases as VectorCase[]).filter((c) => c.heads || c.heads_from);

test(`TajweedFormer engine vectors (${casesWithHeads.length} cases with heads)`, () => {
  for (const c of casesWithHeads) {
    const rawHeads = c.heads ?? caseById.get(c.heads_from!)?.heads;
    assert.ok(rawHeads, `Missing heads for case ${c.id}`);

    const toHead = (h: VectorHead): HeadData => ({
      frames: h.frames,
      classes: h.classes,
      values: decodeBase64Float32(h.float32le_base64),
    });

    const cal = applyCalibrationChanges(baseCalibration, c.calibration_changes);
    const res = runFeedbackEngine({
      heads: {
        log_probs: toHead(rawHeads.log_probs),
        inter1_log_probs: toHead(rawHeads.inter1_log_probs),
        timing_log_probs: toHead(rawHeads.timing_log_probs),
        attr_qalqalah: rawHeads.attr_qalqalah ? toHead(rawHeads.attr_qalqalah) : null,
        gem: rawHeads.gem ? toHead(rawHeads.gem) : null,
      },
      calibration: cal,
      context: c.context,
      input: c.input,
      optIn: c.opt_in ?? [],
    });

    assert.deepEqual(res.path, c.path, `${c.id}: path`);
    assert.deepEqual(res.path_word, c.path_word, `${c.id}: path_word`);
    assert.deepEqual(res.spans, c.spans, `${c.id}: spans`);
    assert.deepEqual(res.must_flag, c.must_flag, `${c.id}: must_flag`);

    // Sites
    assert.equal(res.sites.length, c.sites.length, `${c.id}: sites.length`);
    for (let s = 0; s < c.sites.length; s++) {
      const es = c.sites[s];
      const as = res.sites[s];
      assert.equal(as.i, es.i, `${c.id}: site[${s}].i`);
      assert.deepEqual(as.window, es.window, `${c.id}: site[${s}].window`);
      assert.equal(as.word, es.word, `${c.id}: site[${s}].word`);
      assert.deepEqual(as.flagged, es.flagged, `${c.id}: site[${s}].flagged`);
      for (const [cls, ec] of Object.entries<any>(es.classes)) {
        const ac = as.classes[cls];
        assert.ok(ac, `${c.id}: site[${s}] missing class ${cls}`);
        assert.deepEqual(ac.alternative, ec.alternative, `${c.id}: site[${s}].${cls}.alternative`);
        assert.equal(ac.label, ec.label, `${c.id}: site[${s}].${cls}.label`);
        assertClose(ac.llr_log_probs, ec.llr_log_probs, tol.llr, `${c.id}: site[${s}].${cls}.llr_log_probs`);
        assertClose(ac.llr_inter1, ec.llr_inter1, tol.llr, `${c.id}: site[${s}].${cls}.llr_inter1`);
        assertClose(ac.fused, ec.fused, tol.llr, `${c.id}: site[${s}].${cls}.fused`);
      }
    }

    // Words
    assert.equal(res.words.length, c.words.length, `${c.id}: words.length`);
    for (let w = 0; w < c.words.length; w++) {
      const ew = c.words[w];
      const aw = res.words[w];
      assert.equal(aw.word, ew.word, `${c.id}: word[${w}].word`);
      assert.equal(aw.class, ew.class, `${c.id}: word[${w}].class`);
      assert.equal(aw.label, ew.label, `${c.id}: word[${w}].label`);
      assertClose(aw.fused, ew.fused, tol.llr, `${c.id}: word[${w}].fused`);
      assert.deepEqual(aw.flagged, ew.flagged, `${c.id}: word[${w}].flagged`);
    }

    // Madd
    assertClose(
      res.madd.short_vowel_median_frames,
      c.madd.short_vowel_median_frames,
      tol.ratio,
      `${c.id}: madd.short_vowel_median_frames`
    );
    assert.equal(res.madd.items.length, c.madd.items.length, `${c.id}: madd.items.length`);
    for (let m = 0; m < c.madd.items.length; m++) {
      const em = c.madd.items[m];
      const am = res.madd.items[m];
      assert.equal(am.i, em.i, `${c.id}: madd[${m}].i`);
      assert.equal(am.class, em.class, `${c.id}: madd[${m}].class`);
      assert.equal(am.aared_at_stop, em.aared_at_stop, `${c.id}: madd[${m}].aared_at_stop`);
      assertClose(am.ratio, em.ratio, tol.ratio, `${c.id}: madd[${m}].ratio`);
      assert.deepEqual(am.count, em.count, `${c.id}: madd[${m}].count`);
      assert.deepEqual(am.flagged, em.flagged, `${c.id}: madd[${m}].flagged`);
    }

    // Qalqalah
    assert.equal(res.qalqalah.length, c.qalqalah.length, `${c.id}: qalqalah.length`);
    for (let q = 0; q < c.qalqalah.length; q++) {
      const eq = c.qalqalah[q];
      const aq = res.qalqalah[q];
      assert.equal(aq.i, eq.i, `${c.id}: qalqalah[${q}].i`);
      assertClose(aq.p_burst, eq.p_burst, tol.probability, `${c.id}: qalqalah[${q}].p_burst`);
      assert.deepEqual(aq.flagged, eq.flagged, `${c.id}: qalqalah[${q}].flagged`);
    }

    // Gemination
    assert.equal(res.gemination.length, c.gemination.length, `${c.id}: gemination.length`);
    for (let g = 0; g < c.gemination.length; g++) {
      const eg = c.gemination[g];
      const ag = res.gemination[g];
      assert.equal(ag.i, eg.i, `${c.id}: gemination[${g}].i`);
      assertClose(ag.p_held, eg.p_held, tol.probability, `${c.id}: gemination[${g}].p_held`);
      assert.deepEqual(ag.flagged, eg.flagged, `${c.id}: gemination[${g}].flagged`);
    }
  }
});
