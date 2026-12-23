import httpx
from fastapi import APIRouter, HTTPException
from fastapi.responses import Response

from config import settings_repo

router = APIRouter(prefix="/api/media", tags=["media"])


@router.get("/navidrome-cover/{cover_id}")
async def proxy_navidrome_cover(cover_id: str):
    s = settings_repo.load()
    url, user, pw = s.get("navidrome_url", "").rstrip("/"), s.get("navidrome_user", "").strip(), s.get("navidrome_pass", "").strip()
    if not (url and user and pw):
        raise HTTPException(status_code=401, detail="Navidrome not configured")
    async with httpx.AsyncClient() as client:
        r = await client.get(
            f"{url}/rest/getCoverArt.view",
            params={"u": user, "p": pw, "v": "1.16.1", "c": "VisionDeck", "id": cover_id, "size": "240"},
            timeout=6.0,
        )
        if r.status_code != 200:
            raise HTTPException(status_code=r.status_code, detail="Cover unavailable")
        return Response(
            content=r.content,
            media_type=r.headers.get("content-type", "image/jpeg"),
            headers={"Cache-Control": "public, max-age=3600"},
        )


@router.get("/emby-image/{item_id}")
async def proxy_emby_image(item_id: str):
    s = settings_repo.load()
    url, key = s.get("emby_url", "").rstrip("/"), s.get("emby_api_key", "").strip()
    if not (url and key):
        raise HTTPException(status_code=401, detail="Emby not configured")
    async with httpx.AsyncClient() as client:
        r = await client.get(
            f"{url}/Items/{item_id}/Images/Primary",
            params={"api_key": key, "maxWidth": "280", "quality": "85"},
            timeout=6.0,
        )
        if r.status_code != 200:
            raise HTTPException(status_code=r.status_code, detail="Image unavailable")
        return Response(
            content=r.content,
            media_type=r.headers.get("content-type", "image/jpeg"),
            headers={"Cache-Control": "public, max-age=3600"},
        )
