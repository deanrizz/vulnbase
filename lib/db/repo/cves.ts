import { db, schema } from "@/lib/db";
import { inArray, sql } from "drizzle-orm";
import type { NormalizedCve, NormalizedReference } from "@/lib/cve/types";
import type { Severity } from "@/lib/db/schema";
import { severityLabel } from "@/components/SeverityBadge";

function formatCvss(cvss: number | null, severity: Severity): string {
  return cvss === null ? "unscored" : `${cvss.toFixed(1)} (${severityLabel(severity)})`;
}

/**
 * Upserts a batch of normalized CVEs + their references. Returns the subset
 * of `cveId`s that did not already exist locally (i.e. genuinely new since
 * the last sync) — callers use this to drive watchlist-match alerting.
 *
 * Also diffs a handful of high-signal fields (CVSS/severity, KEV, PoC
 * availability) against what's already stored and logs any change to
 * cve_changelog — this is what backs the "Change History" section on the
 * CVE detail page. EPSS is deliberately excluded: it's a continuously
 * recomputed probability that drifts daily for nearly every CVE, so logging
 * it would just be noise rather than a meaningful event.
 */
export async function upsertCves(
  batch: Array<{ cve: NormalizedCve; references: NormalizedReference[] }>,
): Promise<string[]> {
  if (batch.length === 0) return [];

  const ids = batch.map((b) => b.cve.cveId);
  const existing = await db
    .select({
      cveId: schema.cves.cveId,
      cvss: schema.cves.cvss,
      severity: schema.cves.severity,
      kev: schema.cves.kev,
      hasPoc: schema.cves.hasPoc,
    })
    .from(schema.cves)
    .where(inArray(schema.cves.cveId, ids));
  const existingById = new Map(existing.map((r) => [r.cveId, r]));
  const existingIds = new Set(existing.map((r) => r.cveId));
  const newIds = ids.filter((id) => !existingIds.has(id));

  const changelogRows: (typeof schema.cveChangelog.$inferInsert)[] = [];

  for (const { cve } of batch) {
    const prev = existingById.get(cve.cveId);
    if (prev) {
      if (prev.cvss !== cve.cvss || prev.severity !== cve.severity) {
        changelogRows.push({
          cveId: cve.cveId,
          field: "cvss",
          oldValue: formatCvss(prev.cvss, prev.severity),
          newValue: formatCvss(cve.cvss, cve.severity),
        });
      }
      if (prev.kev !== cve.kev) {
        changelogRows.push({
          cveId: cve.cveId,
          field: "kev",
          oldValue: String(prev.kev),
          newValue: String(cve.kev),
        });
      }
      if (prev.hasPoc !== cve.hasPoc) {
        changelogRows.push({
          cveId: cve.cveId,
          field: "poc",
          oldValue: String(prev.hasPoc),
          newValue: String(cve.hasPoc),
        });
      }
    }

    await db
      .insert(schema.cves)
      .values({ ...cve, syncedAt: new Date() })
      .onConflictDoUpdate({
        target: schema.cves.cveId,
        set: { ...cve, syncedAt: new Date() },
      });
  }

  if (changelogRows.length > 0) {
    await db.insert(schema.cveChangelog).values(changelogRows);
  }

  // Upsert (not delete-then-insert) so re-syncing a CVE doesn't clobber a
  // reference row with stale data. Dedup by (cveId, url) within the batch
  // itself — a CVE can appear more than once across adjacent paginated
  // pages on a live dataset.
  const referenceRows = Array.from(
    new Map(
      batch
        .flatMap(({ cve, references }) =>
          references.map((ref) => ({
            cveId: cve.cveId,
            url: ref.url,
            source: ref.source,
            isPoc: ref.isPoc,
            tags: ref.tags,
          })),
        )
        .map((row) => [`${row.cveId} ${row.url}`, row]),
    ).values(),
  );
  if (referenceRows.length > 0) {
    await db
      .insert(schema.cveReferences)
      .values(referenceRows)
      .onConflictDoUpdate({
        target: [schema.cveReferences.cveId, schema.cveReferences.url],
        set: {
          source: sql`excluded.source`,
          tags: sql`excluded.tags`,
          // Upgrade-only: never flip an already-true isPoc back to false.
          isPoc: sql`${schema.cveReferences.isPoc} OR excluded.is_poc`,
        },
      });
  }

  return newIds;
}
