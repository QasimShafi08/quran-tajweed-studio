from __future__ import annotations

import json
import re
import threading
import time
from collections import OrderedDict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

SAFE_EVENT_RE = re.compile(r"^[a-zA-Z0-9_.:-]{1,64}$")

ALLOWED_STUDY_MODES: frozenset[str] = frozenset(
    {"recite", "tarawih", "khutbah", "arabic", "learn", "mushaf", "about", "legal"}
)

ALLOWED_EVENT_PREFIXES: tuple[str, ...] = (
    "mode_",
    "session_",
    "mushaf_",
    "tarawih_",
    "khutbah_",
    "arabic_",
    "learn_",
    "recite_",
    "support_",
    "legal_",
)

ALLOWED_EXACT_EVENTS: frozenset[str] = frozenset(
    {
        "page_view",
        "app_open",
        "recite_start",
        "recite_complete",
        "tarawih_start",
        "khutbah_start",
        "arabic_study",
        "beta_report_exported",
    }
)

BLOCKED_PII_KEYS: frozenset[str] = frozenset(
    {
        "text",
        "transcript",
        "arabictext",
        "spokentext",
        "audio",
        "audiobase64",
        "note",
        "email",
        "name",
        "userid",
        "user",
        "ip",
        "deviceid",
        "phone",
        "token",
        "address",
        "report",
        "snapshot",
        "markdownreport",
        "jsonreport",
        "body",
    }
)

ALLOWED_PROP_KEYS: frozenset[str] = frozenset(
    {"mode", "surah", "page", "night", "targetlang", "stage", "category", "source"}
)


def is_allowed_event_name(event: str) -> bool:
    clean = event.strip()
    if not SAFE_EVENT_RE.match(clean):
        return False
    lower = clean.lower()
    if lower in ALLOWED_EXACT_EVENTS:
        return True
    return any(lower.startswith(prefix) for prefix in ALLOWED_EVENT_PREFIXES)


def sanitize_telemetry_props(props: dict[str, Any] | None) -> dict[str, str | int | float | bool]:
    if not isinstance(props, dict):
        return {}
    out: dict[str, str | int | float | bool] = {}
    for raw_key, val in list(props.items())[:16]:
        key = str(raw_key).strip()
        lower = key.lower()
        if not key or lower in BLOCKED_PII_KEYS or lower not in ALLOWED_PROP_KEYS:
            continue
        if isinstance(val, bool):
            out[key] = val
        elif isinstance(val, (int, float)):
            if lower == "surah" and not (1 <= int(val) <= 114):
                continue
            if lower == "page" and not (1 <= int(val) <= 604):
                continue
            if lower == "night" and not (1 <= int(val) <= 30):
                continue
            out[key] = val
        elif isinstance(val, str):
            trimmed = val.strip()
            if not trimmed or len(trimmed) > 32:
                continue
            if lower == "mode":
                mode_lower = trimmed.lower()
                if mode_lower not in ALLOWED_STUDY_MODES:
                    continue
                out[key] = mode_lower
            elif re.match(r"^[a-zA-Z0-9_.:-]+$", trimmed):
                out[key] = trimmed
    return out


class NonPiiTelemetryAggregator:
    """Thread-safe aggregate-only telemetry store with bounded cardinality and optional JSON persistence."""

    def __init__(
        self,
        persist_path: Path | None = None,
        max_distinct_events: int = 256,
        max_days: int = 90,
    ) -> None:
        self._lock = threading.Lock()
        self._persist_path = persist_path
        self._max_distinct_events = max(16, int(max_distinct_events))
        self._max_days = max(7, int(max_days))
        self._counters: dict[str, int] = {}
        self._mode_counters: dict[str, int] = {}
        self._daily_counters: OrderedDict[str, dict[str, Any]] = OrderedDict()
        self._stripped_pii_fields = 0

        if self._persist_path is not None:
            self._load_from_disk()

    def _load_from_disk(self) -> None:
        if self._persist_path is None or not self._persist_path.exists():
            return
        try:
            raw = json.loads(self._persist_path.read_text(encoding="utf-8"))
            if isinstance(raw, dict):
                counters = raw.get("counters", {})
                modes = raw.get("modeCounters", {})
                daily = raw.get("dailyCounters", {})
                if isinstance(counters, dict):
                    self._counters = {
                        str(k): int(v)
                        for k, v in list(counters.items())[: self._max_distinct_events]
                        if isinstance(v, (int, float))
                    }
                if isinstance(modes, dict):
                    self._mode_counters = {
                        str(k): int(v)
                        for k, v in modes.items()
                        if str(k) in ALLOWED_STUDY_MODES and isinstance(v, (int, float))
                    }
                if isinstance(daily, dict):
                    for day_key in sorted(daily.keys())[-self._max_days :]:
                        entry = daily[day_key]
                        if isinstance(entry, dict):
                            self._daily_counters[str(day_key)] = entry
        except (OSError, ValueError, TypeError):
            pass

    def _save_to_disk_locked(self) -> None:
        if self._persist_path is None:
            return
        try:
            self._persist_path.parent.mkdir(parents=True, exist_ok=True)
            tmp_path = self._persist_path.with_suffix(".tmp")
            payload = {
                "counters": self._counters,
                "modeCounters": self._mode_counters,
                "dailyCounters": dict(self._daily_counters),
                "updatedAtWall": int(time.time()),
            }
            tmp_path.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
            tmp_path.replace(self._persist_path)
        except OSError:
            pass

    @staticmethod
    def _infer_mode(event: str, safe_mode: str | None, safe_props: dict[str, Any]) -> str | None:
        if safe_mode:
            candidate = safe_mode.strip().lower()
            if candidate in ALLOWED_STUDY_MODES:
                return candidate
            raise ValueError("Invalid study mode")
        prop_mode = safe_props.get("mode")
        if isinstance(prop_mode, str) and prop_mode in ALLOWED_STUDY_MODES:
            return prop_mode
        lower = event.lower()
        for mode in ALLOWED_STUDY_MODES:
            if lower.startswith(f"mode_{mode}") or lower.startswith(f"{mode}_"):
                return mode
        return None

    def record(
        self,
        event: str,
        count: int = 1,
        mode: str | None = None,
        props: dict[str, Any] | None = None,
        day_key: str | None = None,
    ) -> dict[str, Any]:
        clean_event = event.strip()
        if not is_allowed_event_name(clean_event):
            raise ValueError("Event name is not in the non-PII allowlist.")

        raw_prop_count = len(props) if isinstance(props, dict) else 0
        safe_props = sanitize_telemetry_props(props)
        stripped_count = max(0, raw_prop_count - len(safe_props))
        resolved_mode = self._infer_mode(clean_event, mode, safe_props)
        increment = max(1, min(100, int(count)))
        today = day_key or datetime.now(timezone.utc).strftime("%Y-%m-%d")

        with self._lock:
            if clean_event not in self._counters and len(self._counters) >= self._max_distinct_events:
                raise ValueError("Telemetry event cardinality limit reached.")

            self._counters[clean_event] = self._counters.get(clean_event, 0) + increment
            if resolved_mode is not None:
                self._mode_counters[resolved_mode] = self._mode_counters.get(resolved_mode, 0) + increment
            self._stripped_pii_fields += stripped_count

            day_bucket = self._daily_counters.get(today)
            if day_bucket is None:
                day_bucket = {"total": 0, "events": {}, "modes": {}}
                self._daily_counters[today] = day_bucket
            day_bucket["total"] = int(day_bucket.get("total", 0)) + increment
            day_events = day_bucket.setdefault("events", {})
            day_events[clean_event] = int(day_events.get(clean_event, 0)) + increment
            if resolved_mode is not None:
                day_modes = day_bucket.setdefault("modes", {})
                day_modes[resolved_mode] = int(day_modes.get(resolved_mode, 0)) + increment

            while len(self._daily_counters) > self._max_days:
                self._daily_counters.popitem(last=False)

            self._save_to_disk_locked()

            total = sum(self._counters.values())
            snapshot = dict(self._counters)
            mode_snapshot = dict(self._mode_counters)

        return {
            "ok": True,
            "event": clean_event,
            "mode": resolved_mode,
            "sanitizedProps": safe_props,
            "strippedFields": stripped_count,
            "totalEvents": total,
            "counters": snapshot,
            "modeCounters": mode_snapshot,
        }

    def snapshot(self) -> dict[str, int]:
        with self._lock:
            return dict(self._counters)

    def summary(self) -> dict[str, Any]:
        with self._lock:
            return {
                "totalEvents": sum(self._counters.values()),
                "counters": dict(self._counters),
                "modeCounters": dict(self._mode_counters),
                "dailyCounters": dict(self._daily_counters),
                "strippedFields": self._stripped_pii_fields,
                "persisted": self._persist_path is not None,
            }
