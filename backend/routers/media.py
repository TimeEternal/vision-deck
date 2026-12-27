from collections import OrderedDict
import logging
import re
from typing import Any, Dict, Optional, Tuple

import httpx
from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import Response

from config import settings_repo
from services.collectors.media_collectors import build_subsonic_params
from services.utils import safe_int

logger = logging.getLogger("visiondeck.routers.media")

router = APIRouter(prefix="/api/media", tags=["media"])

_SAFE_SEGMENT_RE = re.compile(r"^[A-Za-z0-9_.:-]+$")
_MAX_LYRICS_CACHE = 64
_lyrics_cache: "OrderedDict[str, Dict[str, Any]]" = OrderedDict()


def _validate_path_id(value: str, label: str) -> str:
    if not value or ".." in value or not _SAFE_SEGMENT_RE.match(value):
        raise HTTPException(status_code=400, detail=f"Invalid {label}")
    return value


def _navidrome_creds() -> Optional[Tuple[str, str, str]]:
    s = settings_repo.load()
    url = str(s.get("navidrome_url") or "").rstrip("/")
    user = str(s.get("navidrome_user") or "").strip()
    pw = str(s.get("navidrome_pass") or "").strip()
    return (url, user, pw) if (url and user and pw) else None


def _emby_creds() -> Tuple[str, str]:
    s = settings_repo.load()
    url = str(s.get("emby_url") or "").rstrip("/")
    key = str(s.get("emby_api_key") or "").strip()
    if not (url and key):
        raise HTTPException(status_code=401, detail="Emby not configured")
    return url, key


def _cached_image_response(resp: httpx.Response) -> Response:
    return Response(
        content=resp.content,
        media_type=resp.headers.get("content-type", "image/jpeg"),
        headers={"Cache-Control": "public, max-age=3600"},
    )


async def _proxy_get(
    client: httpx.AsyncClient,
    url: str,
    *,
    params: Dict[str, str],
    timeout: float = 6.0,
    upstream_name: str,
) -> httpx.Response:
    try:
        return await client.get(url, params=params, timeout=timeout)
    except httpx.TimeoutException as exc:
        raise HTTPException(status_code=504, detail=f"{upstream_name} request timed out") from exc
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"{upstream_name} unreachable") from exc


@router.get("/navidrome-cover/{cover_id}")
async def proxy_navidrome_cover(cover_id: str, size: int = Query(default=240, ge=120, le=900)):
    creds = _navidrome_creds()
    if not creds:
        raise HTTPException(status_code=401, detail="Navidrome not configured")
    url, user, pw = creds
    async with httpx.AsyncClient() as client:
        r = await _proxy_get(
            client,
            f"{url}/rest/getCoverArt.view",
            params=build_subsonic_params(user, pw, id=cover_id, size=str(size)),
            timeout=6.0,
            upstream_name="Navidrome",
        )
    if r.status_code != 200:
        raise HTTPException(status_code=r.status_code, detail="Cover unavailable")
    return _cached_image_response(r)


@router.get("/navidrome-lyrics/{song_id}")
async def get_navidrome_lyrics(song_id: str):
    if song_id in _lyrics_cache:
        _lyrics_cache.move_to_end(song_id)
        return _lyrics_cache[song_id]

    creds = _navidrome_creds()
    if not creds:
        return {"synced": False, "lines": []}
    url, user, pw = creds

    result: Dict[str, Any] = {"synced": False, "lines": []}
    should_cache = False
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            r = await client.get(
                f"{url}/rest/getLyricsBySongId.view",
                params=build_subsonic_params(user, pw, f="json", id=song_id),
            )
            if r.status_code == 200:
                sub = r.json().get("subsonic-response") or {}
                if sub.get("status") == "ok":
                    should_cache = True
                    structured = (sub.get("lyricsList") or {}).get("structuredLyrics") or []
                    if structured:
                        # Prefer synced lyrics if multiple tracks exist
                        chosen = next((x for x in structured if isinstance(x, dict) and x.get("synced")), structured[0])
                        raw_lines = chosen.get("line") or [] if isinstance(chosen, dict) else []
                        lines = []
                        for ln in raw_lines:
                            if not isinstance(ln, dict):
                                continue
                            text = str(ln.get("value") or "").strip()
                            if not text:
                                continue
                            raw_start = ln.get("start")
                            start_ms = safe_int(raw_start, -1) if raw_start is not None else None
                            lines.append(
                                {
                                    "start_ms": start_ms if (start_ms is not None and start_ms >= 0) else None,
                                    "text": text,
                                }
                            )
                        result = {"synced": bool(chosen.get("synced")), "lines": lines}
    except Exception as exc:
        logger.debug("Navidrome lyrics fetch failed for %s: %s", song_id, exc)

    if should_cache:
        _lyrics_cache[song_id] = result
        _lyrics_cache.move_to_end(song_id)
        while len(_lyrics_cache) > _MAX_LYRICS_CACHE:
            _lyrics_cache.popitem(last=False)
    return result


@router.get("/emby-image/{item_id}")
async def proxy_emby_image(item_id: str, hd: int = Query(default=0)):
    _validate_path_id(item_id, "item_id")
    url, key = _emby_creds()
    max_w = "720" if hd else "280"
    async with httpx.AsyncClient() as client:
        r = await _proxy_get(
            client,
            f"{url}/Items/{item_id}/Images/Primary",
            params={"api_key": key, "maxWidth": max_w, "quality": "88"},
            timeout=6.0,
            upstream_name="Emby",
        )
    if r.status_code != 200:
        raise HTTPException(status_code=r.status_code, detail="Image unavailable")
    return _cached_image_response(r)


@router.get("/emby-backdrop/{item_id}")
async def proxy_emby_backdrop(item_id: str):
    _validate_path_id(item_id, "item_id")
    url, key = _emby_creds()
    async with httpx.AsyncClient() as client:
        r = await _proxy_get(
            client,
            f"{url}/Items/{item_id}/Images/Backdrop/0",
            params={"api_key": key, "maxWidth": "1366", "quality": "82"},
            timeout=6.0,
            upstream_name="Emby",
        )
        if r.status_code != 200:
            # Graceful fallback to Primary poster if backdrop is absent
            r = await _proxy_get(
                client,
                f"{url}/Items/{item_id}/Images/Primary",
                params={"api_key": key, "maxWidth": "900", "quality": "82"},
                timeout=6.0,
                upstream_name="Emby",
            )
    if r.status_code != 200:
        raise HTTPException(status_code=r.status_code, detail="Backdrop unavailable")
    return _cached_image_response(r)
