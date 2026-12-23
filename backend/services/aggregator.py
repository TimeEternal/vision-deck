import asyncio
import time
from typing import Any, Dict, List

import httpx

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
            payload[collector.name] = result if isinstance(result, dict) else {"connected": False}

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
