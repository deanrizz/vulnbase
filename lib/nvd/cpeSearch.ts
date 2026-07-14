import { nvdRateLimiterFor } from "./rateLimiter";
import { getNvdApiKey } from "@/lib/settings/nvd";
import type { NvdCveItem } from "./types";

const CPE_BASE_URL = "https://services.nvd.nist.gov/rest/json/cpes/2.0";
const CVE_BASE_URL = "https://services.nvd.nist.gov/rest/json/cves/2.0";

interface NvdCpeDictResponse {
  totalResults: number;
  products: Array<{ cpe: { cpeName: string; deprecated: boolean } }>;
}

const CPE_PAGE_SIZE = 2000;
// NVD's keyword search returns matches in an order that is NOT filtered for
// relevance/currency or de-duplicated across renames — a long-lived product
// can have been renamed more than once (e.g. nginx: igor_sysoev:nginx ->
// nginx:nginx -> f5:nginx, with only the last non-deprecated), and the
// current name can sit thousands of entries deep in the result stream. Scan
// a bounded but generous number of raw items so that still surfaces.
const CPE_MAX_SCANNED = 4 * CPE_PAGE_SIZE;

/** Paginates the CPE dictionary keyword search, yielding non-deprecated CPE names up to maxScanned raw items inspected. */
async function* paginateNonDeprecatedCpes(keyword: string, maxScanned: number): AsyncGenerator<string> {
  let startIndex = 0;
  let scanned = 0;

  while (scanned < maxScanned) {
    const apiKey = await getNvdApiKey();
    await nvdRateLimiterFor(Boolean(apiKey)).acquire();

    const url = new URL(CPE_BASE_URL);
    url.searchParams.set("keywordSearch", keyword);
    url.searchParams.set("resultsPerPage", String(CPE_PAGE_SIZE));
    url.searchParams.set("startIndex", String(startIndex));

    const headers: Record<string, string> = { Accept: "application/json" };
    if (apiKey) headers["apiKey"] = apiKey;

    const res = await fetch(url.toString(), { headers, cache: "no-store" });
    if (!res.ok) {
      if (res.status === 404) return;
      throw new Error(`NVD CPE search failed: ${res.status} ${res.statusText}`);
    }

    const data = (await res.json()) as NvdCpeDictResponse;
    const products = data.products ?? [];
    for (const p of products) {
      if (!p.cpe.deprecated) yield p.cpe.cpeName;
    }

    scanned += products.length;
    startIndex += products.length;
    if (products.length === 0 || startIndex >= data.totalResults) return;
  }
}

/** GET /rest/json/cpes/2.0?keywordSearch=... — CPE 2.3 dictionary lookup, for the "+ Add Technology" flow. */
export async function searchNvdCpes(keyword: string, limit = 200): Promise<string[]> {
  const found: string[] = [];
  for await (const cpe of paginateNonDeprecatedCpes(keyword, CPE_MAX_SCANNED)) {
    found.push(cpe);
    if (found.length >= limit) break;
  }
  return found;
}

export interface VendorProduct {
  part: string; // a | o | h
  vendor: string;
  product: string;
  display: string; // "Red Hat Keycloak"
}

/**
 * Searches the CPE dictionary and collapses results to unique vendor:product
 * pairs (dropping the per-version noise) — used to let the user pick the
 * right product once, then type any version themselves rather than picking
 * a specific version string out of a long CPE list. Scans the full raw
 * budget (not capped by raw-item count) since a product's *current* vendor
 * name can sit deep in an unsorted, rename-polluted result stream.
 */
export async function searchNvdVendorProducts(keyword: string, limit = 30): Promise<VendorProduct[]> {
  const humanize = (s: string) => s.replace(/_/g, " ").trim();
  const seen = new Map<string, VendorProduct>();

  for await (const cpe of paginateNonDeprecatedCpes(keyword, CPE_MAX_SCANNED)) {
    const [, , part, vendor, product] = cpe.split(":");
    if (!part || !vendor || !product) continue;
    const key = `${part}:${vendor}:${product}`;
    if (!seen.has(key)) {
      seen.set(key, { part, vendor, product, display: `${humanize(vendor)} ${humanize(product)}` });
      if (seen.size >= limit) break;
    }
  }

  return Array.from(seen.values());
}

/** Builds a CPE 2.3 string for an arbitrary version — NVD matches CVEs against version-range configs server-side, so this works even for a version never registered in the CPE dictionary. */
export function buildCpe23(part: string, vendor: string, product: string, version: string): string {
  return `cpe:2.3:${part}:${vendor}:${product}:${version}:*:*:*:*:*:*:*`;
}

interface NvdCveByCpeResponse {
  totalResults: number;
  vulnerabilities: Array<{ cve: NvdCveItem }>;
}

/**
 * GET /rest/json/cves/2.0?cpeName=... (or ?virtualMatchString=... for a
 * wildcarded version, e.g. "*" meaning "any version") — CVEs matching a
 * specific CPE 2.3 string, paginated. NVD rejects a literal "*" version
 * under `cpeName` (404 "Invalid cpeName parameter") — `virtualMatchString`
 * is the param that actually supports wildcard/range matching.
 */
export async function fetchNvdCvesByCpe(cpeName: string, maxResults = 2000): Promise<NvdCveItem[]> {
  const version = cpeName.split(":")[5];
  const isWildcardVersion = !version || version === "*";
  const matchParam = isWildcardVersion ? "virtualMatchString" : "cpeName";

  const items: NvdCveItem[] = [];
  let startIndex = 0;

  for (;;) {
    const apiKey = await getNvdApiKey();
    await nvdRateLimiterFor(Boolean(apiKey)).acquire();

    const url = new URL(CVE_BASE_URL);
    url.searchParams.set(matchParam, cpeName);
    url.searchParams.set("resultsPerPage", "2000");
    url.searchParams.set("startIndex", String(startIndex));

    const headers: Record<string, string> = { Accept: "application/json" };
    if (apiKey) headers["apiKey"] = apiKey;

    const res = await fetch(url.toString(), { headers, cache: "no-store" });
    if (!res.ok) {
      throw new Error(`NVD CVE-by-CPE request failed: ${res.status} ${res.statusText}`);
    }

    const data = (await res.json()) as NvdCveByCpeResponse;
    const page = data.vulnerabilities.map((v) => v.cve);
    items.push(...page);

    startIndex += page.length;
    if (page.length === 0 || startIndex >= data.totalResults || items.length >= maxResults) break;
  }

  return items;
}
