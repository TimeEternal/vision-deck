"""Modular EventRule strategies for whole-home telemetry state transitions.

Each rule follows the Open/Closed Principle: add a new alert source by adding a
subclass of `EventRule` without modifying `EventEngine`.
"""

import json
import logging
from abc import ABC, abstractmethod
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Optional

from services.utils import atomic_write_json, safe_float, safe_int

logger = logging.getLogger("visiondeck.event_rules")


@dataclass
class EventSpec:
    kind: str
    level: str  # info | success | warning | critical
    title: str
    subtitle: str
    detail: str = ""
    image_url: Optional[str] = None
    action: Optional[str] = None  # open_x2d | open_emby | None
    action_label: Optional[str] = None
    ttl_sec: int = 45
    spoken_text: Optional[str] = None


class EventStateRepository:
    """Repository persisting cross-restart baselines for edge-triggered event rules."""

    def __init__(self, path: Path) -> None:
        self._path = path
        self._data: Dict[str, Any] = self._load()

    def _load(self) -> Dict[str, Any]:
        if self._path.exists():
            try:
                loaded = json.loads(self._path.read_text(encoding="utf-8"))
                if isinstance(loaded, dict):
                    return loaded
                logger.warning("Ignoring non-object event state at %s", self._path)
            except (OSError, json.JSONDecodeError) as exc:
                logger.warning("Failed to load event state from %s: %s", self._path, exc)
        return {}

    def get(self, key: str, default: Any = None) -> Any:
        return self._data.get(key, default)

    def set_many(self, updates: Dict[str, Any]) -> None:
        self._data.update(updates)
        try:
            atomic_write_json(self._path, self._data)
        except OSError as exc:
            logger.warning("Failed to persist event state to %s: %s", self._path, exc)


class EventRule(ABC):
    """Strategy interface evaluating a telemetry snapshot for actionable alerts."""

    @abstractmethod
    def evaluate(
        self,
        payload: Dict[str, Any],
        store: EventStateRepository,
    ) -> List[EventSpec]: ...


class X2DPrintEventRule(EventRule):
    """Detects Bambu Lab X2D print completion, pause, or error transitions."""

    def __init__(self) -> None:
        self._prev_printing: Optional[bool] = None
        self._prev_status: Optional[str] = None

    def evaluate(self, payload: Dict[str, Any], store: EventStateRepository) -> List[EventSpec]:
        ha = payload.get("ha") or {}
        if not ha.get("connected"):
            return []
        x2d = ha.get("x2d") or {}
        if not x2d.get("online"):
            return []

        emitted: List[EventSpec] = []
        printing = bool(x2d.get("printing"))
        status = str(x2d.get("status") or "idle").lower()
        progress = safe_int(x2d.get("progress"), 0)
        filename = str(x2d.get("filename") or "当前模型").strip()
        cam_url = x2d.get("camera_url")
        bed_temp = x2d.get("bed_temp")
        bed_temp_str = bed_temp if bed_temp is not None else "--"

        if self._prev_status is not None:
            finished = (
                (self._prev_printing and not printing and status in ("finish", "finished", "idle") and progress >= 95)
                or (self._prev_status != "finish" and status == "finish")
            )
            if finished:
                emitted.append(
                    EventSpec(
                        kind="x2d_finish",
                        level="success",
                        title="拓竹 X2D 打印已完成",
                        subtitle=filename,
                        detail=f"进度 {progress}% · 热床 {bed_temp_str}°C · 可以取件了",
                        image_url=cam_url,
                        action="open_x2d",
                        action_label="查看仓内监控",
                        ttl_sec=90,
                        spoken_text=f"拓竹 X2D 打印已完成，{filename} 可以去取件了。",
                    )
                )

            error_states = ("failed", "error", "pause", "paused")
            if status in error_states and self._prev_status not in error_states:
                is_pause = status in ("pause", "paused")
                label = "打印已暂停" if is_pause else "打印异常告警"
                emitted.append(
                    EventSpec(
                        kind="x2d_alert",
                        level="warning" if is_pause else "critical",
                        title=f"拓竹 X2D {label}",
                        subtitle=filename,
                        detail=f"当前状态: {x2d.get('stage') or status} · 进度 {progress}%",
                        image_url=cam_url,
                        action="open_x2d",
                        action_label="立即检查打印仓",
                        ttl_sec=120,
                        spoken_text=f"注意，拓竹 X2D {label}，请及时查看打印仓。",
                    )
                )

        self._prev_printing = printing
        self._prev_status = status
        return emitted


class ScaleWeighInEventRule(EventRule):
    """Detects fresh body-scale weigh-ins and computes delta vs previous reading."""

    def evaluate(self, payload: Dict[str, Any], store: EventStateRepository) -> List[EventSpec]:
        ha = payload.get("ha") or {}
        if not ha.get("connected"):
            return []
        health = ha.get("health") or {}
        weight = safe_float(health.get("weight_kg"))
        if weight is None:
            return []

        measured_at = str(health.get("weight_measured_at") or "").strip()
        fingerprint = measured_at or f"w:{weight}"
        prev_fp = store.get("scale_fingerprint")
        prev_weight = store.get("scale_weight_kg")

        if prev_fp is None:
            store.set_many({"scale_fingerprint": fingerprint, "scale_weight_kg": weight})
            return []
        if fingerprint == prev_fp:
            return []

        delta_str = ""
        spoken_delta = ""
        if isinstance(prev_weight, (int, float)):
            diff = round(float(weight) - float(prev_weight), 2)
            if abs(diff) >= 0.05:
                sign = "+" if diff > 0 else ""
                delta_str = f"较上次 {sign}{diff:.1f} kg"
                spoken_delta = f"，较上次{'增加了' if diff > 0 else '减轻了'} {abs(diff):.1f} 公斤"
            else:
                delta_str = "与上次持平"
                spoken_delta = "，与上次持平"

        fat, bmi, score = health.get("body_fat_pct"), health.get("bmi"), health.get("body_score")
        parts = [
            p
            for p in (
                delta_str,
                f"体脂 {fat:.1f}%" if fat is not None else "",
                f"BMI {bmi:.1f}" if bmi is not None else "",
                f"得分 {int(score)}" if score is not None else "",
            )
            if p
        ]

        store.set_many({"scale_fingerprint": fingerprint, "scale_weight_kg": weight})
        return [
            EventSpec(
                kind="scale_weighin",
                level="info",
                title="华为 Scale 3 称重已同步",
                subtitle=f"{float(weight):.1f} kg" + (f"  ({delta_str})" if delta_str else ""),
                detail=" · ".join(parts),
                ttl_sec=60,
                spoken_text=f"华为体脂秤已同步，当前体重 {float(weight):.1f} 公斤{spoken_delta}。",
            )
        ]


class EmbyArrivalEventRule(EventRule):
    """Detects brand-new movies or episodes added to Emby."""

    def evaluate(self, payload: Dict[str, Any], store: EventStateRepository) -> List[EventSpec]:
        emby = payload.get("emby") or {}
        if not emby.get("connected"):
            return []
        latest = emby.get("latest_item")
        if not isinstance(latest, dict) or not latest.get("id"):
            return []

        item_id = str(latest["id"])
        prev_id = store.get("emby_latest_id")
        if prev_id is None:
            store.set_many({"emby_latest_id": item_id})
            return []
        if item_id == prev_id:
            return []

        store.set_many({"emby_latest_id": item_id})
        title = str(latest.get("title") or "新内容")
        return [
            EventSpec(
                kind="emby_new",
                level="info",
                title="Emby 新片已入库",
                subtitle=title,
                detail=str(latest.get("subtitle") or "已准备好在影音库中观看"),
                image_url=latest.get("cover_url"),
                action="open_emby",
                action_label="打开 Emby",
                ttl_sec=50,
                spoken_text=f"影音库刚刚入库新内容，{title}。",
            )
        ]


class KumaDowntimeEventRule(EventRule):
    """Detects newly offline services reported by Uptime Kuma."""

    def __init__(self) -> None:
        self._prev_down: Optional[set[str]] = None

    def evaluate(self, payload: Dict[str, Any], store: EventStateRepository) -> List[EventSpec]:
        kuma = payload.get("kuma") or {}
        if not kuma.get("connected"):
            return []

        cur_down = set(kuma.get("down") or [])
        emitted: List[EventSpec] = []
        if self._prev_down is not None:
            newly_down = cur_down - self._prev_down
            if newly_down:
                names = "、".join(sorted(newly_down)[:3])
                emitted.append(
                    EventSpec(
                        kind="kuma_down",
                        level="critical",
                        title="服务离线告警",
                        subtitle=names,
                        detail=f"Uptime Kuma 检测到 {len(newly_down)} 项服务异常",
                        ttl_sec=90,
                        spoken_text=f"注意，监控检测到服务离线：{names}。",
                    )
                )
        self._prev_down = cur_down
        return emitted
