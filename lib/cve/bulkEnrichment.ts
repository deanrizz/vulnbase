import { db, schema } from "@/lib/db";
import { desc, eq, isNull, sql } from "drizzle-orm";
import { fetchNvdEnrichment } from "@/lib/nvd/client";
import { applyNvdEnrichment } from "./enrichment";

export interface EnrichBatchResult {
  processed: number;
  enriched: number;
  failed: number;
  remaining: number;
}

/**
 * CVEs not yet attempted (cweEnrichedAt is null), prioritized so the most
 * operationally useful records get NVD data first regardless of how long a
 * full catch-up takes: KEV, then severity, then has_poc, then most recent.
 */
export async function getCvesNeedingEnrichment(limit: number) {
  return db
    .select()
    .from(schema.cves)
    .where(isNull(schema.cves.cweEnrichedAt))
    .orderBy(
      desc(schema.cves.kev),
      sql`case ${schema.cves.severity}
        when 'critical' then 4 when 'high' then 3 when 'medium' then 2 when 'low' then 1 else 0 end desc`,
      desc(schema.cves.hasPoc),
      desc(schema.cves.publishedTime),
    )
    .limit(limit);
}

export async function countCvesNeedingEnrichment(): Promise<number> {
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.cves)
    .where(isNull(schema.cves.cweEnrichedAt));
  return count;
}

// Module-level lock — prevents an overlapping cron tick from starting a
// second batch while a slow (unkeyed, rate-limited) run is still going.
let running = false;

/**
 * Enriches up to `limit` CVEs from NVD (CWE, CVSS vector, CPEs). Safe to
 * call repeatedly/on a schedule — already-attempted CVEs are skipped, and
 * concurrent calls no-op rather than overlap.
 */
export async function enrichCveBatch(limit: number): Promise<EnrichBatchResult> {
  if (running) {
    return { processed: 0, enriched: 0, failed: 0, remaining: await countCvesNeedingEnrichment() };
  }
  running = true;

  try {
    const batch = await getCvesNeedingEnrichment(limit);
    let enriched = 0;
    let failed = 0;

    for (const cve of batch) {
      try {
        const result = await fetchNvdEnrichment(cve.cveId);
        if (result) {
          await applyNvdEnrichment(cve, result);
          enriched++;
        } else {
          // NVD has nothing for this CVE (404) — stamp it anyway so we don't retry forever.
          await db
            .update(schema.cves)
            .set({ cweEnrichedAt: new Date() })
            .where(eq(schema.cves.cveId, cve.cveId));
        }
      } catch (err) {
        console.error(`[enrich] failed for ${cve.cveId}:`, err);
        failed++;
      }
    }

    const remaining = await countCvesNeedingEnrichment();
    return { processed: batch.length, enriched, failed, remaining };
  } finally {
    running = false;
  }
}
