import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MistakeAlertController,
  MISTAKE_ALERT_COOLDOWN_MS,
  MISTAKE_ALERT_PULSE_MS,
} from '../audio/mistakeAlert';
import {
  RecitationSelfRecorder,
  negotiateRecorderMimeType,
} from '../audio/recitationRecorder';
import { evaluateMushafSwipe } from '../../hooks/useMushafSwipeNavigation';
import { useDevConsoleStore } from '../stores/devConsoleStore';

test('MistakeAlertController enforces 900ms cooldown and enabled gate', () => {
  const controller = new MistakeAlertController(MISTAKE_ALERT_COOLDOWN_MS);
  const pulses: number[] = [];

  // Gated off when enabled=false
  assert.equal(
    controller.trigger({
      enabled: false,
      nowMs: 1000,
      onPulse: (d) => pulses.push(d),
    }),
    false
  );
  assert.equal(pulses.length, 0);

  // Fires at t=1000 with 550ms pulse
  assert.equal(
    controller.trigger({
      enabled: true,
      nowMs: 1000,
      onPulse: (d) => pulses.push(d),
    }),
    true
  );
  assert.deepEqual(pulses, [MISTAKE_ALERT_PULSE_MS]);

  // Suppressed within 900ms cooldown (t=1500)
  assert.equal(
    controller.trigger({
      enabled: true,
      nowMs: 1500,
      onPulse: (d) => pulses.push(d),
    }),
    false
  );

  // Fires again once cooldown elapses (t=1950)
  assert.equal(
    controller.trigger({
      enabled: true,
      nowMs: 1950,
      onPulse: (d) => pulses.push(d),
    }),
    true
  );
  assert.equal(pulses.length, 2);
});

test('evaluateMushafSwipe locks during recitation and detects RTL horizontal + vertical pulls', () => {
  // Strictly locked while reciting
  assert.equal(evaluateMushafSwipe({ dx: 120, dy: 0, isReciting: true }), null);
  assert.equal(evaluateMushafSwipe({ dx: -120, dy: 0, isReciting: true }), null);
  assert.equal(evaluateMushafSwipe({ dx: 0, dy: 150, isReciting: true }), null);

  // Unlocked RTL gestures
  assert.equal(evaluateMushafSwipe({ dx: 75, dy: 10, isReciting: false }), 'next');
  assert.equal(evaluateMushafSwipe({ dx: -75, dy: 10, isReciting: false }), 'prev');
  assert.equal(evaluateMushafSwipe({ dx: 10, dy: 120, isReciting: false }), 'pull');
  assert.equal(evaluateMushafSwipe({ dx: 40, dy: 40, isReciting: false }), null);
});

test('RecitationSelfRecorder SSR/capability guards and MIME negotiation work cleanly', async () => {
  // In Node SSR environment, MediaRecorder is unavailable
  assert.equal(RecitationSelfRecorder.isSupported(), false);

  const recorder = new RecitationSelfRecorder();
  assert.equal(recorder.start(null), false);
  assert.equal(recorder.isRecording(), false);
  assert.equal(await recorder.stop(), null);

  // MIME negotiation order: opus -> mp4 -> ''
  assert.equal(
    negotiateRecorderMimeType((m) => m === 'audio/webm;codecs=opus' || m === 'audio/mp4'),
    'audio/webm;codecs=opus'
  );
  assert.equal(
    negotiateRecorderMimeType((m) => m === 'audio/mp4'),
    'audio/mp4'
  );
  assert.equal(
    negotiateRecorderMimeType(() => false),
    ''
  );
});

test('devConsoleStore exposes unified A/B toggles and includes them in diagnostic JSON', () => {
  const st = useDevConsoleStore.getState();
  assert.equal(st.abDebugToggles.adaptiveVad, true);
  assert.equal(st.abDebugToggles.asrReshaper, true);
  assert.equal(st.abDebugToggles.recitationGate, true);
  assert.equal(st.abDebugToggles.maqamDetector, true);
  assert.equal(st.abDebugToggles.mistakeAlerts, true);
  assert.equal(st.abDebugToggles.mistakeAlertSound, false);
  assert.equal(st.abDebugToggles.selfPlayback, true);

  st.setAbDebugToggle('mistakeAlertSound', true);
  assert.equal(useDevConsoleStore.getState().abDebugToggles.mistakeAlertSound, true);
  const parsed = JSON.parse(useDevConsoleStore.getState().exportDiagnosticJson()) as {
    abDebugToggles?: Record<string, boolean>;
  };
  assert.equal(parsed.abDebugToggles?.mistakeAlertSound, true);

  // Reset back to default
  st.setAbDebugToggle('mistakeAlertSound', false);
});
