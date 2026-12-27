import re
from typing import Any, Dict, Tuple

import httpx
from fastapi import APIRouter, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel

from config import settings_repo

router = APIRouter(prefix="/api/ha", tags=["home-assistant"])

_HA_IDENT_RE = re.compile(r"^[a-z0-9_]+$")
_HA_ENTITY_RE = re.compile(r"^[a-z0-9_]+\.[a-z0-9_]+$")


class ServiceCall(BaseModel):
    domain: str
    service: str
    data: Dict[str, Any]


def _load_ha_config(*, missing_status: int, missing_detail: str) -> Tuple[str, str]:
    s = settings_repo.load()
    token = str(s.get("ha_token") or "").strip()
    url = str(s.get("ha_url") or "").rstrip("/")
    if not token or not url:
        raise HTTPException(status_code=missing_status, detail=missing_detail)
    return url, token


@router.post("/service")
async def call_ha_service(body: ServiceCall):
    if not _HA_IDENT_RE.match(body.domain) or not _HA_IDENT_RE.match(body.service):
        raise HTTPException(status_code=400, detail="Invalid Home Assistant domain or service name")
    url, token = _load_ha_config(
        missing_status=400,
        missing_detail="请先在设置中配置 Home Assistant 长期访问令牌 (HA_TOKEN)",
    )
    try:
        async with httpx.AsyncClient() as client:
            r = await client.post(
                f"{url}/api/services/{body.domain}/{body.service}",
                headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
                json=body.data,
                timeout=6.0,
            )
    except httpx.TimeoutException as exc:
        raise HTTPException(status_code=504, detail="Home Assistant request timed out") from exc
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail="Home Assistant unreachable") from exc

    if r.status_code >= 400:
        raise HTTPException(status_code=r.status_code, detail=r.text[:200])
    return {"ok": True}


@router.get("/camera/{entity_id}")
async def proxy_ha_camera(entity_id: str):
    if not _HA_ENTITY_RE.match(entity_id):
        raise HTTPException(status_code=400, detail="Invalid camera entity_id")
    url, token = _load_ha_config(missing_status=401, missing_detail="No HA token")
    try:
        async with httpx.AsyncClient() as client:
            r = await client.get(
                f"{url}/api/camera_proxy/{entity_id}",
                headers={"Authorization": f"Bearer {token}"},
                timeout=8.0,
            )
    except httpx.TimeoutException as exc:
        raise HTTPException(status_code=504, detail="Camera request timed out") from exc
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail="Camera proxy unreachable") from exc

    if r.status_code != 200:
        raise HTTPException(status_code=r.status_code, detail="Camera unavailable")
    return Response(
        content=r.content,
        media_type=r.headers.get("content-type", "image/jpeg"),
        headers={"Cache-Control": "no-store"},
    )
