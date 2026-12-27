import datetime
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from services.event_rules import (
    EmbyArrivalEventRule,
    EventRule,
    EventSpec,
    EventStateRepository,
    KumaDowntimeEventRule,
    ScaleWeighInEventRule,
    X2DPrintEventRule,
)
from services.events import EventEngine
from services.night_mode import NightModeController, _in_hour_window


class _ExplodingRule(EventRule):
    def evaluate(self, payload, store):
        raise RuntimeError("boom")


class _StaticRule(EventRule):
    def evaluate(self, payload, store):
        return [EventSpec(kind="test", level="info", title="ok", subtitle="sub")]


class EventRulesAndEngineTests(unittest.TestCase):
    def test_x2d_finish_preserves_zero_bed_temp_and_detects_pause(self):
        with tempfile.TemporaryDirectory() as tmp:
            store = EventStateRepository(Path(tmp) / "events.json")
            rule = X2DPrintEventRule()

            # Initial printing snapshot seeds state without emitting
            self.assertEqual(
                rule.evaluate(
                    {
                        "ha": {
                            "connected": True,
                            "x2d": {"online": True, "printing": True, "status": "running", "progress": 98, "bed_temp": 60},
                        }
                    },
                    store,
                ),
                [],
            )

            # Finish with bed_temp == 0 must show 0°C rather than --°C
            finished = rule.evaluate(
                {
                    "ha": {
                        "connected": True,
                        "x2d": {
                            "online": True,
                            "printing": False,
                            "status": "finish",
                            "progress": 100,
                            "bed_temp": 0,
                            "filename": "part.3mf",
                        },
                    }
                },
                store,
            )
            self.assertEqual(len(finished), 1)
            self.assertEqual(finished[0].kind, "x2d_finish")
            self.assertIn("0°C", finished[0].detail)

            # Pause transition emits once, repeated pause does not re-emit
            paused = rule.evaluate(
                {
                    "ha": {
                        "connected": True,
                        "x2d": {"online": True, "printing": True, "status": "pause", "progress": 50},
                    }
                },
                store,
            )
            self.assertEqual(len(paused), 1)
            self.assertEqual(paused[0].level, "warning")

            paused_again = rule.evaluate(
                {
                    "ha": {
                        "connected": True,
                        "x2d": {"online": True, "printing": True, "status": "pause", "progress": 50},
                    }
                },
                store,
            )
            self.assertEqual(paused_again, [])

    def test_scale_weighin_baseline_and_delta(self):
        with tempfile.TemporaryDirectory() as tmp:
            store = EventStateRepository(Path(tmp) / "events.json")
            rule = ScaleWeighInEventRule()

            # First observation seeds baseline silently
            first = rule.evaluate(
                {"ha": {"connected": True, "health": {"weight_kg": 75.0, "weight_measured_at": "t1"}}},
                store,
            )
            self.assertEqual(first, [])

            # Same fingerprint is ignored
            dup = rule.evaluate(
                {"ha": {"connected": True, "health": {"weight_kg": 75.0, "weight_measured_at": "t1"}}},
                store,
            )
            self.assertEqual(dup, [])

            # New reading calculates delta
            second = rule.evaluate(
                {
                    "ha": {
                        "connected": True,
                        "health": {
                            "weight_kg": 74.4,
                            "weight_measured_at": "t2",
                            "body_fat_pct": 21.2,
                            "bmi": 23.1,
                            "body_score": 82,
                        },
                    }
                },
                store,
            )
            self.assertEqual(len(second), 1)
            self.assertIn("-0.6 kg", second[0].subtitle)
            self.assertIn("减轻了 0.6 公斤", second[0].spoken_text or "")

    def test_emby_arrival_and_kuma_downtime(self):
        with tempfile.TemporaryDirectory() as tmp:
            store = EventStateRepository(Path(tmp) / "events.json")
            emby_rule = EmbyArrivalEventRule()
            self.assertEqual(
                emby_rule.evaluate({"emby": {"connected": True, "latest_item": {"id": "1", "title": "Old"}}}, store),
                [],
            )
            arrived = emby_rule.evaluate(
                {"emby": {"connected": True, "latest_item": {"id": "2", "title": "New Movie"}}},
                store,
            )
            self.assertEqual(len(arrived), 1)
            self.assertEqual(arrived[0].subtitle, "New Movie")

            kuma_rule = KumaDowntimeEventRule()
            self.assertEqual(kuma_rule.evaluate({"kuma": {"connected": True, "down": ["svc-a"]}}, store), [])
            alerts = kuma_rule.evaluate({"kuma": {"connected": True, "down": ["svc-a", "svc-b"]}}, store)
            self.assertEqual(len(alerts), 1)
            self.assertEqual(alerts[0].subtitle, "svc-b")

    def test_engine_isolates_failing_rules_and_bounds_dismissed_ids(self):
        with tempfile.TemporaryDirectory() as tmp:
            store = EventStateRepository(Path(tmp) / "events.json")
            engine = EventEngine(rules=[_ExplodingRule(), _StaticRule()], store=store, on_announce=None)
            events = engine.process_snapshot({}, settings={"event_alerts_enabled": True})
            self.assertEqual(len(events), 1)
            ev_id = events[0]["id"]
            engine.dismiss(ev_id)
            self.assertEqual(engine.active_events(), [])

            # Dismissing many historic IDs keeps internal set bounded by MAX_DISMISSED_IDS
            for i in range(150):
                engine.dismiss(f"old-{i}")
            self.assertLessEqual(len(engine._dismissed_ids), 100)
            self.assertIn(ev_id, engine._dismissed_ids)


class NightModeControllerTests(unittest.TestCase):
    def test_in_hour_window_boundaries(self):
        self.assertTrue(_in_hour_window(23, 23, 7))
        self.assertTrue(_in_hour_window(2, 23, 7))
        self.assertFalse(_in_hour_window(7, 23, 7))
        self.assertFalse(_in_hour_window(12, 23, 7))
        self.assertTrue(_in_hour_window(10, 9, 17))
        self.assertFalse(_in_hour_window(17, 9, 17))
        self.assertFalse(_in_hour_window(12, 8, 8))

    def test_schedule_presence_and_override_transitions(self):
        fake_display = mock.MagicMock()
        fake_display.set_brightness = mock.AsyncMock(return_value=True)
        controller = NightModeController(display=fake_display)

        observed_brightness = []
        controller.on_brightness_change(lambda pct: observed_brightness.append(pct))
        controller.on_brightness_change(lambda _pct: (_ for _ in ()).throw(RuntimeError("listener err")))

        settings = {
            "night_mode_enabled": True,
            "night_start_hour": 23,
            "night_end_hour": 7,
            "night_follow_living_light": True,
            "night_brightness": 15,
            "night_wake_brightness": 45,
            "night_wake_hold_min": 2,
            "day_brightness": 100,
            "camera_wake_enabled": True,
        }

        class _NightDatetime(datetime.datetime):
            @classmethod
            def now(cls, tz=None):
                return cls(2026, 1, 1, 23, 30, 0)

        with mock.patch("services.night_mode.datetime.datetime", _NightDatetime):
            st1 = controller.evaluate(None, settings=settings)
            self.assertTrue(st1["active"])
            self.assertEqual(st1["reason"], "schedule")
            self.assertEqual(st1["target_brightness"], 15)

            # Presence motion wakes gently to 45% and notifies brightness listeners
            controller.notify_presence_motion()
            st2 = controller.evaluate(None, settings=settings)
            self.assertFalse(st2["active"])
            self.assertEqual(st2["reason"], "presence_awake")
            self.assertEqual(st2["target_brightness"], 45)
            self.assertIn(45, observed_brightness)

            # Manual override forces night mode on
            controller.set_override("on", ttl_min=10)
            st3 = controller.evaluate(None, settings=settings)
            self.assertTrue(st3["active"])
            self.assertEqual(st3["reason"], "manual")


if __name__ == "__main__":
    unittest.main()
