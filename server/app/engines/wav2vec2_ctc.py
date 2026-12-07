"""Optional Wav2Vec2-CTC raw phoneme/character acoustic scorer (disabled by default)."""

from __future__ import annotations

import os
import time
from typing import Any

import numpy as np

DEFAULT_WAV2VEC2_MODEL_ID = os.getenv(
    "WAV2VEC2_CTC_MODEL_ID", "jonatasgrosman/wav2vec2-large-xlsr-53-arabic"
)


class Wav2Vec2CtcScorer:
    """Lazy-loaded Wav2Vec2-CTC scorer without language-model auto-correction."""

    def __init__(self, model_id: str = DEFAULT_WAV2VEC2_MODEL_ID) -> None:
        self.model_id = model_id
        self._processor: Any = None
        self._model: Any = None
        self._load_error: str | None = None

    def _ensure_loaded(self, device: str) -> bool:
        if self._model is not None and self._processor is not None:
            return True
        if self._load_error is not None:
            return False
        try:
            import torch  # type: ignore
            from transformers import Wav2Vec2ForCTC, Wav2Vec2Processor  # type: ignore

            self._processor = Wav2Vec2Processor.from_pretrained(self.model_id)
            self._model = Wav2Vec2ForCTC.from_pretrained(self.model_id)
            target_device = device if device in ("cuda", "mps") else "cpu"
            self._model.to(target_device)
            self._model.eval()
            return True
        except Exception as exc:
            self._load_error = str(exc)
            return False

    def score_pcm(
        self,
        pcm: np.ndarray,
        sample_rate: int = 16000,
        device: str = "cpu",
        enabled: bool = False,
    ) -> dict[str, Any]:
        if not enabled:
            return {
                "engine": "wav2vec2Ctc",
                "enabled": False,
                "status": "disabled",
                "latencyMs": 0.0,
                "rawTranscript": "",
                "confidence": 0.0,
            }

        t0 = time.perf_counter()
        if pcm.size == 0:
            return {
                "engine": "wav2vec2Ctc",
                "enabled": True,
                "status": "empty_audio",
                "latencyMs": round((time.perf_counter() - t0) * 1000, 2),
                "rawTranscript": "",
                "confidence": 0.0,
            }

        if not self._ensure_loaded(device):
            return {
                "engine": "wav2vec2Ctc",
                "enabled": True,
                "status": "unavailable",
                "reason": self._load_error or "Wav2Vec2-CTC weights unavailable",
                "latencyMs": round((time.perf_counter() - t0) * 1000, 2),
                "rawTranscript": "",
                "confidence": 0.0,
            }

        try:
            import torch  # type: ignore

            inputs = self._processor(
                pcm, sampling_rate=sample_rate, return_tensors="pt", padding=True
            )
            target_device = next(self._model.parameters()).device
            input_values = inputs.input_values.to(target_device)
            with torch.no_grad():
                logits = self._model(input_values).logits
                probs = torch.softmax(logits, dim=-1)
                max_probs, predicted_ids = torch.max(probs, dim=-1)
                raw_text = self._processor.batch_decode(predicted_ids)[0]
                confidence = float(max_probs.mean().item())

            return {
                "engine": "wav2vec2Ctc",
                "enabled": True,
                "status": "ok",
                "latencyMs": round((time.perf_counter() - t0) * 1000, 2),
                "rawTranscript": str(raw_text).strip(),
                "confidence": round(confidence, 3),
            }
        except Exception as exc:
            return {
                "engine": "wav2vec2Ctc",
                "enabled": True,
                "status": "error",
                "reason": str(exc),
                "latencyMs": round((time.perf_counter() - t0) * 1000, 2),
                "rawTranscript": "",
                "confidence": 0.0,
            }
