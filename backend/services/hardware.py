"""Host hardware adapters for Linux kiosk hosts (display, backlight, V4L2 camera).

Centralizes all OS-specific hardware subprocesses and ioctl calls behind clean
adapter interfaces so business services remain decoupled and testable.
"""

import ctypes
import logging
import mmap
import os
import select
import shutil
from abc import ABC, abstractmethod
from pathlib import Path
from typing import List, Optional

from services.utils import clamp_int, run_subprocess

try:
    import fcntl
except ImportError:  # pragma: no cover - Windows hosts do not provide fcntl
    fcntl = None  # type: ignore[assignment]

logger = logging.getLogger("visiondeck.hardware")

VIDEO_DEVICE = "/dev/video0"

# Linux x86_64 V4L2 ioctl constants
V4L2_BUF_TYPE_VIDEO_CAPTURE = 1
V4L2_MEMORY_MMAP = 1
V4L2_PIX_FMT_YUYV = 0x56595559  # 'YUYV'
VIDIOC_S_FMT = 0xC0D05605
VIDIOC_REQBUFS = 0xC0145608
VIDIOC_QUERYBUF = 0xC0585609
VIDIOC_QBUF = 0xC058560F
VIDIOC_DQBUF = 0xC0585611
VIDIOC_STREAMON = 0x40045612
VIDIOC_STREAMOFF = 0x40045613


class _V4l2PixFormat(ctypes.Structure):
    _fields_ = [
        ("width", ctypes.c_uint32),
        ("height", ctypes.c_uint32),
        ("pixelformat", ctypes.c_uint32),
        ("field", ctypes.c_uint32),
        ("bytesperline", ctypes.c_uint32),
        ("sizeimage", ctypes.c_uint32),
        ("colorspace", ctypes.c_uint32),
        ("priv", ctypes.c_uint32),
        ("flags", ctypes.c_uint32),
        ("ycbcr_enc", ctypes.c_uint32),
        ("quantization", ctypes.c_uint32),
        ("xfer_func", ctypes.c_uint32),
    ]


class _V4l2Format(ctypes.Structure):
    _fields_ = [
        ("type", ctypes.c_uint32),
        ("_pad", ctypes.c_uint32),
        ("pix", _V4l2PixFormat),
        ("_reserved", ctypes.c_ubyte * (200 - ctypes.sizeof(_V4l2PixFormat))),
    ]


class _V4l2RequestBuffers(ctypes.Structure):
    _fields_ = [
        ("count", ctypes.c_uint32),
        ("type", ctypes.c_uint32),
        ("memory", ctypes.c_uint32),
        ("capabilities", ctypes.c_uint32),
        ("flags", ctypes.c_uint8),
        ("reserved", ctypes.c_uint8 * 3),
    ]


class _Timeval(ctypes.Structure):
    _fields_ = [("tv_sec", ctypes.c_long), ("tv_usec", ctypes.c_long)]


class _V4l2Timecode(ctypes.Structure):
    _fields_ = [
        ("type", ctypes.c_uint32),
        ("flags", ctypes.c_uint32),
        ("frames", ctypes.c_uint8),
        ("seconds", ctypes.c_uint8),
        ("minutes", ctypes.c_uint8),
        ("hours", ctypes.c_uint8),
        ("userbits", ctypes.c_uint8 * 4),
    ]


class _V4l2Buffer(ctypes.Structure):
    _fields_ = [
        ("index", ctypes.c_uint32),
        ("type", ctypes.c_uint32),
        ("bytesused", ctypes.c_uint32),
        ("flags", ctypes.c_uint32),
        ("field", ctypes.c_uint32),
        ("_pad1", ctypes.c_uint32),
        ("timestamp", _Timeval),
        ("timecode", _V4l2Timecode),
        ("sequence", ctypes.c_uint32),
        ("memory", ctypes.c_uint32),
        ("m_offset", ctypes.c_uint64),
        ("length", ctypes.c_uint32),
        ("reserved2", ctypes.c_uint32),
        ("request_fd", ctypes.c_int32),
        ("_pad2", ctypes.c_uint32),
    ]


class LumaFrameSampler(ABC):
    """Strategy interface for capturing subsampled luma vectors from a camera."""

    @abstractmethod
    def open(self) -> None: ...

    @abstractmethod
    def grab_luma_grid(self) -> Optional[bytes]: ...

    @abstractmethod
    def close(self) -> None: ...


class V4l2YuyvSampler(LumaFrameSampler):
    """Zero-dependency V4L2 YUYV luma sampler for Linux webcams."""

    def __init__(self, device: str = VIDEO_DEVICE, width: int = 160, height: int = 120) -> None:
        self.device = device
        self.width = width
        self.height = height
        self._fd: Optional[int] = None
        self._mm: Optional[mmap.mmap] = None
        self._buf_len: int = 0

    def open(self) -> None:
        if fcntl is None or os.name == "nt":
            raise RuntimeError("V4L2 camera capture is only supported on Linux hosts")

        fd = os.open(self.device, os.O_RDWR | os.O_NONBLOCK)
        try:
            fmt = _V4l2Format()
            fmt.type = V4L2_BUF_TYPE_VIDEO_CAPTURE
            fmt.pix.width = self.width
            fmt.pix.height = self.height
            fmt.pix.pixelformat = V4L2_PIX_FMT_YUYV
            fmt.pix.field = 0
            fcntl.ioctl(fd, VIDIOC_S_FMT, fmt)
            self.width = fmt.pix.width
            self.height = fmt.pix.height

            req = _V4l2RequestBuffers()
            req.count = 1
            req.type = V4L2_BUF_TYPE_VIDEO_CAPTURE
            req.memory = V4L2_MEMORY_MMAP
            fcntl.ioctl(fd, VIDIOC_REQBUFS, req)

            buf = _V4l2Buffer()
            buf.type = V4L2_BUF_TYPE_VIDEO_CAPTURE
            buf.memory = V4L2_MEMORY_MMAP
            buf.index = 0
            fcntl.ioctl(fd, VIDIOC_QUERYBUF, buf)
            if buf.length <= 0:
                raise RuntimeError("V4L2 driver returned an empty capture buffer")

            self._buf_len = buf.length
            self._mm = mmap.mmap(
                fd,
                buf.length,
                mmap.PROT_READ | mmap.PROT_WRITE,
                mmap.MAP_SHARED,
                offset=buf.m_offset,
            )

            fcntl.ioctl(fd, VIDIOC_QBUF, buf)
            buf_type = ctypes.c_int(V4L2_BUF_TYPE_VIDEO_CAPTURE)
            fcntl.ioctl(fd, VIDIOC_STREAMON, buf_type)
            self._fd = fd
        except Exception:
            self.close()
            try:
                os.close(fd)
            except OSError:
                pass
            raise

    def grab_luma_grid(self) -> Optional[bytes]:
        if fcntl is None or self._fd is None or self._mm is None:
            return None
        rlist, _, _ = select.select([self._fd], [], [], 1.5)
        if not rlist:
            return None

        buf = _V4l2Buffer()
        buf.type = V4L2_BUF_TYPE_VIDEO_CAPTURE
        buf.memory = V4L2_MEMORY_MMAP
        buf.index = 0
        fcntl.ioctl(self._fd, VIDIOC_DQBUF, buf)

        # YUYV stores luma Y at every even byte; sample every 48th byte
        raw = self._mm[: min(buf.bytesused or self._buf_len, self._buf_len)]
        grid = raw[0::48]

        fcntl.ioctl(self._fd, VIDIOC_QBUF, buf)
        return grid

    def close(self) -> None:
        if self._fd is not None and fcntl is not None:
            try:
                buf_type = ctypes.c_int(V4L2_BUF_TYPE_VIDEO_CAPTURE)
                fcntl.ioctl(self._fd, VIDIOC_STREAMOFF, buf_type)
            except OSError as exc:
                logger.debug("V4L2 STREAMOFF failed during close: %s", exc)
        if self._mm is not None:
            try:
                self._mm.close()
            except Exception as exc:
                logger.debug("V4L2 mmap close failed: %s", exc)
            self._mm = None
        if self._fd is not None:
            try:
                os.close(self._fd)
            except OSError as exc:
                logger.debug("V4L2 fd close failed: %s", exc)
            self._fd = None


class DisplayController:
    """Adapter encapsulating Linux backlight, battery telemetry, and X11 DPMS control."""

    @staticmethod
    def _x11_env() -> dict:
        return dict(os.environ, DISPLAY=":0", XAUTHORITY=os.path.expanduser("~/.Xauthority"))

    @staticmethod
    def _read_first(paths: List[str]) -> Optional[str]:
        for p in paths:
            if os.path.exists(p):
                try:
                    return Path(p).read_text(encoding="utf-8").strip()
                except Exception:
                    pass
        return None

    def read_battery_and_backlight(self) -> dict:
        bat_cap = self._read_first(
            ["/sys/class/power_supply/BAT0/capacity", "/sys/class/power_supply/BAT1/capacity"]
        )
        bat_stat = self._read_first(
            ["/sys/class/power_supply/BAT0/status", "/sys/class/power_supply/BAT1/status"]
        )
        brightness_pct = None
        if os.path.isdir("/sys/class/backlight"):
            entries = sorted(os.listdir("/sys/class/backlight"))
            if entries:
                bl_dir = os.path.join("/sys/class/backlight", entries[0])
                try:
                    cur = float(self._read_first([os.path.join(bl_dir, "brightness")]) or "")
                    mx = float(self._read_first([os.path.join(bl_dir, "max_brightness")]) or "")
                    if mx > 0:
                        brightness_pct = round((cur / mx) * 100)
                except ValueError:
                    pass
        return {
            "linux_host": os.name != "nt",
            "battery_pct": int(bat_cap) if bat_cap and bat_cap.isdigit() else None,
            "battery_status": bat_stat,
            "brightness_pct": brightness_pct,
        }

    async def set_brightness(self, percent: int) -> bool:
        pct = clamp_int(percent, 5, 100, 80)
        if os.name == "nt" or not shutil.which("brightnessctl"):
            return False
        try:
            rc, _, _ = await run_subprocess(["brightnessctl", "set", f"{pct}%"], timeout=5.0)
            return rc == 0
        except OSError as exc:
            logger.warning("Failed to set brightness to %d%%: %s", pct, exc)
            return False

    async def is_dpms_off(self) -> bool:
        if os.name == "nt":
            return False
        try:
            rc, out, _ = await run_subprocess(
                ["xset", "q"], env=self._x11_env(), timeout=2.0, capture_stdout=True
            )
            if rc != 0:
                return False
            txt = out.decode("utf-8", errors="ignore")
            return any(k in txt for k in ("Monitor is Off", "Monitor is in Standby", "Monitor is in Suspend"))
        except OSError as exc:
            logger.debug("xset q failed: %s", exc)
            return False

    async def set_power(self, mode: str, *, prefer_script: bool = False) -> bool:
        if os.name == "nt":
            return False
        script = "/opt/vision-dashboard/scripts/screen-control.sh"
        try:
            if prefer_script and os.path.exists(script):
                rc, _, _ = await run_subprocess(["bash", script, mode], timeout=8.0)
            else:
                cmd = (
                    "xset +dpms && xset dpms force off"
                    if mode in ("off", "night")
                    else "xset +dpms && xset dpms force on && xset -dpms && xset s reset"
                )
                rc, _, _ = await run_subprocess(["bash", "-c", cmd], env=self._x11_env(), timeout=5.0)
            return rc == 0
        except OSError as exc:
            logger.warning("Failed to set display power mode=%s: %s", mode, exc)
            return False


display_controller = DisplayController()
