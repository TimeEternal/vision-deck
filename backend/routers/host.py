from fastapi import APIRouter, Request

from routers import parse_json_object
from services.hardware import display_controller
from services.night_mode import night_mode_controller
from services.presence import presence_watcher
from services.tts import tts_announcer
from services.utils import clamp_int, safe_int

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
    body = await parse_json_object(request, allow_empty=True)
    mode = str(body.get("mode") or "auto")
    ttl_min = max(0, safe_int(body.get("ttl_min"), 0))
    night_mode_controller.set_override(mode, ttl_min=ttl_min)
    state = night_mode_controller.evaluate(None)
    return {"ok": True, "night_mode": state}


@router.post("/brightness")
async def set_host_brightness(request: Request):
    body = await parse_json_object(request, allow_empty=True)
    pct = clamp_int(body.get("percent"), 5, 100, 80)
    ok = await display_controller.set_brightness(pct)
    return {"ok": ok, "percent": pct}


@router.post("/screen")
async def set_host_screen(request: Request):
    body = await parse_json_object(request, allow_empty=True)
    mode = body.get("mode")
    if mode not in ("on", "off", "day", "night"):
        mode = "on" if body.get("on", True) else "off"
    if mode in ("on", "day"):
        presence_watcher.notify_manual_wake()
    elif mode in ("off", "night"):
        presence_watcher.notify_manual_sleep()

    ok = await display_controller.set_power(mode, prefer_script=True)
    return {"ok": ok, "state": mode}
