'use client';

import React, { useEffect, useState } from 'react';
import { getTajweedClient, getTajweedModel } from '@/lib/quranlab/client';
import { runFeedbackEngine } from '@/lib/feedback/engine';
import type { TajweedDiagnosis } from '@quran-lab/tajweedformer';

export function SampleClipRunner() {
  const [active, setActive] = useState(false);
  const [status, setStatus] = useState<string>('idle');
  const [heard, setHeard] = useState<string>('');
  const [diagnosis, setDiagnosis] = useState<TajweedDiagnosis | null>(null);
  const [liveCheck, setLiveCheck] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (process.env.NODE_ENV !== 'development') return;
    const params = new URLSearchParams(window.location.search);
    if (!params.has('quranlab-sample')) return;
    setActive(true);

    let cancelled = false;
    (async () => {
      try {
        setStatus('loading client and model...');
        const client = await getTajweedClient();
        const model = await getTajweedModel();
        if (cancelled) return;

        const clip = model.sampleClips[0];
        if (!clip) {
          throw new Error('No sample clips available on model.');
        }

        setStatus(`listening to sample clip ${clip.name}...`);
        const session = await model.listen({
          from: clip,
          pace: 'fast',
          heads: ['log_probs', 'inter1_log_probs', 'timing_log_probs', 'attr_qalqalah', 'gem'],
        });

        let finalText = '';
        for await (const chunk of session.chunks) {
          if (cancelled) return;
          finalText = chunk.decoded.text;
          setHeard(finalText);
          if (chunk.decoded.isFinal) break;
        }

        const heads = await session.finish();
        const diag = await client.diagnose();
        if (cancelled) return;

        setDiagnosis(diag);
        console.log('[quranlab-sample] finalText:', finalText);
        console.log('[quranlab-sample] diagnosis:', diag);

        // Run calibrated engine on the sample clip if calibration and reference are available
        if (model.calibration && model.reference) {
          const logProbs = heads.get('log_probs');
          const inter1 = heads.get('inter1_log_probs');
          const timing = heads.get('timing_log_probs');
          const qal = heads.get('attr_qalqalah');
          const gem = heads.get('gem');
          if (logProbs && inter1 && timing) {
            // Husary_001001 is Surah 1 Ayah 1 (or check clip name)
            const refUnits = await model.reference.units(1, 1);
            const engineRes = runFeedbackEngine({
              heads: {
                log_probs: logProbs,
                inter1_log_probs: inter1,
                timing_log_probs: timing,
                attr_qalqalah: qal,
                gem,
              },
              calibration: model.calibration.json,
              context: diag.context ?? model.defaultContext,
              input: { units: refUnits.units, words: refUnits.words },
            });
            setLiveCheck(
              `Engine ran (${engineRes.sites.length} sites, ${engineRes.must_flag.strict.length} strict flags, calibration ${model.calibration.sha256.slice(0, 12)}...)`
            );
          }
        } else {
          setLiveCheck('Skipped engine (no calibration or reference on model).');
        }

        setStatus('done');
      } catch (err: any) {
        if (!cancelled) {
          const msg = err?.message ?? String(err);
          setError(msg);
          setStatus('error');
          console.error('[quranlab-sample] error:', err);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (!active) return null;

  return (
    <div
      id="quranlab-sample-panel"
      dir="ltr"
      className="fixed bottom-4 right-4 z-50 max-w-md rounded-xl bg-gray-900 border border-emerald-700 p-4 text-xs text-gray-100 shadow-2xl space-y-2"
    >
      <div className="font-semibold text-emerald-400">Quran Lab Sample Clip Runner</div>
      <div>
        <span className="text-gray-400">Status: </span>
        <span id="quranlab-sample-status">{status}</span>
      </div>
      <div>
        <span className="text-gray-400">Heard: </span>
        <span id="quranlab-sample-heard" dir="rtl" className="font-quran text-base text-amber-200">
          {heard}
        </span>
      </div>
      {liveCheck && (
        <div id="quranlab-sample-engine" className="text-gray-300">
          {liveCheck}
        </div>
      )}
      {error && (
        <div id="quranlab-sample-error" className="text-red-400">
          {error}
        </div>
      )}
      {diagnosis && (
        <pre id="quranlab-sample-diagnosis" className="max-h-40 overflow-auto rounded bg-gray-950 p-2 text-[10px] text-gray-300">
          {JSON.stringify(diagnosis, null, 2)}
        </pre>
      )}
    </div>
  );
}
