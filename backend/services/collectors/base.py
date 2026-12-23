from abc import ABC, abstractmethod
from typing import Any, Dict, Optional

import httpx


def safe_float(val: Any, default: Optional[float] = None) -> Optional[float]:
    try:
        if val is None or val in ("unknown", "unavailable", ""):
            return default
        return float(val)
    except Exception:
        return default


class DataCollector(ABC):
    """Adapter interface for every telemetry/service data source."""

    name: str = ""

    @abstractmethod
    async def collect(self, client: httpx.AsyncClient, settings: Dict[str, Any]) -> Dict[str, Any]:
        """Fetch and normalize current status into a JSON-serializable dict."""
        raise NotImplementedError
