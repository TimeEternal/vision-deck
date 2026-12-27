from fastapi import APIRouter, Request

from routers import parse_json_object
from services.events import event_engine
from services.tts import tts_announcer

router = APIRouter(prefix="/api/events", tags=["events"])


@router.get("")
async def list_events():
    return {
        "events": event_engine.active_events(),
        "tts": tts_announcer.status(),
    }


@router.post("/dismiss/{event_id}")
async def dismiss_event(event_id: str):
    event_engine.dismiss(event_id)
    return {"ok": True, "id": event_id}


@router.post("/test")
async def trigger_test_event(request: Request):
    body = await parse_json_object(request, allow_empty=True)
    kind = str(body.get("kind") or "x2d_finish")
    speak = bool(body.get("speak", True))
    ev = event_engine.emit_test(kind=kind, speak=speak)
    return {"ok": True, "event": ev}


@router.post("/test-tts")
async def trigger_test_tts(request: Request):
    body = await parse_json_object(request, allow_empty=True)
    text = str(body.get("text") or "你好，VisionDeck 语音播报系统运行正常。")
    res = await tts_announcer.speak(text, force=True, is_night=False)
    return res
