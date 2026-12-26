"""Automatic 3-Stage Eye-Care Night Mode controller.

Decoupled from hardware specifics via `DisplayController` adapter and from
presence detection via Observer callbacks.
"""

import asyncio
import datetime
import time
from typing import Any, Callable, Dict, List, Optional

from config import settings_repo
from services.hardware import DisplayController, display_controller


def _in_hour_window(hour: int, start_hour: int, end_hour: int) -> bool:
    start_hour = start_hour % 24
    end_hour = end_hour % 24
    if start_hour == end_hour:
        return False
    if start_hour > end_hour:
        return hour >= start_hour or hour < end_hour
    return start_hour <= hour < end_hour


class NightModeController:
    def __init__(self, display: DisplayController = display_controller) -> None:
        self._display = display
        self._override: str = "auto"  # "auto" | "on" | "off"
        self._override_until: float = 0.0
        self._last_active: Optional[bool] = None
        self._last_brightness: Optional[int] = None
        self._last_presence_ts: float = 0.0
        self._last_living_light_off: bool = False
        self._brightness_listeners: List[Callable[[int], None]] = []

    def on_brightness_change(self, listener: Callable[[int], None]) -> None:
        """Registers an observer notified whenever hardware backlight changes."""
        self._brightness_listeners.append(listener)

    def set_override(self, mode: str, ttl_min: int = 0) -> None:
        if mode not in ("auto", "on", "off"):
            mode = "auto"
        self._override = mode
        self._override_until = (time.time() + ttl_min * 60) if (mode != "auto" and ttl_min > 0) else 0.0

    def notify_presence_motion(self) -> None:
        self._last_presence_ts = time.time()
        if self._override == "auto":
            self.evaluate(ha_data=None)

    def is_presence_awake(self, settings: Optional[Dict[str, Any]] = None) -> bool:
        settings = settings or settings_repo.load()
        if not settings.get("camera_wake_enabled", False):
            return False
        hold_sec = max(15, int(settings.get("night_wake_hold_min", 2)) * 60)
        return self._last_presence_ts > 0 and (time.time() - self._last_presence_ts) < hold_sec

    def evaluate(
        self,
        ha_data: Optional[Dict[str, Any]],
        settings: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        settings = settings or settings_repo.load()
        now_ts = time.time()
        if self._override != "auto" and self._override_until and now_ts >= self._override_until:
            self._override = "auto"
            self._override_until = 0.0

        enabled = bool(settings.get("night_mode_enabled", True))
        start_h = int(settings.get("night_start_hour", 23))
        end_h = int(settings.get("night_end_hour", 7))
        follow_light = bool(settings.get("night_follow_living_light", True))
        night_bl = max(5, min(100, int(settings.get("night_brightness", 15))))
        night_wake_bl = max(15, min(100, int(settings.get("night_wake_brightness", 45))))
        day_bl = max(10, min(100, int(settings.get("day_brightness", 100))))

        now_hour = datetime.datetime.now().hour
        in_schedule = _in_hour_window(now_hour, start_h, end_h)

        if isinstance(ha_data, dict) and ha_data.get("connected"):
            for ctrl in ha_data.get("controls") or []:
                if ctrl.get("id") == "living_light":
                    self._last_living_light_off = not bool(ctrl.get("active"))
                    break

        light_triggered = follow_light and self._last_living_light_off and (now_hour >= 21 or now_hour < end_h)
        in_night_window = in_schedule or light_triggered
        presence_awake = self.is_presence_awake(settings)

        active, reason, target_bl = self._resolve_stage(
            enabled=enabled,
            in_schedule=in_schedule,
            in_night_window=in_night_window,
            presence_awake=presence_awake,
            night_bl=night_bl,
            night_wake_bl=night_wake_bl,
            day_bl=day_bl,
        )

        if self._last_active != active or self._last_brightness != target_bl:
            prev_bl = self._last_brightness
            self._last_active = active
            self._last_brightness = target_bl
            if enabled or self._override != "auto":
                if prev_bl is not None and abs(target_bl - prev_bl) >= 5:
                    for cb in self._brightness_listeners:
                        cb(target_bl)
                try:
                    loop = asyncio.get_running_loop()
                    loop.create_task(self._display.set_brightness(target_bl))
                except RuntimeError:
                    pass

        return {
            "active": active,
            "reason": reason,
            "override": self._override,
            "enabled": enabled,
            "in_night_window": in_night_window,
            "presence_awake": presence_awake,
            "target_brightness": target_bl,
            "start_hour": start_h,
            "end_hour": end_h,
        }

    def _resolve_stage(
        self,
        *,
        enabled: bool,
        in_schedule: bool,
        in_night_window: bool,
        presence_awake: bool,
        night_bl: int,
        night_wake_bl: int,
        day_bl: int,
    ) -> tuple[bool, str, int]:
        if self._override == "on":
            return True, "manual", night_bl
        if self._override == "off":
            return False, "manual_off", night_wake_bl if in_night_window else day_bl
        if enabled and in_night_window:
            if presence_awake:
                return False, "presence_awake", night_wake_bl
            return True, ("schedule" if in_schedule else "living_light"), night_bl
        return False, "off", day_bl


night_mode_controller = NightModeController()
