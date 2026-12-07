from __future__ import annotations

import sys
import tempfile
import unittest
from pathlib import Path

SERVER_ROOT = Path(__file__).resolve().parents[1]
if str(SERVER_ROOT) not in sys.path:
    sys.path.insert(0, str(SERVER_ROOT))

from app.telemetry_store import NonPiiTelemetryAggregator  # noqa: E402


class TestNonPiiTelemetryAggregator(unittest.TestCase):
    def test_aggregates_valid_events_modes_and_strips_pii(self) -> None:
        agg = NonPiiTelemetryAggregator()
        res1 = agg.record(
            "mode_recite",
            count=1,
            props={
                "surah": 1,
                "mode": "recite",
                "transcript": "do not store",
                "email": "user@example.com",
                "userId": "u-123",
                "audioBase64": "AAAA",
            },
            day_key="2026-12-07",
        )
        self.assertTrue(res1["ok"])
        self.assertEqual(res1["mode"], "recite")
        self.assertEqual(res1["sanitizedProps"], {"surah": 1, "mode": "recite"})
        self.assertEqual(res1["strippedFields"], 4)

        res2 = agg.record(
            "tarawih_start",
            count=2,
            props={"night": 15, "surah": 999},  # surah 999 out of range -> stripped
            day_key="2026-12-07",
        )
        self.assertEqual(res2["mode"], "tarawih")
        self.assertEqual(res2["sanitizedProps"], {"night": 15})
        self.assertEqual(res2["totalEvents"], 3)

        summary = agg.summary()
        self.assertEqual(summary["totalEvents"], 3)
        self.assertEqual(summary["counters"], {"mode_recite": 1, "tarawih_start": 2})
        self.assertEqual(summary["modeCounters"], {"recite": 1, "tarawih": 2})
        self.assertEqual(summary["dailyCounters"]["2026-12-07"]["total"], 3)
        self.assertEqual(summary["strippedFields"], 5)

    def test_rejects_disallowed_event_and_mode(self) -> None:
        agg = NonPiiTelemetryAggregator()
        with self.assertRaises(ValueError):
            agg.record("arbitrary_custom_event")
        with self.assertRaises(ValueError):
            agg.record("mode_recite", mode="invalid_mode")

    def test_accepts_beta_report_exported_and_strips_report_body(self) -> None:
        agg = NonPiiTelemetryAggregator()
        res = agg.record(
            "beta_report_exported",
            props={
                "category": "md",
                "source": "download",
                "report": "# Secret",
                "snapshot": "{}",
            },
            day_key="2026-12-07",
        )
        self.assertTrue(res["ok"])
        self.assertEqual(res["sanitizedProps"], {"category": "md", "source": "download"})
        self.assertEqual(res["strippedFields"], 2)
        self.assertEqual(res["counters"]["beta_report_exported"], 1)

    def test_disk_persistence_and_bounded_days(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            persist_file = Path(tmpdir) / "telemetry.json"
            writer = NonPiiTelemetryAggregator(persist_path=persist_file, max_days=7)
            for idx in range(9):
                writer.record(
                    "arabic_study",
                    day_key=f"2026-12-0{idx + 1}",
                )

            reader = NonPiiTelemetryAggregator(persist_path=persist_file, max_days=7)
            summary = reader.summary()
            self.assertEqual(summary["totalEvents"], 9)
            self.assertEqual(summary["modeCounters"], {"arabic": 9})
            self.assertEqual(len(summary["dailyCounters"]), 7)
            self.assertTrue(summary["persisted"])


if __name__ == "__main__":
    unittest.main()
