"""Thin HTTP client for the VulnBase REST API (see app/api/* in the Next.js app)."""

import os
from typing import Any, Optional

import httpx

BASE_URL = os.environ.get("VULNBASE_API_URL", "http://localhost:3000").rstrip("/")
# Every route (including /api/*) sits behind middleware.ts's auth gate.
# Generate one from Settings -> Users -> "API token" for the account this
# MCP server should act as.
API_TOKEN = os.environ.get("VULNBASE_API_TOKEN")


def _get(path: str, params: dict[str, Any]) -> dict[str, Any]:
    clean_params = {k: v for k, v in params.items() if v is not None}
    headers = {"Authorization": f"Bearer {API_TOKEN}"} if API_TOKEN else {}
    resp = httpx.get(f"{BASE_URL}{path}", params=clean_params, headers=headers, timeout=20.0)
    resp.raise_for_status()
    return resp.json()


def get_cves(**params: Any) -> dict[str, Any]:
    return _get("/api/cve", params)


def get_cve_detail(cve_id: str) -> dict[str, Any]:
    return _get(f"/api/cve/{cve_id}", {})


def get_writeups(**params: Any) -> dict[str, Any]:
    return _get("/api/writeups", params)


def get_stack_matches(**params: Any) -> dict[str, Any]:
    return _get("/api/stack/matches", params)
