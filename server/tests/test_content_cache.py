from __future__ import annotations

import sys
import tempfile
import unittest
from pathlib import Path

SERVER_ROOT = Path(__file__).resolve().parents[1]
if str(SERVER_ROOT) not in sys.path:
    sys.path.insert(0, str(SERVER_ROOT))

from app.content_cache import BoundedTTLCache  # noqa: E402


class TestBoundedTTLCache(unittest.TestCase):
    def test_memory_hit_miss_and_lru_eviction(self) -> None:
        cache = BoundedTTLCache(max_entries=2, ttl_sec=60.0)
        val, source = cache.get("mushaf", "p1:muthmani:w1:n50", now=100.0)
        self.assertIsNone(val)
        self.assertEqual(source, "miss")

        cache.set("mushaf", "p1:muthmani:w1:n50", {"page": 1}, now=100.0)
        cache.set("mushaf", "p2:muthmani:w1:n50", {"page": 2}, now=101.0)

        # Touch p1 so p2 becomes least-recently-used.
        val1, src1 = cache.get("mushaf", "p1:muthmani:w1:n50", now=102.0)
        self.assertEqual(val1, {"page": 1})
        self.assertEqual(src1, "memory")

        # Inserting p3 should evict p2.
        cache.set("mushaf", "p3:muthmani:w1:n50", {"page": 3}, now=103.0)
        val2, src2 = cache.get("mushaf", "p2:muthmani:w1:n50", now=104.0)
        self.assertIsNone(val2)
        self.assertEqual(src2, "miss")

        stats = cache.stats()
        self.assertEqual(stats["hits"], 1)
        self.assertEqual(stats["misses"], 2)
        self.assertEqual(stats["evictions"], 1)
        self.assertEqual(stats["entries"], 2)

    def test_ttl_expiration(self) -> None:
        cache = BoundedTTLCache(max_entries=8, ttl_sec=5.0)
        cache.set("tafsir", "s1:a1:t169:tr20:lar", {"tafsir": "Al-Fatihah"}, now=10.0)

        val_ok, src_ok = cache.get("tafsir", "s1:a1:t169:tr20:lar", now=14.0)
        self.assertEqual(val_ok, {"tafsir": "Al-Fatihah"})
        self.assertEqual(src_ok, "memory")

        val_exp, src_exp = cache.get("tafsir", "s1:a1:t169:tr20:lar", now=16.0)
        self.assertIsNone(val_exp)
        self.assertEqual(src_exp, "miss")

    def test_disk_persistence_and_bounded_budget(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            disk_dir = Path(tmpdir)
            writer = BoundedTTLCache(
                max_entries=4,
                ttl_sec=60.0,
                disk_dir=disk_dir,
                disk_enabled=True,
                max_disk_bytes=300,
            )
            writer.set("tafsir", "s1:a1:t169:tr20:lar", {"text": "x" * 160})
            writer.set("tafsir", "s1:a2:t169:tr20:lar", {"text": "y" * 160})

            # Total size of two entries exceeds 300 bytes, so at least one file was evicted.
            json_files = list(disk_dir.rglob("*.json"))
            self.assertEqual(len(json_files), 1)

            # Fresh cache instance should serve the surviving entry from disk.
            reader = BoundedTTLCache(
                max_entries=4,
                ttl_sec=60.0,
                disk_dir=disk_dir,
                disk_enabled=True,
                max_disk_bytes=300,
            )
            val, src = reader.get("tafsir", "s1:a2:t169:tr20:lar")
            self.assertEqual(val, {"text": "y" * 160})
            self.assertEqual(src, "disk")
            self.assertEqual(reader.stats()["diskHits"], 1)

    def test_rejects_unsafe_keys_and_namespaces(self) -> None:
        cache = BoundedTTLCache(max_entries=4, ttl_sec=60.0)
        with self.assertRaises(ValueError):
            cache.get("../etc", "p1")
        with self.assertRaises(ValueError):
            cache.set("mushaf", "../secret", {"bad": True})


if __name__ == "__main__":
    unittest.main()
