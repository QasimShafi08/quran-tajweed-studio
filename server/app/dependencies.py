from __future__ import annotations

import asyncio
import base64
import gc
import hmac
import os
import re
import shutil
import sys
import threading
import time
from collections import deque
from pathlib import Path
from typing import Any, Callable

from fastapi import HTTPException, Request

from app.content_cache import BoundedTTLCache
from app.engines.dsp_acoustics import analyze_pcm_acoustics
from app.engines.quran_g2p_oracle import oracle as tajweed_oracle
from app.engines.wav2vec2_ctc import Wav2Vec2CtcScorer
from app.telemetry_store import NonPiiTelemetryAggregator

wav2vec2_scorer = Wav2Vec2CtcScorer()

_DEFAULT_CACHE_ROOT = (
    Path.home() / ".cache" / "itqan" if sys.platform == "darwin" else Path("/data/cache")
)
_DEFAULT_HF_HOME = (
    _DEFAULT_CACHE_ROOT / "hf-cache" if sys.platform == "darwin" else Path("/data/hf-cache")
)
_DEFAULT_QARI_CACHE_DIR = (
    _DEFAULT_CACHE_ROOT / "qari-cache" if sys.platform == "darwin" else Path("/data/qari-cache")
)

START_TIME = time.monotonic()
APP_VERSION = os.getenv("APP_VERSION", "2.0.0")
CACHE_ROOT = Path(os.getenv("CACHE_DIR") or _DEFAULT_CACHE_ROOT)
HF_HOME = Path(os.getenv("HF_HOME") or _DEFAULT_HF_HOME)
QARI_CACHE_DIR = Path(os.getenv("QARI_CACHE_DIR") or _DEFAULT_QARI_CACHE_DIR)
DATABASE_URL = os.getenv("DATABASE_URL", "")
REDIS_URL = os.getenv("REDIS_URL", "")

CUDA_MEMORY_FRACTION = float(os.getenv("CUDA_MEMORY_FRACTION", "0.5"))
IDLE_UNLOAD_SECONDS = int(os.getenv("IDLE_UNLOAD_SECONDS", "600"))
MAX_CONCURRENT_INFERENCE = max(1, int(os.getenv("MAX_CONCURRENT_INFERENCE", "2")))
MAX_AUDIO_SECONDS = float(os.getenv("MAX_AUDIO_SECONDS", "45"))
MIN_FREE_DISK_GB = float(os.getenv("MIN_FREE_DISK_GB", "15"))
MAX_QARI_CACHE_GB = float(os.getenv("MAX_QARI_CACHE_GB", "2"))
RATE_LIMIT_MAX_REQUESTS = int(os.getenv("RATE_LIMIT_MAX_REQUESTS", "60"))
RATE_LIMIT_WINDOW_SEC = float(os.getenv("RATE_LIMIT_WINDOW_SEC", "60.0"))
MAX_AUDIO_BASE64_BYTES = int(os.getenv("MAX_AUDIO_BASE64_BYTES", str(8 * 1024 * 1024)))
FSRS_SYNC_TOKEN = os.getenv("FSRS_SYNC_TOKEN", "").strip()
CORS_ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("CORS_ALLOWED_ORIGINS", "*").split(",")
    if origin.strip()
] or ["*"]
QURANCOM_CACHE_DIR = Path(os.getenv("QURANCOM_CACHE_DIR", str(CACHE_ROOT / "qurancom")))
QURANCOM_CACHE_TTL_SEC = max(60.0, float(os.getenv("QURANCOM_CACHE_TTL_SEC", "86400")))
QURANCOM_CACHE_MAX_ENTRIES = max(16, int(os.getenv("QURANCOM_CACHE_MAX_ENTRIES", "1024")))
QURANCOM_DISK_CACHE_ENABLED = os.getenv("QURANCOM_DISK_CACHE_ENABLED", "true").lower() == "true"
QURANCOM_DISK_CACHE_MAX_MB = max(1, int(os.getenv("QURANCOM_DISK_CACHE_MAX_MB", "128")))
QURANCOM_UPSTREAM_TIMEOUT_SEC = max(
    1.0, min(30.0, float(os.getenv("QURANCOM_UPSTREAM_TIMEOUT_SEC", "10.0")))
)
TELEMETRY_PERSIST_PATH = os.getenv("TELEMETRY_PERSIST_PATH", "").strip()

ENABLE_MUAALEM_MODEL = os.getenv("ENABLE_MUAALEM_MODEL", "true").lower() == "true"
ENABLE_WAQF_SEGMENTER = os.getenv("ENABLE_WAQF_SEGMENTER", "true").lower() == "true"
ENABLE_QARI_ALIGNER = os.getenv("ENABLE_QARI_ALIGNER", "true").lower() == "true"

SAFE_SEGMENT_RE = re.compile(r"^[A-Za-z0-9._-]+$")
DEVICE_PREFERENCE = os.getenv("DEVICE", "auto").strip().lower()


def detect_compute_device() -> str:
    """Auto-detects CUDA -> MPS -> CPU (or honors explicit DEVICE override)."""
    if DEVICE_PREFERENCE in ("cuda", "mps", "cpu"):
        return DEVICE_PREFERENCE
    try:
        import torch  # type: ignore

        if torch.cuda.is_available():
            return "cuda"
        if hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
            return "mps"
    except Exception:
        pass
    return "cpu"


def get_free_disk_gb(target_path: Path) -> float:
    """Returns free disk space in GiB for the mount backing `target_path`."""
    probe = target_path if target_path.exists() else target_path.parent
    while not probe.exists() and probe != probe.parent:
        probe = probe.parent
    usage = shutil.disk_usage(probe)
    return round(usage.free / (1024**3), 2)


class ModelLifecycleManager:
    """
    Manages lazy neural model loading, CUDA VRAM fraction + float16 casting,
    disk-headroom gating (< MIN_FREE_DISK_GB falls back to browser mode), and
    idle unloading with gc.collect() + torch.cuda.empty_cache().
    """

    def __init__(self) -> None:
        self.device: str = detect_compute_device()
        self.whisper_device: str = "cuda" if self.device == "cuda" else "cpu"
        self.whisper_compute_type: str = "float16" if self.device == "cuda" else "int8"
        self.neural_model_name: str = "hkhan0327/faster-whisper-base-ar-quran"
        self.sifat_model_name: str = "obadx/muaalem-model-v3_2"
        self.waqf_model_name: str = "obadx/recitation-segmenter-v2"
        self.neural_model_loaded: bool = False
        self.loaded_models: dict[str, Any] = {}
        self.last_used_at: float | None = None
        self.torch_dtype: str = "float16" if self.device == "cuda" else "float32"
        self.vram_fraction_applied: bool = False
        self.disk_guard_skipped: bool = False
        self.inference_semaphore = asyncio.Semaphore(MAX_CONCURRENT_INFERENCE)
        self.model_lock = threading.Lock()

    def configure_cuda_guardrails(self) -> None:
        if self.device != "cuda":
            return
        try:
            import torch  # type: ignore

            if torch.cuda.is_available():
                clamped = max(0.1, min(0.95, CUDA_MEMORY_FRACTION))
                torch.cuda.set_per_process_memory_fraction(clamped)
                self.vram_fraction_applied = True
                self.torch_dtype = "float16"
        except Exception:
            self.vram_fraction_applied = False

    def has_sufficient_disk(self) -> tuple[bool, float]:
        free_gb = get_free_disk_gb(HF_HOME)
        return free_gb >= MIN_FREE_DISK_GB, free_gb

    def mark_used(self) -> None:
        self.last_used_at = time.monotonic()

    def ensure_models_ready_or_skip(self) -> tuple[bool, str | None]:
        """
        Checks disk headroom before lazy-loading neural weights.
        Returns (ready, skip_reason).
        """
        ok_disk, free_gb = self.has_sufficient_disk()
        if not ok_disk:
            self.disk_guard_skipped = True
            return (
                False,
                f"Free disk ({free_gb} GB) below MIN_FREE_DISK_GB ({MIN_FREE_DISK_GB} GB); falling back to local browser mode.",
            )
        self.disk_guard_skipped = False
        self.mark_used()
        return self.neural_model_loaded, None

    def ensure_whisper_loaded(self) -> tuple[Any | None, str | None]:
        """
        Lazy-loads faster-whisper WhisperModel into loaded_models["whisper"].
        Caller should hold self.model_lock. Compatible with unload_idle_models().
        """
        ok_disk, free_gb = self.has_sufficient_disk()
        if not ok_disk:
            self.disk_guard_skipped = True
            return (
                None,
                f"Free disk ({free_gb} GB) below MIN_FREE_DISK_GB ({MIN_FREE_DISK_GB} GB); falling back to local browser mode.",
            )
        self.disk_guard_skipped = False
        self.mark_used()

        existing = self.loaded_models.get("whisper")
        if existing is not None:
            self.neural_model_loaded = True
            return existing, None

        try:
            from faster_whisper import WhisperModel  # type: ignore

            model = WhisperModel(
                self.neural_model_name,
                device=self.whisper_device,
                compute_type=self.whisper_compute_type,
                download_root=str(HF_HOME),
            )
            self.loaded_models["whisper"] = model
            self.neural_model_loaded = True
            return model, None
        except Exception as exc:
            self.neural_model_loaded = False
            return None, f"Whisper unavailable: {exc}"

    def unload_idle_models(self, now: float | None = None) -> bool:
        if not self.loaded_models and not self.neural_model_loaded:
            return False
        current = now if now is not None else time.monotonic()
        if self.last_used_at is None or (current - self.last_used_at) < IDLE_UNLOAD_SECONDS:
            return False

        self.loaded_models.clear()
        self.neural_model_loaded = False
        gc.collect()
        try:
            import torch  # type: ignore

            if torch.cuda.is_available():
                torch.cuda.empty_cache()
        except Exception:
            pass
        return True


class AppRuntimeState:
    def __init__(self) -> None:
        self.lifecycle = ModelLifecycleManager()
        self.pg_pool: Any = None
        self.redis_client: Any = None
        self.memory_sync_store: dict[str, dict[str, Any]] = {}
        self._idle_task: asyncio.Task[None] | None = None


runtime = AppRuntimeState()


class _OperationalMetrics:
    def __init__(self, max_samples: int = 1000) -> None:
        self._lock = threading.Lock()
        self.total_requests = 0
        self.status_2xx = 0
        self.status_4xx = 0
        self.status_5xx = 0
        self.latencies_ms: deque[float] = deque(maxlen=max_samples)

    def record(self, status_code: int, latency_ms: float) -> None:
        with self._lock:
            self.total_requests += 1
            if 200 <= status_code < 300:
                self.status_2xx += 1
            elif 400 <= status_code < 500:
                self.status_4xx += 1
            elif status_code >= 500:
                self.status_5xx += 1
            self.latencies_ms.append(max(0.0, latency_ms))

    def summary(self) -> dict[str, Any]:
        with self._lock:
            samples = sorted(self.latencies_ms)
            count = len(samples)
            avg_ms = round(sum(samples) / count, 2) if count > 0 else 0.0
            p95_idx = min(count - 1, int(count * 0.95)) if count > 0 else 0
            p95_ms = round(samples[p95_idx], 2) if count > 0 else 0.0
            return {
                "totalRequests": self.total_requests,
                "statusBuckets": {
                    "2xx": self.status_2xx,
                    "4xx": self.status_4xx,
                    "5xx": self.status_5xx,
                },
                "avgLatencyMs": avg_ms,
                "p95LatencyMs": p95_ms,
                "uptimeSec": round(time.monotonic() - START_TIME, 2),
            }


operational_metrics = _OperationalMetrics()


class _SlidingWindowRateLimiter:
    def __init__(self, max_requests: int, window_sec: float) -> None:
        self._lock = threading.Lock()
        self.max_requests = max(1, max_requests)
        self.window_sec = max(1.0, window_sec)
        self._hits: dict[str, deque[float]] = {}

    def check(self, key: str, now: float | None = None) -> bool:
        t = now if now is not None else time.monotonic()
        cutoff = t - self.window_sec
        with self._lock:
            q = self._hits.get(key)
            if q is None:
                q = deque()
                self._hits[key] = q
            while q and q[0] < cutoff:
                q.popleft()
            if len(q) >= self.max_requests:
                return False
            q.append(t)
            return True


rate_limiter = _SlidingWindowRateLimiter(RATE_LIMIT_MAX_REQUESTS, RATE_LIMIT_WINDOW_SEC)


def _enforce_rate_limit(request: Request) -> None:
    fwd = request.headers.get("x-forwarded-for", "")
    client_ip = (
        fwd.split(",")[0].strip() if fwd else (request.client.host if request.client else "unknown")
    )
    if not rate_limiter.check(client_ip):
        raise HTTPException(status_code=429, detail="Rate limit exceeded. Please retry shortly.")


usage_telemetry = NonPiiTelemetryAggregator(
    persist_path=Path(TELEMETRY_PERSIST_PATH) if TELEMETRY_PERSIST_PATH else None,
)

qurancom_cache = BoundedTTLCache(
    max_entries=QURANCOM_CACHE_MAX_ENTRIES,
    ttl_sec=QURANCOM_CACHE_TTL_SEC,
    disk_dir=QURANCOM_CACHE_DIR,
    disk_enabled=QURANCOM_DISK_CACHE_ENABLED,
    max_disk_bytes=QURANCOM_DISK_CACHE_MAX_MB * 1024 * 1024,
)


def _verify_fsrs_sync_auth(request: Request) -> None:
    if not FSRS_SYNC_TOKEN:
        return
    auth_header = request.headers.get("authorization", "")
    bearer = auth_header[7:].strip() if auth_header.lower().startswith("bearer ") else ""
    provided = request.headers.get("x-sync-token", "").strip() or bearer
    if not provided or not hmac.compare_digest(provided, FSRS_SYNC_TOKEN):
        raise HTTPException(status_code=401, detail="Invalid or missing FSRS sync token.")


def _decode_and_validate_audio(audio_b64: str | None, sample_rate: int) -> int:
    if not audio_b64:
        return 0
    if len(audio_b64) > MAX_AUDIO_BASE64_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"Audio payload exceeds MAX_AUDIO_BASE64_BYTES ({MAX_AUDIO_BASE64_BYTES}).",
        )
    try:
        raw = base64.b64decode(audio_b64, validate=True)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid audioBase64: {exc}") from exc

    if len(raw) % 2 != 0:
        raise HTTPException(status_code=400, detail="PCM16 audio payload must have even byte length.")

    sample_count = len(raw) // 2
    duration_sec = sample_count / max(1, sample_rate)
    if duration_sec > MAX_AUDIO_SECONDS:
        raise HTTPException(
            status_code=413,
            detail=(
                f"Audio clip duration ({duration_sec:.1f}s) exceeds "
                f"MAX_AUDIO_SECONDS ({MAX_AUDIO_SECONDS:.0f}s)."
            ),
        )
    return sample_count


async def _run_timed_engine(
    name: str,
    fn: Callable[[], Any],
) -> tuple[str, Any, float]:
    t0 = time.perf_counter()
    try:
        result = await asyncio.to_thread(fn)
    except Exception as exc:
        result = {"engine": name, "status": "error", "error": str(exc)}
    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
    return name, result, elapsed_ms


async def run_engines_parallel(
    tasks: dict[str, Callable[[], Any]],
) -> tuple[dict[str, Any], dict[str, float], float]:
    t_start = time.perf_counter()
    gathered = await asyncio.gather(
        *(_run_timed_engine(name, fn) for name, fn in tasks.items()),
        return_exceptions=True,
    )
    results: dict[str, Any] = {}
    latencies: dict[str, float] = {}
    for item in gathered:
        if isinstance(item, BaseException):
            continue
        name, res, ms = item
        results[name] = res
        latencies[name] = ms
    total_ms = round((time.perf_counter() - t_start) * 1000.0, 2)
    return results, latencies, total_ms
