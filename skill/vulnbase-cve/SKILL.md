---
name: vulnbase-cve
description: Use during penetration testing, VAPT, or bug-bounty work to correlate a target's fingerprinted tech stack against known CVEs, prioritize findings by real-world exploitation signal (KEV/EPSS/PoC), and pull related bug-bounty writeups by vulnerability class. Query this whenever the user has identified specific software/versions on a target, is triaging a vulnerability scan, or is writing up a finding that needs CVSS/CWE/OWASP framing. Requires the VulnBase MCP server (search_cves, get_cve_detail, search_writeups, check_stack) to be connected — this skill is methodology only, it holds no CVE data itself.
---

# VulnBase CVE Correlation

VulnBase is a personal vulnerability intelligence platform: a global CVE feed
(synced from Shodan CVEDB + NVD), a bug-bounty writeup knowledge base, and a
personal tech-stack watchlist. This skill is the *methodology* for using it
during security work — it does not contain any CVE data itself. All data
comes live from the four MCP tools (`search_cves`, `get_cve_detail`,
`search_writeups`, `check_stack`); always call them rather than relying on
training-data knowledge of a CVE, since VulnBase's data is current and yours
may not be.

## When to use this

- The user has fingerprinted software + version(s) on a target (from recon, a
  scanner, banner grabbing, `Server`/`X-Powered-By` headers, package
  manifests, etc.) and wants to know what's exploitable.
- The user is triaging results from an automated vulnerability scan and needs
  to separate signal from noise.
- The user is registered technologies in their own VulnBase Watchlist and
  wants their current personal exposure (`check_stack`).
- The user is writing up a finding and needs accurate CVSS/CWE/EPSS/KEV data
  and prior-art writeups for framing.

## Step 1 — Correlate stack to CVEs

For each fingerprinted product + version, call `search_cves` with `product`
set to the product name. Don't guess CVE IDs from memory — query live.

If the user has this product registered in their own VulnBase Watchlist,
prefer `check_stack` instead (or in addition) — it's pre-filtered to their
tracked assets and tells you exactly which watchlist entry matched.

Narrow further with `severity` and `has_poc`/`kev` as needed. A broad,
unfiltered product query is a fine first pass; don't over-filter before
you've seen what's actually there.

## Step 2 — Prioritize by real-world exploitation signal, not just CVSS

CVSS alone is a poor prioritization signal — plenty of 9.0+ CVEs are never
exploited, while some 6.x CVEs are actively weaponized. Use this priority
order when triaging a result set:

1. **KEV = true** — actively exploited in the wild (CISA's Known Exploited
   Vulnerabilities catalog). Treat as critical regardless of CVSS.
2. **EPSS high (≥0.5) + has_poc = true** — high predicted exploitation
   probability with a public PoC available. High priority.
3. **CVSS ≥ 9.0 + has_poc = true** — critical severity with a working PoC to
   validate against. High priority.
4. **has_poc = true, or CVSS ≥ 9.0 alone** — worth investigating, medium
   priority.
5. Everything else — low priority; mention if relevant but don't lead with it.

(This mirrors VulnBase's own computed `priority` field on each CVE record —
prefer that field when present rather than re-deriving it.)

When a result set is large, lead with KEV and high-EPSS+PoC findings first.
Don't dump the full list unsorted — the point of this correlation is to cut
through noise, not add to it.

## Step 3 — Pull related writeups for exploitation approach

Once you've identified a CVE or vulnerability class worth pursuing, call
`search_writeups` with `vuln_class` matching the relevant category (`ssrf`,
`idor`, `xss`, `race-condition`, `auth-bypass`, `ssti`, `deserialization`,
`oauth`) — or a free-text `q` if the vuln class doesn't map cleanly to one of
those. Writeups give real exploitation narratives and are more actionable for
approach/methodology than a bare CVE description.

Use `get_cve_detail` on specific CVE IDs to pull PoC/exploit references
directly (source-classified: github, gist, exploit-db, packetstorm) when you
need a working exploit rather than a narrative.

## Step 4 — Format findings

When writing up a finding for the user, include:

- **CVE ID** and **CVSS 3.1 vector + score** (from `get_cve_detail` —
  `cvssVector`; don't fabricate a vector if the field is null, just report
  the score).
- **CWE classification** (from `cwe` on the CVE detail — may require the
  first `get_cve_detail` call to trigger lazy NVD enrichment; if still empty
  after that, note CWE is unavailable rather than guessing).
- **EPSS score** and **KEV status** — this is VulnBase's differentiator over
  a bare CVE lookup, always include it.
- **Affected products/CPEs** actually matched.
- **OWASP category**, when the CWE maps cleanly to one (e.g. CWE-79 → OWASP
  A03:2021-Injection / XSS; CWE-918 → OWASP A10:2021-SSRF). If it doesn't map
  cleanly, say so rather than forcing a mapping.
- Any related writeup(s) pulled in Step 3, cited by title/source.

## Notes

- All four tools are read-only queries against the user's own VulnBase
  instance — safe to call freely while investigating, no side effects.
- Responses are cached for 24h on the MCP server side; if you need to check
  whether a *just-added* watchlist technology has fresh matches, say so to
  the user rather than assuming a stale cache — the underlying VulnBase app
  refreshes matches on its own sync schedule (default every 4h) plus
  immediately when a technology is first added to the Watchlist.
- If a tool call fails (VulnBase app not running, MCP server misconfigured),
  tell the user directly rather than falling back to un-sourced knowledge of
  the CVE — this skill's entire value is *current, sourced* data.
