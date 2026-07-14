import cron, { type ScheduledTask } from "node-cron";
import { runIncrementalSync } from "@/scripts/sync";
import { importFromRssSources } from "@/lib/db/repo/writeups";
import { getScrapeInterval, scrapeIntervalToCron } from "@/lib/settings/scrapeSchedule";
import { getCveSyncInterval, cveSyncIntervalToCron } from "@/lib/settings/cveSyncSchedule";
import { sendWeeklyDigest } from "@/lib/telegram/weeklyDigest";

// Monday 09:00 server-local time — fixed (not user-configurable, unlike the
// two jobs above), since "weekly" is what was asked for rather than a
// tunable interval.
const WEEKLY_DIGEST_CRON = "0 9 * * 1";

let started = false;
let cveTask: ScheduledTask | null = null;
let rssTask: ScheduledTask | null = null;

/**
 * Starts the recurring CVE incremental sync + RSS writeup import jobs.
 * Idempotent per process. Both intervals live in app_settings (Settings page)
 * and can be changed at runtime via rescheduleCveSync/rescheduleRssImport —
 * no server restart needed.
 *
 * No separate background enrichment job — CVE ingestion is NVD-sourced
 * directly, so CWE/CPE/CVSS-vector/references are populated in full at
 * insert time. (lib/cve/bulkEnrichment.ts + `npm run cve:enrich` still exist
 * as a manual repair tool if a CVE ever ends up with partial data.)
 */
export async function startScheduler() {
  if (started) return;
  started = true;

  await rescheduleCveSync();
  await rescheduleRssImport();

  cron.schedule(WEEKLY_DIGEST_CRON, () => {
    sendWeeklyDigest().catch((err) => console.error("[cron] weekly digest failed:", err));
  });
  console.log(`[cron] Weekly Watchlist digest scheduled: "${WEEKLY_DIGEST_CRON}" (Mondays 09:00)`);
}

export async function rescheduleCveSync() {
  cveTask?.stop();

  const interval = await getCveSyncInterval();
  const expr = cveSyncIntervalToCron(interval);
  if (!cron.validate(expr)) {
    console.error(`[cron] invalid cron expression "${expr}" for CVE sync interval "${interval}", not scheduled`);
    return;
  }

  cveTask = cron.schedule(expr, () => {
    runIncrementalSync().catch((err) => console.error("[cron] incremental sync failed:", err));
  });
  console.log(`[cron] CVE incremental sync scheduled: "${expr}" (${interval})`);
}

export async function rescheduleRssImport() {
  rssTask?.stop();

  const interval = await getScrapeInterval();
  const expr = scrapeIntervalToCron(interval);
  if (!cron.validate(expr)) {
    console.error(`[cron] invalid cron expression "${expr}" for RSS import interval "${interval}", not scheduled`);
    return;
  }

  rssTask = cron.schedule(expr, () => {
    importFromRssSources().catch((err) => console.error("[cron] RSS import failed:", err));
  });
  console.log(`[cron] RSS writeup import scheduled: "${expr}" (${interval})`);
}
