"""SQLite response cache for VulnBase MCP tool calls.

24h TTL, keyed by tool name + params. Every operation is wrapped so that a
missing, deleted, or corrupted cache file degrades to "no cache" instead of
crashing a tool call — the MCP server should keep working even if someone
`rm`s the cache file mid-session.
"""

import json
import os
import sqlite3
import time
from pathlib import Path
from typing import Any, Optional

CACHE_PATH = Path(os.environ.get("VULNBASE_MCP_CACHE", Path(__file__).parent / "cache.sqlite3"))
TTL_SECONDS = 24 * 60 * 60


def _connect() -> sqlite3.Connection:
    conn = sqlite3.connect(CACHE_PATH)
    conn.execute(
        "CREATE TABLE IF NOT EXISTS cache ("
        "key TEXT PRIMARY KEY, value TEXT NOT NULL, created_at REAL NOT NULL)"
    )
    return conn


def get(key: str) -> Optional[Any]:
    try:
        conn = _connect()
        try:
            row = conn.execute(
                "SELECT value, created_at FROM cache WHERE key = ?", (key,)
            ).fetchone()
        finally:
            conn.close()
    except sqlite3.Error:
        return None

    if not row:
        return None

    value, created_at = row
    if time.time() - created_at > TTL_SECONDS:
        return None

    try:
        return json.loads(value)
    except json.JSONDecodeError:
        return None


def set(key: str, value: Any) -> None:
    try:
        conn = _connect()
        try:
            conn.execute(
                "INSERT INTO cache (key, value, created_at) VALUES (?, ?, ?) "
                "ON CONFLICT(key) DO UPDATE SET value = excluded.value, created_at = excluded.created_at",
                (key, json.dumps(value), time.time()),
            )
            conn.commit()
        finally:
            conn.close()
    except sqlite3.Error:
        # Cache write failures are non-fatal — the tool call already has its result.
        pass
