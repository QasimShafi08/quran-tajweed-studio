from __future__ import annotations

import json
import time
from typing import Any

from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field

from app.dependencies import (
    APP_VERSION,
    CUDA_MEMORY_FRACTION,
    ENABLE_MUAALEM_MODEL,
    ENABLE_QARI_ALIGNER,
    ENABLE_WAQF_SEGMENTER,
    IDLE_UNLOAD_SECONDS,
    MAX_AUDIO_SECONDS,
    MAX_CONCURRENT_INFERENCE,
    MIN_FREE_DISK_GB,
    START_TIME,
    _enforce_rate_limit,
    _verify_fsrs_sync_auth,
    operational_metrics,
    qurancom_cache,
    runtime,
    tajweed_oracle,
    usage_telemetry,
)

router = APIRouter()


class TelemetryEventRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    event: str = Field(min_length=1, max_length=64)
    count: int = Field(default=1, ge=1, le=100)
    mode: str | None = Field(default=None, max_length=32)
    props: dict[str, Any] | None = Field(default=None)


class FsrsSyncPayload(BaseModel):
    userId: str = Field(default="default", min_length=1, max_length=128)
    fsrsCards: dict[str, Any] = Field(default_factory=dict)
    tajweedMastery: dict[str, Any] = Field(default_factory=dict)
    mistakeLogs: list[dict[str, Any]] = Field(default_factory=list)
    updatedAtMs: int | None = None


@router.post("/v1/telemetry/events")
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


@router.get("/metrics/summary")
@router.get("/v1/metrics/summary")
async def get_metrics_summary() -> dict[str, Any]:
    out = operational_metrics.summary()
    out["usageCounters"] = usage_telemetry.snapshot()
    out["telemetry"] = usage_telemetry.summary()
    out["contentCache"] = qurancom_cache.stats()
    return out


@router.get("/v1/health")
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


@router.post("/v1/sync/fsrs")
@router.post("/v1/fsrs-sync")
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


@router.get("/v1/sync/fsrs")
@router.get("/v1/fsrs-sync")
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
                payload = (
                    json.loads(row["payload"])
                    if isinstance(row["payload"], str)
                    else dict(row["payload"])
                )
                return JSONResponse({"ok": True, "userId": resolved_user, "data": payload})
    elif resolved_user in runtime.memory_sync_store:
        return JSONResponse(
            {"ok": True, "userId": resolved_user, "data": runtime.memory_sync_store[resolved_user]}
        )

    return JSONResponse({"ok": True, "userId": resolved_user, "data": None})
