// ============================================================================
// workers/quranAsr.worker.ts — 100% Browser-Local Quran ONNX ASR Web Worker
// Model: onnx-community/whisper-base (Transformers.js v3 compatible, no ConvInteger)
// ============================================================================

const MODEL_ID = 'onnx-community/whisper-base';
const TRANSFORMERS_CDN =
  'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3/dist/transformers.min.js';

type AsrPipeline = (
  audio: Float32Array,
  options?: Record<string, unknown>
) => Promise<{ text?: string } | Array<{ text?: string }>>;

let asrPipelinePromise: Promise<AsrPipeline> | null = null;

async function getOrCreatePipeline(postProgress: boolean): Promise<AsrPipeline> {
  if (!asrPipelinePromise) {
    asrPipelinePromise = (async () => {
      const mod = (await import(
        /* webpackIgnore: true */ TRANSFORMERS_CDN
      )) as typeof import('@huggingface/transformers');

      mod.env.allowLocalModels = false;
      mod.env.useBrowserCache = true;

      const pipe = await mod.pipeline('automatic-speech-recognition', MODEL_ID, {
        dtype: {
          encoder_model: 'fp32',
          decoder_model_merged: 'q4',
        },
        device: 'wasm',
        progress_callback: (info: {
          status?: string;
          file?: string;
          progress?: number;
          loaded?: number;
          total?: number;
        }) => {
          if (!postProgress) return;
          self.postMessage({
            type: 'progress',
            status: info.status ?? 'downloading',
            file: info.file ?? '',
            progress: typeof info.progress === 'number' ? Math.round(info.progress) : undefined,
            loaded: info.loaded,
            total: info.total,
          });
        },
      });

      return (pipe as unknown) as AsrPipeline;
    })();
  }

  try {
    return await asrPipelinePromise;
  } catch (err) {
    asrPipelinePromise = null;
    throw err;
  }
}

function formatAsrError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? 'ONNX ASR error');
  if (raw.includes('ConvInteger') || raw.includes('ERROR_CODE: 9')) {
    return 'ONNX WebAssembly operator error — falling back to local syllable/VAD aligner.';
  }
  return raw;
}

self.addEventListener('message', async (event: MessageEvent) => {
  const data = event.data as
    | { type: 'preload' }
    | { type: 'transcribe'; id: string; audio: Float32Array };

  if (!data) return;

  if (data.type === 'preload') {
    try {
      await getOrCreatePipeline(true);
      self.postMessage({ type: 'ready' });
    } catch (err) {
      self.postMessage({
        type: 'error',
        message: formatAsrError(err),
      });
    }
    return;
  }

  if (data.type === 'transcribe') {
    try {
      if (!(data.audio instanceof Float32Array) || data.audio.length < 800) {
        self.postMessage({ type: 'result', id: data.id, text: '' });
        return;
      }
      const asr = await getOrCreatePipeline(true);
      const output = await asr(data.audio, {
        language: 'arabic',
        task: 'transcribe',
        chunk_length_s: 30,
        stride_length_s: 5,
      });
      const text = Array.isArray(output) ? output[0]?.text ?? '' : output?.text ?? '';
      self.postMessage({ type: 'result', id: data.id, text: text.trim() });
    } catch (err) {
      self.postMessage({
        type: 'error',
        id: data.id,
        message: formatAsrError(err),
      });
    }
  }
});
