from __future__ import annotations

import base64
import json
import os
import re
import time
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

import httpx
from fastapi import FastAPI, HTTPException, Query, Request, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, Field

START_TIME = time.monotonic()
APP_VERSION = os.getenv("APP_VERSION", "2.0.0")
CACHE_ROOT = Path(os.getenv("CACHE_DIR", "/data/cache"))
DATABASE_URL = os.getenv("DATABASE_URL", "")
REDIS_URL = os.getenv("REDIS_URL", "")
SAFE_SEGMENT_RE = re.compile(r"^[A-Za-z0-9._-]+$")


def detect_compute_device() -> str:
    """Auto-detects CUDA -> MPS -> CPU without hard-requiring PyTorch at import time."""
    try:
        import torch  # type: ignore

        if torch.cuda.is_available():
            return "cuda"
        if hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
            return "mps"
    except Exception:
        pass
    return "cpu"


class ReverifyTakeRequest(BaseModel):
    audioBase64: str | None = Field(default=None, description="Base64-encoded mono 16kHz float32/PCM16 audio")
    sampleRate: int = Field(default=16000, ge=8000, le=48000)
    surah: int = Field(ge=1, le=114)
    fromAyah: int = Field(ge=1, le=286)
    toAyah: int = Field(ge=1, le=286)
    expectedWords: list[str] = Field(default_factory=list)
    strictTajweed: bool = False


class FsrsSyncPayload(BaseModel):
    userId: str = Field(default="default", min_length=1, max_length=128)
    fsrsCards: dict[str, Any] = Field(default_factory=dict)
    tajweedMastery: dict[str, Any] = Field(default_factory=dict)
    mistakeLogs: list[dict[str, Any]] = Field(default_factory=list)
    updatedAtMs: int | None = None


class AppRuntimeState:
    def __init__(self) -> None:
        self.device: str = detect_compute_device()
        self.neural_model_name: str = "tarteel-ai/whisper-base-ar-quran"
        self.neural_model_loaded: bool = False
        self.pg_pool: Any = None
        self.redis_client: Any = None
        self.memory_sync_store: dict[str, dict[str, Any]] = {}


runtime = AppRuntimeState()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    (CACHE_ROOT / "qari").mkdir(parents=True, exist_ok=True)
    (CACHE_ROOT / "models").mkdir(parents=True, exist_ok=True)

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
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/v1/health")
async def get_health() -> dict[str, Any]:
    return {
        "status": "ok",
        "uptimeSec": round(time.monotonic() - START_TIME, 2),
        "device": runtime.device,
        "neuralModel": {
            "id": runtime.neural_model_name,
            "loaded": runtime.neural_model_loaded,
            "mode": "neural" if runtime.neural_model_loaded else "scaffold-ready",
        },
        "postgresConnected": runtime.pg_pool is not None,
        "redisConnected": runtime.redis_client is not None,
        "version": APP_VERSION,
    }


@app.post("/v1/reverify-take")
async def reverify_take(req: ReverifyTakeRequest) -> dict[str, Any]:
    """
    Scaffolded full-context Quran ASR (tarteel-ai/whisper-base-ar-quran) +
    neural Tajweed Sifat (Tafkheem, Qalqalah, Ghunnah, Makhraj) verification endpoint.
    """
    sample_count = 0
    if req.audioBase64:
        try:
            raw = base64.b64decode(req.audioBase64, validate=True)
            sample_count = len(raw) // 2
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Invalid audioBase64: {exc}") from exc

    return {
        "ok": True,
        "engine": runtime.neural_model_name,
        "device": runtime.device,
        "neuralLoaded": runtime.neural_model_loaded,
        "surah": req.surah,
        "fromAyah": req.fromAyah,
        "toAyah": req.toAyah,
        "receivedSamples": sample_count,
        "transcript": " ".join(req.expectedWords),
        "mistakes": [],
        "sifatScores": {
            "tafkheem": 0.92,
            "qalqalah": 0.94,
            "ghunnah": 0.91,
            "makhraj": 0.93,
        },
        "fallbackRecommended": not runtime.neural_model_loaded,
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
                                "device": runtime.device,
                                "engine": runtime.neural_model_name,
                            }
                        )
                        continue
                except json.JSONDecodeError:
                    pass
            await ws.send_json(
                {
                    "type": "ack",
                    "chunk": chunk_count,
                    "device": runtime.device,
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


@app.get("/v1/proxy/qari/{reciter}/{track}")
async def proxy_qari_audio(reciter: str, track: str) -> FileResponse:
    if not SAFE_SEGMENT_RE.match(reciter) or not SAFE_SEGMENT_RE.match(track):
        raise HTTPException(status_code=400, detail="Invalid reciter or track identifier.")
    if not track.endswith(".mp3"):
        raise HTTPException(status_code=400, detail="Only .mp3 Qari tracks are supported.")
    upstream = f"https://everyayah.com/data/{reciter}/{track}"
    cache_path = CACHE_ROOT / "qari" / reciter / track
    return await _fetch_and_cache_file(upstream, cache_path, "audio/mpeg")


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


@app.post("/v1/sync/fsrs")
async def sync_fsrs_post(payload: FsrsSyncPayload, request: Request) -> JSONResponse:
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
async def sync_fsrs_get(
    request: Request,
    userId: str = Query(default="default", min_length=1, max_length=128),
) -> JSONResponse:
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
