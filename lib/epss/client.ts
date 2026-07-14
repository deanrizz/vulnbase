import { gunzipSync } from "node:zlib";

const EPSS_BULK_URL = "https://epss.empiricalsecurity.com/epss_scores-current.csv.gz";

export interface EpssEntry {
  epss: number;
  percentile: number;
}

/**
 * Downloads FIRST.org's full EPSS bulk CSV (all CVEs, gzipped, ~350k rows)
 * and parses it into a lookup map. One request covers every CVE we'll ever
 * need to join against — far cheaper than a per-CVE API call.
 */
export async function fetchEpssBulk(): Promise<Map<string, EpssEntry>> {
  const res = await fetch(EPSS_BULK_URL, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`EPSS bulk download failed: ${res.status} ${res.statusText}`);
  }

  const buf = Buffer.from(await res.arrayBuffer());
  const csv = gunzipSync(buf).toString("utf-8");

  const map = new Map<string, EpssEntry>();
  const lines = csv.split("\n");
  // Line 0 is a "#model_version:...,score_date:..." comment, line 1 is the header.
  for (let i = 2; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const [cve, epss, percentile] = line.split(",");
    if (!cve) continue;
    map.set(cve, { epss: Number(epss), percentile: Number(percentile) });
  }

  return map;
}

let cached: { map: Map<string, EpssEntry>; fetchedAt: number } | null = null;
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour — EPSS updates once daily upstream

/**
 * Cached wrapper around `fetchEpssBulk` — callers that run per-item in a
 * loop (e.g. refreshing every Watchlist entry) share one download instead
 * of re-fetching the ~350k-row CSV per call.
 */
export async function getCachedEpssBulk(): Promise<Map<string, EpssEntry>> {
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) return cached.map;
  const map = await fetchEpssBulk();
  cached = { map, fetchedAt: Date.now() };
  return map;
}
