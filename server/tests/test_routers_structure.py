import ast
import unittest
from pathlib import Path

APP_DIR = Path(__file__).resolve().parent.parent / "app"
ROUTERS_DIR = APP_DIR / "routers"


def _extract_router_routes(filepath: Path) -> set[tuple[str, str]]:
    """Parse a router file via AST and return {(method, path)} for @router.<method>(path) decorators."""
    tree = ast.parse(filepath.read_text(encoding="utf-8"), filename=str(filepath))
    routes: set[tuple[str, str]] = set()
    for node in ast.walk(tree):
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            for dec in node.decorator_list:
                if (
                    isinstance(dec, ast.Call)
                    and isinstance(dec.func, ast.Attribute)
                    and isinstance(dec.func.value, ast.Name)
                    and dec.func.value.id == "router"
                    and dec.args
                    and isinstance(dec.args[0], ast.Constant)
                    and isinstance(dec.args[0].value, str)
                ):
                    routes.add((dec.func.attr.lower(), dec.args[0].value))
    return routes


class TestRouterStructure(unittest.TestCase):
    def test_compute_router_routes(self) -> None:
        routes = _extract_router_routes(ROUTERS_DIR / "compute.py")
        expected = {
            ("post", "/v1/analyze"),
            ("get", "/v1/tajweed-oracle/{surah}/{ayah}"),
            ("post", "/v1/segment-waqf"),
            ("post", "/v1/align-qari"),
            ("post", "/v1/reverify-take"),
            ("post", "/v1/khutbah/transcribe-chunk"),
            ("websocket", "/v1/stream-asr"),
        }
        self.assertEqual(routes, expected)

    def test_content_router_routes(self) -> None:
        routes = _extract_router_routes(ROUTERS_DIR / "content.py")
        expected = {
            ("get", "/v1/proxy/qari/{reciter}/{track}"),
            ("get", "/v1/proxy/models/{filename:path}"),
            ("get", "/v1/mushaf/page/{page}"),
            ("get", "/v1/tafsir/mukhtasar/{surah}/{ayah}"),
            ("get", "/v1/tafsir/{edition}/{surah}/{ayah}"),
        }
        self.assertEqual(routes, expected)

    def test_system_router_routes(self) -> None:
        routes = _extract_router_routes(ROUTERS_DIR / "system.py")
        expected = {
            ("post", "/v1/telemetry/events"),
            ("get", "/metrics/summary"),
            ("get", "/v1/metrics/summary"),
            ("get", "/v1/health"),
            ("post", "/v1/sync/fsrs"),
            ("post", "/v1/fsrs-sync"),
            ("get", "/v1/sync/fsrs"),
            ("get", "/v1/fsrs-sync"),
        }
        self.assertEqual(routes, expected)

    def test_main_wires_all_routers(self) -> None:
        main_src = (APP_DIR / "main.py").read_text(encoding="utf-8")
        tree = ast.parse(main_src, filename="main.py")

        included_routers: set[str] = set()
        for node in ast.walk(tree):
            if (
                isinstance(node, ast.Call)
                and isinstance(node.func, ast.Attribute)
                and isinstance(node.func.value, ast.Name)
                and node.func.value.id == "app"
                and node.func.attr == "include_router"
                and node.args
                and isinstance(node.args[0], ast.Name)
            ):
                included_routers.add(node.args[0].id)

        self.assertEqual(
            included_routers,
            {"compute_router", "content_router", "system_router"},
        )
        self.assertIn("CORSMiddleware", main_src)
        self.assertIn("lifespan=lifespan", main_src)
        self.assertIn("_collect_operational_metrics", main_src)

    def test_dependencies_exports_core_guardrails(self) -> None:
        deps_src = (APP_DIR / "dependencies.py").read_text(encoding="utf-8")
        tree = ast.parse(deps_src, filename="dependencies.py")

        defined_names: set[str] = set()
        for node in tree.body:
            if isinstance(node, (ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef)):
                defined_names.add(node.name)
            elif isinstance(node, ast.Assign):
                for target in node.targets:
                    if isinstance(target, ast.Name):
                        defined_names.add(target.id)

        required = {
            "ModelLifecycleManager",
            "AppRuntimeState",
            "_SlidingWindowRateLimiter",
            "_enforce_rate_limit",
            "_decode_and_validate_audio",
            "_verify_fsrs_sync_auth",
            "run_engines_parallel",
            "MAX_AUDIO_BASE64_BYTES",
            "IDLE_UNLOAD_SECONDS",
            "MAX_CONCURRENT_INFERENCE",
            "MIN_FREE_DISK_GB",
            "FSRS_SYNC_TOKEN",
            "qurancom_cache",
            "usage_telemetry",
            "runtime",
        }
        self.assertTrue(required.issubset(defined_names), required - defined_names)


if __name__ == "__main__":
    unittest.main()
