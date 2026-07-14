/**
 * Sites like Medium bot-detect on request headers alone and block anything
 * that doesn't look like a real browser — a bare/identifying User-Agent
 * (e.g. "VulnBase/0.1") gets a flat 403/429 regardless of actual request
 * volume. A normal browser User-Agent + Accept/Accept-Language is enough to
 * pass that heuristic without needing to fake a full browser session.
 *
 * Shared by every plain-HTTP fetch in the writeups pipeline (RSS parsing,
 * OG metadata, article extraction) — this exact bug has recurred three
 * times across those call sites from each defining its own weak headers;
 * fix it once here.
 */
export const BROWSER_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
};
