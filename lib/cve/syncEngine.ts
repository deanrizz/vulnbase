import { paginateNvdCvesByDateRange, countNvdCvesByDateRange, type NvdDateMode } from "@/lib/nvd/bulkClient";
import { normalizeNvdCve } from "@/lib/cve/normalizeNvd";
import { upsertCves } from "@/lib/db/repo/cves";
import { getCachedEpssBulk } from "@/lib/epss/client";
import { getCachedKevSet } from "@/lib/kev/client";

export interface SyncResult {
  totalFetched: number;
  totalUpserted: number;
  newCveIds: string[];
}

export interface SyncProgress {
  pagesFetched: number;
  fetchedSoFar: number;
  /** From a cheap upfront count request — lets the UI show a real percentage bar instead of just a counter. */
  total: number;
}

/**
 * Fetches and upserts all CVEs in [startDate, endDate] from NVD, joining in
 * EPSS (FIRST.org bulk CSV) and KEV (CISA catalog) — neither is available
 * from NVD itself. `mode: "modified"` filters by last-modified date instead
 * of published date, catching CVEs that changed (CVSS/KEV updates, etc.)
 * rather than only newly-published ones — the right choice for incremental
 * sync. Every CVE upserted here already has CWE/CPE/CVSS-vector/references
 * populated in full; no separate enrichment pass is needed.
 */
export async function syncCveDateRange(
  startDate: string,
  endDate: string,
  mode: NvdDateMode = "published",
  onProgress?: (progress: SyncProgress) => void,
): Promise<SyncResult> {
  const [epssMap, kevSet, total] = await Promise.all([
    getCachedEpssBulk(),
    getCachedKevSet(),
    countNvdCvesByDateRange(startDate, endDate, mode),
  ]);

  let totalFetched = 0;
  let totalUpserted = 0;
  const newCveIds: string[] = [];
  let pagesFetched = 0;

  onProgress?.({ pagesFetched, fetchedSoFar: totalFetched, total });

  for await (const page of paginateNvdCvesByDateRange(startDate, endDate, mode)) {
    const normalized = page.map((item) =>
      normalizeNvdCve(item, epssMap.get(item.id), kevSet.has(item.id)),
    );
    const newIds = await upsertCves(normalized);

    totalFetched += page.length;
    totalUpserted += normalized.length;
    newCveIds.push(...newIds);
    pagesFetched += 1;

    onProgress?.({ pagesFetched, fetchedSoFar: totalFetched, total });
  }

  return { totalFetched, totalUpserted, newCveIds };
}
