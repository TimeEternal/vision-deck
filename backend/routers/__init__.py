"""VisionDeck API routers package and shared request helpers."""

import json
from typing import Any, Dict

from fastapi import HTTPException, Request


async def parse_json_object(request: Request, *, allow_empty: bool = False) -> Dict[str, Any]:
    """Safely parse a JSON object request body, returning 400 on malformed input."""
    raw = await request.body()
    if not raw or not raw.strip():
        if allow_empty:
            return {}
        raise HTTPException(status_code=400, detail="Request body must be a JSON object")
    try:
        parsed = json.loads(raw)
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise HTTPException(status_code=400, detail="Invalid JSON payload") from exc
    if not isinstance(parsed, dict):
        raise HTTPException(status_code=400, detail="JSON payload must be an object")
    return parsed
