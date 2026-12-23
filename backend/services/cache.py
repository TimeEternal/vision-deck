import time
from typing import Generic, Optional, TypeVar

T = TypeVar("T")


class TTLCache(Generic[T]):
    """Lightweight in-memory time-to-live cache for expensive upstream queries."""

    def __init__(self, ttl_seconds: float) -> None:
        self._ttl = ttl_seconds
        self._value: Optional[T] = None
        self._updated_at: float = 0.0

    def get(self) -> Optional[T]:
        if self._value is not None and (time.time() - self._updated_at) < self._ttl:
            return self._value
        return None

    def get_stale(self) -> Optional[T]:
        return self._value

    def set(self, value: T) -> T:
        self._value = value
        self._updated_at = time.time()
        return value
