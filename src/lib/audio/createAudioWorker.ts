'use client';

import type { WorkerLike } from './audioWorkerClient';

export function createDefaultAudioWorker(): WorkerLike {
  return new Worker(
    new URL('../../workers/audioAnalysis.worker.ts', import.meta.url),
    { type: 'module' }
  ) as unknown as WorkerLike;
}
