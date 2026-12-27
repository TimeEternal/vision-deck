import time

from fastapi import APIRouter, Request

from config import settings_repo
from routers import parse_json_object
from services.aggregator import dashboard_aggregator
from services.utils import spawn_background_task
from services.wallpaper import wallpaper_service

router = APIRouter(prefix="/api", tags=["dashboard"])


@router.get("/health")
async def health_check():
    return {"ok": True, "ts": int(time.time())}


@router.get("/settings")
async def get_settings():
    return settings_repo.mask(settings_repo.load())


@router.post("/settings")
async def update_settings(request: Request):
    payload = await parse_json_object(request, allow_empty=False)
    saved = settings_repo.save(payload)
    if "wallpaper_source" in payload:
        spawn_background_task(wallpaper_service.refresh(), name="wallpaper-source-refresh")
    return settings_repo.mask(saved)


@router.get("/dashboard")
async def get_dashboard():
    return await dashboard_aggregator.snapshot()
