from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from config import DIST_DIR
from routers import dashboard, events, ha, host, media, wallpapers
from services.night_mode import night_mode_controller
from services.presence import presence_watcher

# Wire bidirectional observers cleanly at composition root (zero circular imports)
presence_watcher.on_motion(night_mode_controller.notify_presence_motion)
night_mode_controller.on_brightness_change(lambda _pct: presence_watcher.suppress_motion(3.0))


@asynccontextmanager
async def lifespan(_app: FastAPI):
    presence_watcher.start()
    try:
        yield
    finally:
        await presence_watcher.stop()


app = FastAPI(title="VisionDeck API", version="3.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(dashboard.router)
app.include_router(wallpapers.router)
app.include_router(media.router)
app.include_router(ha.router)
app.include_router(host.router)
app.include_router(events.router)

if DIST_DIR.exists():
    assets_dir = DIST_DIR / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        candidate = DIST_DIR / full_path
        if full_path and candidate.exists() and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(DIST_DIR / "index.html")
