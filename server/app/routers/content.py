from __future__ import annotations

import re
from pathlib import Path

import httpx
from fastapi import APIRouter, HTTPException, Path as ApiPath, Query, Request
from fastapi.responses import FileResponse, JSONResponse

from app.dependencies import (
    CACHE_ROOT,
    MAX_QARI_CACHE_GB,
    QARI_CACHE_DIR,
    QURANCOM_UPSTREAM_TIMEOUT_SEC,
    SAFE_SEGMENT_RE,
    _enforce_rate_limit,
    qurancom_cache,
)

router = APIRouter()

LANG_CODE_RE = re.compile(r"^[a-z]{2,8}$")

TAFSIR_EDITION_IDS: dict[str, int] = {
    "mukhtasar": 169,
    "muyassar": 16,
}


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


@router.get("/v1/proxy/qari/{reciter}/{track}")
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


@router.get("/v1/proxy/models/{filename:path}")
async def proxy_tilawa_model(filename: str) -> FileResponse:
    parts = [p for p in filename.split("/") if p]
    if not parts or any(p in (".", "..") or not SAFE_SEGMENT_RE.match(p) for p in parts):
        raise HTTPException(status_code=400, detail="Invalid model path.")
    safe_rel = "/".join(parts)
    upstream = f"https://tilawa.dev/v2/{safe_rel}"
    cache_path = CACHE_ROOT / "models" / safe_rel
    media_type = "application/json" if safe_rel.endswith(".json") else "application/octet-stream"
    return await _fetch_and_cache_file(upstream, cache_path, media_type)


@router.get("/v1/mushaf/page/{page}")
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


@router.get("/v1/tafsir/mukhtasar/{surah}/{ayah}")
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


@router.get("/v1/tafsir/{edition}/{surah}/{ayah}")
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
