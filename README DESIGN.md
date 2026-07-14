# Handoff: VulnBase — Personal Vulnerability Intelligence Platform

## Overview
VulnBase is a dark, dense, security-tool-styled web app for a penetration tester / bug bounty hunter to track CVEs, monitor a personal tech stack for new vulnerabilities, and browse a bug-bounty writeup knowledge base. Five screens: CVE Feed, CVE Detail, Writeups, Writeup Detail, Watchlist, Tracked CVEs, Settings — sharing one sidebar shell.

## About the Design Files
The bundled file (`VulnBase.dc.html`) is a **design reference prototype** built in an internal HTML-based design tool — it is not production code and will not run standalone in a plain browser (it depends on the design tool's runtime). Do not attempt to lift its markup directly into an app. Instead, **recreate these screens in the target codebase's existing environment** (React, Vue, Swift, etc.) using its established component library, state patterns, and API layer — or, if no frontend exists yet, choose the framework best suited to the project and implement fresh from this README. This README is written to be sufficient on its own.

## Fidelity
**High-fidelity.** Colors, typography, spacing, and component states below are final — implement pixel-accurate using the codebase's existing UI primitives (buttons, inputs, tables) restyled to match these tokens, or new primitives if none exist.

## Design Tokens

### Colors
- Page background: `#0d0f12`
- Panel / card / sidebar background: `#14171c`
- Hover / elevated surface / table header background: `#1a1e24`
- Border (default): `#262b33`
- Border (row divider, subtler): `#1c2027`
- Border (hover, e.g. writeup card): `#3a4048`
- Text — heading: `#f2f3f5`
- Text — primary/body: `#e6e8eb`
- Text — body copy (paragraphs): `#c7cbd1`
- Text — secondary: `#8b929e`
- Text — muted/label: `#6b7280`
- Text — faint/meta: `#5a6270`
- Text — disabled/empty dash: `#3d434d`
- Accent (interactive, links, active states): `#ff6b35` — user-tweakable; alternates offered: `#f5a623`, `#4a90d9`, `#22c55e`
- Success (status dots, connected states): `#22c55e`
- Severity — Critical: `#e5484d` (rgb 229,72,77)
- Severity — High: `#ff6b35` (rgb 255,107,53)
- Severity — Medium: `#f5a623` (rgb 245,166,35)
- Severity — Low: `#4a90d9` (rgb 74,144,217)
- Severity — Info: `#8b929e` (rgb 139,146,158)
- Severity badge fill: `rgba(<severity-rgb>, 0.13)`, border `rgba(<severity-rgb>, 0.4)`, text = severity hex

### Typography
- Sans (UI, body, headings): **Inter** — weights 400, 500, 600, 700, 800
- Mono (CVE IDs, versions, code, CVSS vectors, numeric stats): **JetBrains Mono** — weights 400, 500, 600, 700
- Scale: screen title 22px/700 (`#f2f3f5`) · writeup detail title 19px/700 · card/section title 13–15px/600–700 · body copy 14px/400, line-height 1.6–1.7 · table cell / secondary 12–13px · inputs/buttons 12.5–13px · uppercase micro-labels 10–11px/600–700, letter-spacing 0.03–0.05em, `text-transform: uppercase`
- CVE IDs, version strings, CVSS scores/vectors, code blocks, EPSS %, and CPEs are always mono. Everything else (labels, body, nav, buttons) is Inter.

### Spacing & Shape
- Sidebar width: 220px, fixed
- Content padding: 28px top, 32px sides, 48–60px bottom
- Card/section padding: 16–22px
- Border radius: 3–5px everywhere (sharp, minimal — never fully rounded)
- Borders: 1px solid, hairline dividers 1px
- No shadows, no gradients (except the two subtle diagonal-stripe image placeholders and an optional 32px faint grid texture on the page background), no glassmorphism

## Screens / Views

### Shared: Sidebar
- Fixed 220px column, full height, background `#14171c`, right border `#262b33`
- Brand row: 22×22px accent-colored square logo mark + "VULNBASE" in mono/700/14px, bottom border divider
- Nav items (Feed, Writeups, Watchlist, Tracked CVEs, Settings): 16×16 line-icon + 13px/600 label, 10px×20px padding, left accent border (2px) + tinted background + accent text color when active; muted `#a8afba` text when inactive
- Footer: version tag (mono, 11px, faint) + sync status dot (green) + "local · synced 4m ago"

### 1. CVE Feed (landing)
- Purpose: browse/search/filter the full global CVE database.
- Header: 22px title + 13px muted subtitle.
- Stats strip: 4-column grid of bordered stat cards (Total Tracked, Critical, Actively Exploited/KEV, New This Week) — label 11px uppercase muted, value 26px mono/700, Critical & KEV values in red, New This Week in accent.
- Search input: full width, 10×14px padding, border `#262b33`, focus border accent.
- Filter chips row: 5 severity toggle chips + "Has PoC" + "KEV Only" toggle chips (pill, 12px/600, bordered; filled+colored when active) + right-aligned result count.
- Table: bordered container, horizontally scrollable below ~960px. Header row: uppercase 11px muted labels on `#1a1e24`. Columns (fixed px + 1fr): CVE ID 150 · Severity 90 · CVSS 60 · EPSS 70 · KEV 150 · PoC 50 · Published 90 · Affected Products 1fr.
  - CVE ID: mono/600/13px, clickable → CVE Detail.
  - Severity: colored pill badge.
  - CVSS: mono/700, colored by severity.
  - EPSS: mono, percentage; colored red ≥70%, orange ≥30%, else muted.
  - KEV: if true, red dot + "ACTIVELY EXPLOITED" (11px/700 red); else muted em-dash.
  - PoC: blue checkmark icon if available, else muted dash.
  - Published: muted 12px date ("Jul 3, 2026" format).
  - Products: small mono pills, `#1a1e24` fill, `#262b33` border.
  - Row hover: background `#1a1e24`; row click opens CVE Detail.

### 2. CVE Detail
- Back link (13px muted, accent on hover) → CVE Feed.
- Header card: CVE ID (26px mono/700) + severity pill + CVSS badge (colored, bordered pill) + two action buttons ("Copy CVE ID", "Copy CVSS Vector" — turn green + "Copied!" for 1.5s after click).
- Full CVSS vector string in its own mono/12px bordered strip.
- Two-column layout (`minmax(0,1fr)` + 320px fixed rail):
  - Main: Description (14px/1.6 body copy) · CWE Classification (accent-tinted mono pills) · Affected Products/CPEs (mono rows) · PoC/Exploit References (source badge + label + external-link icon, each a link row with bottom divider).
  - Rail: EPSS Score card (30px mono value + SVG sparkline of 8-point trend, accent stroke, 2px) · KEV Status card (red bordered notice if listed, muted neutral box if not) · Related Bug Bounty Writeups (title + source/author, links to Writeup Detail).

### 3. Writeups (knowledge base)
- Header + accent "+ Add Writeup" button (top right) → reveals inline accent-bordered panel with URL input + Fetch/Cancel.
- Filter chips: "All" + 8 vuln-class chips (SSRF, IDOR, XSS, Race Condition, Auth Bypass, SSTI, Deserialization, OAuth), single-select.
- List: bordered cards, each clickable → Writeup Detail. Card contents: title (15px/600) + type badge top-right ("CURATED" accent-tinted or "AUTO-IMPORTED" muted gray) · meta row (16×16 colored-square source-initial favicon + source/author/date, 12px muted) · vuln-class tag pills (blue-tinted mono) · 2-line excerpt (13px muted).

### 4. Writeup Detail
- Back link → Writeups.
- Header card: 28px favicon square + title (19px/700) + source/author/date meta + type badge + vuln tags + "Open Original ↗" accent link.
- Body card: ordered content **blocks**, one of three types:
  - **Text** — 14px/1.7, color `#c7cbd1`.
  - **Code** — bordered dark block (`#0a0c0f` body, `#14171c` header strip with 10px uppercase language label), mono 12.5px/1.6 in a `<pre><code>` for exact whitespace.
  - **Image** — 220px dashed-border placeholder with a diagonal two-tone stripe pattern (`#1a1e24`/`#14171c`, 45°, 20px repeat) and a centered mono caption chip describing the intended image (e.g. "burp proxy history — captured continuation token").
- Optional Related CVEs card: CVE ID + severity pill rows, click → CVE Detail.

### 5. Watchlist
- Header + "Simulate empty state" demo link (dev/QA affordance — real app would omit) + accent "+ Add Technology" button.
- Two-column layout (`minmax(0,1fr)` + 300px rail):
  - Left: table of monitored assets — Product/version (mono, ellipsis-truncated), CVE count badge (colored by worst matched severity, muted "0" gray if none), last-checked (relative, muted), alert toggle switch (32×18 pill, accent thumb when on).
  - **Empty state** (no assets): dashed border box, centered radar-style icon, "No technologies monitored yet" (15px/600) + "Add your first technology to start monitoring for new CVEs." (13px muted) + CTA button.
  - Right: Telegram integration status card (connected/configure pill, masked chat ID, "Manage in Settings" link) · Recent Alerts card (severity dot + CVE ID + product + relative push time, list pulled from alerts actually sent to Telegram).

### 6. Tracked CVEs (new)
- Purpose: same CVE table as the main Feed, but pre-filtered to only CVEs matching a product/version registered in the Watchlist — this is the "my exposure" view, separate from the global Feed.
- Same table/column styling as CVE Feed, with the last column replaced by a **Matched Asset** accent-tinted mono chip naming which watchlist entry triggered the match (e.g. "Keycloak 24.0").
- Matching logic: a CVE appears here if any of its affected-product strings contains a watchlist asset's product name (case-insensitive substring match) — implement equivalently against your real CPE/product data.
- Empty state (no watchlist assets, or none match): same dashed-box pattern as Watchlist's empty state, copy "No tracked CVEs yet" / "Add a technology to your Watchlist to see matching CVEs here." + CTA linking to Watchlist.

### 7. Settings / Integrations
- Stacked bordered section cards, each `18–20px` padding:
  1. **NVD API Key** — masked input + Save button + validity status (green dot + "Valid · last synced…").
  2. **Telegram Bot** — bot token + chat ID inputs (masked), connection status pill, Connect/Disconnect button, "Send Test Alert" button.
  3. **RSS Feed Sources** — list of source rows (type tag: "MEDIUM TAG"/"BLOG" + value, with a remove "×"), add-new row (type select + value input + Add button).
  4. **Scrape Schedule** — interval select (15 min / hourly / 6 hr / daily) + "Run Now" + last-run timestamp.
  5. **Claude Code / MCP** — running-status pill (green dot), read-only endpoint string (mono) + Copy button, one-line description of the export purpose.

## Interaction Notes
- All list rows and cards are keyboard/click-navigable; hover state = background lightens one step (`#14171c` → `#1a1e24`) or border lightens (`#262b33` → `#3a4048`).
- Copy-to-clipboard buttons show inline "Copied!" confirmation (green) for ~1.5s, then revert.
- Filter chips and toggles are instant, client-side, no loading state needed for this dataset size — add debounce/loading states if backed by a real paginated API.
- Severity + KEV + PoC are designed to be scannable in one glance per row — preserve the left-to-right order (Severity → CVSS → EPSS → KEV → PoC) when adapting to any new layout.

## State Management
- Current screen/route (feed, detail, writeups, writeupDetail, watchlist, tracked, settings) + selected CVE ID + selected writeup ID.
- Feed filters: search text, selected severity, has-PoC toggle, KEV-only toggle.
- Writeups filter: selected vuln-class tag.
- Watchlist: list of tracked assets (product, version, alert toggle per asset) — drives both the Watchlist table and the Tracked CVEs matching.
- Settings: RSS source list (add/remove), scrape interval, Telegram connection flag.
- Copy-feedback transient state (which field was just copied, auto-clears).

## Data Requirements (for real implementation)
- CVE record: id, severity, CVSS score + vector, EPSS score (+ historical series for sparkline), KEV flag, PoC flag, published date, affected products/CPEs, description, CWE list, exploit references (source + label + URL).
- Writeup record: title, source, author, published date, tags (vuln classes), excerpt, full body as an **ordered array of typed content blocks** (`paragraph`, `code` with a language, `image` with a caption/URL), origin (`auto-imported` vs `manually curated`), source URL.
- Watchlist asset: product name, version, alert-enabled flag, last-checked timestamp, computed matching CVE count.
- Alert record: CVE id, product, severity, timestamp pushed to Telegram.

## Assets
No external image/icon assets — all icons are simple inline line-art (circles, rects, checkmarks, arrows) matching the "sharp, minimal" visual language; recreate as an SVG icon set at 16×16 in the host app's icon system. No photography; image slots in Writeup Detail are intentional placeholders for user-supplied screenshots.

## Files
- `VulnBase.dc.html` — the interactive prototype covering all 7 screens (reference only; open in the design tool, not a browser).
