'use client';

// ============================================================================
// lib/audio/useVoiceRecorder.ts — Studio Microphone Stream & Amplitude Tracker
// ============================================================================

import { useState, useRef, useCallback, useEffect } from 'react';
import {
  getFocusedVocalStream,
  createVocalFocusChain,
  type VocalFocusChain,
} from '@/lib/audio/micStreamManager';

export interface VoiceRecordingData {
  blob: Blob | null;
  url: string | null;
  durationSeconds: number;
  waveformAmplitudes: number[]; // Normalized 0.0 - 1.0 sample bins
}

export interface UseVoiceRecorderReturn {
  isRecording: boolean;
  isPaused: boolean;
  permissionGranted: boolean | null;
  recordingData: VoiceRecordingData | null;
  currentAmplitude: number; // 0.0 - 1.0 for real-time VU indicator
  liveWaveform: number[]; // 32 frequency buckets for real-time visualizer
  startRecording: () => Promise<void>;
  stopRecording: () => Promise<VoiceRecordingData | null>;
  pauseRecording: () => void;
  resumeRecording: () => void;
  clearRecording: () => void;
}

export function useVoiceRecorder(): UseVoiceRecorderReturn {
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [permissionGranted, setPermissionGranted] = useState<boolean | null>(null);
  const [recordingData, setRecordingData] = useState<VoiceRecordingData | null>(null);
  const [currentAmplitude, setCurrentAmplitude] = useState<number>(0);
  const [liveWaveform, setLiveWaveform] = useState<number[]>(new Array(32).fill(0));

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const vocalChainRef = useRef<VocalFocusChain | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordedAmplitudesRef = useRef<number[]>([]);
  const startTimeRef = useRef<number>(0);

  // Clean up audio tracks and context
  const cleanup = useCallback(() => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (vocalChainRef.current) {
      vocalChainRef.current.disconnect();
      vocalChainRef.current = null;
    }
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    mediaRecorderRef.current = null;
    analyserRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  const startRecording = useCallback(async () => {
    cleanup();
    chunksRef.current = [];
    recordedAmplitudesRef.current = [];

    try {
      const stream = await getFocusedVocalStream();

      streamRef.current = stream;
      setPermissionGranted(true);

      const AudioCtxClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioCtx = new AudioCtxClass();
      audioContextRef.current = audioCtx;

      const chain = createVocalFocusChain(audioCtx, stream);
      vocalChainRef.current = chain;
      analyserRef.current = chain.analyser;

      const dest = audioCtx.createMediaStreamDestination();
      chain.outputNode.connect(dest);

      // Select supported audio mimeType
      const mimeTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
      const supportedType = mimeTypes.find((t) => MediaRecorder.isTypeSupported(t)) || '';

      const recorder = new MediaRecorder(dest.stream, supportedType ? { mimeType: supportedType } : undefined);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.start(100);
      startTimeRef.current = Date.now();
      setIsRecording(true);
      setIsPaused(false);

      // Real-time analysis frame loop
      const bufferLength = chain.analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);

      const trackVUMeter = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(dataArray);

        // Calculate average amplitude
        let sum = 0;
        for (let i = 0; i < bufferLength; i++) {
          sum += dataArray[i];
        }
        const avg = sum / bufferLength / 255;
        setCurrentAmplitude(avg);
        recordedAmplitudesRef.current.push(avg);

        // Compute 32 visualization bins
        const bins: number[] = [];
        const step = Math.floor(bufferLength / 32);
        for (let i = 0; i < 32; i++) {
          bins.push(dataArray[i * step] / 255);
        }
        setLiveWaveform(bins);

        animFrameRef.current = requestAnimationFrame(trackVUMeter);
      };

      trackVUMeter();
    } catch (err) {
      console.error('Microphone acquisition rejected:', err);
      setPermissionGranted(false);
      setIsRecording(false);
    }
  }, [cleanup]);

  const stopRecording = useCallback(async (): Promise<VoiceRecordingData | null> => {
    return new Promise((resolve) => {
      if (!mediaRecorderRef.current || mediaRecorderRef.current.state === 'inactive') {
        setIsRecording(false);
        resolve(null);
        return;
      }

      mediaRecorderRef.current.onstop = () => {
        const mime = mediaRecorderRef.current?.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mime });
        const url = URL.createObjectURL(blob);
        const durationSeconds = Math.max(0.5, (Date.now() - startTimeRef.current) / 1000);

        // Downsample recorded amplitudes to standard 100 waveform bins for comparison
        const rawAmps = recordedAmplitudesRef.current;
        const targetBins = 100;
        const normalizedWaveform: number[] = [];

        if (rawAmps.length > 0) {
          const step = rawAmps.length / targetBins;
          for (let i = 0; i < targetBins; i++) {
            const startIdx = Math.floor(i * step);
            const endIdx = Math.min(rawAmps.length, Math.floor((i + 1) * step));
            let chunkSum = 0;
            let count = 0;
            for (let j = startIdx; j < endIdx; j++) {
              chunkSum += rawAmps[j];
              count++;
            }
            normalizedWaveform.push(count > 0 ? chunkSum / count : 0.05);
          }
        }

        const data: VoiceRecordingData = {
          blob,
          url,
          durationSeconds,
          waveformAmplitudes: normalizedWaveform,
        };

        setRecordingData(data);
        setIsRecording(false);
        setIsPaused(false);
        setCurrentAmplitude(0);
        setLiveWaveform(new Array(32).fill(0));
        cleanup();
        resolve(data);
      };

      mediaRecorderRef.current.stop();
    });
  }, [cleanup]);

  const pauseRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.pause();
      setIsPaused(true);
    }
  }, []);

  const resumeRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'paused') {
      mediaRecorderRef.current.resume();
      setIsPaused(false);
    }
  }, []);

  const clearRecording = useCallback(() => {
    if (recordingData?.url) {
      URL.revokeObjectURL(recordingData.url);
    }
    setRecordingData(null);
    setCurrentAmplitude(0);
    setLiveWaveform(new Array(32).fill(0));
  }, [recordingData]);

  return {
    isRecording,
    isPaused,
    permissionGranted,
    recordingData,
    currentAmplitude,
    liveWaveform,
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
    clearRecording,
  };
}
