from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

from config import WALLPAPER_DIR
from services.wallpaper import wallpaper_service

router = APIRouter(prefix="/api/wallpapers", tags=["wallpapers"])


@router.get("")
async def list_wallpapers():
    items = await wallpaper_service.get_wallpapers(force=False)
    return {"items": items, "count": len(items)}


@router.post("/refresh")
async def refresh_wallpapers():
    items = await wallpaper_service.get_wallpapers(force=True)
    return {"items": items, "count": len(items)}


@router.get("/file/{fname}")
async def get_wallpaper_file(fname: str):
    if "/" in fname or "\\" in fname or ".." in fname:
        raise HTTPException(status_code=400, detail="Invalid filename")
    fpath = WALLPAPER_DIR / fname
    if not fpath.exists():
        raise HTTPException(status_code=404, detail="Not found")
    return FileResponse(fpath, media_type="image/jpeg", headers={"Cache-Control": "public, max-age=86400"})
