from typing import Any, Dict, Tuple

import httpx

from services.cache import TTLCache
from services.collectors.base import DataCollector


class QbitCollector(DataCollector):
    name = "qbit"

    def __init__(self) -> None:
        self._counts_cache: TTLCache[Tuple[int, int]] = TTLCache(ttl_seconds=60.0)

    async def collect(self, client: httpx.AsyncClient, settings: Dict[str, Any]) -> Dict[str, Any]:
        url = settings.get("qbit_url", "").rstrip("/")
        if not url:
            return {"connected": False}
        try:
            async with httpx.AsyncClient(timeout=4.0) as qc:
                r = await qc.get(f"{url}/api/v2/transfer/info")
                if r.status_code == 403 and settings.get("qbit_user"):
                    await qc.post(
                        f"{url}/api/v2/auth/login",
                        data={"username": settings["qbit_user"], "password": settings["qbit_pass"]},
                    )
                    r = await qc.get(f"{url}/api/v2/transfer/info")
                if r.status_code != 200:
                    return {"connected": False}

                info = r.json()
                counts = self._counts_cache.get()
                if counts is None:
                    seeding, downloading = self._counts_cache.get_stale() or (0, 0)
                    try:
                        tr = await qc.get(f"{url}/api/v2/torrents/info?filter=seeding", timeout=8.0)
                        if tr.status_code == 200:
                            seeding = len(tr.json())
                        dr = await qc.get(f"{url}/api/v2/torrents/info?filter=downloading", timeout=4.0)
                        if dr.status_code == 200:
                            downloading = len(dr.json())
                        counts = self._counts_cache.set((seeding, downloading))
                    except Exception:
                        counts = (seeding, downloading)

                return {
                    "connected": True,
                    "up_mb": round(float(info.get("up_info_speed", 0)) / (1024 * 1024), 2),
                    "dl_mb": round(float(info.get("dl_info_speed", 0)) / (1024 * 1024), 2),
                    "seeding": counts[0],
                    "downloading": counts[1],
                }
        except Exception:
            return {"connected": False}


class SpoolmanCollector(DataCollector):
    name = "spoolman"

    async def collect(self, client: httpx.AsyncClient, settings: Dict[str, Any]) -> Dict[str, Any]:
        url = settings.get("spoolman_url", "").rstrip("/")
        if not url:
            return {"connected": False}
        try:
            r = await client.get(f"{url}/api/v1/spool?allow_archived=false", timeout=3.0)
            if r.status_code != 200:
                return {"connected": False}
            spools = r.json()
            total_g = sum(float(s.get("remaining_weight") or 0) for s in spools)
            summary = []
            for s in spools[:24]:
                fil = s.get("filament") or {}
                color = fil.get("color_hex") or "64748b"
                if not color.startswith("#"):
                    color = "#" + color[:6]
                summary.append(
                    {
                        "id": s.get("id"),
                        "name": fil.get("name") or f"Spool #{s.get('id')}",
                        "vendor": (fil.get("vendor") or {}).get("name") or "",
                        "material": fil.get("material") or "",
                        "color": color,
                        "remaining_g": round(float(s.get("remaining_weight") or 0)),
                        "initial_g": round(float(s.get("initial_weight") or fil.get("weight") or 1000)),
                        "location": s.get("location") or "",
                    }
                )
            return {
                "connected": True,
                "count": len(spools),
                "total_kg": round(total_g / 1000.0, 2),
                "spools": summary,
            }
        except Exception:
            return {"connected": False}


class EmbyCollector(DataCollector):
    """Reports active playback session with rich metadata + latest library arrival; strictly empty when idle."""

    name = "emby"

    def __init__(self) -> None:
        self._counts_cache: TTLCache[Tuple[int, int]] = TTLCache(ttl_seconds=300.0)
        self._latest_cache: TTLCache[Dict[str, Any]] = TTLCache(ttl_seconds=60.0)

    async def collect(self, client: httpx.AsyncClient, settings: Dict[str, Any]) -> Dict[str, Any]:
        url = settings.get("emby_url", "").rstrip("/")
        key = settings.get("emby_api_key", "").strip()
        if not url:
            return {"connected": False}
        try:
            if not key:
                r = await client.get(f"{url}/System/Info/Public", timeout=3.0)
                if r.status_code == 200:
                    return {"connected": True, "streams": 0, "now_playing": None, "session": None}
                return {"connected": False}

            counts = self._counts_cache.get()
            if counts is None:
                cr = await client.get(f"{url}/Items/Counts?api_key={key}", timeout=3.0)
                if cr.status_code == 200:
                    cj = cr.json()
                    counts = self._counts_cache.set((cj.get("MovieCount", 0), cj.get("SeriesCount", 0)))
                else:
                    counts = self._counts_cache.get_stale() or (0, 0)

            latest_item = self._latest_cache.get()
            if latest_item is None:
                try:
                    lr = await client.get(
                        f"{url}/Items",
                        params={
                            "api_key": key,
                            "Recursive": "true",
                            "IncludeItemTypes": "Movie,Episode",
                            "SortBy": "DateCreated",
                            "SortOrder": "Descending",
                            "Limit": "1",
                            "Fields": "DateCreated,SeriesName,ProductionYear",
                        },
                        timeout=3.0,
                    )
                    if lr.status_code == 200:
                        items = lr.json().get("Items") or []
                        if items:
                            it = items[0]
                            if it.get("Type") == "Episode":
                                s_num, e_num = it.get("ParentIndexNumber"), it.get("IndexNumber")
                                se = f"S{s_num:02d}E{e_num:02d}" if s_num is not None and e_num is not None else ""
                                l_title = f"{it.get('SeriesName') or ''} · {se or it.get('Name') or ''}".strip(" ·")
                                l_sub = it.get("Name") or ""
                                l_img = it.get("SeriesId") or it.get("Id")
                            else:
                                l_title = it.get("Name") or "新入库"
                                l_sub = str(it.get("ProductionYear") or "")
                                l_img = it.get("Id")
                            latest_item = self._latest_cache.set(
                                {
                                    "id": it.get("Id"),
                                    "type": it.get("Type"),
                                    "title": l_title,
                                    "subtitle": l_sub,
                                    "date_created": it.get("DateCreated"),
                                    "cover_url": f"/api/media/emby-image/{l_img}" if l_img else None,
                                }
                            )
                except Exception:
                    latest_item = self._latest_cache.get_stale()

            r = await client.get(f"{url}/Sessions?api_key={key}", timeout=3.0)
            if r.status_code != 200:
                return {"connected": False}

            playing = [s for s in r.json() if s.get("NowPlayingItem")]
            session = self._parse_session(playing[0]) if playing else None
            return {
                "connected": True,
                "streams": len(playing),
                "now_playing": session["title"] if session else None,
                "session": session,
                "movies": counts[0],
                "series": counts[1],
                "latest_item": latest_item,
            }
        except Exception:
            return {"connected": False}

    @staticmethod
    def _extract_quality(item: Dict[str, Any]) -> str:
        streams = item.get("MediaStreams") or []
        v_stream = next((s for s in streams if s.get("Type") == "Video"), None)
        if not v_stream:
            w = item.get("Width") or 0
            if w >= 3200:
                return "4K"
            if w >= 1800:
                return "1080P"
            return ""
        w = int(v_stream.get("Width") or 0)
        res = "4K" if w >= 3200 else "1080P" if w >= 1800 else "720P" if w >= 1200 else ""
        v_range = str(v_stream.get("VideoRange") or "").upper()
        hdr = "HDR" if "HDR" in v_range or "DOVI" in v_range or "DOLBY" in v_range else ""
        codec = str(v_stream.get("Codec") or "").upper()
        codec_tag = "HEVC" if codec in ("HEVC", "H265") else codec if codec in ("AV1", "H264") else ""
        return " · ".join(x for x in (res, hdr, codec_tag) if x)

    @classmethod
    def _parse_session(cls, s0: Dict[str, Any]) -> Dict[str, Any]:
        item = s0["NowPlayingItem"]
        ps = s0.get("PlayState") or {}
        pos_sec = int((ps.get("PositionTicks") or 0) / 10_000_000)
        dur_sec = int((item.get("RunTimeTicks") or 0) / 10_000_000)
        pct = round((pos_sec / dur_sec) * 100, 1) if dur_sec > 0 else 0.0

        if item.get("Type") == "Episode":
            series = item.get("SeriesName") or ""
            s_num, e_num = item.get("ParentIndexNumber"), item.get("IndexNumber")
            se = f"S{s_num:02d}E{e_num:02d}" if s_num is not None and e_num is not None else ""
            title = f"{series} · {se}".strip(" ·") or item.get("Name") or "正在播放"
            subtitle = item.get("Name") or ""
            img_id = item.get("SeriesId") or item.get("Id")
            backdrop_id = item.get("ParentBackdropItemId") or item.get("SeriesId") or item.get("Id")
        else:
            title = item.get("Name") or "正在播放"
            subtitle = str(item.get("ProductionYear") or "")
            img_id = item.get("Id")
            backdrop_id = item.get("Id")

        overview = str(item.get("Overview") or "").strip()
        if len(overview) > 130:
            overview = overview[:128].rstrip() + "…"

        return {
            "id": item.get("Id"),
            "media_type": item.get("Type") or "Movie",
            "title": title,
            "subtitle": subtitle,
            "overview": overview,
            "year": item.get("ProductionYear"),
            "genres": (item.get("Genres") or [])[:3],
            "rating": item.get("CommunityRating"),
            "quality": cls._extract_quality(item),
            "device": s0.get("Client") or s0.get("DeviceName") or "Emby",
            "user": s0.get("UserName") or "",
            "paused": bool(ps.get("IsPaused")),
            "position_sec": pos_sec,
            "duration_sec": dur_sec,
            "progress_pct": pct,
            "cover_url": f"/api/media/emby-image/{img_id}",
            "cover_hd_url": f"/api/media/emby-image/{img_id}?hd=1",
            "backdrop_url": f"/api/media/emby-backdrop/{backdrop_id}",
        }


class NavidromeCollector(DataCollector):
    """Reports active Navidrome playback only; filters out stale finished tracks."""

    name = "navidrome"

    async def collect(self, client: httpx.AsyncClient, settings: Dict[str, Any]) -> Dict[str, Any]:
        url = settings.get("navidrome_url", "").rstrip("/")
        user = settings.get("navidrome_user", "").strip()
        pw = settings.get("navidrome_pass", "").strip()
        if not url:
            return {"connected": False}
        try:
            if not (user and pw):
                r = await client.get(f"{url}/ping", timeout=3.0)
                return {"connected": r.status_code == 200, "playing": False}

            r = await client.get(
                f"{url}/rest/getNowPlaying.view",
                params={"u": user, "p": pw, "v": "1.16.1", "c": "VisionDeck", "f": "json"},
                timeout=3.0,
            )
            if r.status_code != 200:
                return {"connected": False}

            entries = r.json().get("subsonic-response", {}).get("nowPlaying", {}).get("entry", [])
            # Filter out stale tracks whose minutesAgo already exceeded track duration
            active = None
            for e in entries:
                dur = int(e.get("duration") or 0)
                mins_ago = int(e.get("minutesAgo") or 0)
                if dur == 0 or (mins_ago * 60) <= (dur + 45):
                    active = e
                    break

            if not active:
                return {"connected": True, "playing": False}

            song_id = active.get("id")
            cid = active.get("coverArt") or song_id
            return {
                "connected": True,
                "playing": True,
                "id": song_id,
                "title": active.get("title"),
                "artist": active.get("artist"),
                "album": active.get("album"),
                "year": active.get("year"),
                "genre": active.get("genre"),
                "duration": int(active.get("duration") or 0),
                "minutes_ago": int(active.get("minutesAgo") or 0),
                "bitrate": active.get("bitRate"),
                "suffix": (active.get("suffix") or "").upper(),
                "player": active.get("playerName") or "",
                "cover_url": f"/api/media/navidrome-cover/{cid}" if cid else None,
                "cover_hd_url": f"/api/media/navidrome-cover/{cid}?size=600" if cid else None,
            }
        except Exception:
            return {"connected": False}
