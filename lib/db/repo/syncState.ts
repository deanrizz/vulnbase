import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";

export const SYNC_KEYS = {
  incremental: "cve_incremental_sync",
  backfill: "cve_backfill",
  rssImport: "rss_import",
  weeklyDigest: "weekly_digest",
} as const;

export async function getSyncState(key: string) {
  const [row] = await db.select().from(schema.syncState).where(eq(schema.syncState.key, key));
  return row ?? null;
}

export async function markSyncRunning(key: string) {
  await db
    .insert(schema.syncState)
    .values({ key, status: "running", updatedAt: new Date() })
    .onConflictDoUpdate({
      target: schema.syncState.key,
      set: { status: "running", lastError: null, updatedAt: new Date() },
    });
}

export async function markSyncSuccess(
  key: string,
  range: { start: Date; end: Date },
) {
  await db
    .insert(schema.syncState)
    .values({
      key,
      status: "idle",
      lastSyncedAt: new Date(),
      lastRangeStart: range.start,
      lastRangeEnd: range.end,
      lastError: null,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: schema.syncState.key,
      set: {
        status: "idle",
        lastSyncedAt: new Date(),
        lastRangeStart: range.start,
        lastRangeEnd: range.end,
        lastError: null,
        updatedAt: new Date(),
      },
    });
}

/** For jobs with no meaningful date range (e.g. RSS import) — just stamps lastSyncedAt. */
export async function markSyncDone(key: string) {
  await db
    .insert(schema.syncState)
    .values({ key, status: "idle", lastSyncedAt: new Date(), lastError: null, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: schema.syncState.key,
      set: { status: "idle", lastSyncedAt: new Date(), lastError: null, updatedAt: new Date() },
    });
}

export async function markSyncError(key: string, error: string) {
  await db
    .insert(schema.syncState)
    .values({ key, status: "error", lastError: error, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: schema.syncState.key,
      set: { status: "error", lastError: error, updatedAt: new Date() },
    });
}
