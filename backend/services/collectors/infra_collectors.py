import asyncio
import contextlib
import logging
import os
import re
import sqlite3
from typing import Any, Dict, List, Tuple

import httpx

from services.collectors.base import DataCollector, safe_float

logger = logging.getLogger("visiondeck.collectors.infra")

_MONITOR_NAME_RE = re.compile(r'monitor_name="([^"]+)"')


class PveCollector(DataCollector):
    name = "pve"

    async def collect(self, client: httpx.AsyncClient, settings: Dict[str, Any]) -> Dict[str, Any]:
        url = settings.get("pve_url", "").rstrip("/")
        tid = settings.get("pve_token_id", "").strip()
        tsec = settings.get("pve_token_secret", "").strip()
        want_node = settings.get("pve_node", "").strip()
        if not (url and tid and tsec):
            return {"connected": False}
        try:
            async with httpx.AsyncClient(verify=False, timeout=4.0) as pve_client:
                r = await pve_client.get(
                    f"{url}/api2/json/nodes",
                    headers={"Authorization": f"PVEAPIToken={tid}={tsec}"},
                )
                if r.status_code == 200:
                    nodes = r.json().get("data") or []
                    if isinstance(nodes, list) and nodes:
                        node = next((n for n in nodes if isinstance(n, dict) and n.get("node") == want_node), nodes[0])
                        return {
                            "connected": True,
                            "node": node.get("node"),
                            "cpu_pct": round((safe_float(node.get("cpu"), 0.0) or 0.0) * 100, 1),
                            "ram_used_gb": round((safe_float(node.get("mem"), 0.0) or 0.0) / (1024**3), 1),
                            "ram_total_gb": round((safe_float(node.get("maxmem"), 0.0) or 0.0) / (1024**3), 1),
                            "uptime": int(safe_float(node.get("uptime"), 0.0) or 0),
                        }
        except Exception as exc:
            logger.debug("PVE poll failed: %s", exc)
        return {"connected": False}


class NetdataCollector(DataCollector):
    name = "netdata"

    async def collect(self, client: httpx.AsyncClient, settings: Dict[str, Any]) -> Dict[str, Any]:
        url = settings.get("netdata_url", "").rstrip("/")
        if not url:
            return {"connected": False}
        try:
            cpu_r, ram_r, net_r = await asyncio.gather(
                client.get(f"{url}/api/v1/data?chart=system.cpu&after=-60&points=20&format=json", timeout=3.0),
                client.get(f"{url}/api/v1/data?chart=system.ram&after=-10&points=2&format=json", timeout=3.0),
                client.get(f"{url}/api/v1/data?chart=system.net&after=-60&points=24&format=json", timeout=3.0),
                return_exceptions=True,
            )

            any_ok = False
            cpu_pct = None
            if isinstance(cpu_r, httpx.Response) and cpu_r.status_code == 200:
                any_ok = True
                rows = cpu_r.json().get("data") or []
                if isinstance(rows, list) and rows and isinstance(rows[0], list) and len(rows[0]) > 1:
                    cpu_pct = round(sum(v for v in rows[0][1:] if isinstance(v, (int, float))), 1)

            ram_used_gb = ram_total_gb = None
            if isinstance(ram_r, httpx.Response) and ram_r.status_code == 200:
                any_ok = True
                j = ram_r.json()
                rows = j.get("data") or []
                if isinstance(rows, list) and rows and isinstance(rows[0], list):
                    row = dict(zip(j.get("labels", []), rows[0]))
                    used = safe_float(row.get("used"), 0.0) or 0.0
                    total = (
                        used
                        + (safe_float(row.get("free"), 0.0) or 0.0)
                        + (safe_float(row.get("cached"), 0.0) or 0.0)
                        + (safe_float(row.get("buffers"), 0.0) or 0.0)
                    )
                    if total > 0:
                        ram_used_gb = round(used / 1024, 1)
                        ram_total_gb = round(total / 1024, 1)

            net_history: List[Dict[str, float]] = []
            down_mb = up_mb = 0.0
            if isinstance(net_r, httpx.Response) and net_r.status_code == 200:
                any_ok = True
                rows = list(reversed(net_r.json().get("data") or []))
                for row in rows:
                    if not isinstance(row, list) or len(row) < 2:
                        continue
                    rx_mb = abs(safe_float(row[1], 0.0) or 0.0) / 8000.0
                    tx_mb = abs(safe_float(row[2], 0.0) or 0.0) / 8000.0 if len(row) > 2 else 0.0
                    net_history.append({"rx": round(rx_mb, 2), "tx": round(tx_mb, 2)})
                if net_history:
                    down_mb, up_mb = net_history[-1]["rx"], net_history[-1]["tx"]

            if not any_ok:
                return {"connected": False}

            return {
                "connected": True,
                "cpu_pct": cpu_pct,
                "ram_used_gb": ram_used_gb,
                "ram_total_gb": ram_total_gb,
                "down_mb": round(down_mb, 2),
                "up_mb": round(up_mb, 2),
                "net_history": net_history,
            }
        except Exception as exc:
            logger.debug("Netdata poll failed: %s", exc)
            return {"connected": False}


class KumaCollector(DataCollector):
    name = "kuma"

    @staticmethod
    def _parse_prometheus_metrics(text: str) -> Dict[str, Any]:
        total = up = 0
        down: List[str] = []
        for raw_line in text.splitlines():
            line = raw_line.strip()
            if not line.startswith("monitor_status{") or 'monitor_type="group"' in line:
                continue
            parts = line.rsplit(" ", 1)
            if len(parts) != 2:
                continue
            val = parts[1]
            total += 1
            if val in ("1", "1.0"):
                up += 1
            elif val in ("0", "0.0"):
                m = _MONITOR_NAME_RE.search(line)
                if m:
                    down.append(m.group(1))
        return {"connected": True, "up": up, "total": total, "down": down[:5]}

    @staticmethod
    def _read_sqlite(db_path: str) -> Tuple[int, int, List[str]]:
        with contextlib.closing(sqlite3.connect(f"file:{db_path}?mode=ro", uri=True, timeout=1.5)) as conn:
            rows = conn.execute(
                """
                SELECT m.name,
                       (SELECT h.status FROM heartbeat h WHERE h.monitor_id = m.id ORDER BY h.id DESC LIMIT 1)
                FROM monitor m WHERE m.active = 1 AND m.type != 'group'
                """
            ).fetchall()
        up = sum(1 for _, st in rows if st == 1)
        down = [name for name, st in rows if st == 0]
        return up, len(rows), down[:5]

    async def collect(self, client: httpx.AsyncClient, settings: Dict[str, Any]) -> Dict[str, Any]:
        url = settings.get("kuma_url", "").rstrip("/")
        k_user = settings.get("kuma_user", "").strip()
        k_pass = settings.get("kuma_pass", "").strip()

        # 1. Native Prometheus /metrics endpoint (ignores monitor_type="group")
        if url and k_user and k_pass:
            try:
                r = await client.get(f"{url}/metrics", auth=(k_user, k_pass), timeout=4.0)
                if r.status_code == 200:
                    return self._parse_prometheus_metrics(r.text)
            except Exception as exc:
                logger.debug("Kuma /metrics poll failed: %s", exc)

        # 2. Local read-only SQLite mount fallback (offloaded from event loop)
        db_path = settings.get("kuma_db_path", "/kuma/kuma.db")
        if db_path and os.path.exists(db_path):
            try:
                up, total, down = await asyncio.to_thread(self._read_sqlite, db_path)
                return {"connected": True, "up": up, "total": total, "down": down}
            except Exception as exc:
                logger.debug("Kuma SQLite fallback failed: %s", exc)

        # 3. Public status page fallback
        slug = settings.get("kuma_slug", "").strip()
        if slug and url:
            try:
                r = await client.get(f"{url}/api/status-page/heartbeat/{slug}", timeout=3.0)
                if r.status_code == 200:
                    hb = r.json().get("heartbeatList") or {}
                    if isinstance(hb, dict):
                        up = sum(1 for beats in hb.values() if isinstance(beats, list) and beats and beats[-1].get("status") == 1)
                        return {"connected": True, "up": up, "total": len(hb), "down": []}
            except Exception as exc:
                logger.debug("Kuma status-page fallback failed: %s", exc)

        return {"connected": False}


class DockerCollector(DataCollector):
    name = "docker"

    async def collect(self, client: httpx.AsyncClient, settings: Dict[str, Any]) -> Dict[str, Any]:
        sock = "/var/run/docker.sock"
        if not os.path.exists(sock):
            return {"connected": False}
        try:
            transport = httpx.AsyncHTTPTransport(uds=sock)
            async with httpx.AsyncClient(transport=transport, timeout=2.5) as dclient:
                r = await dclient.get("http://docker/containers/json?all=1")
                if r.status_code == 200:
                    items = r.json()
                    if isinstance(items, list):
                        running = sum(1 for c in items if isinstance(c, dict) and c.get("State") == "running")
                        return {"connected": True, "running": running, "total": len(items)}
        except Exception as exc:
            logger.debug("Docker socket poll failed: %s", exc)
        return {"connected": False}
