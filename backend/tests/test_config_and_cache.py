import json
import math
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from config import MASK_PLACEHOLDER, SettingsRepository
from services.cache import TTLCache
from services.utils import (
    atomic_write_json,
    clamp_int,
    normalize_hex_color,
    safe_float,
    safe_int,
)


class UtilsTests(unittest.TestCase):
    def test_safe_float_handles_sentinels_and_non_finite(self):
        self.assertEqual(safe_float("23.5"), 23.5)
        self.assertEqual(safe_float(0), 0.0)
        self.assertIsNone(safe_float("unknown"))
        self.assertIsNone(safe_float("unavailable"))
        self.assertIsNone(safe_float(""))
        self.assertIsNone(safe_float(True))
        self.assertIsNone(safe_float(float("nan")))
        self.assertIsNone(safe_float(float("inf")))
        self.assertEqual(safe_float("bad", 1.5), 1.5)

    def test_safe_int_and_clamp(self):
        self.assertEqual(safe_int("42"), 42)
        self.assertEqual(safe_int("42.9"), 42)
        self.assertEqual(safe_int("bad", 7), 7)
        self.assertEqual(safe_int(True, 7), 7)
        self.assertEqual(safe_int(math.nan, 7), 7)
        self.assertEqual(clamp_int("200", 5, 100, 50), 100)
        self.assertEqual(clamp_int("-5", 5, 100, 50), 5)
        self.assertEqual(clamp_int("invalid", 5, 100, 50), 50)

    def test_normalize_hex_color(self):
        self.assertEqual(normalize_hex_color("ff00aa"), "#ff00aa")
        self.assertEqual(normalize_hex_color("#ff00aacc"), "#ff00aa")
        self.assertEqual(normalize_hex_color("  #123456 "), "#123456")
        self.assertEqual(normalize_hex_color("not-hex", "#112233"), "#112233")
        self.assertEqual(normalize_hex_color(None, "#112233"), "#112233")

    def test_atomic_write_json(self):
        with tempfile.TemporaryDirectory() as tmp:
            target = Path(tmp) / "nested" / "state.json"
            atomic_write_json(target, {"ok": True, "zh": "测试"})
            self.assertEqual(json.loads(target.read_text(encoding="utf-8")), {"ok": True, "zh": "测试"})


class SettingsRepositoryTests(unittest.TestCase):
    def test_save_mask_and_preserve_secret_placeholder(self):
        with tempfile.TemporaryDirectory() as tmp:
            repo = SettingsRepository(Path(tmp) / "settings.json")
            saved = repo.save(
                {
                    "ha_token": "secret-token-123",
                    "wallpaper_interval_min": "25",
                    "night_mode_enabled": "false",
                    "unknown_field": "ignored",
                }
            )
            self.assertEqual(saved["ha_token"], "secret-token-123")
            self.assertEqual(saved["wallpaper_interval_min"], 25)
            self.assertFalse(saved["night_mode_enabled"])
            self.assertNotIn("unknown_field", saved)

            masked = repo.mask(saved)
            self.assertEqual(masked["ha_token"], MASK_PLACEHOLDER)
            self.assertTrue(masked["ha_configured"])

            # Re-saving masked placeholder must not overwrite the real secret
            resaved = repo.save({"ha_token": MASK_PLACEHOLDER, "wallpaper_interval_min": 15})
            self.assertEqual(resaved["ha_token"], "secret-token-123")
            self.assertEqual(resaved["wallpaper_interval_min"], 15)

    def test_corrupt_or_non_dict_settings_falls_back_to_defaults(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "settings.json"
            path.write_text("{corrupt json", encoding="utf-8")
            repo = SettingsRepository(path)
            loaded = repo.load()
            self.assertIn("ha_url", loaded)

            path.write_text('["not", "a", "dict"]', encoding="utf-8")
            loaded2 = repo.load()
            self.assertIn("ha_url", loaded2)


class TTLCacheTests(unittest.TestCase):
    def test_ttl_expiry_and_key_invalidation(self):
        cache: TTLCache[str] = TTLCache(ttl_seconds=10.0)
        with mock.patch("services.cache.time.monotonic", side_effect=[100.0, 105.0, 111.0, 112.0]):
            cache.set("v1", key="k1")
            self.assertEqual(cache.get(key="k1"), "v1")
            self.assertIsNone(cache.get(key="k2"))
            self.assertIsNone(cache.get(key="k1"))
            self.assertEqual(cache.get_stale(key="k1"), "v1")
            self.assertIsNone(cache.get_stale(key="k2"))
            cache.invalidate()
            self.assertIsNone(cache.get_stale(key="k1"))


if __name__ == "__main__":
    unittest.main()
