import { db, schema } from "@/lib/db";
import type { Severity } from "@/lib/db/schema";
import { and, asc, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";

export const SORT_KEYS = ["published", "cvss", "epss", "severity", "kev"] as const;
export type CveSortKey = (typeof SORT_KEYS)[number];
export type SortDir = "asc" | "desc";

export interface CveFeedFilters {
  search?: string;
  /** Narrower than `search` — matches only affected-product/CPE fields, for the REST API's `product` param. */
  product?: string;
  severities?: Severity[];
  hasPoc?: boolean;
  kevOnly?: boolean;
  /** Restrict to this exact set of CVE ids (used by the Tracked CVEs view). */
  cveIdIn?: string[];
  sortBy?: CveSortKey;
  sortDir?: SortDir;
  limit?: number;
  offset?: number;
}

function buildWhere(filters: CveFeedFilters): SQL | undefined {
  const clauses: SQL[] = [];

  if (filters.search) {
    const term = `%${filters.search}%`;
    clauses.push(
      or(
        ilike(schema.cves.cveId, term),
        ilike(schema.cves.summary, term),
        sql`${schema.cves.affectedProducts}::text ILIKE ${term}`,
        sql`${schema.cves.cpes}::text ILIKE ${term}`,
      )!,
    );
  }
  if (filters.product) {
    const term = `%${filters.product}%`;
    clauses.push(
      or(
        sql`${schema.cves.affectedProducts}::text ILIKE ${term}`,
        sql`${schema.cves.cpes}::text ILIKE ${term}`,
      )!,
    );
  }
  if (filters.severities && filters.severities.length > 0) {
    clauses.push(inArray(schema.cves.severity, filters.severities));
  }
  if (filters.hasPoc) {
    clauses.push(eq(schema.cves.hasPoc, true));
  }
  if (filters.kevOnly) {
    clauses.push(eq(schema.cves.kev, true));
  }
  if (filters.cveIdIn) {
    clauses.push(inArray(schema.cves.cveId, filters.cveIdIn.length > 0 ? filters.cveIdIn : ["__none__"]));
  }

  return clauses.length > 0 ? and(...clauses) : undefined;
}

function buildOrderBy(sortBy: CveSortKey = "published", sortDir: SortDir = "desc") {
  // sortDir is always exactly "asc" or "desc" (validated by callers before
  // reaching here), so sql.raw is safe — not user-arbitrary SQL injection.
  const dirRaw = sql.raw(sortDir);

  switch (sortBy) {
    // Postgres puts NULLs first in DESC order by default, which would push
    // un-scored CVEs to the top of a "highest first" sort — force them last
    // regardless of direction.
    case "cvss":
      return sql`${schema.cves.cvss} ${dirRaw} nulls last`;
    case "epss":
      return sql`${schema.cves.epss} ${dirRaw} nulls last`;
    case "kev":
      return sortDir === "asc" ? asc(schema.cves.kev) : desc(schema.cves.kev);
    case "severity":
      return sql`(case ${schema.cves.severity}
        when 'critical' then 4 when 'high' then 3 when 'medium' then 2 when 'low' then 1 else 0 end) ${dirRaw}`;
    case "published":
    default:
      return sql`${schema.cves.publishedTime} ${dirRaw} nulls last`;
  }
}

export async function listCves(filters: CveFeedFilters = {}) {
  const where = buildWhere(filters);
  const limit = filters.limit ?? 50;
  const offset = filters.offset ?? 0;

  const rows = await db
    .select()
    .from(schema.cves)
    .where(where)
    .orderBy(buildOrderBy(filters.sortBy, filters.sortDir))
    .limit(limit)
    .offset(offset);

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.cves)
    .where(where);

  return { rows, total: count };
}

export async function getCveById(cveId: string) {
  const [row] = await db.select().from(schema.cves).where(eq(schema.cves.cveId, cveId));
  return row ?? null;
}

export async function getCveReferences(cveId: string) {
  return db
    .select()
    .from(schema.cveReferences)
    .where(eq(schema.cveReferences.cveId, cveId));
}

export async function getCveChangelog(cveId: string) {
  return db
    .select()
    .from(schema.cveChangelog)
    .where(eq(schema.cveChangelog.cveId, cveId))
    .orderBy(desc(schema.cveChangelog.changedAt));
}

export interface FeedStats {
  total: number;
  critical: number;
  kev: number;
  newThisWeek: number;
}

export async function getFeedStats(): Promise<FeedStats> {
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const [row] = await db
    .select({
      total: sql<number>`count(*)::int`,
      critical: sql<number>`count(*) filter (where ${schema.cves.severity} = 'critical')::int`,
      kev: sql<number>`count(*) filter (where ${schema.cves.kev} = true)::int`,
      newThisWeek: sql<number>`count(*) filter (where ${schema.cves.publishedTime} >= ${sevenDaysAgo.toISOString()})::int`,
    })
    .from(schema.cves);

  return row ?? { total: 0, critical: 0, kev: 0, newThisWeek: 0 };
}

export interface SeverityCount {
  severity: Severity;
  count: number;
}

/**
 * Counts grouped by severity — pass `cveIdIn` to scope to a subset (e.g.
 * Tracked CVEs), and `sinceDays` to scope to CVEs published in the trailing
 * N days (null/omitted = all time).
 */
export async function getSeverityBreakdown(
  cveIdIn?: string[],
  sinceDays?: number | null,
): Promise<SeverityCount[]> {
  const clauses: SQL[] = [];
  if (cveIdIn) {
    clauses.push(inArray(schema.cves.cveId, cveIdIn.length > 0 ? cveIdIn : ["__none__"]));
  }
  if (sinceDays) {
    const since = new Date();
    since.setDate(since.getDate() - (sinceDays - 1));
    since.setHours(0, 0, 0, 0);
    clauses.push(sql`${schema.cves.publishedTime} >= ${since.toISOString()}`);
  }
  const where = clauses.length > 0 ? and(...clauses) : undefined;

  return db
    .select({
      severity: schema.cves.severity,
      count: sql<number>`count(*)::int`,
    })
    .from(schema.cves)
    .where(where)
    .groupBy(schema.cves.severity);
}

export interface DailyCount {
  day: string;
  count: number;
}

export type TrendGranularity = "day" | "month";

/**
 * Published-CVE counts bucketed by day or month for the trailing `periods`
 * buckets — pass `cveIdIn` to scope to a subset (e.g. Tracked CVEs).
 */
export async function getPublishedTrend(
  granularity: TrendGranularity,
  periods: number,
  cveIdIn?: string[],
): Promise<DailyCount[]> {
  const since = new Date();
  if (granularity === "month") {
    since.setDate(1);
    since.setMonth(since.getMonth() - (periods - 1));
  } else {
    since.setDate(since.getDate() - (periods - 1));
  }
  since.setHours(0, 0, 0, 0);

  const clauses: SQL[] = [sql`${schema.cves.publishedTime} >= ${since.toISOString()}`];
  if (cveIdIn) {
    clauses.push(inArray(schema.cves.cveId, cveIdIn.length > 0 ? cveIdIn : ["__none__"]));
  }

  // The format literal must be inlined via sql.raw (not bound as a `$n`
  // parameter) — Postgres requires GROUP BY/ORDER BY expressions to be
  // textually identical to the SELECT expression, and two equal-valued but
  // separately-bound parameters don't count as identical. Safe here since
  // granularity is our own narrow union, never user input.
  const bucketFormat = granularity === "month" ? "YYYY-MM" : "YYYY-MM-DD";
  const bucketExpr = sql<string>`to_char(${schema.cves.publishedTime}, ${sql.raw(`'${bucketFormat}'`)})`;

  return db
    .select({ day: bucketExpr, count: sql<number>`count(*)::int` })
    .from(schema.cves)
    .where(and(...clauses))
    .groupBy(bucketExpr)
    .orderBy(bucketExpr);
}

export async function getRelatedCvesByCwe(cweIds: string[], limit = 5) {
  if (cweIds.length === 0) return [];
  return db
    .select()
    .from(schema.cves)
    .where(sql`${schema.cves.cwe} ?| array[${sql.join(cweIds.map((c) => sql`${c}`), sql`, `)}]`)
    .orderBy(desc(schema.cves.cvss))
    .limit(limit);
}

export async function getLastSyncInfo() {
  const rows = await db
    .select()
    .from(schema.syncState)
    .orderBy(desc(schema.syncState.updatedAt))
    .limit(1);
  return rows[0] ?? null;
}

export function needsCweEnrichment(row: { cwe: string[] | null }) {
  return !row.cwe || row.cwe.length === 0;
}
