import asyncio
import os
from pathlib import Path
from typing import List, Optional

from fastapi import APIRouter, Request

from services.collectors.base import safe_float

router = APIRouter(prefix="/api/host", tags=["host"])


def _read_first(paths: List[str]) -> Optional[str]:
    for p in paths:
        if os.path.exists(p):
            try:
                return Path(p).read_text(encoding="utf-8").strip()
            except Exception:
                pass
    return None


@router.get("/status")
async def host_status():
    bat_cap = _read_first(["/sys/class/power_supply/BAT0/capacity", "/sys/class/power_supply/BAT1/capacity"])
    bat_stat = _read_first(["/sys/class/power_supply/BAT0/status", "/sys/class/power_supply/BAT1/status"])
    brightness_pct = None
    if os.path.isdir("/sys/class/backlight"):
        entries = sorted(os.listdir("/sys/class/backlight"))
        if entries:
            bl_dir = os.path.join("/sys/class/backlight", entries[0])
            cur = safe_float(_read_first([os.path.join(bl_dir, "brightness")]))
            mx = safe_float(_read_first([os.path.join(bl_dir, "max_brightness")]))
            if cur is not None and mx and mx > 0:
                brightness_pct = round((cur / mx) * 100)
    return {
        "linux_host": os.name != "nt",
        "battery_pct": int(bat_cap) if bat_cap and bat_cap.isdigit() else None,
        "battery_status": bat_stat,
        "brightness_pct": brightness_pct,
    }


@router.post("/brightness")
async def set_host_brightness(request: Request):
    body = await request.json()
    pct = max(5, min(100, int(body.get("percent", 80))))
    proc = await asyncio.create_subprocess_exec(
        "brightnessctl", "set", f"{pct}%",
        stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE,
    )
    await proc.communicate()
    return {"ok": proc.returncode == 0, "percent": pct}


@router.post("/screen")
async def set_host_screen(request: Request):
    body = await request.json()
    mode = body.get("mode")
    if mode not in ("on", "off", "day", "night"):
        mode = "on" if body.get("on", True) else "off"
    script = "/opt/vision-dashboard/scripts/screen-control.sh"
    if os.path.exists(script):
        proc = await asyncio.create_subprocess_exec(
            "bash", script, mode,
            stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE,
        )
        await proc.communicate()
        return {"ok": proc.returncode == 0, "state": mode}

    env = dict(os.environ, DISPLAY=":0", XAUTHORITY=os.path.expanduser("~/.Xauthority"))
    shell_cmd = (
        "xset +dpms && xset dpms force off"
        if mode in ("off", "night")
        else "xset dpms force on && xset -dpms && xset s reset"
    )
    proc = await asyncio.create_subprocess_exec(
        "bash", "-c", shell_cmd, env=env,
        stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE,
    )
    await proc.communicate()
    return {"ok": proc.returncode == 0, "state": mode}
