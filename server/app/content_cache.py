from __future__ import annotations

import hashlib
import json
import re
import threading
import time
from collections import OrderedDict
from pathlib import Path
from typing import Any

SAFE_CACHE_TOKEN_RE = re.compile(r"^[A-Za-z0-9._:-]{1,128}$")
SAFE_NAMESPACE_RE = re.compile(r"^[a-z0-9_-]{1,32}$")


class BoundedTTLCache:
    """Thread-safe bounded LRU + TTL cache with optional bounded disk persistence."""

    def __init__(
        self,
        max_entries: int = 1024,
        ttl_sec: float = 86400.0,
        disk_dir: Path | None = None,
        disk_enabled: bool = False,
        max_disk_bytes: int = 128 * 1024 * 1024,
    ) -> None:
        self.max_entries = max(1, int(max_entries))
        self.ttl_sec = max(0.05, float(ttl_sec))
        self.disk_dir = disk_dir
        self.disk_enabled = bool(disk_enabled and disk_dir is not None)
        self.max_disk_bytes = max(256, int(max_disk_bytes))

        self._lock = threading.Lock()
        self._entries: OrderedDict[str, tuple[float, Any]] = OrderedDict()
        self._hits = 0
        self._misses = 0
        self._disk_hits = 0
        self._disk_writes = 0
        self._evictions = 0

    @staticmethod
    def _validate_parts(namespace: str, key: str) -> tuple[str, str]:
        ns = namespace.strip().lower()
        if not SAFE_NAMESPACE_RE.match(ns):
            raise ValueError("Invalid cache namespace")
        k = key.strip()
        if not SAFE_CACHE_TOKEN_RE.match(k):
            raise ValueError("Invalid cache key")
        return ns, k

    def _composite_key(self, namespace: str, key: str) -> str:
        ns, k = self._validate_parts(namespace, key)
        return f"{ns}:{k}"

    def _disk_path(self, namespace: str, key: str) -> Path | None:
        if not self.disk_enabled or self.disk_dir is None:
            return None
        ns, k = self._validate_parts(namespace, key)
        digest = hashlib.sha256(k.encode("utf-8")).hexdigest()[:32]
        return self.disk_dir / ns / f"{digest}.json"

    def _put_memory_locked(self, comp_key: str, expires_at: float, payload: Any) -> None:
        if comp_key in self._entries:
            self._entries.move_to_end(comp_key)
        self._entries[comp_key] = (expires_at, payload)
        while len(self._entries) > self.max_entries:
            self._entries.popitem(last=False)
            self._evictions += 1

    def _enforce_disk_budget_locked(self) -> None:
        if not self.disk_enabled or self.disk_dir is None or not self.disk_dir.exists():
            return
        files: list[tuple[float, int, Path]] = []
        total_bytes = 0
        for path in self.disk_dir.rglob("*.json"):
            try:
                st = path.stat()
                total_bytes += st.st_size
                files.append((st.st_atime, st.st_size, path))
            except OSError:
                continue
        if total_bytes <= self.max_disk_bytes:
            return
        files.sort(key=lambda item: item[0])
        for _atime, size, path in files:
            if total_bytes <= self.max_disk_bytes:
                break
            try:
                path.unlink(missing_ok=True)
                total_bytes -= size
            except OSError:
                continue

    def get(self, namespace: str, key: str, now: float | None = None) -> tuple[Any | None, str]:
        comp_key = self._composite_key(namespace, key)
        t_mono = now if now is not None else time.monotonic()
        t_wall = time.time()

        with self._lock:
            hit = self._entries.get(comp_key)
            if hit is not None:
                expires_at, payload = hit
                if t_mono <= expires_at:
                    self._entries.move_to_end(comp_key)
                    self._hits += 1
                    return payload, "memory"
                del self._entries[comp_key]

            disk_path = self._disk_path(namespace, key)
            if disk_path is not None and disk_path.exists():
                try:
                    raw = json.loads(disk_path.read_text(encoding="utf-8"))
                    wall_exp = float(raw.get("expiresAtWall", 0.0))
                    if t_wall <= wall_exp and "payload" in raw:
                        remaining = max(1.0, min(self.ttl_sec, wall_exp - t_wall))
                        payload = raw["payload"]
                        self._put_memory_locked(comp_key, t_mono + remaining, payload)
                        self._hits += 1
                        self._disk_hits += 1
                        return payload, "disk"
                    disk_path.unlink(missing_ok=True)
                except (OSError, ValueError, TypeError):
                    pass

            self._misses += 1
            return None, "miss"

    def set(self, namespace: str, key: str, payload: Any, now: float | None = None) -> None:
        comp_key = self._composite_key(namespace, key)
        t_mono = now if now is not None else time.monotonic()
        t_wall = time.time()

        with self._lock:
            self._put_memory_locked(comp_key, t_mono + self.ttl_sec, payload)
            disk_path = self._disk_path(namespace, key)
            if disk_path is not None:
                try:
                    disk_path.parent.mkdir(parents=True, exist_ok=True)
                    tmp_path = disk_path.with_suffix(".tmp")
                    envelope = {
                        "expiresAtWall": t_wall + self.ttl_sec,
                        "payload": payload,
                    }
                    tmp_path.write_text(json.dumps(envelope, ensure_ascii=False), encoding="utf-8")
                    tmp_path.replace(disk_path)
                    self._disk_writes += 1
                    self._enforce_disk_budget_locked()
                except OSError:
                    pass

    def stats(self) -> dict[str, Any]:
        with self._lock:
            total = self._hits + self._misses
            hit_rate = round(self._hits / total, 4) if total > 0 else 0.0
            return {
                "hits": self._hits,
                "misses": self._misses,
                "diskHits": self._disk_hits,
                "diskWrites": self._disk_writes,
                "evictions": self._evictions,
                "entries": len(self._entries),
                "maxEntries": self.max_entries,
                "ttlSec": self.ttl_sec,
                "diskEnabled": self.disk_enabled,
                "maxDiskBytes": self.max_disk_bytes,
                "hitRate": hit_rate,
            }
