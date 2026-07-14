import { getSetting, setSetting } from "@/lib/db/repo/settings";
import type { CveSyncInterval } from "./cveSyncSchedule.types";

export type { CveSyncInterval } from "./cveSyncSchedule.types";
export { CVE_SYNC_INTERVAL_LABELS, cveSyncIntervalToCron } from "./cveSyncSchedule.types";

const SETTINGS_KEY = "cveSyncInterval";
const DEFAULT_INTERVAL: CveSyncInterval = "4h";

export async function getCveSyncInterval(): Promise<CveSyncInterval> {
  const stored = await getSetting<CveSyncInterval>(SETTINGS_KEY);
  return stored ?? DEFAULT_INTERVAL;
}

export async function setCveSyncInterval(interval: CveSyncInterval) {
  await setSetting(SETTINGS_KEY, interval);
}
