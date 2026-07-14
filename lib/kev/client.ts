const KEV_FEED_URL =
  "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json";

interface KevFeedResponse {
  vulnerabilities: Array<{ cveID: string }>;
}

/** Downloads CISA's Known Exploited Vulnerabilities catalog as a Set of CVE IDs. */
export async function fetchKevSet(): Promise<Set<string>> {
  const res = await fetch(KEV_FEED_URL, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`CISA KEV feed download failed: ${res.status} ${res.statusText}`);
  }
  const data = (await res.json()) as KevFeedResponse;
  return new Set(data.vulnerabilities.map((v) => v.cveID));
}

let cached: { set: Set<string>; fetchedAt: number } | null = null;
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

/**
 * Cached wrapper around `fetchKevSet` — callers that run per-item in a loop
 * (e.g. refreshing every Watchlist entry) share one download instead of
 * re-fetching the catalog per call.
 */
export async function getCachedKevSet(): Promise<Set<string>> {
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) return cached.set;
  const set = await fetchKevSet();
  cached = { set, fetchedAt: Date.now() };
  return set;
}
