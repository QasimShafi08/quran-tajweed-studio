"""Lightweight NumPy DSP formant, duration & nasal acoustic verifier."""

from __future__ import annotations

import math
import time
from typing import Any

import numpy as np


def _estimate_f2_hz(samples: np.ndarray, sample_rate: int) -> float:
    """Estimates dominant F2 formant frequency (800-2600 Hz) via windowed RFFT."""
    if samples.size < 256:
        return 1450.0
    win = np.hanning(samples.size)
    spectrum = np.abs(np.fft.rfft(samples * win))
    freqs = np.fft.rfftfreq(samples.size, d=1.0 / max(8000, sample_rate))
    mask = (freqs >= 800.0) & (freqs <= 2600.0)
    if not np.any(mask):
        return 1450.0
    band_freqs = freqs[mask]
    band_mag = spectrum[mask]
    if float(np.max(band_mag)) <= 1e-9:
        return 1450.0
    return float(band_freqs[int(np.argmax(band_mag))])


def _estimate_nasal_ratio(samples: np.ndarray, sample_rate: int) -> float:
    """Computes low-frequency nasal energy ratio (180-450 Hz vs 450-3400 Hz)."""
    if samples.size < 256:
        return 0.0
    win = np.hanning(samples.size)
    power = np.abs(np.fft.rfft(samples * win)) ** 2
    freqs = np.fft.rfftfreq(samples.size, d=1.0 / max(8000, sample_rate))
    nasal_mask = (freqs >= 180.0) & (freqs <= 450.0)
    oral_mask = (freqs > 450.0) & (freqs <= 3400.0)
    nasal_energy = float(np.sum(power[nasal_mask])) if np.any(nasal_mask) else 0.0
    oral_energy = float(np.sum(power[oral_mask])) if np.any(oral_mask) else 1e-9
    total = nasal_energy + oral_energy
    if total <= 1e-12:
        return 0.0
    return round(nasal_energy / total, 4)


def analyze_pcm_acoustics(
    pcm: np.ndarray,
    sample_rate: int = 16000,
    expected_words: list[str] | None = None,
) -> dict[str, Any]:
    """Computes Madd segment duration, F2 formant drop, and nasal energy ratio."""
    t0 = time.perf_counter()
    words = expected_words or []

    if pcm.size == 0:
        return {
            "engine": "dspAcoustics",
            "status": "ok",
            "latencyMs": round((time.perf_counter() - t0) * 1000, 2),
            "durationMs": 0.0,
            "estimatedMaddBeats": 0.0,
            "f2Hz": 1450.0,
            "f2DropHz": 0.0,
            "tafkheemLikely": False,
            "nasalRatio": 0.0,
            "ghunnahLikely": False,
            "confidence": 0.0,
            "perWord": [],
        }

    abs_pcm = np.abs(pcm)
    active_mask = abs_pcm >= max(0.012, float(np.percentile(abs_pcm, 25)) * 1.8)
    active_samples = int(np.sum(active_mask))
    duration_ms = round((active_samples / max(8000, sample_rate)) * 1000.0, 1)
    estimated_madd_beats = round(duration_ms / 180.0, 2)

    f2_hz = round(_estimate_f2_hz(pcm, sample_rate), 1)
    f2_drop_hz = round(max(0.0, 1550.0 - f2_hz), 1)
    tafkheem_likely = f2_drop_hz >= 250.0

    nasal_ratio = _estimate_nasal_ratio(pcm, sample_rate)
    ghunnah_likely = nasal_ratio >= 0.34

    rms = float(np.sqrt(np.mean(pcm.astype(np.float64) ** 2)))
    confidence = round(max(0.45, min(0.98, 0.55 + math.tanh(rms * 8.0) * 0.43)), 3)

    per_word: list[dict[str, Any]] = []
    if words:
        chunk_len = max(1, pcm.size // len(words))
        for idx, word in enumerate(words):
            start = idx * chunk_len
            end = pcm.size if idx == len(words) - 1 else min(pcm.size, (idx + 1) * chunk_len)
            seg = pcm[start:end]
            seg_ms = round((seg.size / max(8000, sample_rate)) * 1000.0, 1)
            seg_f2 = round(_estimate_f2_hz(seg, sample_rate), 1)
            seg_nasal = _estimate_nasal_ratio(seg, sample_rate)
            per_word.append(
                {
                    "wordIndex0": idx,
                    "word": word,
                    "durationMs": seg_ms,
                    "f2Hz": seg_f2,
                    "f2DropHz": round(max(0.0, 1550.0 - seg_f2), 1),
                    "nasalRatio": seg_nasal,
                }
            )

    return {
        "engine": "dspAcoustics",
        "status": "ok",
        "latencyMs": round((time.perf_counter() - t0) * 1000, 2),
        "durationMs": duration_ms,
        "estimatedMaddBeats": estimated_madd_beats,
        "f2Hz": f2_hz,
        "f2DropHz": f2_drop_hz,
        "tafkheemLikely": tafkheem_likely,
        "nasalRatio": nasal_ratio,
        "ghunnahLikely": ghunnah_likely,
        "confidence": confidence,
        "perWord": per_word,
    }
