import asyncio
import hashlib
import json
import time
from abc import ABC, abstractmethod
from pathlib import Path
from typing import Any, Dict, List, Optional

import httpx

from config import WALLPAPER_DIR, settings_repo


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
                fpath.write_bytes(r.content)
                return fname
        except Exception:
            pass
        return None


class BingWallpaperProvider(WallpaperProvider):
    key = "bing"

    async def fetch(self, client: httpx.AsyncClient, cache_dir: Path) -> List[Dict[str, Any]]:
        items: List[Dict[str, Any]] = []
        try:
            r = await client.get(
                "https://cn.bing.com/HPImageArchive.aspx?format=js&idx=0&n=8&mkt=zh-CN",
                timeout=10.0,
            )
            if r.status_code != 200:
                return items
            for img in r.json().get("images", []):
                urlbase = img.get("urlbase") or ""
                url = f"https://cn.bing.com{urlbase}_1920x1080.jpg" if urlbase else f"https://cn.bing.com{img.get('url', '')}"
                fname = await self._download(client, cache_dir, url)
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
        except Exception:
            pass
        return items


class SpotlightWallpaperProvider(WallpaperProvider):
    key = "spotlight"

    async def fetch(self, client: httpx.AsyncClient, cache_dir: Path) -> List[Dict[str, Any]]:
        items: List[Dict[str, Any]] = []
        try:
            r = await client.get(
                "https://fd.api.iris.microsoft.com/v4/api/selection",
                params={"placement": "88000820", "bcnt": "4", "country": "CN", "locale": "zh-CN", "fmt": "json"},
                headers={"User-Agent": "WindowsShellClient/9.0.40929.0 (Windows)"},
                timeout=10.0,
            )
            if r.status_code != 200:
                return items
            for raw in r.json().get("batchrsp", {}).get("items", []):
                try:
                    ad = json.loads(raw.get("item", "{}")).get("ad", {})
                    url = ad.get("landscapeImage", {}).get("asset")
                    if not url:
                        continue
                    fname = await self._download(client, cache_dir, url)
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
                except Exception:
                    continue
        except Exception:
            pass
        return items


class WallpaperService:
    """Orchestrates wallpaper providers with instant disk cache + background refresh."""

    def __init__(self, cache_dir: Path = WALLPAPER_DIR) -> None:
        self._cache_dir = cache_dir
        self._manifest = cache_dir / "manifest.json"
        self._items: List[Dict[str, Any]] = []
        self._last_fetch: float = 0.0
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
            except Exception:
                pass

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
        except Exception:
            pass

    async def get_wallpapers(self, force: bool = False) -> List[Dict[str, Any]]:
        self._load_manifest()
        now = time.time()
        if not force and self._items:
            if now - self._last_fetch >= 3600 * 3:
                self._last_fetch = now
                asyncio.create_task(self.refresh())
            return self._items
        return await self.refresh()

    async def refresh(self) -> List[Dict[str, Any]]:
        source = settings_repo.load().get("wallpaper_source", "both")
        selected = (
            list(self._providers.values())
            if source == "both"
            else [self._providers[source]] if source in self._providers else list(self._providers.values())
        )
        new_items: List[Dict[str, Any]] = []
        async with httpx.AsyncClient(headers={"User-Agent": "Mozilla/5.0"}) as client:
            results = await asyncio.gather(*(p.fetch(client, self._cache_dir) for p in selected), return_exceptions=True)
            for res in results:
                if isinstance(res, list):
                    new_items.extend(res)

        if new_items:
            seen = set()
            deduped = []
            for item in new_items:
                if item["id"] not in seen:
                    seen.add(item["id"])
                    deduped.append(item)
            self._items = deduped
            self._last_fetch = time.time()
            try:
                self._manifest.write_text(json.dumps(deduped, ensure_ascii=False, indent=2), encoding="utf-8")
            except Exception:
                pass
            self._prune_old_files(seen)
        return self._items


wallpaper_service = WallpaperService()
