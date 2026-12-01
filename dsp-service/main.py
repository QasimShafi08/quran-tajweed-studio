import math
import os
import subprocess
import tempfile
from typing import List, Optional, Tuple

import numpy as np
import parselmouth
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

ALLOWED_ORIGINS = [
    "https://quran-app-eight.vercel.app",
    "https://tajweed.shafi.org",
    "capacitor://localhost",
    "http://localhost:3000",
]

app = FastAPI(
    title="Tajweed Studio Praat DSP Service",
    version="1.0.0",
    description="Praat Parselmouth acoustic pitch (AC) & Burg formant (F1/F2) engine for Tajweed Studio.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


def _decode_upload_to_wav_path(upload_bytes: bytes, suffix: str) -> Tuple[str, Optional[str]]:
    """Persist uploaded audio and transcode to 16kHz mono WAV via ffmpeg if Parselmouth cannot load it directly."""
    raw_fd, raw_path = tempfile.mkstemp(suffix=suffix or ".wav")
    wav_fd, wav_path = tempfile.mkstemp(suffix=".wav")
    os.close(raw_fd)
    os.close(wav_fd)

    with open(raw_path, "wb") as f:
        f.write(upload_bytes)

    # Fast path if already readable by Praat/libsndfile
    if suffix.lower() == ".wav":
        try:
            parselmouth.Sound(raw_path)
            os.remove(wav_path)
            return raw_path, None
        except Exception:
            pass

    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        raw_path,
        "-ac",
        "1",
        "-ar",
        "16000",
        "-f",
        "wav",
        wav_path,
    ]
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if proc.returncode != 0:
        for p in (raw_path, wav_path):
            if os.path.exists(p):
                os.remove(p)
        raise HTTPException(status_code=400, detail="Unable to decode uploaded audio file.")

    return wav_path, raw_path


def _cleanup_paths(*paths: Optional[str]) -> None:
    for p in paths:
        if p and os.path.exists(p):
            try:
                os.remove(p)
            except OSError:
                pass


def _extract_burg_formants(sound: parselmouth.Sound, time_step: float = 0.02) -> dict:
    """Compute Praat Burg F1/F2 contours and Tafkheem compression metrics."""
    intensity = sound.to_intensity(minimum_pitch=75.0, time_step=time_step)
    formant = sound.to_formant_burg(
        time_step=time_step,
        max_number_of_formants=5,
        maximum_formant=5200.0,
        window_length=0.028,
        pre_emphasis_from=50.0,
    )

    n_frames = formant.get_number_of_frames()
    intensities = [intensity.get_value(t) for t in formant.xs()]
    valid_db = [v for v in intensities if v is not None and not math.isnan(v)]
    noise_floor = (max(valid_db) - 28.0) if valid_db else 40.0

    f1_contour: List[Optional[int]] = []
    f2_contour: List[Optional[int]] = []
    valid_f1: List[float] = []
    valid_f2: List[float] = []
    spacings: List[float] = []

    for idx in range(1, n_frames + 1):
        t = formant.get_time_from_frame_number(idx)
        db = intensity.get_value(t)
        if db is None or math.isnan(db) or db < noise_floor:
            f1_contour.append(None)
            f2_contour.append(None)
            continue

        f1 = formant.get_value_at_time(1, t)
        f2 = formant.get_value_at_time(2, t)
        f1_ok = f1 is not None and not math.isnan(f1) and 210.0 <= f1 <= 1080.0
        f2_ok = f2 is not None and not math.isnan(f2) and 700.0 <= f2 <= 3200.0

        f1_val = int(round(f1)) if f1_ok else None
        f2_val = int(round(f2)) if f2_ok else None
        f1_contour.append(f1_val)
        f2_contour.append(f2_val)

        if f1_val is not None:
            valid_f1.append(float(f1_val))
        if f2_val is not None:
            valid_f2.append(float(f2_val))
        if f1_val is not None and f2_val is not None and f2_val > f1_val:
            spacings.append(float(f2_val - f1_val))

    f1_mean_hz = int(round(float(np.mean(valid_f1)))) if valid_f1 else None
    f2_mean_hz = int(round(float(np.mean(valid_f2)))) if valid_f2 else None
    f2_minus_f1_hz = (
        int(round(f2_mean_hz - f1_mean_hz))
        if f1_mean_hz is not None and f2_mean_hz is not None
        else None
    )

    min_f2_minus_f1_hz: Optional[int] = None
    tafkheem_index_pct: Optional[int] = None
    tafkheem_label = "Neutral Resonance"

    if spacings:
        spacings.sort()
        p15 = spacings[max(0, int(len(spacings) * 0.15))]
        min_f2_minus_f1_hz = int(round(p15))
        raw_pct = ((1500.0 - p15) / 900.0) * 100.0
        tafkheem_index_pct = int(round(max(5.0, min(100.0, raw_pct))))
        if tafkheem_index_pct >= 65:
            tafkheem_label = "Deep Pharyngealized (Mufakham)"
        elif tafkheem_index_pct >= 40:
            tafkheem_label = "Moderate Tafkheem Compression"
        else:
            tafkheem_label = "Light / Fronted (Tarqeeq)"

    return {
        "f1_mean_hz": f1_mean_hz,
        "f2_mean_hz": f2_mean_hz,
        "f2_minus_f1_hz": f2_minus_f1_hz,
        "min_f2_minus_f1_hz": min_f2_minus_f1_hz,
        "tafkheem_index_pct": tafkheem_index_pct,
        "tafkheem_label": tafkheem_label,
        "f1_contour": f1_contour,
        "f2_contour": f2_contour,
        "voiced_frames": len(spacings),
        "total_frames": n_frames,
    }


def _extract_semitones(sound: parselmouth.Sound, time_step: float = 0.02) -> Tuple[List[float], float]:
    """Extract tonic-normalized semitone contour from voiced frames via Praat Pitch (AC)."""
    pitch = sound.to_pitch_ac(
        time_step=time_step,
        pitch_floor=65.0,
        pitch_ceiling=500.0,
    )
    freqs = [float(f) for f in pitch.selected_array["frequency"] if f and f > 0.0 and not math.isnan(f)]
    if len(freqs) < 2:
        return [], float(sound.get_total_duration())
    median_hz = float(np.median(freqs))
    semitones = [round(12.0 * math.log2(f / median_hz), 2) for f in freqs]
    return semitones, float(sound.get_total_duration())


def _dtw_align(user_st: List[float], ref_st: List[float]) -> Tuple[List[float], List[float], float]:
    """Simple Euclidean DTW over semitone sequences returning aligned series + mean absolute error."""
    n = len(user_st)
    m = len(ref_st)
    if n == 0 or m == 0:
        return [], [], 0.0

    dp = np.full((n + 1, m + 1), np.inf, dtype=np.float64)
    dp[0, 0] = 0.0
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            cost = abs(user_st[i - 1] - ref_st[j - 1])
            dp[i, j] = cost + min(dp[i - 1, j], dp[i, j - 1], dp[i - 1, j - 1])

    aligned_user: List[float] = []
    aligned_ref: List[float] = []
    i, j = n, m
    while i > 0 and j > 0:
        aligned_user.append(user_st[i - 1])
        aligned_ref.append(ref_st[j - 1])
        steps = [
            (dp[i - 1, j - 1], i - 1, j - 1),
            (dp[i - 1, j], i - 1, j),
            (dp[i, j - 1], i, j - 1),
        ]
        _, i, j = min(steps, key=lambda x: x[0])

    aligned_user.reverse()
    aligned_ref.reverse()
    errors = [abs(u - r) for u, r in zip(aligned_user, aligned_ref)]
    mean_err = float(np.mean(errors)) if errors else 0.0
    return aligned_ref, aligned_user, round(mean_err, 3)


@app.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "engine": "praat-parselmouth",
        "praat_version": parselmouth.PRAAT_VERSION,
    }


@app.post("/analyze")
async def analyze(audio: UploadFile = File(...)) -> dict:
    raw_bytes = await audio.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Empty audio upload.")

    suffix = os.path.splitext(audio.filename or "recording.wav")[1] or ".wav"
    wav_path, raw_path = _decode_upload_to_wav_path(raw_bytes, suffix)
    try:
        sound = parselmouth.Sound(wav_path)
        result = _extract_burg_formants(sound)
        result["duration_sec"] = round(float(sound.get_total_duration()), 3)
        result["engine"] = "praat-parselmouth"
        return result
    finally:
        _cleanup_paths(wav_path, raw_path)


@app.post("/compare-pitch")
async def compare_pitch(
    user_audio: UploadFile = File(...),
    ref_audio: UploadFile = File(...),
) -> dict:
    user_bytes = await user_audio.read()
    ref_bytes = await ref_audio.read()
    if not user_bytes or not ref_bytes:
        raise HTTPException(status_code=400, detail="Both user_audio and ref_audio are required.")

    user_suffix = os.path.splitext(user_audio.filename or "user.webm")[1] or ".webm"
    ref_suffix = os.path.splitext(ref_audio.filename or "ref.mp3")[1] or ".mp3"

    u_wav, u_raw = _decode_upload_to_wav_path(user_bytes, user_suffix)
    r_wav, r_raw = _decode_upload_to_wav_path(ref_bytes, ref_suffix)
    try:
        u_sound = parselmouth.Sound(u_wav)
        r_sound = parselmouth.Sound(r_wav)

        user_st, u_dur = _extract_semitones(u_sound)
        ref_st, r_dur = _extract_semitones(r_sound)
        aligned_ref, aligned_user, mean_err = _dtw_align(user_st, ref_st)
        pacing_ratio = round(r_dur / max(0.15, u_dur), 3) if u_dur > 0 else 1.0

        formants = _extract_burg_formants(u_sound)
        return {
            "aligned_ref_semitones": aligned_ref,
            "aligned_user_semitones": aligned_user,
            "mean_semitone_error": mean_err,
            "pacing_ratio": pacing_ratio,
            "f1_mean_hz": formants["f1_mean_hz"],
            "f2_mean_hz": formants["f2_mean_hz"],
            "tafkheem_index_pct": formants["tafkheem_index_pct"],
            "engine": "praat-parselmouth",
        }
    finally:
        _cleanup_paths(u_wav, u_raw, r_wav, r_raw)
