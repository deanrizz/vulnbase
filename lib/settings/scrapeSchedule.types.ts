/** Pure types/constants only — no server-only imports, so client components can import this safely. */

export type ScrapeInterval = "15m" | "hourly" | "6h" | "daily";

export const SCRAPE_INTERVAL_LABELS: Record<ScrapeInterval, string> = {
  "15m": "Every 15 minutes",
  hourly: "Hourly",
  "6h": "Every 6 hours",
  daily: "Daily",
};

const CRON_MAP: Record<ScrapeInterval, string> = {
  "15m": "*/15 * * * *",
  hourly: "7 * * * *",
  "6h": "0 */6 * * *",
  daily: "0 3 * * *",
};

export function scrapeIntervalToCron(interval: ScrapeInterval): string {
  return CRON_MAP[interval];
}
