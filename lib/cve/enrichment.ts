import { db, schema } from "@/lib/db";
import type { CpeRange } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";
import { fetchNvdEnrichment, type NvdEnrichedReference } from "@/lib/nvd/client";
import { humanizeCpe } from "@/lib/cve/cpe";
import { classifyReference } from "@/lib/cve/poc";

type CveRecord = (typeof schema.cves)["$inferSelect"];

/**
 * Merges NVD's tagged references into cve_references: upgrades `isPoc` for
 * matching URLs when NVD explicitly tags a reference "Exploit" (more
 * reliable than our hostname-pattern guess), attaches the raw NVD tags for
 * display, and inserts any reference NVD has that CVEDB didn't.
 */
async function mergeNvdReferences(cveId: string, references: NvdEnrichedReference[]) {
  if (references.length === 0) return;

  const rows = references.map((ref) => {
    const nvdSaysExploit = ref.tags.includes("Exploit");
    const classified = classifyReference(ref.url);
    return {
      cveId,
      url: ref.url,
      source: classified.source,
      isPoc: nvdSaysExploit || classified.isPoc,
      tags: ref.tags,
    };
  });

  await db
    .insert(schema.cveReferences)
    .values(rows)
    .onConflictDoUpdate({
      target: [schema.cveReferences.cveId, schema.cveReferences.url],
      set: {
        tags: sql`excluded.tags`,
        // Upgrade-only: never flip an already-true isPoc back to false.
        isPoc: sql`${schema.cveReferences.isPoc} OR excluded.is_poc`,
      },
    });
}

/**
 * Applies an NVD enrichment result onto a CVE row: CWE, CVSS vector, CPEs
 * (+ re-derived affectedProducts when missing), and tagged references.
 * Shared by the lazy per-detail-view enrichment and the bulk background job.
 */
export async function applyNvdEnrichment(
  cve: CveRecord,
  enrichment: {
    cwe: string[] | null;
    cvssVector: string | null;
    cpes: string[] | null;
    cpeRanges?: CpeRange[];
    references?: NvdEnrichedReference[];
    affectedFallback?: string[];
  },
): Promise<CveRecord> {
  const cpes = cve.cpes.length > 0 ? cve.cpes : (enrichment.cpes ?? []);
  const cpeRanges = cve.cpeRanges.length > 0 ? cve.cpeRanges : (enrichment.cpeRanges ?? []);
  const affectedProducts =
    cve.affectedProducts.length > 0
      ? cve.affectedProducts
      : cpes.length > 0
        ? Array.from(new Set(cpes.map(humanizeCpe).filter((v): v is string => Boolean(v)))).slice(0, 20)
        : (enrichment.affectedFallback ?? []).slice(0, 20);

  const [updated] = await db
    .update(schema.cves)
    .set({
      cwe: enrichment.cwe ?? [],
      cweEnrichedAt: new Date(),
      cvssVector: cve.cvssVector ?? enrichment.cvssVector,
      cpes,
      cpeRanges,
      affectedProducts,
    })
    .where(eq(schema.cves.cveId, cve.cveId))
    .returning();

  if (enrichment.references) {
    await mergeNvdReferences(cve.cveId, enrichment.references);
  }

  return updated ?? cve;
}

/**
 * Lazily fills in CWE + CVSS vector + CPEs + tagged references from NVD on
 * first detail view, caching the result. Best-effort: any NVD failure just
 * leaves the CVE as-is.
 */
export async function ensureCweEnrichment(cve: CveRecord): Promise<CveRecord> {
  // Checks cweEnrichedAt (an attempt was made), not cwe.length — a CVE can
  // legitimately have no CWE data in NVD, and that's still a completed
  // attempt that shouldn't be retried on every detail-page view.
  if (cve.cweEnrichedAt) return cve;

  try {
    const enrichment = await fetchNvdEnrichment(cve.cveId);
    if (!enrichment) return cve;
    return await applyNvdEnrichment(cve, enrichment);
  } catch (err) {
    console.error(`[nvd-enrich] failed for ${cve.cveId}:`, err);
    return cve;
  }
}
