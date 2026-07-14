# VulnBase

A personal vulnerability intelligence platform: a global CVE feed sourced
directly from [NVD 2.0](https://nvd.nist.gov/developers) (CVE detail, CWE,
CPEs, CVSS vectors, tagged references), joined with
[FIRST.org EPSS](https://www.first.org/epss/) and
[CISA's KEV catalog](https://www.cisa.gov/known-exploited-vulnerabilities-catalog),
plus a personal tech-stack watchlist with Telegram alerts, a bug-bounty
writeup knowledge base, and a Claude Code MCP integration so Claude can query
all of it live during VAPT/bug-bounty work.

## Stack

- Next.js 15 (App Router) + TypeScript + Tailwind CSS
- PostgreSQL + Drizzle ORM
- node-cron for background jobs (in-process, started via `instrumentation.ts`)
- Python MCP server (`/mcp`) + a Claude Code skill (`/skill/vulnbase-cve`)

## Data sources

| Source | Provides | Auth |
|---|---|---|
| [NVD 2.0](https://nvd.nist.gov/developers) | CVE list/detail, CWE, CPEs, CVSS (v2–v4), tagged references, CPE dictionary | Optional key, strongly recommended |
| [FIRST.org EPSS](https://www.first.org/epss/) | Exploit prediction score + percentile (bulk CSV, all CVEs) | None |
| [CISA KEV](https://www.cisa.gov/known-exploited-vulnerabilities-catalog) | Actively-exploited flag (bulk JSON) | None |

NVD is the only source that needs a key, and it's free — see
[Getting an NVD API key](#getting-an-nvd-api-key) below. Without one, NVD
rate-limits to 5 req/30s, which makes even a few months of backfill slow
(NVD's bulk endpoint is also just inherently slow server-side for
large-`resultsPerPage` requests — expect roughly a minute per 2000-CVE page
regardless of key).

## Setup

1. **Database.** A `docker-compose.yml` is included for local Postgres:

   ```bash
   docker compose up -d
   ```

   Or point `DATABASE_URL` at any Postgres instance.

2. **Environment.**

   ```bash
   cp .env.example .env
   ```

   Fill in `DATABASE_URL` and (strongly recommended) `NVD_API_KEY` — see
   below. `TELEGRAM_BOT_TOKEN`/`TELEGRAM_CHAT_ID` and RSS sources are
   optional and can also be set later from the in-app **Settings** page,
   which takes priority over `.env` and doesn't require a restart.

3. **Install + migrate.**

   ```bash
   npm install
   npm run db:migrate
   ```

4. **Backfill the CVE feed** (one-time). Defaults to the last 3 months;
   override with `CVE_BACKFILL_START_DATE`/`CVE_BACKFILL_END_DATE` in
   `.env`. Run with `--dry-run` first to see the estimated volume/time
   before committing:

   ```bash
   npm run db:backfill -- --dry-run
   npm run db:backfill
   ```

5. **Run the app.**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

## Getting an NVD API key

Free, no approval wait: https://nvd.nist.gov/developers/request-an-api-key
(emailed to you, usually within minutes). Set it in `.env` as
`NVD_API_KEY`, or paste it into **Settings → NVD API Key** at runtime (no
restart needed — takes effect on the very next request).

## Background jobs

Two cron jobs start automatically in-process when the Next.js server boots
(see `instrumentation.ts` → `lib/cron/scheduler.ts`) — no separate worker
process needed:

- **CVE incremental sync** — fetches CVEs *modified* since the last
  successful sync (catches CVSS/KEV re-scoring and other updates, not just
  newly-published CVEs), upserts them, then refreshes Watchlist matches and
  sends Telegram alerts for anything new. Schedule is set from the Settings
  page (default every 4 hours) and takes effect immediately, no restart
  needed.
- **RSS writeup import** — pulls configured RSS sources into the Writeups
  knowledge base (deduped by URL). Schedule is set from the Settings page
  (default every 6 hours) and takes effect immediately, no restart needed.

Both can also be triggered manually:

```bash
npm run db:sync              # incremental CVE sync + watchlist alerting
npm run writeups:import      # RSS import
```

Every CVE ingested this way already has CWE/CPEs/CVSS-vector/references
populated in full — there's no separate background enrichment pass needed.
(`npm run cve:enrich` still exists as a manual repair tool for the unlikely
case a CVE ends up with partial data.)

Adding a technology to the Watchlist also triggers an immediate match
refresh (no alert sent for that initial population — only for genuinely new
matches found on later syncs, so you don't get flooded with alerts for your
existing exposure the moment you register something).

## Connecting Telegram

1. Create a bot via [@BotFather](https://t.me/BotFather) and grab the token.
2. Message your bot, then hit
   `https://api.telegram.org/bot<token>/getUpdates` to find your chat ID.
3. Enter both in **Settings → Telegram Bot** (or set
   `TELEGRAM_BOT_TOKEN`/`TELEGRAM_CHAT_ID` in `.env`), then **Send Test
   Alert** to confirm.

Alerts are only recorded in the Recent Alerts list (Watchlist page) when the
Telegram send actually succeeds — a misconfigured bot won't silently
"succeed" in the UI.

## Wiring up the MCP server

The MCP server (`/mcp`) wraps VulnBase's REST API
(`/api/cve`, `/api/cve/:id`, `/api/writeups`, `/api/stack/matches`) as four
MCP tools — `search_cves`, `get_cve_detail`, `search_writeups`,
`check_stack` — with a 24h SQLite response cache that degrades gracefully if
the cache file is deleted mid-session.

```bash
cd mcp
python -m venv .venv
./.venv/Scripts/activate   # or: source .venv/bin/activate on macOS/Linux
pip install -r requirements.txt
```

Then register it with Claude Code (from the repo root, with the VulnBase app
running):

```bash
claude mcp add vulnbase -- mcp/.venv/Scripts/python.exe mcp/server.py
```

(swap the interpreter path for `mcp/.venv/bin/python` on macOS/Linux). Set
`VULNBASE_API_URL` if the app isn't at `http://localhost:3000`, and
`VULNBASE_MCP_CACHE` to relocate the cache file.

## Wiring up the skill

`skill/vulnbase-cve/SKILL.md` is methodology, not a data dump — it tells
Claude *when* and *how* to use the MCP tools during security work
(correlating a fingerprinted stack to CVEs, prioritizing by KEV/EPSS/PoC,
pulling related writeups, formatting findings with CVSS/CWE/OWASP). It holds
no CVE data itself; every fact comes from a live MCP tool call. Point
Claude Code at the `skill/` directory (or copy `vulnbase-cve/` into your
project's own skills directory) to make it available.

## Project structure

```
app/                  Next.js App Router pages + REST API routes
  api/cve, api/writeups, api/stack/matches   REST endpoints (also used by the MCP server)
components/           UI components (dark security-tool theme, see README DESIGN.md)
lib/
  nvd/                NVD 2.0 clients: bulk date-range search, single-CVE lookup, CPE dictionary
  epss/               FIRST.org EPSS bulk CSV client (cached in-memory, 1h TTL)
  kev/                CISA KEV catalog client (cached in-memory, 1h TTL)
  cve/                Normalization (NVD+EPSS+KEV -> schema), priority signal, PoC detection, CPE parsing
  db/                 Drizzle schema, migrations, repo (query) layer
  watchlist/          Watchlist match refresh + Telegram alerting
  writeups/           OpenGraph scraping, RSS import, vuln-class auto-tagging
  telegram/           Telegram Bot API client
  settings/           Runtime-editable config (Telegram, NVD key, RSS sources, scrape schedule)
  cron/                In-process job scheduler
scripts/              CLI entry points (backfill, sync, RSS import, enrichment repair) — reused by the cron jobs
mcp/                  Python MCP server
skill/vulnbase-cve/   Claude Code skill (methodology only)
```

## Data source notes

NVD's bulk CVE search caps a single request's date range at 120 days —
`lib/nvd/bulkClient.ts` chunks longer ranges automatically. Not every CVE
has NVD-analyzed CPE data (especially very recently published ones), so
`cpes`/`affectedProducts` can legitimately be empty for a given CVE — that's
upstream data absence, not a bug. Incremental sync filters by NVD's
*last-modified* date rather than published date, so it also catches CVEs
whose CVSS score or KEV status changed after initial publication.
