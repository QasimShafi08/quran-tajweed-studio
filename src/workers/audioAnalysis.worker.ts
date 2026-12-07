import {
  AudioAnalysisProcessor,
  type AudioWorkerRequest,
} from '../lib/audio/audioAnalysisProcessor';

const processor = new AudioAnalysisProcessor();

const workerScope = self as unknown as {
  onmessage: ((ev: MessageEvent<AudioWorkerRequest>) => void) | null;
  postMessage: (msg: unknown) => void;
};

workerScope.onmessage = (ev: MessageEvent<AudioWorkerRequest>) => {
  const response = processor.handleMessage(ev.data);
  workerScope.postMessage(response);
};
