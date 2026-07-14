import { nvdRateLimiterFor } from "./rateLimiter";
import { getNvdApiKey } from "@/lib/settings/nvd";
import type { NvdCveItem } from "./types";

const BASE_URL = "https://services.nvd.nist.gov/rest/json/cves/2.0";
const RESULTS_PER_PAGE = 2000;
// NVD rejects date ranges longer than 120 days in a single request.
const MAX_RANGE_DAYS = 120;

export type NvdDateMode = "published" | "modified";

interface NvdBulkResponse {
  totalResults: number;
  vulnerabilities: Array<{ cve: NvdCveItem }>;
}

async function fetchPage(
  startDate: string,
  endDate: string,
  startIndex: number,
  mode: NvdDateMode,
  resultsPerPage: number = RESULTS_PER_PAGE,
): Promise<NvdBulkResponse> {
  const apiKey = await getNvdApiKey();
  await nvdRateLimiterFor(Boolean(apiKey)).acquire();

  const url = new URL(BASE_URL);
  const [startParam, endParam] =
    mode === "published" ? ["pubStartDate", "pubEndDate"] : ["lastModStartDate", "lastModEndDate"];
  url.searchParams.set(startParam, `${startDate}T00:00:00.000`);
  url.searchParams.set(endParam, `${endDate}T23:59:59.999`);
  url.searchParams.set("resultsPerPage", String(resultsPerPage));
  url.searchParams.set("startIndex", String(startIndex));

  const headers: Record<string, string> = { Accept: "application/json" };
  if (apiKey) headers["apiKey"] = apiKey;

  const res = await fetch(url.toString(), { headers, cache: "no-store" });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`NVD bulk request failed: ${res.status} ${res.statusText} ${body}`);
  }
  return (await res.json()) as NvdBulkResponse;
}

/** Splits a date range into <=120-day chunks (NVD's per-request limit). */
function chunkDateRange(startDate: string, endDate: string): Array<[string, string]> {
  const chunks: Array<[string, string]> = [];
  let cursor = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T00:00:00.000Z`);

  while (cursor <= end) {
    const chunkEnd = new Date(cursor);
    chunkEnd.setUTCDate(chunkEnd.getUTCDate() + MAX_RANGE_DAYS - 1);
    const actualEnd = chunkEnd > end ? end : chunkEnd;
    chunks.push([cursor.toISOString().slice(0, 10), actualEnd.toISOString().slice(0, 10)]);
    cursor = new Date(actualEnd);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return chunks;
}

/**
 * Paginates NVD's bulk CVE search over a date range, yielding pages of raw
 * CVE items. Ranges over 120 days are automatically chunked into sequential
 * sub-requests. `mode: "modified"` is the right choice for incremental sync
 * (catches CVSS/KEV/etc. updates on existing CVEs, not just new ones).
 */
export async function* paginateNvdCvesByDateRange(
  startDate: string,
  endDate: string,
  mode: NvdDateMode = "published",
): AsyncGenerator<NvdCveItem[]> {
  for (const [chunkStart, chunkEnd] of chunkDateRange(startDate, endDate)) {
    let startIndex = 0;
    for (;;) {
      const page = await fetchPage(chunkStart, chunkEnd, startIndex, mode);
      const items = page.vulnerabilities.map((v) => v.cve);
      if (items.length === 0) break;
      yield items;
      startIndex += items.length;
      if (startIndex >= page.totalResults) break;
    }
  }
}

/**
 * Sum of totalResults across all chunks — for volume estimation before a
 * full fetch. Requests resultsPerPage=1 (we only need the envelope's
 * totalResults, not the records) — asking for a full 2000-record page just
 * to read a count is needlessly slow (multi-MB response for a wide range).
 */
export async function countNvdCvesByDateRange(
  startDate: string,
  endDate: string,
  mode: NvdDateMode = "published",
): Promise<number> {
  let total = 0;
  for (const [chunkStart, chunkEnd] of chunkDateRange(startDate, endDate)) {
    const page = await fetchPage(chunkStart, chunkEnd, 0, mode, 1);
    total += page.totalResults;
  }
  return total;
}
