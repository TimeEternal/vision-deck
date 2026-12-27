"""Shared backend utility helpers for atomic I/O, background tasks, and safe parsing."""

import asyncio
import json
import logging
import math
import os
import re
import tempfile
from pathlib import Path
from typing import Any, Coroutine, Dict, Optional, Sequence, Set, Tuple, TypeVar

logger = logging.getLogger("visiondeck")

T = TypeVar("T")

_BACKGROUND_TASKS: Set[asyncio.Task[Any]] = set()
_HEX_COLOR_RE = re.compile(r"^[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?$")


def spawn_background_task(
    coro: Coroutine[Any, Any, T],
    *,
    name: Optional[str] = None,
) -> Optional[asyncio.Task[T]]:
    """Schedule a coroutine on the running event loop with strong reference & error logging.

    Returns ``None`` if no event loop is currently running (e.g. synchronous test contexts).
    """
    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        coro.close()
        return None

    task = loop.create_task(coro, name=name)
    _BACKGROUND_TASKS.add(task)

    def _on_done(done_task: asyncio.Task[Any]) -> None:
        _BACKGROUND_TASKS.discard(done_task)
        if done_task.cancelled():
            return
        exc = done_task.exception()
        if exc is not None:
            logger.warning("Background task %s failed: %s", done_task.get_name(), exc)

    task.add_done_callback(_on_done)
    return task


def safe_float(val: Any, default: Optional[float] = None) -> Optional[float]:
    """Parse numeric telemetry values safely, ignoring Home Assistant sentinel strings."""
    try:
        if val is None or isinstance(val, bool) or val in ("unknown", "unavailable", ""):
            return default
        parsed = float(val)
        return parsed if math.isfinite(parsed) else default
    except (TypeError, ValueError):
        return default


def safe_int(val: Any, default: int = 0) -> int:
    """Parse integer values safely from strings, floats, or ints."""
    if val is None or isinstance(val, bool) or val in ("unknown", "unavailable", ""):
        return default
    try:
        parsed = float(val)
        if not math.isfinite(parsed):
            return default
        return int(parsed)
    except (TypeError, ValueError):
        return default


def clamp_int(val: Any, lo: int, hi: int, default: int) -> int:
    """Parse an integer with fallback and clamp it to the inclusive range [lo, hi]."""
    return max(lo, min(hi, safe_int(val, default)))


def normalize_hex_color(raw: Any, default: str = "#64748b") -> str:
    """Normalize 6- or 8-digit RGB(A) hex strings to a CSS ``#rrggbb`` color."""
    if not isinstance(raw, str):
        return default
    cleaned = raw.strip().lstrip("#")
    if _HEX_COLOR_RE.match(cleaned):
        return f"#{cleaned[:6]}"
    return default


def atomic_write_bytes(path: Path, data: bytes) -> None:
    """Atomically write bytes to ``path`` via a sibling temporary file and ``os.replace``."""
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(prefix=f".{path.name}.", suffix=".tmp", dir=str(path.parent))
    try:
        with os.fdopen(fd, "wb") as fh:
            fh.write(data)
            fh.flush()
        os.replace(tmp_name, path)
    except Exception:
        try:
            os.unlink(tmp_name)
        except OSError:
            pass
        raise


def atomic_write_text(path: Path, text: str, encoding: str = "utf-8") -> None:
    """Atomically write UTF-8 text to ``path``."""
    atomic_write_bytes(path, text.encode(encoding))


def atomic_write_json(path: Path, payload: Any) -> None:
    """Atomically serialize ``payload`` as pretty UTF-8 JSON to ``path``."""
    atomic_write_text(path, json.dumps(payload, ensure_ascii=False, indent=2))


async def run_subprocess(
    cmd: Sequence[str],
    *,
    env: Optional[Dict[str, str]] = None,
    timeout: float = 5.0,
    capture_stdout: bool = False,
    capture_stderr: bool = False,
) -> Tuple[Optional[int], bytes, bytes]:
    """Execute a subprocess with a hard timeout and clean process reaping.

    Returns ``(returncode, stdout, stderr)``. On timeout, kills and reaps the
    child process and returns ``(None, b"", b"")``.
    """
    proc = await asyncio.create_subprocess_exec(
        *cmd,
        env=env,
        stdout=asyncio.subprocess.PIPE if capture_stdout else asyncio.subprocess.DEVNULL,
        stderr=asyncio.subprocess.PIPE if capture_stderr else asyncio.subprocess.DEVNULL,
    )
    try:
        if capture_stdout or capture_stderr:
            out, err = await asyncio.wait_for(proc.communicate(), timeout=timeout)
            return proc.returncode, out or b"", err or b""
        await asyncio.wait_for(proc.wait(), timeout=timeout)
        return proc.returncode, b"", b""
    except asyncio.TimeoutError:
        proc.kill()
        try:
            await proc.wait()
        except Exception:
            pass
        logger.warning("Subprocess %s timed out after %.1fs", cmd[0] if cmd else "<empty>", timeout)
        return None, b"", b""
