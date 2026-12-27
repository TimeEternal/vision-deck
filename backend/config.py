import json
import logging
import os
from pathlib import Path
from typing import Any, Dict

from services.utils import atomic_write_json, safe_int

logger = logging.getLogger("visiondeck.config")

BACKEND_DIR = Path(__file__).resolve().parent
DATA_DIR = Path(os.environ.get("VISION_DATA_DIR", str(BACKEND_DIR / "data")))
WALLPAPER_DIR = DATA_DIR / "wallpapers"
SETTINGS_FILE = DATA_DIR / "settings.json"
DIST_DIR = Path(os.environ.get("VISION_DIST_DIR", str(BACKEND_DIR.parent / "frontend" / "dist")))

DATA_DIR.mkdir(parents=True, exist_ok=True)
WALLPAPER_DIR.mkdir(parents=True, exist_ok=True)

MASK_PLACEHOLDER = "••••••••"

SECRET_FIELDS = (
    "ha_token",
    "qbit_pass",
    "navidrome_pass",
    "emby_api_key",
    "pve_token_secret",
    "kuma_pass",
)


def _env_int(name: str, default: int) -> int:
    return safe_int(os.environ.get(name), default)


def _env_bool(name: str, default: bool) -> bool:
    raw = os.environ.get(name)
    if raw is None or not raw.strip():
        return default
    return raw.strip().lower() in ("1", "true", "yes", "on")


DEFAULT_SETTINGS: Dict[str, Any] = {
    "ha_url": os.environ.get("HA_URL", "http://192.168.1.100:8123"),
    "ha_token": os.environ.get("HA_TOKEN", ""),
    "netdata_url": os.environ.get("NETDATA_URL", "http://192.168.1.100:19999"),
    "qbit_url": os.environ.get("QBIT_URL", "http://192.168.1.100:8080"),
    "qbit_user": os.environ.get("QBIT_USER", ""),
    "qbit_pass": os.environ.get("QBIT_PASS", ""),
    "spoolman_url": os.environ.get("SPOOLMAN_URL", "http://192.168.1.100:7912"),
    "navidrome_url": os.environ.get("NAVIDROME_URL", "http://192.168.1.100:4533"),
    "navidrome_user": os.environ.get("NAVIDROME_USER", ""),
    "navidrome_pass": os.environ.get("NAVIDROME_PASS", ""),
    "emby_url": os.environ.get("EMBY_URL", "http://192.168.1.100:8096"),
    "emby_api_key": os.environ.get("EMBY_API_KEY", ""),
    "romm_url": os.environ.get("ROMM_URL", "http://192.168.1.100:8088"),
    "kuma_url": os.environ.get("KUMA_URL", "http://192.168.1.100:3001"),
    "kuma_user": os.environ.get("KUMA_USER", ""),
    "kuma_pass": os.environ.get("KUMA_PASS", ""),
    "kuma_slug": os.environ.get("KUMA_SLUG", ""),
    "kuma_db_path": os.environ.get("KUMA_DB_PATH", "/kuma/kuma.db"),
    "pve_url": os.environ.get("PVE_URL", "https://192.168.1.200:8006"),
    "pve_token_id": os.environ.get("PVE_TOKEN_ID", ""),
    "pve_token_secret": os.environ.get("PVE_TOKEN_SECRET", ""),
    "pve_node": os.environ.get("PVE_NODE", "pve"),
    "ai_url": os.environ.get("AI_URL", ""),
    "wallpaper_source": os.environ.get("WALLPAPER_SOURCE", "both"),
    "wallpaper_interval_min": _env_int("WALLPAPER_INTERVAL_MIN", 10),
    "auto_collapse_x2d_idle": _env_bool("AUTO_COLLAPSE_X2D_IDLE", False),
    # v3.0 Immersive Media, Whole-Home Alerts, TTS, Camera Presence & Night Mode
    "auto_immersive_media": _env_bool("AUTO_IMMERSIVE_MEDIA", True),
    "event_alerts_enabled": _env_bool("EVENT_ALERTS_ENABLED", True),
    "tts_enabled": _env_bool("TTS_ENABLED", True),
    "tts_voice": os.environ.get("TTS_VOICE", "zh-CN-XiaoxiaoNeural"),
    "tts_volume": _env_int("TTS_VOLUME", 80),
    "tts_quiet_hours": _env_bool("TTS_QUIET_HOURS", True),
    "camera_wake_enabled": _env_bool("CAMERA_WAKE_ENABLED", False),
    "camera_idle_sleep_min": _env_int("CAMERA_IDLE_SLEEP_MIN", 15),
    "camera_sensitivity": os.environ.get("CAMERA_SENSITIVITY", "medium"),
    "night_mode_enabled": _env_bool("NIGHT_MODE_ENABLED", True),
    "night_start_hour": _env_int("NIGHT_START_HOUR", 23),
    "night_end_hour": _env_int("NIGHT_END_HOUR", 7),
    "night_follow_living_light": _env_bool("NIGHT_FOLLOW_LIVING_LIGHT", True),
    "night_brightness": _env_int("NIGHT_BRIGHTNESS", 15),
    "night_wake_brightness": _env_int("NIGHT_WAKE_BRIGHTNESS", 45),
    "night_wake_hold_min": _env_int("NIGHT_WAKE_HOLD_MIN", 2),
    "day_brightness": _env_int("DAY_BRIGHTNESS", 100),
}


def _coerce_setting_value(key: str, value: Any, default_value: Any) -> Any:
    """Keep persisted values aligned with the expected type of DEFAULT_SETTINGS."""
    if isinstance(default_value, bool):
        if isinstance(value, bool):
            return value
        if isinstance(value, str):
            return value.strip().lower() in ("1", "true", "yes", "on")
        return bool(value)
    if isinstance(default_value, int):
        return safe_int(value, default_value)
    if isinstance(default_value, str):
        return str(value)
    return value


class SettingsRepository:
    """Repository managing persistent JSON settings with secret masking."""

    def __init__(self, path: Path = SETTINGS_FILE) -> None:
        self._path = path

    def load(self) -> Dict[str, Any]:
        merged = dict(DEFAULT_SETTINGS)
        if self._path.exists():
            try:
                saved = json.loads(self._path.read_text(encoding="utf-8"))
                if isinstance(saved, dict):
                    for k, v in saved.items():
                        if k in merged and v is not None:
                            merged[k] = _coerce_setting_value(k, v, DEFAULT_SETTINGS[k])
                else:
                    logger.warning("Ignoring non-object settings file at %s", self._path)
            except (OSError, json.JSONDecodeError) as exc:
                logger.warning("Failed to load settings from %s: %s", self._path, exc)
        return merged

    def save(self, updates: Dict[str, Any]) -> Dict[str, Any]:
        current = self.load()
        if isinstance(updates, dict):
            for k, v in updates.items():
                if k not in DEFAULT_SETTINGS or v is None:
                    continue
                if isinstance(v, str) and v == MASK_PLACEHOLDER:
                    continue
                current[k] = _coerce_setting_value(k, v, DEFAULT_SETTINGS[k])
        atomic_write_json(self._path, current)
        return current

    @staticmethod
    def mask(settings: Dict[str, Any]) -> Dict[str, Any]:
        masked = dict(settings)
        for key in SECRET_FIELDS:
            if masked.get(key):
                masked[key] = MASK_PLACEHOLDER
        masked["ha_configured"] = bool(settings.get("ha_token"))
        masked["pve_configured"] = bool(settings.get("pve_token_id") and settings.get("pve_token_secret"))
        return masked


settings_repo = SettingsRepository()
