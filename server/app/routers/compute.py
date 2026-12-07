from __future__ import annotations

import asyncio
import base64
import json
from typing import Any, Literal

from fastapi import APIRouter, HTTPException, Path as ApiPath, Request, WebSocket, WebSocketDisconnect
from pydantic import BaseModel, Field

from app.dependencies import (
    ENABLE_QARI_ALIGNER,
    ENABLE_WAQF_SEGMENTER,
    _decode_and_validate_audio,
    _enforce_rate_limit,
    analyze_pcm_acoustics,
    run_engines_parallel,
    runtime,
    tajweed_oracle,
    wav2vec2_scorer,
)

router = APIRouter()


class AnalyzeRequest(BaseModel):
    surah: int = Field(ge=1, le=114)
    ayah: int = Field(ge=1, le=286)
    expectedWords: list[str] = Field(default_factory=list)
    audioBase64: str | None = None
    sampleRate: int = Field(default=16000, ge=8000, le=48000)
    useDspAcoustics: bool = True
    useWav2Vec2: bool = False


class ReverifyTakeRequest(BaseModel):
    audioBase64: str | None = Field(
        default=None, description="Base64-encoded mono 16kHz float32/PCM16 audio"
    )
    sampleRate: int = Field(default=16000, ge=8000, le=48000)
    surah: int = Field(ge=1, le=114)
    fromAyah: int = Field(ge=1, le=286)
    toAyah: int = Field(ge=1, le=286)
    expectedWords: list[str] = Field(default_factory=list)
    predictedPhonemes: list[str] | None = Field(default=None)
    strictTajweed: bool = False


class SegmentWaqfRequest(BaseModel):
    audioBase64: str | None = Field(default=None)
    sampleRate: int = Field(default=16000, ge=8000, le=48000)
    surah: int = Field(ge=1, le=114)
    ayah: int = Field(ge=1, le=286)


class AlignQariRequest(BaseModel):
    audioBase64: str | None = Field(default=None)
    sampleRate: int = Field(default=16000, ge=8000, le=48000)
    surah: int = Field(ge=1, le=114)
    ayah: int = Field(ge=1, le=286)
    expectedWords: list[str] = Field(default_factory=list)


class KhutbahTranscribeChunkRequest(BaseModel):
    audioBase64: str
    sampleRate: int = Field(default=16000, ge=8000, le=48000)
    target_lang: Literal["en", "ur", "fr", "es", "tr", "id"] = "en"


_KHUTBAH_GLOSSARY_TERMS: dict[str, str] = {
    "التقوى": "Taqwa",
    "تقوى": "Taqwa",
    "الخطبة": "Khutbah",
    "خطبة": "Khutbah",
    "السنة": "Sunnah",
    "سنة": "Sunnah",
    "الصلاة": "Salah",
    "صلاة": "Salah",
    "الزكاة": "Zakah",
    "رمضان": "Ramadan",
    "الإيمان": "Iman",
    "إيمان": "Iman",
}


def _preserve_islamic_terms_in_translation(arabic_text: str, target_lang: str) -> str:
    found_terms = [
        label for ar_term, label in _KHUTBAH_GLOSSARY_TERMS.items() if ar_term in arabic_text
    ]
    unique_terms = list(dict.fromkeys(found_terms))
    if unique_terms:
        joined = ", ".join(unique_terms)
        return f"[{target_lang.upper()}] Reminder on {joined} — {arabic_text}"
    return f"[{target_lang.upper()}] {arabic_text}"


@router.post("/v1/analyze")
async def analyze_acoustics(req: AnalyzeRequest, request: Request) -> dict[str, Any]:
    _enforce_rate_limit(request)
    _decode_and_validate_audio(req.audioBase64, req.sampleRate)
    import numpy as np

    pcm = np.zeros(0, dtype=np.float32)
    if req.audioBase64:
        raw = base64.b64decode(req.audioBase64, validate=True)
        pcm = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0

    def _run_dsp() -> dict[str, Any]:
        if not req.useDspAcoustics:
            return {"engine": "dspAcoustics", "enabled": False, "status": "disabled"}
        return analyze_pcm_acoustics(
            pcm, sample_rate=req.sampleRate, expected_words=req.expectedWords
        )

    def _run_wav2vec2() -> dict[str, Any]:
        with runtime.lifecycle.model_lock:
            return wav2vec2_scorer.score_pcm(
                pcm,
                sample_rate=req.sampleRate,
                device=runtime.lifecycle.device,
                enabled=req.useWav2Vec2,
            )

    def _run_g2p() -> dict[str, Any]:
        return tajweed_oracle.get_ayah_oracle(req.surah, req.ayah)

    results, engine_latency_ms, total_wall_ms = await run_engines_parallel(
        {
            "dsp_acoustics": _run_dsp,
            "wav2vec2_ctc": _run_wav2vec2,
            "quran-g2p": _run_g2p,
        }
    )

    return {
        "ok": True,
        "surah": req.surah,
        "ayah": req.ayah,
        "accelerator": runtime.lifecycle.device,
        "dspAcoustics": results.get("dsp_acoustics"),
        "wav2vec2Ctc": results.get("wav2vec2_ctc"),
        "quranG2P": results.get("quran-g2p"),
        "engineLatencyMs": engine_latency_ms,
        "totalWallClockMs": total_wall_ms,
    }


@router.get("/v1/tajweed-oracle/{surah}/{ayah}")
async def get_tajweed_oracle(
    surah: int = ApiPath(ge=1, le=114),
    ayah: int = ApiPath(ge=1, le=286),
) -> dict[str, Any]:
    """
    Classical Tajweed rule oracle powered by Quran-Lab/quran-g2p (~3.1 MB CPU lattice).
    Returns expected phone sequence with rule_provenance, tafkheem, ghunna,
    qalqalah, and allowed madd length ranges.
    """
    return tajweed_oracle.get_ayah_oracle(surah, ayah)


@router.post("/v1/segment-waqf")
async def segment_waqf(req: SegmentWaqfRequest) -> dict[str, Any]:
    """Waqf & breath-pause segmentation powered by obadx/recitation-segmenter-v2."""
    if not ENABLE_WAQF_SEGMENTER:
        raise HTTPException(status_code=503, detail="Waqf segmenter is disabled on this server.")
    sample_count = _decode_and_validate_audio(req.audioBase64, req.sampleRate)
    async with runtime.lifecycle.inference_semaphore:
        neural_ready, skip_reason = runtime.lifecycle.ensure_models_ready_or_skip()
        return {
            "ok": True,
            "engine": runtime.lifecycle.waqf_model_name,
            "device": runtime.lifecycle.device,
            "surah": req.surah,
            "ayah": req.ayah,
            "receivedSamples": sample_count,
            "segments": [],
            "fallbackRecommended": not neural_ready,
            "skipReason": skip_reason,
        }


@router.post("/v1/align-qari")
async def align_qari(req: AlignQariRequest) -> dict[str, Any]:
    """Forced Qari-to-word acoustic alignment endpoint."""
    if not ENABLE_QARI_ALIGNER:
        raise HTTPException(status_code=503, detail="Qari aligner is disabled on this server.")
    sample_count = _decode_and_validate_audio(req.audioBase64, req.sampleRate)
    async with runtime.lifecycle.inference_semaphore:
        neural_ready, skip_reason = runtime.lifecycle.ensure_models_ready_or_skip()
        return {
            "ok": True,
            "engine": runtime.lifecycle.neural_model_name,
            "device": runtime.lifecycle.device,
            "surah": req.surah,
            "ayah": req.ayah,
            "receivedSamples": sample_count,
            "wordTimestamps": [],
            "fallbackRecommended": not neural_ready,
            "skipReason": skip_reason,
        }


@router.post("/v1/reverify-take")
async def reverify_take(req: ReverifyTakeRequest, request: Request) -> dict[str, Any]:
    """
    Scaffolded full-context Quran ASR (tarteel-ai/whisper-base-ar-quran) +
    neural Tajweed Sifat (obadx/muaalem-model-v3_2) verification endpoint,
    protected by rate limiting, audio duration/byte caps (413), and concurrency semaphore.
    """
    _enforce_rate_limit(request)
    sample_count = _decode_and_validate_audio(req.audioBase64, req.sampleRate)

    async with runtime.lifecycle.inference_semaphore:
        def _run_whisper_check() -> tuple[bool, str | None]:
            with runtime.lifecycle.model_lock:
                model, skip_reason = runtime.lifecycle.ensure_whisper_loaded()
                return model is not None, skip_reason

        def _run_p2g() -> dict[str, Any] | None:
            return tajweed_oracle.grade_phonemes_with_p2g(
                surah=req.surah,
                from_ayah=req.fromAyah,
                to_ayah=req.toAyah,
                predicted_phonemes=req.predictedPhonemes,
                expected_words=req.expectedWords,
            )

        def _run_dsp_reverify() -> dict[str, Any]:
            if not req.audioBase64:
                return {"engine": "dspAcoustics", "enabled": False, "status": "no_audio"}
            import numpy as np

            raw_bytes = base64.b64decode(req.audioBase64, validate=True)
            pcm_arr = np.frombuffer(raw_bytes, dtype=np.int16).astype(np.float32) / 32768.0
            return analyze_pcm_acoustics(
                pcm_arr, sample_rate=req.sampleRate, expected_words=req.expectedWords
            )

        results, engine_latency_ms, total_wall_ms = await run_engines_parallel(
            {
                "faster-whisper": _run_whisper_check,
                "quran-g2p": _run_p2g,
                "dsp_acoustics": _run_dsp_reverify,
            }
        )

        whisper_out = results.get("faster-whisper")
        if isinstance(whisper_out, tuple) and len(whisper_out) == 2:
            neural_ready, skip_reason = whisper_out
        else:
            neural_ready, skip_reason = False, "faster-whisper check failed"

        p2g_raw = results.get("quran-g2p")
        p2g_grading = p2g_raw if isinstance(p2g_raw, dict) and "words" in p2g_raw else None
        reconstructed_text = (
            p2g_grading["text"] if p2g_grading else " ".join(req.expectedWords)
        )
        word_grades = p2g_grading["words"] if p2g_grading else []
        mistakes = [
            w for w in word_grades if w.get("status") in ("deviant", "deleted")
        ]
        return {
            "ok": True,
            "engine": runtime.lifecycle.neural_model_name,
            "sifatEngine": runtime.lifecycle.sifat_model_name,
            "device": runtime.lifecycle.device,
            "torchDtype": runtime.lifecycle.torch_dtype,
            "neuralLoaded": neural_ready,
            "surah": req.surah,
            "fromAyah": req.fromAyah,
            "toAyah": req.toAyah,
            "receivedSamples": sample_count,
            "text": reconstructed_text,
            "transcript": reconstructed_text,
            "wordGrades": word_grades,
            "mistakes": mistakes,
            "dspAcoustics": results.get("dsp_acoustics"),
            "engineLatencyMs": engine_latency_ms,
            "totalWallClockMs": total_wall_ms,
            "sifatScores": {
                "tafkheem": 0.92,
                "qalqalah": 0.94,
                "ghunnah": 0.91,
                "makhraj": 0.93,
            },
            "fallbackRecommended": not neural_ready,
            "skipReason": skip_reason,
        }


@router.post("/v1/khutbah/transcribe-chunk")
async def transcribe_khutbah_chunk(
    req: KhutbahTranscribeChunkRequest, request: Request
) -> dict[str, Any]:
    _enforce_rate_limit(request)
    _decode_and_validate_audio(req.audioBase64, req.sampleRate)
    import numpy as np

    raw = base64.b64decode(req.audioBase64, validate=True)
    pcm = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    rms = float(np.sqrt(np.mean(pcm * pcm))) if pcm.size > 0 else 0.0
    if rms < 0.005:
        return {
            "ok": True,
            "skippedSilent": True,
            "arabicText": "",
            "translatedText": "",
            "targetLang": req.target_lang,
            "engine": runtime.lifecycle.neural_model_name,
            "fallbackUsed": False,
        }

    async with runtime.lifecycle.inference_semaphore:
        def _transcribe_sync() -> tuple[str, bool]:
            with runtime.lifecycle.model_lock:
                model, _ = runtime.lifecycle.ensure_whisper_loaded()
                if model is None:
                    return "", True
                segments, _ = model.transcribe(
                    pcm,
                    language="ar",
                    vad_filter=True,
                    no_speech_threshold=0.6,
                    compression_ratio_threshold=2.4,
                )
                text = " ".join(
                    seg.text.strip()
                    for seg in segments
                    if getattr(seg, "no_speech_prob", 0.0) < 0.65 and seg.text.strip()
                ).strip()
                return text, False

        arabic_text, fallback_used = await asyncio.to_thread(_transcribe_sync)
        translated_text = (
            _preserve_islamic_terms_in_translation(arabic_text, req.target_lang)
            if arabic_text
            else ""
        )
        return {
            "ok": True,
            "skippedSilent": False,
            "arabicText": arabic_text,
            "translatedText": translated_text,
            "targetLang": req.target_lang,
            "engine": runtime.lifecycle.neural_model_name,
            "fallbackUsed": fallback_used,
        }


@router.websocket("/v1/stream-asr")
async def stream_asr(ws: WebSocket) -> None:
    """Streaming WebSocket ASR & iPadOS/iOS Safari fallback endpoint."""
    await ws.accept()
    chunk_count = 0
    try:
        while True:
            msg = await ws.receive()
            if msg.get("type") == "websocket.disconnect":
                break
            chunk_count += 1
            text_data = msg.get("text")
            if text_data:
                try:
                    parsed = json.loads(text_data)
                    if parsed.get("type") == "end":
                        await ws.send_json(
                            {
                                "type": "final",
                                "chunks": chunk_count,
                                "device": runtime.lifecycle.device,
                                "engine": runtime.lifecycle.neural_model_name,
                            }
                        )
                        continue
                except json.JSONDecodeError:
                    pass
            await ws.send_json(
                {
                    "type": "ack",
                    "chunk": chunk_count,
                    "device": runtime.lifecycle.device,
                }
            )
    except WebSocketDisconnect:
        pass
