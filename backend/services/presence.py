"""Webcam presence motion state machine decoupled via Hardware Adapters & Observers.

Relies on `LumaFrameSampler` (V4L2) and `DisplayController` (DPMS) adapters,
notifying registered motion observers (e.g. `NightModeController`) cleanly
without hardcoded cross-service dependencies.
"""

import asyncio
import logging
import os
import time
from typing import Callable, List, Optional

from config import settings_repo
from services.hardware import (
    VIDEO_DEVICE,
    DisplayController,
    LumaFrameSampler,
    V4l2YuyvSampler,
    display_controller,
)
from services.utils import safe_int

logger = logging.getLogger("visiondeck.presence")

SENSITIVITY_THRESHOLDS = {
    "high": 4.0,
    "medium": 6.2,
    "low": 10.5,
}


class PresenceWatcher:
    """Background observer controlling 3-stage presence wake & idle sleep."""

    def __init__(
        self,
        sampler_factory: Callable[[], LumaFrameSampler] = lambda: V4l2YuyvSampler(VIDEO_DEVICE),
        display: DisplayController = display_controller,
    ) -> None:
        self._sampler_factory = sampler_factory
        self._display = display
        self._motion_listeners: List[Callable[[], None]] = []
        self._task: Optional[asyncio.Task] = None
        self._running = False
        self._cam_active = False
        self._media_active = False
        self._last_motion_ts: float = time.monotonic()
        self._motion_score: float = 0.0
        self._ambient_luma: float = 0.0
        self._screen_is_off: bool = False
        self._ignore_motion_until: float = 0.0
        self._last_error: Optional[str] = None

    def on_motion(self, listener: Callable[[], None]) -> None:
        """Registers an observer notified whenever presence motion exceeds threshold."""
        self._motion_listeners.append(listener)

    def camera_available(self) -> bool:
        return os.name != "nt" and os.path.exists(VIDEO_DEVICE)

    def suppress_motion(self, seconds: float = 3.0) -> None:
        """Suppresses transient camera glare right after screen wake/dim transitions."""
        self._ignore_motion_until = max(self._ignore_motion_until, time.monotonic() + seconds)

    def notify_media_active(self, active: bool) -> None:
        self._media_active = active
        if active:
            self._last_motion_ts = time.monotonic()

    def notify_manual_wake(self) -> None:
        self._last_motion_ts = time.monotonic()
        self._screen_is_off = False
        self.suppress_motion(2.5)

    def notify_manual_sleep(self) -> None:
        self._screen_is_off = True
        self.suppress_motion(3.5)

    def start(self) -> None:
        if self._task is None or self._task.done():
            self._running = True
            self._task = asyncio.create_task(self._loop())

    async def stop(self) -> None:
        self._running = False
        if self._task:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
            self._task = None

    async def _loop(self) -> None:
        sampler: Optional[LumaFrameSampler] = None
        prev_grid: Optional[bytes] = None

        try:
            while self._running:
                settings = settings_repo.load()
                if not settings.get("camera_wake_enabled", False) or not self.camera_available():
                    if sampler is not None:
                        await asyncio.to_thread(sampler.close)
                        sampler = None
                        prev_grid = None
                    self._cam_active = False
                    await asyncio.sleep(3.0)
                    continue

                if sampler is None:
                    sampler, prev_grid = await self._open_and_warmup()
                    if sampler is None:
                        await asyncio.sleep(10.0)
                        continue

                try:
                    grid = await asyncio.to_thread(sampler.grab_luma_grid)
                except Exception as exc:
                    self._last_error = str(exc)
                    logger.warning("Camera frame grab failed, resetting sampler: %s", exc)
                    await asyncio.to_thread(sampler.close)
                    sampler, prev_grid = None, None
                    self._cam_active = False
                    await asyncio.sleep(5.0)
                    continue

                if grid and prev_grid and len(grid) == len(prev_grid):
                    await self._evaluate_frame(grid, prev_grid, settings)

                prev_grid = grid
                await asyncio.sleep(1.0)
        finally:
            if sampler is not None:
                try:
                    sampler.close()
                except Exception as exc:
                    logger.debug("Camera close failed during shutdown: %s", exc)
            self._cam_active = False

    async def _open_and_warmup(self) -> tuple[Optional[LumaFrameSampler], Optional[bytes]]:
        sampler: Optional[LumaFrameSampler] = None
        try:
            sampler = self._sampler_factory()
            await asyncio.to_thread(sampler.open)
            for _ in range(3):
                await asyncio.to_thread(sampler.grab_luma_grid)
                await asyncio.sleep(0.15)
            prev_grid = await asyncio.to_thread(sampler.grab_luma_grid)
            self._cam_active = True
            self._last_error = None
            self._last_motion_ts = time.monotonic()
            return sampler, prev_grid
        except Exception as exc:
            if sampler is not None:
                try:
                    await asyncio.to_thread(sampler.close)
                except Exception:
                    pass
            logger.warning("Camera open/warmup failed: %s", exc)
            self._last_error = str(exc)
            self._cam_active = False
            return None, None

    async def _evaluate_frame(self, grid: bytes, prev_grid: bytes, settings: dict) -> None:
        now = time.monotonic()
        n = len(grid)
        raw_mad = sum(abs(a - b) for a, b in zip(grid, prev_grid)) / n
        mean_luma = sum(grid) / n
        self._ambient_luma = round(mean_luma, 1)

        # Low-light adaptive gain (1.0x in daylight, up to 2.6x in dim room)
        gain = max(1.0, min(2.6, 85.0 / max(24.0, mean_luma)))
        score = round(raw_mad * gain, 2)
        self._motion_score = score

        threshold = SENSITIVITY_THRESHOLDS.get(str(settings.get("camera_sensitivity") or "medium"), 6.2)

        if now >= self._ignore_motion_until and score >= threshold:
            self._last_motion_ts = now
            for listener in self._motion_listeners:
                try:
                    listener()
                except Exception as exc:
                    logger.warning("Presence motion listener failed: %s", exc)

            if self._screen_is_off or await self._display.is_dpms_off():
                self._screen_is_off = False
                self.suppress_motion(3.0)
                await self._display.set_power("on")

        idle_min = max(1, safe_int(settings.get("camera_idle_sleep_min"), 15))
        if (
            not self._screen_is_off
            and not self._media_active
            and (now - self._last_motion_ts) >= idle_min * 60
        ):
            self._screen_is_off = True
            self.suppress_motion(3.0)
            await self._display.set_power("off")

    def status(self, *, night_awake: bool = False) -> dict:
        settings = settings_repo.load()
        return {
            "available": self.camera_available(),
            "enabled": bool(settings.get("camera_wake_enabled", False)),
            "active": self._cam_active,
            "motion_score": self._motion_score,
            "ambient_luma": self._ambient_luma,
            "idle_sec": int(max(0, time.monotonic() - self._last_motion_ts)),
            "slept_by_presence": self._screen_is_off,
            "night_awake": night_awake,
            "last_error": self._last_error,
        }


presence_watcher = PresenceWatcher()
