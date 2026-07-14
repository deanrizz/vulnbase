"""VulnBase MCP server.

Wraps the VulnBase REST API (a Next.js app — see ../app/api) as MCP tools so
Claude Code can query CVE data, writeups, and personal stack exposure during
VAPT/bug-bounty work. All data is fetched live from the running VulnBase app;
this server holds no CVE data of its own beyond a 24h response cache.

Run: python server.py  (stdio transport)
"""

import hashlib
import json
from typing import Optional

from mcp.server.fastmcp import FastMCP

import cache
import client

mcp = FastMCP("vulnbase")


def _cache_key(tool_name: str, params: dict) -> str:
    digest = hashlib.sha256(json.dumps(params, sort_keys=True).encode()).hexdigest()
    return f"{tool_name}:{digest}"


def _cached_call(tool_name: str, params: dict, fetch):
    key = _cache_key(tool_name, params)
    cached = cache.get(key)
    if cached is not None:
        return cached
    result = fetch()
    cache.set(key, result)
    return result


@mcp.tool()
def search_cves(
    product: Optional[str] = None,
    has_poc: Optional[bool] = None,
    kev: Optional[bool] = None,
    severity: Optional[str] = None,
    q: Optional[str] = None,
    limit: int = 20,
) -> dict:
    """Search the global CVE feed.

    Args:
        product: Filter by affected product/vendor name (substring match against affected products and CPEs).
        has_poc: If true, only CVEs with a known public PoC/exploit reference.
        kev: If true, only CVEs in CISA's Known Exploited Vulnerabilities catalog (actively exploited).
        severity: Comma-separated severity buckets to include: critical, high, medium, low, info.
        q: Free-text search across CVE ID, summary, and affected products/CPEs.
        limit: Max results to return (default 20, max 200).

    Use this to correlate a fingerprinted tech stack against known vulnerabilities,
    or to find high-priority CVEs (kev=true, or has_poc=true with high severity) to
    prioritize during an assessment.
    """
    params = {
        "product": product,
        "has_poc": "true" if has_poc else None,
        "kev": "true" if kev else None,
        "severity": severity,
        "q": q,
        "limit": limit,
    }
    return _cached_call("search_cves", params, lambda: client.get_cves(**params))


@mcp.tool()
def get_cve_detail(cve_id: str) -> dict:
    """Get full detail for a single CVE by ID (e.g. "CVE-2024-1132").

    Returns description, CVSS score/vector, EPSS score, KEV status, CWE
    classification, affected CPEs, and PoC/exploit references — everything
    needed to write up a finding with CVSS 3.1 / CWE / OWASP context.
    """
    params = {"cve_id": cve_id}
    return _cached_call("get_cve_detail", params, lambda: client.get_cve_detail(cve_id))


@mcp.tool()
def search_writeups(vuln_class: Optional[str] = None, q: Optional[str] = None, limit: int = 20) -> dict:
    """Search the bug bounty writeup knowledge base.

    Args:
        vuln_class: Filter by vulnerability class — one of: ssrf, idor, xss,
            race-condition, auth-bypass, ssti, deserialization, oauth.
        q: Free-text search across writeup title and tags.
        limit: Max results to return (default 20, max 200).

    Use this to pull prior-art writeups for a vuln class you've identified,
    to inform exploitation approach or report structure.
    """
    params = {"vuln_class": vuln_class, "q": q, "limit": limit}
    return _cached_call("search_writeups", params, lambda: client.get_writeups(**params))


@mcp.tool()
def check_stack(q: Optional[str] = None, severity: Optional[str] = None, limit: int = 20) -> dict:
    """Check CVEs matching the user's registered tech stack (VulnBase Watchlist).

    This is the user's personal exposure view — only CVEs matching a
    technology they've explicitly registered, each annotated with which
    watchlist asset (product + version) triggered the match.

    Args:
        q: Free-text search across CVE ID, summary, and affected products/CPEs.
        severity: Comma-separated severity buckets to include: critical, high, medium, low, info.
        limit: Max results to return (default 20, max 200).
    """
    params = {"q": q, "severity": severity, "limit": limit}
    return _cached_call("check_stack", params, lambda: client.get_stack_matches(**params))


if __name__ == "__main__":
    mcp.run(transport="stdio")
