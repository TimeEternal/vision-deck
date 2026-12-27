"""Whole-home Event Bus / Mediator coordinating EventRule strategies and TTS."""

import logging
import time
import uuid
from typing import Any, Callable, Dict, List, Optional

from config import DATA_DIR, settings_repo
from services.event_rules import (
    EmbyArrivalEventRule,
    EventRule,
    EventSpec,
    EventStateRepository,
    KumaDowntimeEventRule,
    ScaleWeighInEventRule,
    X2DPrintEventRule,
)
from services.tts import tts_announcer
from services.utils import spawn_background_task

logger = logging.getLogger("visiondeck.events")

STATE_FILE = DATA_DIR / "event_state.json"
MAX_ACTIVE_EVENTS = 20
MAX_DISMISSED_IDS = 100


class EventEngine:
    """Mediator evaluating pluggable EventRule strategies and managing active alerts."""

    def __init__(
        self,
        rules: List[EventRule],
        store: EventStateRepository,
        on_announce: Optional[Callable[[str, bool, bool], None]] = None,
    ) -> None:
        self._rules = rules
        self._store = store
        self._on_announce = on_announce
        self._events: List[Dict[str, Any]] = []
        self._dismissed_ids: set[str] = set()

    def process_snapshot(
        self,
        payload: Dict[str, Any],
        *,
        is_night: bool = False,
        settings: Optional[Dict[str, Any]] = None,
    ) -> List[Dict[str, Any]]:
        settings = settings or settings_repo.load()
        if not settings.get("event_alerts_enabled", True):
            return []

        for rule in self._rules:
            try:
                specs = rule.evaluate(payload, self._store)
            except Exception as exc:
                logger.warning("Event rule %s failed: %s", type(rule).__name__, exc)
                continue
            for spec in specs:
                self._emit(spec, is_night=is_night)

        return self.active_events()

    def _emit(self, spec: EventSpec, *, is_night: bool = False, force_tts: bool = False) -> Dict[str, Any]:
        now = int(time.time())
        ev: Dict[str, Any] = {
            "id": uuid.uuid4().hex[:10],
            "kind": spec.kind,
            "level": spec.level,
            "title": spec.title,
            "subtitle": spec.subtitle,
            "detail": spec.detail,
            "image_url": spec.image_url,
            "action": spec.action,
            "action_label": spec.action_label,
            "created_at": now,
            "expires_at": now + spec.ttl_sec,
        }
        self._events.insert(0, ev)
        self._events = self._events[:MAX_ACTIVE_EVENTS]
        self._prune_dismissed()

        if spec.spoken_text and self._on_announce:
            self._on_announce(spec.spoken_text, is_night, force_tts)
        return ev

    def _prune_dismissed(self) -> None:
        if len(self._dismissed_ids) > MAX_DISMISSED_IDS:
            live_ids = {e["id"] for e in self._events}
            self._dismissed_ids.intersection_update(live_ids)

    def active_events(self) -> List[Dict[str, Any]]:
        now = int(time.time())
        return [
            e for e in self._events
            if e["id"] not in self._dismissed_ids and e["expires_at"] > now
        ]

    def dismiss(self, event_id: str) -> bool:
        self._dismissed_ids.add(event_id)
        self._prune_dismissed()
        return True

    def emit_test(self, kind: str = "x2d_finish", speak: bool = True) -> Dict[str, Any]:
        presets = {
            "x2d_finish": EventSpec(
                kind="x2d_finish",
                level="success",
                title="拓竹 X2D 打印已完成（测试）",
                subtitle="VisionDeck_Stand_v3.3mf",
                detail="进度 100% · 热床 38°C · 可以去取件了",
                action="open_x2d",
                action_label="查看仓内监控",
                ttl_sec=25,
                spoken_text="测试播报：拓竹 X2D 打印已完成，可以去取件了。",
            ),
            "scale_weighin": EventSpec(
                kind="scale_weighin",
                level="info",
                title="华为 Scale 3 称重已同步（测试）",
                subtitle="81.8 kg  (较上次 -0.4 kg)",
                detail="体脂 25.8% · BMI 26.6 · 得分 73",
                ttl_sec=25,
                spoken_text="测试播报：华为体脂秤已同步，当前体重 81.8 公斤，较上次减轻了 0.4 公斤。",
            ),
            "emby_new": EventSpec(
                kind="emby_new",
                level="info",
                title="Emby 新片已入库（测试）",
                subtitle="凡人修仙传 · S04E31",
                detail="4K 高清已入库 · 可立即播放",
                action="open_emby",
                action_label="打开 Emby",
                ttl_sec=25,
                spoken_text="测试播报：影音库刚刚入库新内容，凡人修仙传最新一集。",
            ),
        }
        spec = presets.get(kind, presets["x2d_finish"])
        return self._emit(spec, is_night=False, force_tts=speak)


def _schedule_tts(text: str, is_night: bool, force: bool) -> None:
    spawn_background_task(
        tts_announcer.speak(text, force=force, is_night=is_night),
        name="tts-announce",
    )


event_engine = EventEngine(
    rules=[
        X2DPrintEventRule(),
        ScaleWeighInEventRule(),
        EmbyArrivalEventRule(),
        KumaDowntimeEventRule(),
    ],
    store=EventStateRepository(STATE_FILE),
    on_announce=_schedule_tts,
)
