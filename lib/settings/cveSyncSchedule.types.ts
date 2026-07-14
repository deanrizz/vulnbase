/** Pure types/constants only — no server-only imports, so client components can import this safely. */

export type CveSyncInterval = "15m" | "hourly" | "4h" | "6h" | "daily";

export const CVE_SYNC_INTERVAL_LABELS: Record<CveSyncInterval, string> = {
  "15m": "Every 15 minutes",
  hourly: "Hourly",
  "4h": "Every 4 hours",
  "6h": "Every 6 hours",
  daily: "Daily",
};

const CRON_MAP: Record<CveSyncInterval, string> = {
  "15m": "*/15 * * * *",
  hourly: "3 * * * *",
  "4h": "0 */4 * * *",
  "6h": "0 */6 * * *",
  daily: "0 2 * * *",
};

export function cveSyncIntervalToCron(interval: CveSyncInterval): string {
  return CRON_MAP[interval];
}
