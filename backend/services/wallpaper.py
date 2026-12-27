import asyncio
import hashlib
import json
import logging
import time
from abc import ABC, abstractmethod
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import httpx

from config import WALLPAPER_DIR, settings_repo
from services.utils import atomic_write_bytes, atomic_write_json, spawn_background_task

logger = logging.getLogger("visiondeck.wallpaper")


class WallpaperProvider(ABC):
    """Strategy interface for pluggable wallpaper sources."""

    key: str = ""

    @abstractmethod
    async def fetch(self, client: httpx.AsyncClient, cache_dir: Path) -> List[Dict[str, Any]]:
        raise NotImplementedError

    @staticmethod
    async def _download(client: httpx.AsyncClient, cache_dir: Path, url: str) -> Optional[str]:
        digest = hashlib.sha256(url.encode("utf-8")).hexdigest()[:16]
        fname = f"wp_{digest}.jpg"
        fpath = cache_dir / fname
        if fpath.exists() and fpath.stat().st_size > 15_000:
            return fname
        try:
            r = await client.get(url, timeout=15.0, follow_redirects=True)
            if r.status_code == 200 and len(r.content) > 15_000:
                atomic_write_bytes(fpath, r.content)
                return fname
        except Exception as exc:
            logger.debug("Wallpaper download failed (%s): %s", url, exc)
        return None


class BingWallpaperProvider(WallpaperProvider):
    key = "bing"

    async def fetch(self, client: httpx.AsyncClient, cache_dir: Path) -> List[Dict[str, Any]]:
        try:
            r = await client.get(
                "https://cn.bing.com/HPImageArchive.aspx?format=js&idx=0&n=8&mkt=zh-CN",
                timeout=10.0,
            )
            if r.status_code != 200:
                return []
            images = r.json().get("images") or []
            candidates: List[Tuple[Dict[str, Any], str]] = []
            for img in images:
                if not isinstance(img, dict):
                    continue
                urlbase = img.get("urlbase") or ""
                url = (
                    f"https://cn.bing.com{urlbase}_1920x1080.jpg"
                    if urlbase
                    else f"https://cn.bing.com{img.get('url', '')}"
                )
                candidates.append((img, url))

            fnames = await asyncio.gather(
                *(self._download(client, cache_dir, url) for _, url in candidates),
                return_exceptions=False,
            )
            items: List[Dict[str, Any]] = []
            for (img, _), fname in zip(candidates, fnames):
                if not fname:
                    continue
                copyright_text = img.get("copyright", "")
                loc = copyright_text.split("(")[0].strip() if copyright_text else img.get("title", "Bing 每日壁纸")
                items.append(
                    {
                        "id": fname,
                        "source": "Bing 每日壁纸",
                        "source_key": self.key,
                        "title": img.get("title") or loc,
                        "location": loc,
                        "date": img.get("startdate", ""),
                        "url": f"/api/wallpapers/file/{fname}",
                    }
                )
            return items
        except Exception as exc:
            logger.debug("Bing wallpaper fetch failed: %s", exc)
            return []


class SpotlightWallpaperProvider(WallpaperProvider):
    key = "spotlight"

    async def fetch(self, client: httpx.AsyncClient, cache_dir: Path) -> List[Dict[str, Any]]:
        try:
            r = await client.get(
                "https://fd.api.iris.microsoft.com/v4/api/selection",
                params={"placement": "88000820", "bcnt": "4", "country": "CN", "locale": "zh-CN", "fmt": "json"},
                headers={"User-Agent": "WindowsShellClient/9.0.40929.0 (Windows)"},
                timeout=10.0,
            )
            if r.status_code != 200:
                return []

            ads: List[Tuple[Dict[str, Any], str]] = []
            for raw in (r.json().get("batchrsp") or {}).get("items") or []:
                try:
                    ad = json.loads(raw.get("item", "{}")).get("ad", {})
                    url = (ad.get("landscapeImage") or {}).get("asset")
                    if url:
                        ads.append((ad, url))
                except (TypeError, ValueError, AttributeError):
                    continue

            fnames = await asyncio.gather(
                *(self._download(client, cache_dir, url) for _, url in ads),
                return_exceptions=False,
            )
            items: List[Dict[str, Any]] = []
            for (ad, _), fname in zip(ads, fnames):
                if not fname:
                    continue
                title = ad.get("title") or ad.get("iconHoverText") or "Windows 聚焦"
                loc = (ad.get("copyright") or title).split("(")[0].strip()
                items.append(
                    {
                        "id": fname,
                        "source": "Windows 聚焦",
                        "source_key": self.key,
                        "title": title,
                        "location": loc,
                        "date": "",
                        "url": f"/api/wallpapers/file/{fname}",
                    }
                )
            return items
        except Exception as exc:
            logger.debug("Spotlight wallpaper fetch failed: %s", exc)
            return []


class WallpaperService:
    """Orchestrates wallpaper providers with instant disk cache + background refresh."""

    def __init__(self, cache_dir: Path = WALLPAPER_DIR) -> None:
        self._cache_dir = cache_dir
        self._manifest = cache_dir / "manifest.json"
        self._items: List[Dict[str, Any]] = []
        self._last_fetch: float = 0.0
        self._refresh_lock = asyncio.Lock()
        self._providers: Dict[str, WallpaperProvider] = {
            "bing": BingWallpaperProvider(),
            "spotlight": SpotlightWallpaperProvider(),
        }

    def _load_manifest(self) -> None:
        if not self._items and self._manifest.exists():
            try:
                cached = json.loads(self._manifest.read_text(encoding="utf-8"))
                if isinstance(cached, list) and cached:
                    self._items = cached
                    if self._last_fetch == 0.0:
                        self._last_fetch = self._manifest.stat().st_mtime
            except (OSError, json.JSONDecodeError) as exc:
                logger.warning("Failed to load wallpaper manifest: %s", exc)

    def _prune_old_files(self, keep_ids: set[str], max_files: int = 40) -> None:
        try:
            jpgs = sorted(
                (p for p in self._cache_dir.glob("wp_*.jpg") if p.name not in keep_ids),
                key=lambda p: p.stat().st_mtime,
                reverse=True,
            )
            allowed_extra = max(0, max_files - len(keep_ids))
            for stale in jpgs[allowed_extra:]:
                stale.unlink(missing_ok=True)
        except OSError as exc:
            logger.debug("Wallpaper cache prune failed: %s", exc)

    async def get_wallpapers(self, force: bool = False) -> List[Dict[str, Any]]:
        self._load_manifest()
        now = time.time()
        if not force and self._items:
            if now - self._last_fetch >= 3600 * 3:
                self._last_fetch = now
                spawn_background_task(self.refresh(), name="wallpaper-periodic-refresh")
            return self._items
        return await self.refresh()

    async def refresh(self) -> List[Dict[str, Any]]:
        async with self._refresh_lock:
            source = settings_repo.load().get("wallpaper_source", "both")
            selected = (
                list(self._providers.values())
                if source == "both"
                else [self._providers[source]] if source in self._providers else list(self._providers.values())
            )
            new_items: List[Dict[str, Any]] = []
            async with httpx.AsyncClient(headers={"User-Agent": "Mozilla/5.0"}) as client:
                results = await asyncio.gather(
                    *(p.fetch(client, self._cache_dir) for p in selected),
                    return_exceptions=True,
                )
                for res in results:
                    if isinstance(res, list):
                        new_items.extend(res)
                    elif isinstance(res, Exception):
                        logger.warning("Wallpaper provider failed: %s", res)

            if new_items:
                seen: set[str] = set()
                deduped = []
                for item in new_items:
                    if item["id"] not in seen:
                        seen.add(item["id"])
                        deduped.append(item)
                self._items = deduped
                self._last_fetch = time.time()
                try:
                    atomic_write_json(self._manifest, deduped)
                except OSError as exc:
                    logger.warning("Failed to persist wallpaper manifest: %s", exc)
                self._prune_old_files(seen)
            return self._items


wallpaper_service = WallpaperService()
