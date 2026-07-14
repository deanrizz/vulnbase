import { getSetting, setSetting } from "@/lib/db/repo/settings";
import type { ScrapeInterval } from "./scrapeSchedule.types";

export type { ScrapeInterval } from "./scrapeSchedule.types";
export { SCRAPE_INTERVAL_LABELS, scrapeIntervalToCron } from "./scrapeSchedule.types";

const SETTINGS_KEY = "scrapeInterval";
const DEFAULT_INTERVAL: ScrapeInterval = "6h";

export async function getScrapeInterval(): Promise<ScrapeInterval> {
  const stored = await getSetting<ScrapeInterval>(SETTINGS_KEY);
  return stored ?? DEFAULT_INTERVAL;
}

export async function setScrapeInterval(interval: ScrapeInterval) {
  await setSetting(SETTINGS_KEY, interval);
}
