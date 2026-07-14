import type { DailyCount, TrendGranularity } from "@/lib/db/repo/cveQueries";

export type TrendRange = "7d" | "30d" | "90d" | "12m";

export const TREND_RANGES: TrendRange[] = ["7d", "30d", "90d", "12m"];
export const DEFAULT_TREND_RANGE: TrendRange = "30d";

export const TREND_RANGE_CONFIG: Record<
  TrendRange,
  { label: string; granularity: TrendGranularity; periods: number }
> = {
  "7d": { label: "7D", granularity: "day", periods: 7 },
  "30d": { label: "30D", granularity: "day", periods: 30 },
  "90d": { label: "90D", granularity: "day", periods: 90 },
  "12m": { label: "12M", granularity: "month", periods: 12 },
};

export function isTrendRange(value: string | undefined): value is TrendRange {
  return !!value && (TREND_RANGES as string[]).includes(value);
}

/** Fills gaps in a sparse bucket->count series so a trend chart gets a continuous X axis. */
export function fillTrend(data: DailyCount[], range: TrendRange): DailyCount[] {
  const { granularity, periods } = TREND_RANGE_CONFIG[range];
  const byBucket = new Map(data.map((d) => [d.day, d.count]));
  const out: DailyCount[] = [];
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);

  if (granularity === "month") {
    cursor.setDate(1);
    cursor.setMonth(cursor.getMonth() - (periods - 1));
    for (let i = 0; i < periods; i++) {
      const key = cursor.toISOString().slice(0, 7);
      out.push({ day: key, count: byBucket.get(key) ?? 0 });
      cursor.setMonth(cursor.getMonth() + 1);
    }
  } else {
    cursor.setDate(cursor.getDate() - (periods - 1));
    for (let i = 0; i < periods; i++) {
      const key = cursor.toISOString().slice(0, 10);
      out.push({ day: key, count: byBucket.get(key) ?? 0 });
      cursor.setDate(cursor.getDate() + 1);
    }
  }
  return out;
}

export type WindowRange = "all" | "7d" | "30d" | "90d";

export const WINDOW_RANGES: WindowRange[] = ["all", "7d", "30d", "90d"];
export const DEFAULT_WINDOW_RANGE: WindowRange = "all";

export const WINDOW_RANGE_CONFIG: Record<WindowRange, { label: string; days: number | null }> = {
  all: { label: "All", days: null },
  "7d": { label: "7D", days: 7 },
  "30d": { label: "30D", days: 30 },
  "90d": { label: "90D", days: 90 },
};

export function isWindowRange(value: string | undefined): value is WindowRange {
  return !!value && (WINDOW_RANGES as string[]).includes(value);
}

/** Rounds a max value up to a "clean" axis ceiling (1/2/5 * 10^n). */
export function niceCeiling(max: number): number {
  if (max <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(max));
  const normalized = max / magnitude;
  const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return step * magnitude;
}
