import "dotenv/config";
import { countNvdCvesByDateRange } from "@/lib/nvd/bulkClient";
import { syncCveDateRange } from "@/lib/cve/syncEngine";
import { SYNC_KEYS, markSyncRunning, markSyncSuccess, markSyncError } from "@/lib/db/repo/syncState";
import { getNvdApiKey } from "@/lib/settings/nvd";
import { closeDb } from "@/lib/db";
import { formatNumber } from "@/lib/format";

function defaultStartDate(): string {
  const d = new Date();
  d.setMonth(d.getMonth() - 3); // default backfill window: 3 months
  return d.toISOString().slice(0, 10);
}

function todayDate(): string {
  return new Date().toISOString().slice(0, 10);
}

async function main() {
  const startDate = process.env.CVE_BACKFILL_START_DATE || defaultStartDate();
  const endDate = process.env.CVE_BACKFILL_END_DATE || todayDate();
  const dryRun = process.argv.includes("--dry-run");

  console.log(`[backfill] window: ${startDate} .. ${endDate} (source: NVD)`);

  const count = await countNvdCvesByDateRange(startDate, endDate, "published");
  const hasKey = Boolean(await getNvdApiKey());
  const pages = Math.ceil(count / 2000);
  // NVD's own server-side response time dominates for large resultsPerPage
  // (observed ~40s for 500 records on a wide range) — rate-limit wait time
  // is not the bottleneck once keyed. ~90s/page is a realistic estimate.
  const estimatedMinutes = (pages * 90) / 60;
  console.log(
    `[backfill] NVD reports ~${formatNumber(count)} CVEs in this window ` +
      `(est. ${estimatedMinutes.toFixed(0)} min across ${pages} page(s), ${hasKey ? "keyed" : "unkeyed"} rate limit — ` +
      `NVD's bulk endpoint is inherently slow for large pages, this is expected).`,
  );

  if (dryRun) {
    console.log("[backfill] --dry-run passed, exiting without fetching.");
    return;
  }

  if (count > 20000) {
    console.warn(
      `[backfill] WARNING: ${formatNumber(count)} CVEs is a large volume. Consider narrowing ` +
        `CVE_BACKFILL_START_DATE/CVE_BACKFILL_END_DATE, or re-run with --dry-run first to confirm scope.`,
    );
  }

  await markSyncRunning(SYNC_KEYS.backfill);
  try {
    const result = await syncCveDateRange(startDate, endDate, "published", (progress) => {
      console.log(
        `[backfill] page ${progress.pagesFetched}, ${formatNumber(progress.fetchedSoFar)} fetched so far...`,
      );
    });
    await markSyncSuccess(SYNC_KEYS.backfill, {
      start: new Date(startDate),
      end: new Date(endDate),
    });
    console.log(
      `[backfill] done. fetched=${result.totalFetched} upserted=${result.totalUpserted} new=${result.newCveIds.length}`,
    );
  } catch (err) {
    await markSyncError(SYNC_KEYS.backfill, String(err));
    throw err;
  }
}

// Note: we deliberately avoid process.exit() here — calling it right after a
// fetch() on this platform/Node combo trips a libuv assertion on shutdown.
// Setting exitCode and closing the DB pool lets the event loop drain naturally.
main()
  .catch((err) => {
    console.error("[backfill] failed:", err);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
