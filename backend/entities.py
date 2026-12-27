"""Declarative Home Assistant entity registry.

Loads custom user entity mappings from `data/entities.json` if present,
falling back to clean sanitized example defaults for open-source distribution.
"""

import json
import logging
from typing import Any, Dict, List, Tuple

from config import DATA_DIR

logger = logging.getLogger("visiondeck.entities")

ENTITIES_FILE = DATA_DIR / "entities.json"

DEFAULT_HA_ENTITIES: Dict[str, str] = {
    "weather": "weather.home",
    "living_temp": "sensor.living_room_temperature",
    "living_hum": "sensor.living_room_humidity",
    "room2_temp": "sensor.studio_temperature",
    "room2_hum": "sensor.studio_humidity",
    "steps": "sensor.health_steps_today",
    "heart_rate": "sensor.health_heart_rate",
    "calories": "sensor.health_calories_today",
    "sleep_score": "sensor.health_sleep_score",
    "sleep_duration": "sensor.health_sleep_duration",
    # Body Composition Scale (e.g. Huawei Scale 3)
    "body_weight": "sensor.health_body_weight",
    "body_fat": "sensor.health_body_fat_rate",
    "body_bmi": "sensor.health_bmi",
    "muscle_mass": "sensor.health_muscle_mass",
    "body_score": "sensor.health_body_score",
    "living_light": "switch.living_room_light",
    "hall_light": "switch.hallway_light",
    "bedroom_light": "switch.bedroom_light",
    "midea_ac": "climate.living_room_ac",
    "dehumidifier": "humidifier.dehumidifier",
    "heater": "climate.bedroom_heater",
    "xiaoai": "media_player.smart_speaker",
    # Bambu Lab 3D Printer
    "x2d_online": "binary_sensor.bambu_printer_online",
    "x2d_status": "sensor.bambu_printer_print_status",
    "x2d_stage": "sensor.bambu_printer_current_stage",
    "x2d_progress": "sensor.bambu_printer_print_progress",
    "x2d_remaining": "sensor.bambu_printer_remaining_time",
    "x2d_filename": "sensor.bambu_printer_gcode_filename",
    "x2d_layer": "sensor.bambu_printer_current_layer",
    "x2d_nozzle": "sensor.bambu_printer_nozzle_temperature",
    "x2d_left_nozzle": "sensor.bambu_printer_left_nozzle_temperature",
    "x2d_right_nozzle": "sensor.bambu_printer_right_nozzle_temperature",
    "x2d_chamber": "sensor.bambu_printer_chamber_temperature",
    "x2d_bed": "sensor.bambu_printer_bed_temperature",
    "x2d_light": "light.bambu_printer_chamber_light",
    "x2d_camera": "camera.bambu_printer_camera",
    # Synology DSM
    "nas_cpu": "sensor.nas_cpu_utilization_total",
    "nas_ram_pct": "sensor.nas_memory_usage_real",
    "nas_ram_avail": "sensor.nas_memory_available_real",
    "nas_ram_total": "sensor.nas_memory_total_real",
    "nas_temp": "sensor.nas_temperature",
    "nas_up": "sensor.nas_upload_throughput",
    "nas_down": "sensor.nas_download_throughput",
    "nas_vol1_used": "sensor.nas_volume_1_used_space",
    "nas_vol1_pct": "sensor.nas_volume_1_volume_used",
    "nas_vol2_used": "sensor.nas_volume_2_used_space",
    "nas_vol2_pct": "sensor.nas_volume_2_volume_used",
    # Mesh Router
    "ax6_clients": "sensor.router_total_clients",
    "ax6_online": "binary_sensor.router_internet_connection",
}

DEFAULT_AMS_TRAYS: List[Tuple[str, str]] = [
    ("AMS1-1", "sensor.bambu_ams_1_tray_1"),
    ("AMS1-2", "sensor.bambu_ams_1_tray_2"),
    ("AMS1-3", "sensor.bambu_ams_1_tray_3"),
    ("AMS1-4", "sensor.bambu_ams_1_tray_4"),
    ("AMS2-1", "sensor.bambu_ams_2_tray_1"),
    ("AMS2-2", "sensor.bambu_ams_2_tray_2"),
    ("AMS2-3", "sensor.bambu_ams_2_tray_3"),
    ("AMS2-4", "sensor.bambu_ams_2_tray_4"),
]

DEFAULT_NAS_DRIVES: List[Tuple[str, str]] = [
    ("HDD1", "sensor.nas_drive_1_temperature"),
    ("HDD2", "sensor.nas_drive_2_temperature"),
    ("HDD3", "sensor.nas_drive_3_temperature"),
    ("HDD4", "sensor.nas_drive_4_temperature"),
    ("HDD5", "sensor.nas_drive_5_temperature"),
    ("NVMe", "sensor.nas_m2_drive_1_temperature"),
    ("M.2-2", "sensor.nas_m2_drive_2_temperature"),
]


def _load_overrides() -> Dict[str, Any]:
    if ENTITIES_FILE.exists():
        try:
            loaded = json.loads(ENTITIES_FILE.read_text(encoding="utf-8"))
            if isinstance(loaded, dict):
                return loaded
            logger.warning("Ignoring non-object entities override file at %s", ENTITIES_FILE)
        except (OSError, json.JSONDecodeError) as exc:
            logger.warning("Failed to load entities overrides from %s: %s", ENTITIES_FILE, exc)
    return {}


def _parse_pairs(raw: Any, fallback: List[Tuple[str, str]]) -> List[Tuple[str, str]]:
    if not isinstance(raw, list):
        return list(fallback)
    pairs: List[Tuple[str, str]] = []
    for item in raw:
        if isinstance(item, (list, tuple)) and len(item) >= 2:
            pairs.append((str(item[0]), str(item[1])))
    return pairs if pairs else list(fallback)


_overrides = _load_overrides()
_ha_override = _overrides.get("ha_entities")
_valid_ha_override = (
    {str(k): str(v) for k, v in _ha_override.items() if isinstance(k, str) and isinstance(v, str)}
    if isinstance(_ha_override, dict)
    else {}
)

HA_ENTITIES: Dict[str, str] = {**DEFAULT_HA_ENTITIES, **_valid_ha_override}
AMS_TRAYS: List[Tuple[str, str]] = _parse_pairs(_overrides.get("ams_trays"), DEFAULT_AMS_TRAYS)
NAS_DRIVES: List[Tuple[str, str]] = _parse_pairs(_overrides.get("nas_drives"), DEFAULT_NAS_DRIVES)
