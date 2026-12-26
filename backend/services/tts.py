"""Local speaker TTS announcer for Linux hosts (e.g. ThinkPad E545).

Uses `edge-tts` (cloud neural voice, near-zero local CPU) and plays audio via
PulseAudio (`paplay`), `mpg123`, or `ffplay` through the host's built-in speaker.
"""

import asyncio
import hashlib
import os
import shutil
import tempfile
from pathlib import Path
from typing import Optional

from config import settings_repo

TTS_CACHE_DIR = Path(tempfile.gettempdir()) / "visiondeck_tts"
TTS_CACHE_DIR.mkdir(parents=True, exist_ok=True)


def _audio_env() -> dict:
    env = dict(os.environ)
    uid = os.getuid() if hasattr(os, "getuid") else 1000
    env.setdefault("XDG_RUNTIME_DIR", f"/run/user/{uid}")
    env.setdefault("PULSE_RUNTIME_PATH", f"/run/user/{uid}/pulse")
    return env


class TtsAnnouncer:
    """Async queued speaker announcer with quiet-hours guard and graceful fallback."""

    def __init__(self) -> None:
        self._lock = asyncio.Lock()
        self._last_spoken: Optional[str] = None
        self._last_error: Optional[str] = None

    def available(self) -> bool:
        if os.name == "nt":
            return False
        return any(shutil.which(cmd) for cmd in ("paplay", "mpg123", "ffplay"))

    async def speak(
        self,
        text: str,
        *,
        force: bool = False,
        is_night: bool = False,
    ) -> dict:
        text = (text or "").strip()
        if not text:
            return {"ok": False, "reason": "empty_text"}

        settings = settings_repo.load()
        if not force:
            if not settings.get("tts_enabled", True):
                return {"ok": False, "reason": "tts_disabled"}
            if is_night and settings.get("tts_quiet_hours", True):
                return {"ok": False, "reason": "quiet_hours"}

        if os.name == "nt":
            self._last_spoken = text
            return {"ok": False, "reason": "non_linux_host"}

        async with self._lock:
            voice = str(settings.get("tts_voice") or "zh-CN-XiaoxiaoNeural")
            volume = max(10, min(100, int(settings.get("tts_volume") or 80)))
            try:
                audio_path = await self._synthesize(text, voice)
                ok, err = await self._play_file(audio_path, volume)
                if ok:
                    self._last_spoken = text
                    self._last_error = None
                    return {"ok": True, "voice": voice, "volume": volume}
                self._last_error = err
                return {"ok": False, "reason": err}
            except Exception as exc:
                self._last_error = str(exc)
                return {"ok": False, "reason": str(exc)}

    async def _synthesize(self, text: str, voice: str) -> Path:
        key = hashlib.sha1(f"{voice}:{text}".encode("utf-8")).hexdigest()[:16]
        out_path = TTS_CACHE_DIR / f"tts_{key}.mp3"
        if out_path.exists() and out_path.stat().st_size > 256:
            return out_path

        import edge_tts  # type: ignore

        communicate = edge_tts.Communicate(text=text, voice=voice)
        await communicate.save(str(out_path))
        self._prune_cache(max_files=30)
        return out_path

    async def _play_file(self, path: Path, volume: int) -> tuple[bool, str]:
        env = _audio_env()

        # Adjust PulseAudio / PipeWire sink volume if pactl is available
        if shutil.which("pactl"):
            try:
                p_vol = await asyncio.create_subprocess_exec(
                    "pactl", "set-sink-mute", "@DEFAULT_SINK@", "0",
                    env=env,
                    stdout=asyncio.subprocess.DEVNULL,
                    stderr=asyncio.subprocess.DEVNULL,
                )
                await p_vol.wait()
                p_vol2 = await asyncio.create_subprocess_exec(
                    "pactl", "set-sink-volume", "@DEFAULT_SINK@", f"{volume}%",
                    env=env,
                    stdout=asyncio.subprocess.DEVNULL,
                    stderr=asyncio.subprocess.DEVNULL,
                )
                await p_vol2.wait()
            except Exception:
                pass

        # Prefer mpg123 / ffplay for MP3; paplay on Debian 13+ also decodes MP3 via libsndfile
        candidates = []
        if shutil.which("mpg123"):
            candidates.append(["mpg123", "-q", str(path)])
        if shutil.which("paplay"):
            candidates.append(["paplay", str(path)])
        if shutil.which("ffplay"):
            candidates.append(["ffplay", "-nodisp", "-autoexit", "-loglevel", "quiet", str(path)])

        if not candidates:
            return False, "no_audio_player_found"

        last_err = "playback_failed"
        for cmd in candidates:
            try:
                proc = await asyncio.create_subprocess_exec(
                    *cmd,
                    env=env,
                    stdout=asyncio.subprocess.PIPE,
                    stderr=asyncio.subprocess.PIPE,
                )
                _, stderr = await asyncio.wait_for(proc.communicate(), timeout=30.0)
                if proc.returncode == 0:
                    return True, ""
                last_err = stderr.decode("utf-8", errors="ignore").strip() or f"exit_{proc.returncode}"
            except Exception as exc:
                last_err = str(exc)
        return False, last_err

    @staticmethod
    def _prune_cache(max_files: int = 30) -> None:
        try:
            files = sorted(
                TTS_CACHE_DIR.glob("tts_*.mp3"),
                key=lambda p: p.stat().st_mtime,
                reverse=True,
            )
            for stale in files[max_files:]:
                stale.unlink(missing_ok=True)
        except Exception:
            pass

    def status(self) -> dict:
        return {
            "available": self.available(),
            "last_spoken": self._last_spoken,
            "last_error": self._last_error,
        }


tts_announcer = TtsAnnouncer()
