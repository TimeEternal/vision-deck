import logging
from typing import Any, Dict, List

import httpx

from entities import AMS_TRAYS, HA_ENTITIES, NAS_DRIVES
from services.collectors.base import DataCollector, safe_float
from services.utils import normalize_hex_color

logger = logging.getLogger("visiondeck.collectors.ha")


class HomeAssistantCollector(DataCollector):
    """Collects and normalizes smart home, Bambu X2D, Synology DSM, and Huawei Health entities."""

    name = "ha"

    async def collect(self, client: httpx.AsyncClient, settings: Dict[str, Any]) -> Dict[str, Any]:
        token = settings.get("ha_token", "").strip()
        url = settings.get("ha_url", "").rstrip("/")
        if not token or not url:
            return {"connected": False, "reason": "missing_token"}

        try:
            r = await client.get(
                f"{url}/api/states",
                headers={"Authorization": f"Bearer {token}"},
                timeout=5.0,
            )
            if r.status_code != 200:
                return {"connected": False, "reason": f"http_{r.status_code}"}
            raw_states = r.json()
            if not isinstance(raw_states, list):
                return {"connected": False, "reason": "invalid_payload"}
            by_id = {
                x["entity_id"]: x
                for x in raw_states
                if isinstance(x, dict) and isinstance(x.get("entity_id"), str)
            }
        except Exception as exc:
            logger.debug("Home Assistant poll failed: %s", exc)
            return {"connected": False, "reason": str(exc)}

        return {
            "connected": True,
            "weather": self._parse_weather(by_id),
            "environment": self._parse_environment(by_id),
            "health": self._parse_health(by_id),
            "controls": self._parse_controls(by_id),
            "x2d": self._parse_x2d(by_id),
            "synology": self._parse_synology(by_id),
            "ax6": self._parse_ax6(by_id),
        }

    @staticmethod
    def _entity(by_id: Dict[str, Any], key: str) -> Dict[str, Any]:
        return by_id.get(HA_ENTITIES[key]) or {}

    @classmethod
    def _val(cls, by_id: Dict[str, Any], key: str, default: Any = None) -> Any:
        state = cls._entity(by_id, key).get("state")
        if state in (None, "unknown", "unavailable"):
            return default
        return state

    def _parse_weather(self, by_id: Dict[str, Any]) -> Dict[str, Any]:
        ent = self._entity(by_id, "weather")
        attrs = ent.get("attributes", {})
        return {
            "condition": ent.get("state", "clear"),
            "temperature": safe_float(attrs.get("temperature")),
            "humidity": safe_float(attrs.get("humidity")),
            "wind_speed": safe_float(attrs.get("wind_speed")),
        }

    def _parse_environment(self, by_id: Dict[str, Any]) -> Dict[str, Any]:
        return {
            "living_temp": safe_float(self._val(by_id, "living_temp")),
            "living_hum": safe_float(self._val(by_id, "living_hum")),
            "room2_temp": safe_float(self._val(by_id, "room2_temp")),
            "room2_hum": safe_float(self._val(by_id, "room2_hum")),
        }

    def _parse_health(self, by_id: Dict[str, Any]) -> Dict[str, Any]:
        weight_ent = self._entity(by_id, "body_weight")
        weight_attrs = weight_ent.get("attributes") or {}
        return {
            "steps": int(safe_float(self._val(by_id, "steps"), 0) or 0),
            "heart_rate": int(safe_float(self._val(by_id, "heart_rate"), 0) or 0),
            "calories": int(safe_float(self._val(by_id, "calories"), 0) or 0),
            "sleep_score": int(safe_float(self._val(by_id, "sleep_score"), 0) or 0),
            "sleep_duration": safe_float(self._val(by_id, "sleep_duration")),
            "weight_kg": safe_float(self._val(by_id, "body_weight")),
            "body_fat_pct": safe_float(self._val(by_id, "body_fat")),
            "bmi": safe_float(self._val(by_id, "body_bmi")),
            "muscle_mass_kg": safe_float(self._val(by_id, "muscle_mass")),
            "body_score": safe_float(self._val(by_id, "body_score")),
            "weight_measured_at": weight_attrs.get("measured_at") or weight_ent.get("last_updated"),
        }

    def _parse_controls(self, by_id: Dict[str, Any]) -> List[Dict[str, Any]]:
        midea = self._entity(by_id, "midea_ac")
        midea_attrs = midea.get("attributes", {})
        midea_on = midea.get("state") not in (None, "off", "unavailable", "unknown")

        dehum = self._entity(by_id, "dehumidifier")
        dehum_attrs = dehum.get("attributes", {})
        dehum_cur_hum = safe_float(dehum_attrs.get("current_humidity"))

        heater = self._entity(by_id, "heater")
        heater_attrs = heater.get("attributes", {})
        heater_on = heater.get("state") not in (None, "off", "unavailable", "unknown")

        xiaoai = self._entity(by_id, "xiaoai")
        xiaoai_attrs = xiaoai.get("attributes", {})

        living_on = self._val(by_id, "living_light") == "on"
        bedroom_on = self._val(by_id, "bedroom_light") == "on"

        return [
            {
                "id": "living_light",
                "entity_id": HA_ENTITIES["living_light"],
                "domain": "switch",
                "name": "客厅主灯",
                "icon": "light",
                "active": living_on,
                "status": "已开启" if living_on else "已关闭",
                "accent": "amber",
                "controllable": True,
            },
            {
                "id": "midea_ac",
                "entity_id": HA_ENTITIES["midea_ac"],
                "domain": "climate",
                "name": "美的空调",
                "icon": "ac",
                "active": midea_on,
                "mode": midea.get("state", "off"),
                "target_temp": safe_float(midea_attrs.get("temperature"), 24),
                "current_temp": safe_float(midea_attrs.get("current_temperature")),
                "status": f"{midea.get('state')} · {int(safe_float(midea_attrs.get('temperature'), 24) or 24)}°C" if midea_on else "已关闭",
                "accent": "sky",
                "controllable": True,
            },
            {
                "id": "dehumidifier",
                "entity_id": HA_ENTITIES["dehumidifier"],
                "domain": "humidifier",
                "name": "米家除湿机",
                "icon": "droplet",
                "active": dehum.get("state") == "on",
                "target_humidity": safe_float(dehum_attrs.get("humidity")),
                "current_humidity": dehum_cur_hum,
                "status": (
                    f"除湿中 · {int(dehum_cur_hum or 50)}%"
                    if dehum.get("state") == "on"
                    else f"待机 · {int(dehum_cur_hum)}%" if dehum_cur_hum is not None else "已关闭"
                ),
                "accent": "cyan",
                "controllable": True,
            },
            {
                "id": "heater",
                "entity_id": HA_ENTITIES["heater"],
                "domain": "climate",
                "name": "踢脚线暖器",
                "icon": "flame",
                "active": heater_on,
                "target_temp": safe_float(heater_attrs.get("temperature"), 22),
                "status": f"加热 · {int(safe_float(heater_attrs.get('temperature'), 22) or 22)}°C" if heater_on else "已关闭",
                "accent": "orange",
                "controllable": True,
            },
            {
                "id": "bedroom_light",
                "entity_id": HA_ENTITIES["bedroom_light"],
                "domain": "switch",
                "name": "卧室主灯",
                "icon": "lamp",
                "active": bedroom_on,
                "status": "已开启" if bedroom_on else "已关闭",
                "accent": "amber",
                "controllable": True,
            },
            {
                "id": "xiaoai",
                "entity_id": HA_ENTITIES["xiaoai"],
                "domain": "media_player",
                "name": "小爱音箱 Pro",
                "icon": "speaker",
                "active": xiaoai.get("state") == "playing",
                "status": xiaoai_attrs.get("media_title") or ("播放中" if xiaoai.get("state") == "playing" else "待机就绪"),
                "accent": "indigo",
                "controllable": True,
            },
        ]

    def _parse_x2d(self, by_id: Dict[str, Any]) -> Dict[str, Any]:
        ams_trays: List[Dict[str, Any]] = []
        for label, eid in AMS_TRAYS:
            ent = by_id.get(eid)
            if not ent:
                ams_trays.append({"slot": label, "name": "Empty", "type": "", "color": "#334155", "remain": None, "empty": True})
                continue
            attrs = ent.get("attributes") or {}
            color = normalize_hex_color(attrs.get("color"), default="#64748b")
            empty = bool(attrs.get("empty", False) or ent.get("state") in ("Empty", "unknown", "unavailable"))
            ams_trays.append(
                {
                    "slot": label,
                    "name": attrs.get("name") or ent.get("state") or "Empty",
                    "type": attrs.get("type") or "",
                    "color": "#334155" if empty else color,
                    "remain": safe_float(attrs.get("remain")),
                    "empty": empty,
                }
            )

        status = str(self._val(by_id, "x2d_status", "idle") or "idle")
        printing = status.lower() in ("running", "prepare", "printing", "pause", "paused")
        left_nozzle = safe_float(self._val(by_id, "x2d_left_nozzle"))
        if left_nozzle is None:
            left_nozzle = safe_float(self._val(by_id, "x2d_nozzle"))
        return {
            "online": self._val(by_id, "x2d_online") == "on",
            "status": status,
            "stage": self._val(by_id, "x2d_stage", ""),
            "printing": printing,
            "progress": int(safe_float(self._val(by_id, "x2d_progress"), 0) or 0),
            "remaining_min": int(safe_float(self._val(by_id, "x2d_remaining"), 0) or 0),
            "filename": self._val(by_id, "x2d_filename", ""),
            "current_layer": self._val(by_id, "x2d_layer", ""),
            "left_nozzle": left_nozzle,
            "right_nozzle": safe_float(self._val(by_id, "x2d_right_nozzle")),
            "chamber_temp": safe_float(self._val(by_id, "x2d_chamber")),
            "bed_temp": safe_float(self._val(by_id, "x2d_bed")),
            "chamber_light": self._entity(by_id, "x2d_light").get("state") == "on",
            "light_entity_id": HA_ENTITIES["x2d_light"],
            "camera_url": f"/api/ha/camera/{HA_ENTITIES['x2d_camera']}",
            "ams": ams_trays,
        }

    def _parse_synology(self, by_id: Dict[str, Any]) -> Dict[str, Any]:
        drives: List[Dict[str, Any]] = []
        for label, eid in NAS_DRIVES:
            temp = safe_float((by_id.get(eid) or {}).get("state"))
            if label == "M.2-2" and temp is None:
                continue
            drives.append({"name": label, "temp": temp})

        return {
            "cpu_pct": safe_float(self._val(by_id, "nas_cpu")),
            "ram_pct": safe_float(self._val(by_id, "nas_ram_pct")),
            "ram_avail_mb": safe_float(self._val(by_id, "nas_ram_avail")),
            "ram_total_mb": safe_float(self._val(by_id, "nas_ram_total")),
            "temp": safe_float(self._val(by_id, "nas_temp")),
            "upload_kb": safe_float(self._val(by_id, "nas_up")),
            "download_kb": safe_float(self._val(by_id, "nas_down")),
            "vol1_used_tb": safe_float(self._val(by_id, "nas_vol1_used")),
            "vol1_pct": safe_float(self._val(by_id, "nas_vol1_pct")),
            "vol2_used_tb": safe_float(self._val(by_id, "nas_vol2_used")),
            "vol2_pct": safe_float(self._val(by_id, "nas_vol2_pct")),
            "drives": drives,
        }

    def _parse_ax6(self, by_id: Dict[str, Any]) -> Dict[str, Any]:
        return {
            "clients": int(safe_float(self._val(by_id, "ax6_clients"), 0) or 0),
            "online": self._val(by_id, "ax6_online") == "on",
        }
