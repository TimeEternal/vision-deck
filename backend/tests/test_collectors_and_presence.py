import sqlite3
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import httpx

from services.collectors.ha_collector import HomeAssistantCollector
from services.collectors.infra_collectors import KumaCollector, NetdataCollector
from services.collectors.media_collectors import EmbyCollector, NavidromeCollector, QbitCollector
from services.hardware import LumaFrameSampler
from services.presence import PresenceWatcher


class _FailingWarmupSampler(LumaFrameSampler):
    def __init__(self) -> None:
        self.opened = False
        self.closed = False
        self.grabs = 0

    def open(self) -> None:
        self.opened = True

    def grab_luma_grid(self):
        self.grabs += 1
        if self.grabs == 2:
            raise OSError("camera disconnected during warmup")
        return b"\x40" * 16

    def close(self) -> None:
        self.closed = True


class CollectorsTests(unittest.IsolatedAsyncioTestCase):
    async def test_ha_collector_zero_nozzle_and_color_normalization(self):
        states = [
            {"entity_id": "sensor.bambu_printer_left_nozzle_temperature", "state": "0.0", "attributes": {}},
            {"entity_id": "sensor.bambu_printer_nozzle_temperature", "state": "215.0", "attributes": {}},
            {
                "entity_id": "sensor.bambu_ams_1_tray_1",
                "state": "PLA",
                "attributes": {"color": "00FF88FF", "type": "PLA", "name": "Green", "remain": 80},
            },
        ]

        def handler(req: httpx.Request) -> httpx.Response:
            return httpx.Response(200, json=states)

        collector = HomeAssistantCollector()
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            res = await collector.collect(client, {"ha_url": "http://ha.local", "ha_token": "tok"})

        self.assertTrue(res["connected"])
        self.assertEqual(res["x2d"]["left_nozzle"], 0.0)
        self.assertEqual(res["x2d"]["ams"][0]["color"], "#00FF88")

    async def test_netdata_collector_returns_disconnected_when_all_endpoints_fail(self):
        def failing_handler(req: httpx.Request) -> httpx.Response:
            raise httpx.ConnectError("connection refused", request=req)

        collector = NetdataCollector()
        async with httpx.AsyncClient(transport=httpx.MockTransport(failing_handler)) as client:
            res = await collector.collect(client, {"netdata_url": "http://netdata.local"})

        self.assertEqual(res, {"connected": False})

    async def test_kuma_collector_metrics_and_sqlite_fallback(self):
        metrics_body = "\n".join(
            [
                'monitor_status{monitor_name="Group",monitor_type="group"} 1',
                'monitor_status{monitor_name="Emby",monitor_type="http"} 1',
                'monitor_status{monitor_name="NAS",monitor_type="ping"} 0.0',
            ]
        )

        def handler(req: httpx.Request) -> httpx.Response:
            return httpx.Response(200, text=metrics_body)

        collector = KumaCollector()
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            res = await collector.collect(
                client,
                {"kuma_url": "http://kuma.local", "kuma_user": "u", "kuma_pass": "p"},
            )
        self.assertEqual(res, {"connected": True, "up": 1, "total": 2, "down": ["NAS"]})

        # SQLite fallback closes connection cleanly
        with tempfile.TemporaryDirectory() as tmp:
            db_path = Path(tmp) / "kuma.db"
            conn = sqlite3.connect(db_path)
            conn.execute("CREATE TABLE monitor (id INTEGER PRIMARY KEY, name TEXT, active INTEGER, type TEXT)")
            conn.execute("CREATE TABLE heartbeat (id INTEGER PRIMARY KEY, monitor_id INTEGER, status INTEGER)")
            conn.execute("INSERT INTO monitor VALUES (1, 'PVE', 1, 'http'), (2, 'Grp', 1, 'group'), (3, 'DNS', 1, 'dns')")
            conn.execute("INSERT INTO heartbeat VALUES (10, 1, 1), (11, 3, 0)")
            conn.commit()
            conn.close()

            async with httpx.AsyncClient(transport=httpx.MockTransport(lambda r: httpx.Response(500))) as client:
                sql_res = await collector.collect(
                    client,
                    {"kuma_url": "", "kuma_user": "", "kuma_pass": "", "kuma_db_path": str(db_path)},
                )
            self.assertEqual(sql_res, {"connected": True, "up": 1, "total": 2, "down": ["DNS"]})

    async def test_navidrome_collector_checks_subsonic_status_and_single_dict_entry(self):
        def failed_auth(_req: httpx.Request) -> httpx.Response:
            return httpx.Response(200, json={"subsonic-response": {"status": "failed", "error": {"code": 40}}})

        collector = NavidromeCollector()
        async with httpx.AsyncClient(transport=httpx.MockTransport(failed_auth)) as client:
            res = await collector.collect(
                client,
                {"navidrome_url": "http://navi.local", "navidrome_user": "u", "navidrome_pass": "bad"},
            )
        self.assertEqual(res, {"connected": False})

        def single_entry(_req: httpx.Request) -> httpx.Response:
            return httpx.Response(
                200,
                json={
                    "subsonic-response": {
                        "status": "ok",
                        "nowPlaying": {
                            "entry": {
                                "id": "s1",
                                "title": "Track One",
                                "artist": "Artist",
                                "duration": 240,
                                "minutesAgo": 1,
                                "suffix": "flac",
                                "bitRate": 950,
                            }
                        },
                    }
                },
            )

        async with httpx.AsyncClient(transport=httpx.MockTransport(single_entry)) as client:
            res2 = await collector.collect(
                client,
                {"navidrome_url": "http://navi.local", "navidrome_user": "u", "navidrome_pass": "ok"},
            )
        self.assertTrue(res2["connected"])
        self.assertTrue(res2["playing"])
        self.assertEqual(res2["title"], "Track One")
        self.assertEqual(res2["suffix"], "FLAC")

    async def test_emby_collector_episode_formatting_and_session(self):
        def handler(req: httpx.Request) -> httpx.Response:
            if req.url.path.endswith("/Items/Counts"):
                return httpx.Response(200, json={"MovieCount": 120, "SeriesCount": 30})
            if req.url.path.endswith("/Items"):
                return httpx.Response(
                    200,
                    json={
                        "Items": [
                            {
                                "Id": "ep9",
                                "Type": "Episode",
                                "SeriesName": "Demo Show",
                                "SeriesId": "ser1",
                                "ParentIndexNumber": 2,
                                "IndexNumber": 5,
                                "Name": "Episode Five",
                            }
                        ]
                    },
                )
            if req.url.path.endswith("/Sessions"):
                return httpx.Response(
                    200,
                    json=[
                        {
                            "Client": "AppleTV",
                            "UserName": "alice",
                            "PlayState": {"PositionTicks": 600_000_000, "IsPaused": False},
                            "NowPlayingItem": {
                                "Id": "ep9",
                                "Type": "Episode",
                                "SeriesName": "Demo Show",
                                "SeriesId": "ser1",
                                "ParentIndexNumber": 2,
                                "IndexNumber": 5,
                                "Name": "Episode Five",
                                "RunTimeTicks": 1_200_000_000,
                                "MediaStreams": [{"Type": "Video", "Width": 3840, "VideoRange": "HDR10", "Codec": "hevc"}],
                            },
                        }
                    ],
                )
            return httpx.Response(404)

        collector = EmbyCollector()
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            res = await collector.collect(client, {"emby_url": "http://emby.local", "emby_api_key": "k"})

        self.assertTrue(res["connected"])
        self.assertEqual(res["movies"], 120)
        self.assertEqual(res["session"]["title"], "Demo Show · S02E05")
        self.assertEqual(res["session"]["quality"], "4K · HDR · HEVC")
        self.assertEqual(res["session"]["progress_pct"], 50.0)

    async def test_qbit_collector_reuses_session_cookie_across_polls(self):
        login_calls = 0

        def handler(req: httpx.Request) -> httpx.Response:
            nonlocal login_calls
            if req.url.path.endswith("/api/v2/auth/login"):
                login_calls += 1
                return httpx.Response(200, text="Ok.", headers={"Set-Cookie": "SID=abc123; Path=/"})
            if req.headers.get("cookie") != "SID=abc123":
                return httpx.Response(403)
            if req.url.path.endswith("/api/v2/transfer/info"):
                return httpx.Response(200, json={"up_info_speed": 2 * 1024 * 1024, "dl_info_speed": 0})
            if req.url.path.endswith("/api/v2/torrents/info"):
                return httpx.Response(200, json=[{"hash": "1"}])
            return httpx.Response(404)

        real_async_client = httpx.AsyncClient

        def patched_client(*args, **kwargs):
            kwargs["transport"] = httpx.MockTransport(handler)
            return real_async_client(*args, **kwargs)

        collector = QbitCollector()
        settings = {"qbit_url": "http://qbit.local", "qbit_user": "admin", "qbit_pass": "secret"}
        with mock.patch("services.collectors.media_collectors.httpx.AsyncClient", side_effect=patched_client):
            async with real_async_client() as dummy:
                res1 = await collector.collect(dummy, settings)
                res2 = await collector.collect(dummy, settings)

        self.assertTrue(res1["connected"])
        self.assertTrue(res2["connected"])
        self.assertEqual(res1["up_mb"], 2.0)
        self.assertEqual(login_calls, 1)


class PresenceWatcherTests(unittest.IsolatedAsyncioTestCase):
    async def test_warmup_failure_closes_sampler_without_leaking_fd(self):
        sampler = _FailingWarmupSampler()
        watcher = PresenceWatcher(sampler_factory=lambda: sampler)

        returned_sampler, grid = await watcher._open_and_warmup()
        self.assertIsNone(returned_sampler)
        self.assertIsNone(grid)
        self.assertTrue(sampler.opened)
        self.assertTrue(sampler.closed)
        self.assertIsNotNone(watcher._last_error)

    async def test_motion_triggers_listeners_and_respects_suppression(self):
        fake_display = mock.MagicMock()
        fake_display.is_dpms_off = mock.AsyncMock(return_value=False)
        fake_display.set_power = mock.AsyncMock(return_value=True)
        watcher = PresenceWatcher(display=fake_display)

        hits = []
        watcher.on_motion(lambda: (_ for _ in ()).throw(RuntimeError("bad listener")))
        watcher.on_motion(lambda: hits.append(1))

        settings = {"camera_sensitivity": "medium", "camera_idle_sleep_min": 15}
        await watcher._evaluate_frame(bytes([180] * 16), bytes([40] * 16), settings)
        self.assertEqual(len(hits), 1)

        # Suppressed motion does not fire listeners
        watcher.suppress_motion(10.0)
        await watcher._evaluate_frame(bytes([180] * 16), bytes([40] * 16), settings)
        self.assertEqual(len(hits), 1)


if __name__ == "__main__":
    unittest.main()
