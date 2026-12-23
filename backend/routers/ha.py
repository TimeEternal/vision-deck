from typing import Any, Dict

import httpx
from fastapi import APIRouter, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel

from config import settings_repo

router = APIRouter(prefix="/api/ha", tags=["home-assistant"])


class ServiceCall(BaseModel):
    domain: str
    service: str
    data: Dict[str, Any]


@router.post("/service")
async def call_ha_service(body: ServiceCall):
    s = settings_repo.load()
    token, url = s.get("ha_token", "").strip(), s.get("ha_url", "").rstrip("/")
    if not token:
        raise HTTPException(status_code=400, detail="请先在设置中配置 Home Assistant 长期访问令牌 (HA_TOKEN)")
    async with httpx.AsyncClient() as client:
        r = await client.post(
            f"{url}/api/services/{body.domain}/{body.service}",
            headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
            json=body.data,
            timeout=6.0,
        )
        if r.status_code >= 400:
            raise HTTPException(status_code=r.status_code, detail=r.text[:200])
        return {"ok": True}


@router.get("/camera/{entity_id}")
async def proxy_ha_camera(entity_id: str):
    s = settings_repo.load()
    token, url = s.get("ha_token", "").strip(), s.get("ha_url", "").rstrip("/")
    if not token:
        raise HTTPException(status_code=401, detail="No HA token")
    async with httpx.AsyncClient() as client:
        r = await client.get(
            f"{url}/api/camera_proxy/{entity_id}",
            headers={"Authorization": f"Bearer {token}"},
            timeout=8.0,
        )
        if r.status_code != 200:
            raise HTTPException(status_code=r.status_code, detail="Camera unavailable")
        return Response(
            content=r.content,
            media_type=r.headers.get("content-type", "image/jpeg"),
            headers={"Cache-Control": "no-store"},
        )
