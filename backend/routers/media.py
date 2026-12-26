from typing import Any, Dict

import httpx
from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import Response

from config import settings_repo

router = APIRouter(prefix="/api/media", tags=["media"])

_lyrics_cache: Dict[str, Dict[str, Any]] = {}


@router.get("/navidrome-cover/{cover_id}")
async def proxy_navidrome_cover(cover_id: str, size: int = Query(default=240, ge=120, le=900)):
    s = settings_repo.load()
    url, user, pw = s.get("navidrome_url", "").rstrip("/"), s.get("navidrome_user", "").strip(), s.get("navidrome_pass", "").strip()
    if not (url and user and pw):
        raise HTTPException(status_code=401, detail="Navidrome not configured")
    async with httpx.AsyncClient() as client:
        r = await client.get(
            f"{url}/rest/getCoverArt.view",
            params={"u": user, "p": pw, "v": "1.16.1", "c": "VisionDeck", "id": cover_id, "size": str(size)},
            timeout=6.0,
        )
        if r.status_code != 200:
            raise HTTPException(status_code=r.status_code, detail="Cover unavailable")
        return Response(
            content=r.content,
            media_type=r.headers.get("content-type", "image/jpeg"),
            headers={"Cache-Control": "public, max-age=3600"},
        )


@router.get("/navidrome-lyrics/{song_id}")
async def get_navidrome_lyrics(song_id: str):
    if song_id in _lyrics_cache:
        return _lyrics_cache[song_id]

    s = settings_repo.load()
    url, user, pw = s.get("navidrome_url", "").rstrip("/"), s.get("navidrome_user", "").strip(), s.get("navidrome_pass", "").strip()
    if not (url and user and pw):
        return {"synced": False, "lines": []}

    result: Dict[str, Any] = {"synced": False, "lines": []}
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            r = await client.get(
                f"{url}/rest/getLyricsBySongId.view",
                params={"u": user, "p": pw, "v": "1.16.1", "c": "VisionDeck", "f": "json", "id": song_id},
            )
            if r.status_code == 200:
                structured = (
                    r.json()
                    .get("subsonic-response", {})
                    .get("lyricsList", {})
                    .get("structuredLyrics")
                    or []
                )
                if structured:
                    # Prefer synced lyrics if multiple tracks exist
                    chosen = next((x for x in structured if x.get("synced")), structured[0])
                    raw_lines = chosen.get("line") or []
                    lines = []
                    for ln in raw_lines:
                        text = str(ln.get("value") or "").strip()
                        if not text:
                            continue
                        lines.append(
                            {
                                "start_ms": int(ln.get("start")) if ln.get("start") is not None else None,
                                "text": text,
                            }
                        )
                    result = {"synced": bool(chosen.get("synced")), "lines": lines}
    except Exception:
        pass

    if len(_lyrics_cache) > 60:
        _lyrics_cache.clear()
    _lyrics_cache[song_id] = result
    return result


@router.get("/emby-image/{item_id}")
async def proxy_emby_image(item_id: str, hd: int = Query(default=0)):
    s = settings_repo.load()
    url, key = s.get("emby_url", "").rstrip("/"), s.get("emby_api_key", "").strip()
    if not (url and key):
        raise HTTPException(status_code=401, detail="Emby not configured")
    max_w = "720" if hd else "280"
    async with httpx.AsyncClient() as client:
        r = await client.get(
            f"{url}/Items/{item_id}/Images/Primary",
            params={"api_key": key, "maxWidth": max_w, "quality": "88"},
            timeout=6.0,
        )
        if r.status_code != 200:
            raise HTTPException(status_code=r.status_code, detail="Image unavailable")
        return Response(
            content=r.content,
            media_type=r.headers.get("content-type", "image/jpeg"),
            headers={"Cache-Control": "public, max-age=3600"},
        )


@router.get("/emby-backdrop/{item_id}")
async def proxy_emby_backdrop(item_id: str):
    s = settings_repo.load()
    url, key = s.get("emby_url", "").rstrip("/"), s.get("emby_api_key", "").strip()
    if not (url and key):
        raise HTTPException(status_code=401, detail="Emby not configured")
    async with httpx.AsyncClient() as client:
        r = await client.get(
            f"{url}/Items/{item_id}/Images/Backdrop/0",
            params={"api_key": key, "maxWidth": "1366", "quality": "82"},
            timeout=6.0,
        )
        if r.status_code != 200:
            # Graceful fallback to Primary poster if backdrop is absent
            r = await client.get(
                f"{url}/Items/{item_id}/Images/Primary",
                params={"api_key": key, "maxWidth": "900", "quality": "82"},
                timeout=6.0,
            )
        if r.status_code != 200:
            raise HTTPException(status_code=r.status_code, detail="Backdrop unavailable")
        return Response(
            content=r.content,
            media_type=r.headers.get("content-type", "image/jpeg"),
            headers={"Cache-Control": "public, max-age=3600"},
        )
