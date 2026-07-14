# PROMPT UNTUK CLAUDE CODE — VulnBase (v2)

Copy semua teks di bawah garis ini ke Claude Code, di root folder project baru.
Kalau UI sudah digenerate dari Claude Design, paste/import komponennya dulu lalu
sebutkan "desain sudah ada, pakai itu" saat menjalankan prompt ini.

---

Build a personal vulnerability intelligence platform called **VulnBase**. It ingests ALL CVEs into a global feed, separately tracks CVEs that match my registered tech stack (with Telegram alerts), aggregates bug bounty writeups, and exposes its data as a knowledge base for Claude Code via a skill + MCP server.

## Stack
- **Frontend + API:** Next.js 15 (App Router), TypeScript, Tailwind CSS. Dark security-tool aesthetic (Burp/Metasploit — deep charcoal bg, amber #ff6b35 accent, monospace for CVE IDs/versions/CVSS vectors/CPE strings, dense data tables).
- **Database:** PostgreSQL + Drizzle ORM.
- **Background jobs:** Scheduler for periodic CVE sync + writeup scraping (node-cron; keep it simple).
- **Auth:** Single-user personal tool (Better-Auth or basic session — not multi-tenant).

## PRIMARY DATA SOURCE — Shodan CVEDB (no API key required)
Base URL: `https://cvedb.shodan.io`. Free for non-commercial use, updated daily, NO key or account needed. Verified endpoints:

- `GET /cve/{CVE_ID}` — single CVE detail.
- `GET /cves` — newest CVEs (global feed).
- `GET /cves?cpe23={cpe}` — CVEs matching a CPE 2.3 string (USE FOR WATCHLIST MATCHING).
- `GET /cves?product={name}` — CVEs by product name.
- `GET /cves?is_kev=true` — only KEV (actively exploited).
- `GET /cves?sort_by_epss=true` — sorted by EPSS descending.
- `GET /cves?start_date=YYYY-MM-DD&end_date=YYYY-MM-DD` — date range (USE FOR INCREMENTAL SYNC).
- `GET /cves?cpe23={cpe}&count=true` — count only (for stats).
- `GET /cpes?product={name}` — CPE 2.3 dictionary lookup (USE TO HELP RESOLVE WATCHLIST CPEs).

Response shape (already includes enrichment — this is why CVEDB is primary):
```json
{
  "cve_id": "CVE-2024-0204",
  "summary": "...",
  "cvss": 9.8, "cvss_version": 3,
  "cvss_v2": null, "cvss_v3": 9.8, "cvss_v4": null,
  "epss": 0.93048, "ranking_epss": 0.99791,
  "kev": false, "ransomware_campaign": null,
  "propose_action": null,
  "references": ["https://..."],
  "cpes": ["cpe:2.3:a:vendor:product:version", "..."],
  "published_time": "2024-01-23T01:15:20"
}
```
One call gives CVSS + EPSS + KEV + ransomware flag + references + CPEs. Do NOT add EPSS/KEV as separate API calls — CVEDB already has them.

## SECONDARY / FALLBACK — NVD 2.0 (optional API key)
Only used to enrich a CVE when CVEDB lacks detail (e.g. missing CWE — CVEDB doesn't return CWE, NVD does). Base: `https://services.nvd.nist.gov/rest/json/cves/2.0`. Rate limit 5 req/30s without key, 50 with key (`NVD_API_KEY` env). Use `cveId` param for single-CVE enrichment. Implement a rolling-window rate limiter with margin. Keep this OPTIONAL and lazy — don't block core flows on NVD. CWE lives under the NVD `weaknesses` array; CVSS under the `metrics` array.

## Data model / features

### 1. CVE ingestion (CVEDB)
- Client for CVEDB with the endpoints above. Be polite: modest concurrency, retry/backoff on errors.
- Parse the response into a normalized CVE record. Extract likely-PoC references from `references[]` (github.com, exploit-db.com, packetstormsecurity, gists) and flag `has_poc`.
- Compute a **priority signal** per CVE: CRITICAL if `kev` true; HIGH if (epss ≥ 0.5 AND has_poc) or (cvss ≥ 9.0 AND has_poc); MEDIUM if has_poc or cvss ≥ 9.0; else LOW.
- Optionally lazy-enrich CWE from NVD on CVE-detail view (cache it).

### 2. Two ingestion modes
- **Backfill (once):** populate the global feed. Let me configure scope via env/config — default to a sane window (e.g. `start_date` = 2 years ago) rather than all history, and make the window configurable. Use `/cves?start_date=...&end_date=...` paginated. Warn me about volume/time.
- **Incremental sync (cron, e.g. every few hours):** fetch only CVEs published/modified since the last successful sync using the date-range endpoint. Upsert into Postgres. Diff against existing rows to detect NEW CVEs.

### 3. TWO DISTINCT VIEWS (core product concept)
- **Global CVE Feed:** ALL ingested CVEs, unfiltered. Dense sortable/filterable table. Filters: severity, has-PoC, KEV-only, EPSS threshold, date range, product/vendor. Stats strip: total, new-this-week, critical count, actively-exploited count.
- **My Stack:** ONLY CVEs matching my registered technologies. Framed as a personal monitoring space: monitored-tech chips with match counts, group-by-technology toggle, "new since last check" indicators, and an Alerts strip (Telegram delivery status). Each row shows which technology matched.

### 4. Tech stack watchlist + Telegram alerts
- Watched technologies stored as (product, version) → resolved CPE 2.3 string. Provide a "+ Add technology" flow that queries `GET /cpes?product={name}` so I can pick the correct CPE (accurate matching).
- On each sync, match NEW CVEs against the watchlist via `cpe23` (query `/cves?cpe23=...` per watched tech, or match ingested CVEs' `cpes[]` against watchlist CPEs).
- New matching CVE → push Telegram alert (Bot API; `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` env). Message: CVE ID, severity, CVSS, EPSS, KEV status, matched technology, link to detail page. Store alert history.

### 5. Bug bounty writeups
- **Manual submission:** add by URL → auto-fetch title/author/favicon/excerpt via OpenGraph metadata. Store excerpt + link only (not full article — respect copyright).
- **Auto-import:** RSS ingestion from configurable Medium tag feeds (e.g. `https://medium.com/feed/tag/bug-bounty`) and security blogs.
- Tag by vuln class (SSRF, IDOR, XSS, race condition, SQLi…); attempt keyword auto-tagging. Distinguish auto-imported vs manually curated. Sanitize all scraped content (prevent stored XSS — this is a security tool).

### 6. Global search & filter
- Search across CVEs (id, summary, product/CPE) and writeups (title, tags). Shared filter components.

## Claude Code knowledge-base integration (the whole point)
- **REST/JSON API endpoints** exposing clean data:
  - `GET /api/cve?product=keycloak&has_poc=true&kev=true`
  - `GET /api/cve/:id`
  - `GET /api/writeups?vuln_class=ssrf`
  - `GET /api/stack/matches` (CVEs matching my watchlist)
- **MCP server** (Python, official `mcp` SDK v1.x stable — `from mcp.server.fastmcp import FastMCP`) in `/mcp`, wrapping these endpoints as MCP tools: `search_cves`, `get_cve_detail`, `search_writeups`, `check_stack`. Include a SQLite cache (24h TTL) with graceful fallback if the cache file is deleted. Stdio transport + a `claude mcp add` snippet in the README.
- **Claude Code skill** at `/skill/vulnbase-cve/SKILL.md` — METHODOLOGY, not a data dump. Instruct Claude when to query VulnBase during VAPT/bug-bounty: correlate a fingerprinted stack → relevant CVEs, prioritize by EPSS/KEV/PoC, pull related writeups by vuln class, format findings with CVSS 3.1 / CWE / OWASP. It calls the MCP tools for live data; do NOT embed CVE data in the skill.

## Structure & deliverables
- Next.js app at root, `/mcp` Python MCP server, `/skill/vulnbase-cve/SKILL.md`.
- Drizzle schema + migrations: cves, cve_references, writeups, watchlist, alerts, sync_state (last sync timestamp).
- `.env.example`: `DATABASE_URL`, `NVD_API_KEY` (optional), `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, RSS config, backfill window.
- Backfill script (respects the configurable window; warns about volume).
- README: setup, running sync jobs, connecting Telegram, wiring MCP + skill into Claude Code.

## Build order (incremental — confirm each stage before moving on)
1. Drizzle schema + DB setup + `.env.example`.
2. CVEDB client + normalized parser + priority signal.
3. Backfill + incremental sync (cron) + sync_state.
4. Global CVE Feed UI (dark security-tool style, filters, stats strip).
5. Watchlist config (with CPE-dictionary resolve) + CPE matching.
6. My Stack view + Telegram alerts.
7. Writeups: manual submit + RSS import + UI.
8. Global search/filter.
9. REST API endpoints.
10. MCP server + SQLite cache.
11. `vulnbase-cve` skill.

Start with step 1 and check in before moving on. Ask before destructive changes. Follow secure coding practices throughout: no hardcoded secrets, validate/sanitize all external input (especially scraped writeup content), parameterized queries only.