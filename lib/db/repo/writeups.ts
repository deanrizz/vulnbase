import { db, schema } from "@/lib/db";
import type { ContentBlock } from "@/lib/db/schema";
import { and, asc, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { fetchOpenGraphMetadata } from "@/lib/writeups/opengraph";
import { fetchRssFeedItems } from "@/lib/writeups/rss";
import { extractArticleContent, excerptFromBlocks } from "@/lib/writeups/extractContent";
import { autoTagVulnClasses } from "@/lib/writeups/vulnClass";
import { listRssSources, resolveFeedUrl } from "@/lib/settings/rssSources";
import { SYNC_KEYS, markSyncRunning, markSyncDone, markSyncError } from "@/lib/db/repo/syncState";
import { assertPublicHttpUrl } from "@/lib/security/ssrfGuard";
import { startProgress, updateProgress, finishProgress, PROGRESS_KEYS } from "@/lib/progress/store";

export const WRITEUP_SORT_KEYS = ["published", "title"] as const;
export type WriteupSortKey = (typeof WRITEUP_SORT_KEYS)[number];
export type SortDir = "asc" | "desc";

export interface WriteupFilters {
  tag?: string;
  search?: string;
  sortBy?: WriteupSortKey;
  sortDir?: SortDir;
  limit?: number;
  offset?: number;
}

function buildOrderBy(sortBy: WriteupSortKey = "published", sortDir: SortDir = "desc") {
  const dir = sortDir === "asc" ? asc : desc;
  if (sortBy === "title") return dir(schema.writeups.title);
  // Postgres sorts NULLs first in DESC by default — push un-dated writeups
  // (e.g. mid-import) to the end regardless of direction.
  const dirRaw = sql.raw(sortDir);
  return sql`${schema.writeups.publishedDate} ${dirRaw} nulls last`;
}

export async function listWriteups(filters: WriteupFilters = {}) {
  const clauses: SQL[] = [];
  if (filters.tag) {
    clauses.push(sql`${schema.writeups.tags} ? ${filters.tag}`);
  }
  if (filters.search) {
    const term = `%${filters.search}%`;
    clauses.push(
      or(
        ilike(schema.writeups.title, term),
        ilike(schema.writeups.excerpt, term),
        sql`${schema.writeups.tags}::text ILIKE ${term}`,
      )!,
    );
  }
  const where = clauses.length > 0 ? and(...clauses) : undefined;

  const rows = await db
    .select()
    .from(schema.writeups)
    .where(where)
    .orderBy(buildOrderBy(filters.sortBy, filters.sortDir))
    .limit(filters.limit ?? 50)
    .offset(filters.offset ?? 0);

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.writeups)
    .where(where);

  return { rows, total: count };
}

export async function getWriteupById(id: string) {
  const [row] = await db.select().from(schema.writeups).where(eq(schema.writeups.id, id));
  return row ?? null;
}

function faviconInitialFor(siteName: string | null, url: string): string {
  const source = siteName || new URL(url).hostname.replace(/^www\./, "");
  return source.charAt(0).toUpperCase();
}

/** Fetches OG metadata for a submitted URL and stores a manually-curated writeup entry. */
export async function addManualWriteup(url: string): Promise<{ row: typeof schema.writeups.$inferSelect; isNew: boolean }> {
  // Fail fast with a clear message here rather than letting a blocked URL
  // surface as a confusing "extraction failed" further down the pipeline.
  await assertPublicHttpUrl(url);

  const existing = await db.select().from(schema.writeups).where(eq(schema.writeups.url, url));
  if (existing.length > 0) return { row: existing[0], isNew: false };

  // OG metadata and full-content extraction are independent — a hiccup in
  // one (e.g. a site blocking the plain metadata fetch but not Freedium)
  // shouldn't fail a submission that otherwise has everything it needs.
  const [ogResult, extracted] = await Promise.all([
    fetchOpenGraphMetadata(url).catch((err) => {
      console.error(`[addManualWriteup] OG metadata fetch failed for ${url}:`, err);
      return null;
    }),
    extractArticleContent(url),
  ]);
  const og = ogResult ?? {
    title: new URL(url).hostname,
    siteName: new URL(url).hostname.replace(/^www\./, ""),
    description: null,
    author: null,
  };
  const contentBlocks: ContentBlock[] =
    extracted?.blocks ?? (og.description ? [{ type: "paragraph", text: og.description }] : []);
  const excerpt = (extracted ? excerptFromBlocks(extracted.blocks) : null) ?? og.description ?? null;
  const tags = autoTagVulnClasses(`${og.title} ${excerpt ?? ""}`);

  const [row] = await db
    .insert(schema.writeups)
    .values({
      title: og.title,
      source: og.siteName,
      author: og.author,
      url,
      publishedDate: new Date(),
      excerpt,
      tags,
      origin: "manually_curated",
      contentBlocks,
      contentSource: extracted?.source ?? "none",
      faviconInitial: faviconInitialFor(og.siteName, url),
    })
    .returning();

  return { row, isNew: true };
}

/** Pulls all configured RSS sources and upserts new items (deduped by URL) as auto-imported writeups. */
export async function importFromRssSources(): Promise<{ imported: number; failed: number }> {
  await markSyncRunning(SYNC_KEYS.rssImport);
  startProgress(PROGRESS_KEYS.rssImport, "writeups checked");

  const sources = await listRssSources();
  let imported = 0;
  let failed = 0;
  let processed = 0;
  let knownTotal = 0;

  for (const source of sources) {
    const feedUrl = resolveFeedUrl(source);
    try {
      const items = await fetchRssFeedItems(feedUrl);
      knownTotal += items.length;
      updateProgress(PROGRESS_KEYS.rssImport, processed, knownTotal);

      const existingUrls = new Set(
        items.length > 0
          ? (
              await db
                .select({ url: schema.writeups.url })
                .from(schema.writeups)
                .where(inArray(schema.writeups.url, items.map((i) => i.url)))
            ).map((r) => r.url)
          : [],
      );

      for (const item of items) {
        // Skip the (network-bound) full-article fetch for posts we already have.
        if (existingUrls.has(item.url)) {
          processed++;
          updateProgress(PROGRESS_KEYS.rssImport, processed, knownTotal);
          continue;
        }

        // RSS only ever gives a one-line teaser (Medium's feeds especially) —
        // fetch the actual article and extract its real body via Readability.
        // Falls back to the RSS excerpt as a single paragraph if that fails.
        const extracted = await extractArticleContent(item.url);
        const contentBlocks: ContentBlock[] =
          extracted?.blocks ?? (item.excerpt ? [{ type: "paragraph", text: item.excerpt }] : []);
        const excerpt = (extracted ? excerptFromBlocks(extracted.blocks) : null) ?? item.excerpt;

        const tags = autoTagVulnClasses(`${item.title} ${excerpt ?? ""}`);

        const result = await db
          .insert(schema.writeups)
          .values({
            title: item.title,
            source: item.source,
            author: item.author,
            url: item.url,
            publishedDate: item.publishedDate,
            excerpt,
            tags,
            origin: "auto_imported",
            contentBlocks,
            contentSource: extracted?.source ?? "none",
            faviconInitial: item.source.charAt(0).toUpperCase(),
          })
          .onConflictDoNothing({ target: schema.writeups.url })
          .returning({ id: schema.writeups.id });

        if (result.length > 0) imported++;
        processed++;
        updateProgress(PROGRESS_KEYS.rssImport, processed, knownTotal);
      }
    } catch (err) {
      console.error(`[rss-import] failed for ${feedUrl}:`, err);
      failed++;
    }
  }

  finishProgress(PROGRESS_KEYS.rssImport);

  if (failed > 0 && imported === 0) {
    await markSyncError(SYNC_KEYS.rssImport, `${failed} feed(s) failed`);
  } else {
    await markSyncDone(SYNC_KEYS.rssImport);
  }

  return { imported, failed };
}
