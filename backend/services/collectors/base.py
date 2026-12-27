from abc import ABC, abstractmethod
from typing import Any, Dict

import httpx

from services.utils import safe_float

__all__ = ["DataCollector", "safe_float"]


class DataCollector(ABC):
    """Adapter interface for every telemetry/service data source."""

    name: str = ""

    @abstractmethod
    async def collect(self, client: httpx.AsyncClient, settings: Dict[str, Any]) -> Dict[str, Any]:
        """Fetch and normalize current status into a JSON-serializable dict."""
        raise NotImplementedError
