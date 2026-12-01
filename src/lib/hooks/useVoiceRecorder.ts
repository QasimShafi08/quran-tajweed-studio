'use client';
import { useState, useEffect, useRef, useCallback } from 'react';

export interface VoiceRecordingData {
  blob: Blob | null;
  url: string | null;
  duration: number;
  waveformData: Float32Array | null;
}

export function useVoiceRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [isPermissionGranted, setIsPermissionGranted] = useState<boolean | null>(null);
  const [recordingData, setRecordingData] = useState<VoiceRecordingData>({ blob: null, url: null, duration: 0, waveformData: null });
  const [liveDecibels, setLiveDecibels] = useState(0);
  const [liveWaveform, setLiveWaveform] = useState<number[]>([]);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startTimeRef = useRef<number>(0);
  const animFrameRef = useRef<number>(0);

  const requestPermission = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setIsPermissionGranted(true);
    } catch {
      setIsPermissionGranted(false);
    }
  }, []);

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      streamRef.current = stream;
      setIsPermissionGranted(true);

      // Audio context for waveform visualization
      const audioCtx = new AudioContext();
      audioContextRef.current = audioCtx;
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyserRef.current = analyser;
      const source = audioCtx.createMediaStreamSource(stream);
      source.connect(analyser);

      // MediaRecorder
      const mr = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus' });
      mediaRecorderRef.current = mr;
      chunksRef.current = [];
      mr.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        const duration = (Date.now() - startTimeRef.current) / 1000;
        setRecordingData({ blob, url, duration, waveformData: null });
      };
      mr.start(100);
      startTimeRef.current = Date.now();
      setIsRecording(true);

      // Live waveform loop
      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);
      function drawWave() {
        animFrameRef.current = requestAnimationFrame(drawWave);
        analyser.getByteFrequencyData(dataArray);
        const avg = dataArray.reduce((a, b) => a + b, 0) / bufferLength;
        setLiveDecibels(Math.round(avg));
        const bars = Array.from({ length: 32 }, (_, i) => dataArray[Math.floor(i * bufferLength / 32)] / 255);
        setLiveWaveform(bars);
      }
      drawWave();
    } catch (err) {
      console.error('Recording error:', err);
      setIsPermissionGranted(false);
    }
  }, []);

  const stopRecording = useCallback(() => {
    cancelAnimationFrame(animFrameRef.current);
    mediaRecorderRef.current?.stop();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    audioContextRef.current?.close();
    setIsRecording(false);
    setLiveDecibels(0);
    setLiveWaveform([]);
  }, []);

  const clearRecording = useCallback(() => {
    if (recordingData.url) URL.revokeObjectURL(recordingData.url);
    setRecordingData({ blob: null, url: null, duration: 0, waveformData: null });
  }, [recordingData.url]);

  useEffect(() => () => {
    cancelAnimationFrame(animFrameRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    audioContextRef.current?.close();
    if (recordingData.url) URL.revokeObjectURL(recordingData.url);
  }, []);

  return {
    isRecording,
    isPermissionGranted,
    recordingData,
    liveDecibels,
    liveWaveform,
    requestPermission,
    startRecording,
    stopRecording,
    clearRecording,
  };
}
