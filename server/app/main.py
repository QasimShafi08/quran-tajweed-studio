from __future__ import annotations

import asyncio
import logging
import time
from contextlib import asynccontextmanager
from typing import Any, Callable

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app.dependencies import (
    APP_VERSION,
    CACHE_ROOT,
    CORS_ALLOWED_ORIGINS,
    DATABASE_URL,
    HF_HOME,
    QARI_CACHE_DIR,
    QURANCOM_CACHE_DIR,
    QURANCOM_DISK_CACHE_ENABLED,
    REDIS_URL,
    operational_metrics,
    runtime,
)
from app.routers import compute_router, content_router, system_router

logger = logging.getLogger(__name__)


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
        except Exception as exc:
            logger.warning("PostgreSQL connection failed at startup; using in-memory sync fallback: %s", exc)
            runtime.pg_pool = None

    if REDIS_URL:
        try:
            import redis.asyncio as aioredis  # type: ignore

            runtime.redis_client = aioredis.from_url(REDIS_URL, decode_responses=True)
        except Exception as exc:
            logger.warning("Redis connection failed at startup; continuing without Redis: %s", exc)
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


app.include_router(compute_router)
app.include_router(content_router)
app.include_router(system_router)
