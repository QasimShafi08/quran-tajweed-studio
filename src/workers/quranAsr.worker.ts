// ============================================================================
// workers/quranAsr.worker.ts — 100% Browser-Local Quran ONNX ASR Web Worker
// Primary: nael239/tasme3-whisper-base-ar-quran-web
// Fallback: Mustanad/whisper-base-ar-quran-onnx
// Probes WebGPU (fp16) for fast desktop inference with automatic WASM fallback.
// ============================================================================

const PRIMARY_MODEL_ID = 'nael239/tasme3-whisper-base-ar-quran-web';
const FALLBACK_MODEL_ID = 'Mustanad/whisper-base-ar-quran-onnx';
const TRANSFORMERS_CDN =
  'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3/dist/transformers.min.js';

const MAX_WINDOW_SAMPLES_16K = 16000 * 4.5; // 4.5s trailing window

type AsrPipeline = (
  audio: Float32Array,
  options?: Record<string, unknown>
) => Promise<{ text?: string } | Array<{ text?: string }>>;

let asrPipelinePromise: Promise<AsrPipeline> | null = null;

async function hasWebGpuSupport(): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined' || !('gpu' in navigator)) return false;
    const gpu = (navigator as unknown as { gpu?: { requestAdapter?: () => Promise<unknown> } }).gpu;
    const adapter = await gpu?.requestAdapter?.();
    return Boolean(adapter);
  } catch {
    return false;
  }
}

async function loadModel(
  mod: typeof import('@huggingface/transformers'),
  modelId: string,
  deviceOpts: Record<string, unknown>,
  postProgress: boolean
): Promise<AsrPipeline> {
  const pipe = await mod.pipeline('automatic-speech-recognition', modelId, {
    ...deviceOpts,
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
}

async function getOrCreatePipeline(postProgress: boolean): Promise<AsrPipeline> {
  if (!asrPipelinePromise) {
    asrPipelinePromise = (async () => {
      const mod = (await import(
        /* webpackIgnore: true */ TRANSFORMERS_CDN
      )) as typeof import('@huggingface/transformers');

      mod.env.allowLocalModels = false;
      mod.env.useBrowserCache = true;

      const webGpuOk = await hasWebGpuSupport();
      if (webGpuOk) {
        try {
          return await loadModel(
            mod,
            PRIMARY_MODEL_ID,
            { device: 'webgpu', dtype: 'fp16' },
            postProgress
          );
        } catch {
          // Fall through cleanly to WASM
        }
      }

      try {
        return await loadModel(mod, PRIMARY_MODEL_ID, { device: 'wasm' }, postProgress);
      } catch {
        return await loadModel(mod, FALLBACK_MODEL_ID, { device: 'wasm' }, postProgress);
      }
    })();
  }

  try {
    return await asrPipelinePromise;
  } catch (err) {
    asrPipelinePromise = null;
    throw err;
  }
}

self.addEventListener('message', async (event: MessageEvent) => {
  const data = event.data as
    | { type: 'preload' }
    | {
        type: 'transcribe';
        id: string;
        audio: Float32Array;
        cursorWordIndex?: number;
        maxNewTokens?: number;
      };

  if (!data) return;

  if (data.type === 'preload') {
    try {
      await getOrCreatePipeline(true);
      self.postMessage({ type: 'ready' });
    } catch (err) {
      self.postMessage({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to load Quran ONNX ASR model.',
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
      // Enforce <= 4.5s trailing window so long surahs never re-encode 28s
      const audioWindow =
        data.audio.length > MAX_WINDOW_SAMPLES_16K
          ? data.audio.slice(data.audio.length - MAX_WINDOW_SAMPLES_16K)
          : data.audio;

      const asr = await getOrCreatePipeline(true);
      const output = await asr(audioWindow, {
        language: 'ar',
        task: 'transcribe',
        max_new_tokens: data.maxNewTokens ?? 20,
        chunk_length_s: 4.5,
        stride_length_s: 1,
      });
      const text = Array.isArray(output) ? output[0]?.text ?? '' : output?.text ?? '';
      self.postMessage({ type: 'result', id: data.id, text: text.trim() });
    } catch (err) {
      self.postMessage({
        type: 'error',
        id: data.id,
        message: err instanceof Error ? err.message : 'ONNX transcription failed.',
      });
    }
  }
});
