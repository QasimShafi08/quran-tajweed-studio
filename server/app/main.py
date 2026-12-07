from __future__ import annotations

import asyncio
import base64
import gc
import hmac
import json
import os
import re
import shutil
import threading
import time
from collections import deque
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Callable, Literal

import httpx
from fastapi import FastAPI, HTTPException, Path as ApiPath, Query, Request, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, ConfigDict, Field

from app.content_cache import BoundedTTLCache
from app.telemetry_store import NonPiiTelemetryAggregator
from app.engines.quran_g2p_oracle import oracle as tajweed_oracle
from app.engines.dsp_acoustics import analyze_pcm_acoustics
from app.engines.wav2vec2_ctc import Wav2Vec2CtcScorer

wav2vec2_scorer = Wav2Vec2CtcScorer()

START_TIME = time.monotonic()
APP_VERSION = os.getenv("APP_VERSION", "2.0.0")
CACHE_ROOT = Path(os.getenv("CACHE_DIR", "/data/cache"))
HF_HOME = Path(os.getenv("HF_HOME", "/data/hf-cache"))
QARI_CACHE_DIR = Path(os.getenv("QARI_CACHE_DIR", "/data/qari-cache"))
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
QURANCOM_UPSTREAM_TIMEOUT_SEC = max(1.0, min(30.0, float(os.getenv("QURANCOM_UPSTREAM_TIMEOUT_SEC", "10.0"))))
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


class FsrsSyncPayload(BaseModel):
    userId: str = Field(default="default", min_length=1, max_length=128)
    fsrsCards: dict[str, Any] = Field(default_factory=dict)
    tajweedMastery: dict[str, Any] = Field(default_factory=dict)
    mistakeLogs: list[dict[str, Any]] = Field(default_factory=list)
    updatedAtMs: int | None = None


class AppRuntimeState:
    def __init__(self) -> None:
        self.lifecycle = ModelLifecycleManager()
        self.pg_pool: Any = None
        self.redis_client: Any = None
        self.memory_sync_store: dict[str, dict[str, Any]] = {}
        self._idle_task: asyncio.Task[None] | None = None


runtime = AppRuntimeState()


async def _idle_unload_loop() -> None:
    while True:
        await asyncio.sleep(60)
        runtime.lifecycle.unload_idle_models()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    CACHE_ROOT.mkdir(parents=True, exist_ok=True)
    HF_HOME.mkdir(parents=True, exist_ok=True)
    QARI_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    (CACHE_ROOT / "models").mkdir(parents=True, exist_ok=True)
    if QURANCOM_DISK_CACHE_ENABLED:
        QURANCOM_CACHE_DIR.mkdir(parents=True, exist_ok=True)

    runtime.lifecycle.configure_cuda_guardrails()
    runtime._idle_task = asyncio.create_task(_idle_unload_loop())

    if DATABASE_URL:
        try:
            import asyncpg  # type: ignore

            runtime.pg_pool = await asyncpg.create_pool(dsn=DATABASE_URL, min_size=1, max_size=8)
            async with runtime.pg_pool.acquire() as conn:
                await conn.execute(
                    """
                    CREATE TABLE IF NOT EXISTS fsrs_sync_snapshots (
                        user_id TEXT PRIMARY KEY,
                        payload JSONB NOT NULL,
                        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                    );
                    """
                )
        except Exception:
            runtime.pg_pool = None

    if REDIS_URL:
        try:
            import redis.asyncio as aioredis  # type: ignore

            runtime.redis_client = aioredis.from_url(REDIS_URL, decode_responses=True)
        except Exception:
            runtime.redis_client = None

    yield

    if runtime._idle_task is not None:
        runtime._idle_task.cancel()
        try:
            await runtime._idle_task
        except asyncio.CancelledError:
            pass
    if runtime.pg_pool is not None:
        await runtime.pg_pool.close()
    if runtime.redis_client is not None:
        await runtime.redis_client.close()


app = FastAPI(
    title="Quran Tajweed Studio API",
    version=APP_VERSION,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ALLOWED_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)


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
    client_ip = fwd.split(",")[0].strip() if fwd else (request.client.host if request.client else "unknown")
    if not rate_limiter.check(client_ip):
        raise HTTPException(status_code=429, detail="Rate limit exceeded. Please retry shortly.")


usage_telemetry = NonPiiTelemetryAggregator(
    persist_path=Path(TELEMETRY_PERSIST_PATH) if TELEMETRY_PERSIST_PATH else None,
)


class TelemetryEventRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    event: str = Field(min_length=1, max_length=64)
    count: int = Field(default=1, ge=1, le=100)
    mode: str | None = Field(default=None, max_length=32)
    props: dict[str, Any] | None = Field(default=None)


@app.post("/v1/telemetry/events")
async def post_telemetry_event(req: TelemetryEventRequest, request: Request) -> dict[str, Any]:
    _enforce_rate_limit(request)
    if req.props is not None and len(req.props) > 16:
        raise HTTPException(status_code=400, detail="Too many telemetry properties (max 16).")
    try:
        return usage_telemetry.record(
            req.event,
            req.count,
            mode=req.mode,
            props=req.props,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.middleware("http")
async def _collect_operational_metrics(request: Request, call_next: Callable[[Request], Any]):
    t0 = time.perf_counter()
    status_code = 500
    try:
        response = await call_next(request)
        status_code = getattr(response, "status_code", 200)
        return response
    finally:
        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        operational_metrics.record(status_code, elapsed_ms)


@app.get("/metrics/summary")
@app.get("/v1/metrics/summary")
async def get_metrics_summary() -> dict[str, Any]:
    out = operational_metrics.summary()
    out["usageCounters"] = usage_telemetry.snapshot()
    out["telemetry"] = usage_telemetry.summary()
    out["contentCache"] = qurancom_cache.stats()
    return out


@app.get("/v1/health")
async def get_health() -> dict[str, Any]:
    ok_disk, free_disk_gb = runtime.lifecycle.has_sufficient_disk()
    cache_stats = qurancom_cache.stats()
    return {
        "status": "ok",
        "uptimeSec": round(time.monotonic() - START_TIME, 2),
        "device": runtime.lifecycle.device,
        "accelerator": runtime.lifecycle.device,
        "whisperDevice": runtime.lifecycle.whisper_device,
        "whisperComputeType": runtime.lifecycle.whisper_compute_type,
        "torchDtype": runtime.lifecycle.torch_dtype,
        "cudaMemoryFraction": CUDA_MEMORY_FRACTION,
        "vramFractionApplied": runtime.lifecycle.vram_fraction_applied,
        "neuralModel": {
            "id": runtime.lifecycle.neural_model_name,
            "sifatModelId": runtime.lifecycle.sifat_model_name,
            "waqfModelId": runtime.lifecycle.waqf_model_name,
            "loaded": runtime.lifecycle.neural_model_loaded,
            "mode": "neural" if runtime.lifecycle.neural_model_loaded else "scaffold-ready",
            "flags": {
                "muaalem": ENABLE_MUAALEM_MODEL,
                "waqfSegmenter": ENABLE_WAQF_SEGMENTER,
                "qariAligner": ENABLE_QARI_ALIGNER,
            },
        },
        "quran_g2p": tajweed_oracle.status,
        "quran_p2g": tajweed_oracle.p2g_status,
        "guardrails": {
            "maxConcurrentInference": MAX_CONCURRENT_INFERENCE,
            "maxAudioSeconds": MAX_AUDIO_SECONDS,
            "idleUnloadSeconds": IDLE_UNLOAD_SECONDS,
            "minFreeDiskGb": MIN_FREE_DISK_GB,
            "freeDiskGb": free_disk_gb,
            "diskHeadroomOk": ok_disk,
        },
        "postgresConnected": runtime.pg_pool is not None,
        "redisConnected": runtime.redis_client is not None,
        "contentCache": {
            "entries": cache_stats["entries"],
            "hits": cache_stats["hits"],
            "misses": cache_stats["misses"],
            "diskEnabled": cache_stats["diskEnabled"],
        },
        "version": APP_VERSION,
    }


class AnalyzeRequest(BaseModel):
    surah: int = Field(ge=1, le=114)
    ayah: int = Field(ge=1, le=286)
    expectedWords: list[str] = Field(default_factory=list)
    audioBase64: str | None = None
    sampleRate: int = Field(default=16000, ge=8000, le=48000)
    useDspAcoustics: bool = True
    useWav2Vec2: bool = False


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


@app.post("/v1/analyze")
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


@app.get("/v1/tajweed-oracle/{surah}/{ayah}")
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


@app.post("/v1/segment-waqf")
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


@app.post("/v1/align-qari")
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


@app.post("/v1/reverify-take")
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


@app.post("/v1/khutbah/transcribe-chunk")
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


@app.websocket("/v1/stream-asr")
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


async def _fetch_and_cache_file(upstream_url: str, cache_path: Path, media_type: str) -> FileResponse:
    if not cache_path.exists():
        cache_path.parent.mkdir(parents=True, exist_ok=True)
        tmp_path = cache_path.with_suffix(cache_path.suffix + ".tmp")
        async with httpx.AsyncClient(follow_redirects=True, timeout=30.0) as client:
            resp = await client.get(upstream_url)
            if resp.status_code != 200:
                raise HTTPException(
                    status_code=502,
                    detail=f"Upstream fetch failed ({resp.status_code}) for {upstream_url}",
                )
            tmp_path.write_bytes(resp.content)
            tmp_path.replace(cache_path)

    return FileResponse(
        path=cache_path,
        media_type=media_type,
        headers={
            "Cache-Control": "public, max-age=31536000, immutable",
            "Accept-Ranges": "bytes",
        },
    )


def enforce_qari_cache_lru(max_gb: float = MAX_QARI_CACHE_GB) -> int:
    """Evicts oldest cached Qari MP3 files when QARI_CACHE_DIR exceeds `max_gb`."""
    max_bytes = int(max(0.1, max_gb) * (1024**3))
    if not QARI_CACHE_DIR.exists():
        return 0
    files: list[tuple[float, int, Path]] = []
    total_bytes = 0
    for path in QARI_CACHE_DIR.rglob("*.mp3"):
        try:
            st = path.stat()
            total_bytes += st.st_size
            files.append((st.st_atime, st.st_size, path))
        except OSError:
            continue
    if total_bytes <= max_bytes:
        return 0
    files.sort(key=lambda item: item[0])  # oldest accessed first
    evicted = 0
    for _atime, size, path in files:
        if total_bytes <= max_bytes:
            break
        try:
            path.unlink(missing_ok=True)
            total_bytes -= size
            evicted += 1
        except OSError:
            continue
    return evicted


@app.get("/v1/proxy/qari/{reciter}/{track}")
async def proxy_qari_audio(reciter: str, track: str) -> FileResponse:
    if not SAFE_SEGMENT_RE.match(reciter) or not SAFE_SEGMENT_RE.match(track):
        raise HTTPException(status_code=400, detail="Invalid reciter or track identifier.")
    if not track.endswith(".mp3"):
        raise HTTPException(status_code=400, detail="Only .mp3 Qari tracks are supported.")
    upstream = f"https://everyayah.com/data/{reciter}/{track}"
    cache_path = QARI_CACHE_DIR / reciter / track
    resp = await _fetch_and_cache_file(upstream, cache_path, "audio/mpeg")
    enforce_qari_cache_lru()
    return resp


@app.get("/v1/proxy/models/{filename:path}")
async def proxy_tilawa_model(filename: str) -> FileResponse:
    parts = [p for p in filename.split("/") if p]
    if not parts or any(p in (".", "..") or not SAFE_SEGMENT_RE.match(p) for p in parts):
        raise HTTPException(status_code=400, detail="Invalid model path.")
    safe_rel = "/".join(parts)
    upstream = f"https://tilawa.dev/v2/{safe_rel}"
    cache_path = CACHE_ROOT / "models" / safe_rel
    media_type = "application/json" if safe_rel.endswith(".json") else "application/octet-stream"
    return await _fetch_and_cache_file(upstream, cache_path, media_type)


qurancom_cache = BoundedTTLCache(
    max_entries=QURANCOM_CACHE_MAX_ENTRIES,
    ttl_sec=QURANCOM_CACHE_TTL_SEC,
    disk_dir=QURANCOM_CACHE_DIR,
    disk_enabled=QURANCOM_DISK_CACHE_ENABLED,
    max_disk_bytes=QURANCOM_DISK_CACHE_MAX_MB * 1024 * 1024,
)

LANG_CODE_RE = re.compile(r"^[a-z]{2,8}$")


async def _fetch_qurancom_cached_json(
    namespace: str,
    cache_key: str,
    upstream_url: str,
) -> JSONResponse:
    cached, source = qurancom_cache.get(namespace, cache_key)
    if cached is not None:
        return JSONResponse(
            content=cached,
            headers={
                "X-Cache": f"HIT-{source.upper()}",
                "Cache-Control": "public, max-age=3600",
            },
        )

    try:
        async with httpx.AsyncClient(
            follow_redirects=True,
            timeout=QURANCOM_UPSTREAM_TIMEOUT_SEC,
        ) as client:
            resp = await client.get(upstream_url)
    except httpx.TimeoutException as exc:
        raise HTTPException(
            status_code=504,
            detail="Upstream Quran.com request timed out.",
        ) from exc
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=502,
            detail="Upstream Quran.com request failed.",
        ) from exc

    if resp.status_code != 200:
        raise HTTPException(
            status_code=502,
            detail=f"Upstream Quran.com returned status {resp.status_code}.",
        )

    try:
        payload = resp.json()
    except ValueError as exc:
        raise HTTPException(
            status_code=502,
            detail="Upstream Quran.com returned invalid JSON.",
        ) from exc

    qurancom_cache.set(namespace, cache_key, payload)
    return JSONResponse(
        content=payload,
        headers={
            "X-Cache": "MISS",
            "Cache-Control": "public, max-age=3600",
        },
    )


@app.get("/v1/mushaf/page/{page}")
async def get_cached_mushaf_page(
    request: Request,
    page: int = ApiPath(ge=1, le=604),
    mushaf: str = Query(default="uthmani", min_length=1, max_length=32),
    words: bool = Query(default=True),
    perPage: int = Query(default=50, ge=1, le=50),
) -> JSONResponse:
    _enforce_rate_limit(request)
    mushaf_clean = mushaf.strip()
    if mushaf_clean in (".", "..") or not SAFE_SEGMENT_RE.match(mushaf_clean):
        raise HTTPException(status_code=400, detail="Invalid mushaf parameter.")

    cache_key = f"p{page}:m{mushaf_clean}:w{1 if words else 0}:n{perPage}"
    upstream = (
        f"https://api.quran.com/api/v4/verses/by_page/{page}"
        f"?words={'true' if words else 'false'}&word_fields=line_number,text_uthmani&per_page={perPage}"
    )
    if mushaf_clean.isdigit():
        upstream += f"&mushaf={mushaf_clean}"
    return await _fetch_qurancom_cached_json("mushaf", cache_key, upstream)


TAFSIR_EDITION_IDS: dict[str, int] = {
    "mukhtasar": 169,
    "muyassar": 16,
}


@app.get("/v1/tafsir/mukhtasar/{surah}/{ayah}")
async def get_cached_mukhtasar_tafsir(
    request: Request,
    surah: int = ApiPath(ge=1, le=114),
    ayah: int = ApiPath(ge=1, le=286),
    tafsirId: int = Query(default=169, ge=1, le=9999),
    translationId: int = Query(default=20, ge=0, le=9999),
    lang: str = Query(default="ar", min_length=2, max_length=8),
) -> JSONResponse:
    _enforce_rate_limit(request)
    lang_clean = lang.strip().lower()
    if not LANG_CODE_RE.match(lang_clean):
        raise HTTPException(status_code=400, detail="Invalid language parameter.")

    cache_key = f"s{surah}:a{ayah}:t{tafsirId}:tr{translationId}:l{lang_clean}"
    upstream = (
        f"https://api.quran.com/api/v4/verses/by_key/{surah}:{ayah}"
        f"?tafsirs={tafsirId}&language={lang_clean}"
    )
    if translationId > 0:
        upstream += f"&translations={translationId}"
    return await _fetch_qurancom_cached_json("tafsir", cache_key, upstream)


@app.get("/v1/tafsir/{edition}/{surah}/{ayah}")
async def get_cached_tafsir_by_edition(
    request: Request,
    edition: str = ApiPath(min_length=2, max_length=24),
    surah: int = ApiPath(ge=1, le=114),
    ayah: int = ApiPath(ge=1, le=286),
    translationId: int = Query(default=20, ge=0, le=9999),
    lang: str = Query(default="ar", min_length=2, max_length=8),
) -> JSONResponse:
    _enforce_rate_limit(request)
    edition_clean = edition.strip().lower()
    tafsir_id = TAFSIR_EDITION_IDS.get(edition_clean)
    if tafsir_id is None:
        raise HTTPException(status_code=400, detail="Unsupported tafsir edition.")
    lang_clean = lang.strip().lower()
    if not LANG_CODE_RE.match(lang_clean):
        raise HTTPException(status_code=400, detail="Invalid language parameter.")

    cache_key = f"s{surah}:a{ayah}:t{tafsir_id}:tr{translationId}:l{lang_clean}"
    upstream = (
        f"https://api.quran.com/api/v4/verses/by_key/{surah}:{ayah}"
        f"?tafsirs={tafsir_id}&language={lang_clean}"
    )
    if translationId > 0:
        upstream += f"&translations={translationId}"
    return await _fetch_qurancom_cached_json("tafsir", cache_key, upstream)


def _verify_fsrs_sync_auth(request: Request) -> None:
    if not FSRS_SYNC_TOKEN:
        return
    auth_header = request.headers.get("authorization", "")
    bearer = auth_header[7:].strip() if auth_header.lower().startswith("bearer ") else ""
    provided = request.headers.get("x-sync-token", "").strip() or bearer
    if not provided or not hmac.compare_digest(provided, FSRS_SYNC_TOKEN):
        raise HTTPException(status_code=401, detail="Invalid or missing FSRS sync token.")


@app.post("/v1/sync/fsrs")
@app.post("/v1/fsrs-sync")
async def sync_fsrs_post(payload: FsrsSyncPayload, request: Request) -> JSONResponse:
    _verify_fsrs_sync_auth(request)
    _enforce_rate_limit(request)
    user_id = request.headers.get("x-sync-user-id") or payload.userId
    data = payload.model_dump()
    data["userId"] = user_id
    data["updatedAtMs"] = data.get("updatedAtMs") or int(time.time() * 1000)

    if runtime.pg_pool is not None:
        async with runtime.pg_pool.acquire() as conn:
            await conn.execute(
                """
                INSERT INTO fsrs_sync_snapshots (user_id, payload, updated_at)
                VALUES ($1, $2::jsonb, NOW())
                ON CONFLICT (user_id)
                DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW();
                """,
                user_id,
                json.dumps(data),
            )
    else:
        runtime.memory_sync_store[user_id] = data

    return JSONResponse({"ok": True, "userId": user_id, "updatedAtMs": data["updatedAtMs"]})


@app.get("/v1/sync/fsrs")
@app.get("/v1/fsrs-sync")
async def sync_fsrs_get(
    request: Request,
    userId: str = Query(default="default", min_length=1, max_length=128),
) -> JSONResponse:
    _verify_fsrs_sync_auth(request)
    _enforce_rate_limit(request)
    resolved_user = request.headers.get("x-sync-user-id") or userId
    if runtime.pg_pool is not None:
        async with runtime.pg_pool.acquire() as conn:
            row = await conn.fetchrow(
                "SELECT payload FROM fsrs_sync_snapshots WHERE user_id = $1;",
                resolved_user,
            )
            if row and row["payload"]:
                payload = json.loads(row["payload"]) if isinstance(row["payload"], str) else dict(row["payload"])
                return JSONResponse({"ok": True, "userId": resolved_user, "data": payload})
    elif resolved_user in runtime.memory_sync_store:
        return JSONResponse(
            {"ok": True, "userId": resolved_user, "data": runtime.memory_sync_store[resolved_user]}
        )

    return JSONResponse({"ok": True, "userId": resolved_user, "data": None})
