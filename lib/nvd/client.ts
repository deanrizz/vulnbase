import { nvdRateLimiterFor } from "./rateLimiter";
import { getNvdApiKey } from "@/lib/settings/nvd";
import {
  extractCwe,
  extractCpes,
  extractCpeRanges,
  extractReferences,
  extractCvssScores,
  extractAffectedFallback,
} from "./extract";
import type { NvdEnrichedReference } from "./extract";
import type { NvdCveResponse } from "./types";
import type { CpeRange } from "@/lib/db/schema";

const BASE_URL = "https://services.nvd.nist.gov/rest/json/cves/2.0";

export interface NvdEnrichment {
  cwe: string[] | null;
  cvssVector: string | null;
  cpes: string[] | null;
  cpeRanges: CpeRange[];
  references: NvdEnrichedReference[];
  /** CNA-submitted vendor/product list, for CVEs NVD hasn't assigned CPEs to yet — see extractAffectedFallback. */
  affectedFallback: string[];
}

export type { NvdEnrichedReference };

/**
 * Lazily enrich a single CVE from NVD: CWE classification, CVSS vector, full
 * CPE list, and tagged references. Used as a defensive fallback for any CVE
 * that somehow lacks this data (the primary NVD bulk ingestion pipeline
 * populates it directly at insert time). Best-effort — callers should treat
 * failures as "no enrichment available" rather than fatal.
 */
export async function fetchNvdEnrichment(cveId: string): Promise<NvdEnrichment | null> {
  const apiKey = await getNvdApiKey();
  await nvdRateLimiterFor(Boolean(apiKey)).acquire();

  const url = new URL(BASE_URL);
  url.searchParams.set("cveId", cveId);

  const headers: Record<string, string> = { Accept: "application/json" };
  if (apiKey) headers["apiKey"] = apiKey;

  const res = await fetch(url.toString(), { headers, cache: "no-store" });
  if (!res.ok) {
    if (res.status === 404) return null;
    throw new Error(`NVD request failed: ${res.status} ${res.statusText}`);
  }

  const data = (await res.json()) as NvdCveResponse;
  const item = data.vulnerabilities?.[0]?.cve;
  if (!item) return null;

  return {
    cwe: extractCwe(item),
    cvssVector: extractCvssScores(item).cvssVector,
    cpes: extractCpes(item),
    cpeRanges: extractCpeRanges(item),
    references: extractReferences(item),
    affectedFallback: extractAffectedFallback(item),
  };
}
