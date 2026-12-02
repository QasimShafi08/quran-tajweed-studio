import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectHardwareRuntimeCapabilities,
  getOpenMushafOnLaunchPreference,
} from '../audio/studioDiagnostics';

test('detectHardwareRuntimeCapabilities reports WebGPU, SAB, AudioWorklet & PWA standalone flags', () => {
  const desktopGpu = detectHardwareRuntimeCapabilities({
    hasGpu: true,
    crossOriginIsolated: true,
    hasSharedArrayBuffer: true,
    hasAudioWorklet: true,
    isStandalone: true,
  });
  assert.deepEqual(desktopGpu, {
    webGpuAvailable: true,
    crossOriginIsolated: true,
    sharedArrayBufferAvailable: true,
    audioWorkletAvailable: true,
    isStandalonePwa: true,
  });

  const fallbackTab = detectHardwareRuntimeCapabilities({
    hasGpu: false,
    crossOriginIsolated: false,
    hasSharedArrayBuffer: false,
    hasAudioWorklet: true,
    isStandalone: false,
  });
  assert.equal(fallbackTab.webGpuAvailable, false);
  assert.equal(fallbackTab.isStandalonePwa, false);
  assert.equal(getOpenMushafOnLaunchPreference(), false);
});
