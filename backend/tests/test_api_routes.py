import tempfile
import unittest
from pathlib import Path
from unittest import mock

from fastapi.testclient import TestClient

import app as app_module
from config import MASK_PLACEHOLDER, SettingsRepository
from routers import dashboard as dashboard_router
from routers import ha as ha_router
from routers import media as media_router
from routers import wallpapers as wallpapers_router


class ApiRoutesTests(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory()
        self._tmp_path = Path(self._tmp.name)
        self._repo = SettingsRepository(self._tmp_path / "settings.json")
        self._wp_dir = self._tmp_path / "wallpapers"
        self._wp_dir.mkdir(parents=True, exist_ok=True)

        self._patches = [
            mock.patch.object(dashboard_router, "settings_repo", self._repo),
            mock.patch.object(ha_router, "settings_repo", self._repo),
            mock.patch.object(media_router, "settings_repo", self._repo),
            mock.patch.object(wallpapers_router, "WALLPAPER_DIR", self._wp_dir),
        ]
        for p in self._patches:
            p.start()

        self.client = TestClient(app_module.app)

    def tearDown(self) -> None:
        for p in reversed(self._patches):
            p.stop()
        self._tmp.cleanup()

    def test_health_endpoint(self):
        r = self.client.get("/api/health")
        self.assertEqual(r.status_code, 200)
        body = r.json()
        self.assertTrue(body["ok"])
        self.assertIsInstance(body["ts"], int)

    def test_settings_get_post_and_invalid_json(self):
        bad = self.client.post("/api/settings", content=b"{invalid", headers={"Content-Type": "application/json"})
        self.assertEqual(bad.status_code, 400)

        non_obj = self.client.post("/api/settings", json=["not", "an", "object"])
        self.assertEqual(non_obj.status_code, 400)

        r = self.client.post("/api/settings", json={"ha_token": "tok_xyz", "day_brightness": 88})
        self.assertEqual(r.status_code, 200)
        data = r.json()
        self.assertEqual(data["ha_token"], MASK_PLACEHOLDER)
        self.assertEqual(data["day_brightness"], 88)
        self.assertTrue(data["ha_configured"])

    def test_ha_router_input_validation(self):
        r1 = self.client.post(
            "/api/ha/service",
            json={"domain": "../evil", "service": "turn_on", "data": {}},
        )
        self.assertEqual(r1.status_code, 400)

        r2 = self.client.get("/api/ha/camera/not-valid-entity")
        self.assertEqual(r2.status_code, 400)

        r3 = self.client.post(
            "/api/ha/service",
            json={"domain": "switch", "service": "turn_on", "data": {"entity_id": "switch.lamp"}},
        )
        self.assertEqual(r3.status_code, 400)

    def test_media_and_wallpaper_path_validation(self):
        r1 = self.client.get("/api/media/emby-image/..bad..")
        self.assertEqual(r1.status_code, 400)

        r2 = self.client.get("/api/media/emby-image/item123")
        self.assertEqual(r2.status_code, 401)

        r3 = self.client.get("/api/wallpapers/file/..secret.jpg")
        self.assertEqual(r3.status_code, 400)

        r4 = self.client.get("/api/wallpapers/file/missing.jpg")
        self.assertEqual(r4.status_code, 404)

    def test_events_and_host_endpoints_accept_empty_and_valid_bodies(self):
        r_empty = self.client.post("/api/events/test")
        self.assertEqual(r_empty.status_code, 200)
        self.assertTrue(r_empty.json()["ok"])

        r_bad = self.client.post("/api/events/test", content=b"not-json")
        self.assertEqual(r_bad.status_code, 400)

        r_bl = self.client.post("/api/host/brightness", json={"percent": 999})
        self.assertEqual(r_bl.status_code, 200)
        self.assertEqual(r_bl.json()["percent"], 100)

        r_nm = self.client.post("/api/host/night-mode", json={"mode": "auto"})
        self.assertEqual(r_nm.status_code, 200)
        self.assertTrue(r_nm.json()["ok"])


if __name__ == "__main__":
    unittest.main()
