import asyncio
import logging
import time
from typing import Any, Dict, List

import httpx

logger = logging.getLogger("visiondeck.aggregator")

from config import settings_repo
from services.collectors.base import DataCollector
from services.collectors.ha_collector import HomeAssistantCollector
from services.collectors.infra_collectors import (
    DockerCollector,
    KumaCollector,
    NetdataCollector,
    PveCollector,
)
from services.collectors.media_collectors import (
    EmbyCollector,
    NavidromeCollector,
    QbitCollector,
    SpoolmanCollector,
)
from services.events import event_engine
from services.night_mode import night_mode_controller
from services.presence import presence_watcher
from services.tts import tts_announcer


class DashboardAggregator:
    """Facade orchestrating all registered telemetry collectors concurrently."""

    def __init__(self, collectors: List[DataCollector]) -> None:
        self._collectors = collectors

    async def snapshot(self) -> Dict[str, Any]:
        settings = settings_repo.load()
        async with httpx.AsyncClient() as client:
            results = await asyncio.gather(
                *(c.collect(client, settings) for c in self._collectors),
                return_exceptions=True,
            )

        payload: Dict[str, Any] = {"ts": int(time.time())}
        for collector, result in zip(self._collectors, results):
            if isinstance(result, dict):
                payload[collector.name] = result
            else:
                if isinstance(result, Exception):
                    logger.warning("Collector %s raised unexpected error: %s", collector.name, result)
                payload[collector.name] = {"connected": False}

        # Evaluate automatic Eye-Care Night Mode & synchronize backlight
        night_mode = night_mode_controller.evaluate(payload.get("ha") or {}, settings=settings)
        payload["night_mode"] = night_mode

        # Keep presence watcher aware of active media playback (prevents sleeping mid-movie)
        emby_active = bool((payload.get("emby") or {}).get("session"))
        navi_active = bool((payload.get("navidrome") or {}).get("playing"))
        presence_watcher.notify_media_active(emby_active or navi_active)

        # Observe transitions for Dynamic Island event alerts & TTS
        payload["events"] = event_engine.process_snapshot(
            payload,
            is_night=bool(night_mode.get("active")),
            settings=settings,
        )

        payload["host"] = {
            "presence": presence_watcher.status(night_awake=bool(night_mode.get("presence_awake"))),
            "tts": tts_announcer.status(),
        }

        payload["links"] = {
            "spoolman": settings["spoolman_url"],
            "romm": settings["romm_url"],
            "navidrome": settings["navidrome_url"],
            "emby": settings["emby_url"],
            "ha": settings["ha_url"],
            "kuma": settings["kuma_url"],
            "ai": settings["ai_url"],
        }
        payload["prefs"] = {
            "wallpaper_interval_min": settings["wallpaper_interval_min"],
            "auto_collapse_x2d_idle": settings["auto_collapse_x2d_idle"],
            "auto_immersive_media": settings["auto_immersive_media"],
            "event_alerts_enabled": settings["event_alerts_enabled"],
            "tts_enabled": settings["tts_enabled"],
            "camera_wake_enabled": settings["camera_wake_enabled"],
            "night_mode_enabled": settings["night_mode_enabled"],
        }
        return payload


dashboard_aggregator = DashboardAggregator(
    collectors=[
        HomeAssistantCollector(),
        NetdataCollector(),
        PveCollector(),
        QbitCollector(),
        SpoolmanCollector(),
        EmbyCollector(),
        NavidromeCollector(),
        DockerCollector(),
        KumaCollector(),
    ]
)
