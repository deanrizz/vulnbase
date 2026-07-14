import "dotenv/config";
import { syncCveDateRange } from "@/lib/cve/syncEngine";
import {
  SYNC_KEYS,
  getSyncState,
  markSyncRunning,
  markSyncSuccess,
  markSyncError,
} from "@/lib/db/repo/syncState";
import { syncWatchlistAndAlert } from "@/lib/watchlist/alerting";
import { closeDb } from "@/lib/db";
import { startProgress, updateProgress, finishProgress, PROGRESS_KEYS } from "@/lib/progress/store";

function todayDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

/**
 * Runs one incremental sync: fetches CVEs modified since the last successful
 * sync (falling back to a 3-day lookback if this is the first incremental
 * run), upserts them, and advances the sync_state watermark.
 *
 * Uses NVD's last-modified date filter rather than published date — this
 * catches CVEs whose CVSS/KEV/CWE/etc. changed after initial publication,
 * not just newly-published ones.
 *
 * Returns the CVE ids that were newly inserted (not previously present) so
 * callers (e.g. the cron job, once watchlist alerting is wired up) can react.
 */
export async function runIncrementalSync() {
  const state = await getSyncState(SYNC_KEYS.incremental);
  const startDate = state?.lastRangeEnd
    ? state.lastRangeEnd.toISOString().slice(0, 10)
    : daysAgo(3);
  const endDate = todayDate();

  console.log(`[sync] incremental window (last-modified): ${startDate} .. ${endDate}`);

  await markSyncRunning(SYNC_KEYS.incremental);
  startProgress(PROGRESS_KEYS.cveSync, "CVEs fetched");
  try {
    const result = await syncCveDateRange(startDate, endDate, "modified", (progress) => {
      updateProgress(PROGRESS_KEYS.cveSync, progress.fetchedSoFar, progress.total);
    });
    await markSyncSuccess(SYNC_KEYS.incremental, {
      start: new Date(startDate),
      end: new Date(endDate),
    });
    console.log(
      `[sync] done. fetched=${result.totalFetched} upserted=${result.totalUpserted} new=${result.newCveIds.length}`,
    );

    const alertResult = await syncWatchlistAndAlert().catch((err) => {
      console.error("[sync] watchlist alerting failed:", err);
      return { alertsSent: 0, alertsFailed: 0 };
    });
    if (alertResult.alertsSent > 0 || alertResult.alertsFailed > 0) {
      console.log(
        `[sync] watchlist alerts: sent=${alertResult.alertsSent} failed=${alertResult.alertsFailed}`,
      );
    }

    return result;
  } catch (err) {
    await markSyncError(SYNC_KEYS.incremental, String(err));
    throw err;
  } finally {
    finishProgress(PROGRESS_KEYS.cveSync);
  }
}

if (require.main === module) {
  // Avoid process.exit() — see note in scripts/backfill.ts.
  runIncrementalSync()
    .catch((err) => {
      console.error("[sync] failed:", err);
      process.exitCode = 1;
    })
    .finally(() => closeDb());
}
