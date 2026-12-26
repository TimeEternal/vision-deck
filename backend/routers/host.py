from fastapi import APIRouter, Request

from services.hardware import display_controller
from services.night_mode import night_mode_controller
from services.presence import presence_watcher
from services.tts import tts_announcer

router = APIRouter(prefix="/api/host", tags=["host"])


@router.get("/status")
async def host_status():
    base = display_controller.read_battery_and_backlight()
    base["presence"] = presence_watcher.status(night_awake=night_mode_controller.is_presence_awake())
    base["tts"] = tts_announcer.status()
    return base


@router.get("/presence")
async def get_presence_status():
    return presence_watcher.status(night_awake=night_mode_controller.is_presence_awake())


@router.post("/night-mode")
async def set_night_mode_override(request: Request):
    body = await request.json() if await request.body() else {}
    mode = str(body.get("mode") or "auto")
    ttl_min = int(body.get("ttl_min") or 0)
    night_mode_controller.set_override(mode, ttl_min=ttl_min)
    state = night_mode_controller.evaluate(None)
    return {"ok": True, "night_mode": state}


@router.post("/brightness")
async def set_host_brightness(request: Request):
    body = await request.json()
    pct = max(5, min(100, int(body.get("percent", 80))))
    ok = await display_controller.set_brightness(pct)
    return {"ok": ok, "percent": pct}


@router.post("/screen")
async def set_host_screen(request: Request):
    body = await request.json()
    mode = body.get("mode")
    if mode not in ("on", "off", "day", "night"):
        mode = "on" if body.get("on", True) else "off"
    if mode in ("on", "day"):
        presence_watcher.notify_manual_wake()
    elif mode in ("off", "night"):
        presence_watcher.notify_manual_sleep()

    ok = await display_controller.set_power(mode, prefer_script=True)
    return {"ok": ok, "state": mode}
