import { db, schema } from "@/lib/db";
import type { Severity } from "@/lib/db/schema";
import { desc, eq, sql } from "drizzle-orm";
import { searchNvdVendorProducts, fetchNvdCvesByCpe, buildCpe23 } from "@/lib/nvd/cpeSearch";
import { normalizeNvdCve } from "@/lib/cve/normalizeNvd";
import { getCachedEpssBulk } from "@/lib/epss/client";
import { getCachedKevSet } from "@/lib/kev/client";
import { upsertCves } from "@/lib/db/repo/cves";
import { parseCpe23 } from "@/lib/cve/cpe";
import { parseFlatAssetJson, resolveProductFromFirmware } from "@/lib/watchlist/assetImport";

const SEVERITY_ORDER: Severity[] = ["critical", "high", "medium", "low", "info"];

export interface MatchSummary {
  total: number;
  worst: Severity | null;
}

export async function getMatchSummary(watchlistId: number): Promise<MatchSummary> {
  const rows = await db
    .select({ severity: schema.cves.severity, count: sql<number>`count(*)::int` })
    .from(schema.watchlistMatches)
    .innerJoin(schema.cves, eq(schema.watchlistMatches.cveId, schema.cves.cveId))
    .where(eq(schema.watchlistMatches.watchlistId, watchlistId))
    .groupBy(schema.cves.severity);

  const bySeverity = Object.fromEntries(rows.map((r) => [r.severity, r.count]));
  const total = rows.reduce((sum, r) => sum + r.count, 0);
  const worst = SEVERITY_ORDER.find((s) => (bySeverity[s] ?? 0) > 0) ?? null;

  return { total, worst };
}

export async function listWatchlistWithStats() {
  const items = await db.select().from(schema.watchlist).orderBy(desc(schema.watchlist.createdAt));
  return Promise.all(
    items.map(async (item) => ({
      ...item,
      matchSummary: await getMatchSummary(item.id),
    })),
  );
}

export async function getWatchlistItem(id: number) {
  const [row] = await db.select().from(schema.watchlist).where(eq(schema.watchlist.id, id));
  return row ?? null;
}

export interface TopCveMatch {
  cveId: string;
  cvss: number | null;
  severity: Severity;
}

/** Highest-CVSS matches for a watchlist entry, for the Weekly Digest's per-product CVE table. */
export async function getTopMatchesForWatchlistItem(watchlistId: number, limit = 5): Promise<TopCveMatch[]> {
  return db
    .select({ cveId: schema.cves.cveId, cvss: schema.cves.cvss, severity: schema.cves.severity })
    .from(schema.watchlistMatches)
    .innerJoin(schema.cves, eq(schema.watchlistMatches.cveId, schema.cves.cveId))
    .where(eq(schema.watchlistMatches.watchlistId, watchlistId))
    .orderBy(sql`${schema.cves.cvss} desc nulls last`, desc(schema.cves.publishedTime))
    .limit(limit);
}

/** cveId -> "Product Version" label for the first (lowest watchlist id) match, for the Tracked CVEs chip. */
export async function getMatchedAssetMap(): Promise<Map<string, string>> {
  const rows = await db.execute<{ cveId: string; product: string; version: string | null }>(sql`
    select distinct on (wm.cve_id) wm.cve_id as "cveId", w.product, w.version
    from watchlist_matches wm
    join watchlist w on w.id = wm.watchlist_id
    order by wm.cve_id, wm.watchlist_id asc
  `);

  const map = new Map<string, string>();
  for (const row of rows) {
    map.set(row.cveId, row.version ? `${row.product} ${row.version}` : row.product);
  }
  return map;
}

/** NVD CPE dictionary keyword search, collapsed to vendor:product pairs — used by the "+ Add Technology" flow. */
export async function resolveVendorProducts(product: string) {
  if (!product.trim()) return [];
  return searchNvdVendorProducts(product.trim());
}

/** No DB-level unique constraint on cpe23 (unlike writeups.url/users.username) — this is the only guard against duplicate entries. */
async function assertCpeNotAlreadyTracked(cpe23: string, excludeId?: number) {
  const existing = await db
    .select({ id: schema.watchlist.id })
    .from(schema.watchlist)
    .where(eq(schema.watchlist.cpe23, cpe23));
  if (existing.some((row) => row.id !== excludeId)) {
    throw new Error("This technology and version is already being tracked.");
  }
}

export async function addWatchlistItem(cpe23: string) {
  const parsed = parseCpe23(cpe23);
  if (!parsed) throw new Error(`Not a valid CPE 2.3 string: ${cpe23}`);
  await assertCpeNotAlreadyTracked(cpe23);

  const [row] = await db
    .insert(schema.watchlist)
    .values({
      product: parsed.productDisplay,
      version: parsed.version && parsed.version !== "*" ? parsed.version : null,
      cpe23,
      alertEnabled: true,
    })
    .returning();

  // Populate initial matches immediately so the new entry isn't empty until the next cron sync.
  await refreshMatchesForWatchlistItem(row.id);

  return row;
}

export interface BulkAssetImportResult {
  version: string;
  product: string;
  status: "added" | "already-tracked" | "unresolved" | "failed";
  detail?: string;
}

export interface BulkAssetImportSummary {
  results: BulkAssetImportResult[];
  added: number;
  alreadyTracked: number;
  unresolved: number;
  failed: number;
}

/**
 * Bulk-imports a flat numbered-key firmware inventory JSON (firmware_N /
 * version_N) into the watchlist. Entries on the same firmware version
 * collapse into a single watchlist entry — watchlist tracks product+version
 * for CVE matching, not individual devices.
 */
export async function bulkImportWatchlistFromAssetJson(jsonText: string): Promise<BulkAssetImportSummary> {
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(jsonText);
  } catch {
    throw new Error("Not valid JSON.");
  }

  const entries = parseFlatAssetJson(raw);
  const results: BulkAssetImportResult[] = [];

  const groups = new Map<string, { part: string; vendor: string; product: string; version: string }>();

  for (const entry of entries) {
    const label = entry.firmware ?? "(missing firmware)";
    if (!entry.firmware || !entry.version) {
      results.push({
        version: entry.version ?? "unknown",
        product: label,
        status: "unresolved",
        detail: "Missing firmware or version field.",
      });
      continue;
    }

    const resolved = resolveProductFromFirmware(entry.firmware);
    if (!resolved) {
      results.push({
        version: entry.version,
        product: label,
        status: "unresolved",
        detail: "Unrecognized firmware — add it manually via + Add Technology.",
      });
      continue;
    }

    const key = `${resolved.part}:${resolved.vendor}:${resolved.product}:${entry.version}`;
    if (!groups.has(key)) {
      groups.set(key, { ...resolved, version: entry.version });
    }
  }

  for (const group of groups.values()) {
    const cpe23 = buildCpe23(group.part, group.vendor, group.product, group.version);
    const parsed = parseCpe23(cpe23);
    const productDisplay = parsed ? `${parsed.vendorDisplay} ${parsed.productDisplay}` : group.product;

    const [existing] = await db.select().from(schema.watchlist).where(eq(schema.watchlist.cpe23, cpe23));
    if (existing) {
      results.push({ version: group.version, product: productDisplay, status: "already-tracked" });
      continue;
    }

    try {
      await addWatchlistItem(cpe23);
      results.push({ version: group.version, product: productDisplay, status: "added" });
    } catch (err) {
      results.push({ version: group.version, product: productDisplay, status: "failed", detail: String(err) });
    }
  }

  return {
    results,
    added: results.filter((r) => r.status === "added").length,
    alreadyTracked: results.filter((r) => r.status === "already-tracked").length,
    unresolved: results.filter((r) => r.status === "unresolved").length,
    failed: results.filter((r) => r.status === "failed").length,
  };
}

export async function removeWatchlistItem(id: number) {
  await db.delete(schema.watchlist).where(eq(schema.watchlist.id, id));
}

export async function toggleWatchlistAlert(id: number, enabled: boolean) {
  await db.update(schema.watchlist).set({ alertEnabled: enabled }).where(eq(schema.watchlist.id, id));
}

/**
 * Replaces an existing entry's CPE outright — technology and/or version.
 * Clears its existing matches first: a CVE that matched the old CPE doesn't
 * necessarily affect the new one, so carrying them over would leave stale
 * entries in Tracked CVEs until they happened to age out on their own.
 */
export async function updateWatchlistItem(id: number, cpe23: string) {
  const parsed = parseCpe23(cpe23);
  if (!parsed) throw new Error(`Not a valid CPE 2.3 string: ${cpe23}`);
  await assertCpeNotAlreadyTracked(cpe23, id);

  await db
    .update(schema.watchlist)
    .set({
      product: parsed.productDisplay,
      version: parsed.version && parsed.version !== "*" ? parsed.version : null,
      cpe23,
    })
    .where(eq(schema.watchlist.id, id));

  await db.delete(schema.watchlistMatches).where(eq(schema.watchlistMatches.watchlistId, id));
  await refreshMatchesForWatchlistItem(id);

  return getWatchlistItem(id);
}

/** Changes only the version, keeping the entry's existing vendor/product — e.g. after a firmware upgrade. */
export async function updateWatchlistItemVersion(id: number, version: string) {
  const item = await getWatchlistItem(id);
  if (!item) throw new Error("Watchlist entry not found.");

  const parsed = parseCpe23(item.cpe23);
  if (!parsed) throw new Error(`Existing entry has an invalid CPE: ${item.cpe23}`);

  const cpe23 = buildCpe23(parsed.part, parsed.vendor, parsed.product, version.trim());
  return updateWatchlistItem(id, cpe23);
}

/**
 * Queries NVD directly for CVEs matching this watchlist entry's CPE, upserts
 * them into the global `cves` table (so they get full detail-page
 * treatment), and records the match relationship. Returns CVE ids that are
 * newly-matched (not previously linked to this watchlist entry) — callers
 * use this to drive Telegram alerting.
 */
export async function refreshMatchesForWatchlistItem(watchlistId: number): Promise<string[]> {
  const item = await getWatchlistItem(watchlistId);
  if (!item) return [];

  const [rawCves, epssMap, kevSet] = await Promise.all([
    fetchNvdCvesByCpe(item.cpe23),
    getCachedEpssBulk(),
    getCachedKevSet(),
  ]);
  const normalized = rawCves.map((raw) => normalizeNvdCve(raw, epssMap.get(raw.id), kevSet.has(raw.id)));
  await upsertCves(normalized);

  if (normalized.length === 0) {
    await db
      .update(schema.watchlist)
      .set({ lastCheckedAt: new Date() })
      .where(eq(schema.watchlist.id, watchlistId));
    return [];
  }

  const existingMatches = await db
    .select({ cveId: schema.watchlistMatches.cveId })
    .from(schema.watchlistMatches)
    .where(eq(schema.watchlistMatches.watchlistId, watchlistId));
  const existingIds = new Set(existingMatches.map((m) => m.cveId));

  const newCveIds = normalized.map((n) => n.cve.cveId).filter((id) => !existingIds.has(id));

  if (newCveIds.length > 0) {
    await db
      .insert(schema.watchlistMatches)
      .values(newCveIds.map((cveId) => ({ watchlistId, cveId })))
      .onConflictDoNothing();
  }

  await db
    .update(schema.watchlist)
    .set({ lastCheckedAt: new Date() })
    .where(eq(schema.watchlist.id, watchlistId));

  return newCveIds;
}

/**
 * Refreshes matches for every watchlist entry (politely, one at a time).
 * Returns a map of watchlistId -> newly matched CVE ids, for alerting.
 */
export async function refreshAllWatchlistMatches(): Promise<Map<number, string[]>> {
  const items = await db.select().from(schema.watchlist);
  const result = new Map<number, string[]>();

  for (const item of items) {
    try {
      const newIds = await refreshMatchesForWatchlistItem(item.id);
      result.set(item.id, newIds);
    } catch (err) {
      console.error(`[watchlist] failed to refresh matches for ${item.product}:`, err);
    }
  }

  return result;
}
