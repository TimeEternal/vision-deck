import time
from typing import Generic, Hashable, Optional, TypeVar

T = TypeVar("T")


class TTLCache(Generic[T]):
    """Lightweight in-memory time-to-live cache for expensive upstream queries.

    Uses ``time.monotonic()`` so NTP or clock adjustments never skew expiration,
    and optionally invalidates when a caller-supplied config ``key`` changes.
    """

    def __init__(self, ttl_seconds: float) -> None:
        self._ttl = ttl_seconds
        self._value: Optional[T] = None
        self._updated_at: float = 0.0
        self._key: Optional[Hashable] = None

    def get(self, key: Optional[Hashable] = None) -> Optional[T]:
        if self._value is None:
            return None
        if key is not None and self._key != key:
            return None
        if (time.monotonic() - self._updated_at) < self._ttl:
            return self._value
        return None

    def get_stale(self, key: Optional[Hashable] = None) -> Optional[T]:
        if key is not None and self._key != key:
            return None
        return self._value

    def set(self, value: T, key: Optional[Hashable] = None) -> T:
        self._value = value
        self._updated_at = time.monotonic()
        self._key = key
        return value

    def invalidate(self) -> None:
        self._value = None
        self._updated_at = 0.0
        self._key = None
