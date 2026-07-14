/** Pure extraction helpers over a raw NVD CVE item — shared by the single-CVE lazy client and the bulk ingestion normalizer. */
import type { NvdCveItem } from "./types";
import type { CpeRange } from "@/lib/db/schema";

export function extractCwe(item: NvdCveItem): string[] | null {
  const values = (item.weaknesses ?? [])
    .flatMap((w) => w.description)
    .filter((d) => d.lang === "en")
    .map((d) => d.value)
    .filter((v) => v.startsWith("CWE-"));
  const unique = Array.from(new Set(values));
  return unique.length > 0 ? unique : null;
}

export function extractCpes(item: NvdCveItem): string[] {
  const values = (item.configurations ?? [])
    .flatMap((c) => c.nodes)
    .flatMap((n) => n.cpeMatch)
    .filter((m) => m.vulnerable)
    .map((m) => m.criteria);
  return Array.from(new Set(values));
}

/**
 * Extracts affected-version *ranges*, not just flat CPE strings. NVD often
 * gives a wildcarded CPE (version "*") paired with
 * versionStart/EndIncluding/Excluding fields carrying the real affected
 * range — `extractCpes` alone discards that, leaving no version info for
 * exactly the CPEs that need it most.
 */
export function extractCpeRanges(item: NvdCveItem): CpeRange[] {
  const matches = (item.configurations ?? [])
    .flatMap((c) => c.nodes)
    .flatMap((n) => n.cpeMatch)
    .filter((m) => m.vulnerable);

  const seen = new Map<string, CpeRange>();
  for (const m of matches) {
    const key = `${m.criteria}|${m.versionStartIncluding ?? ""}|${m.versionStartExcluding ?? ""}|${m.versionEndIncluding ?? ""}|${m.versionEndExcluding ?? ""}`;
    if (!seen.has(key)) {
      seen.set(key, {
        criteria: m.criteria,
        versionStartIncluding: m.versionStartIncluding ?? null,
        versionStartExcluding: m.versionStartExcluding ?? null,
        versionEndIncluding: m.versionEndIncluding ?? null,
        versionEndExcluding: m.versionEndExcluding ?? null,
      });
    }
  }
  return Array.from(seen.values());
}

/**
 * Fallback affected-product list from the CNA-submitted `affected` field
 * (CVE JSON 5.0), for CVEs that don't have CPE configurations yet — a very
 * new CVE (still `vulnStatus: "Received"`) typically has this from the
 * moment it's published, since it's part of the original record, while
 * NVD's own CPE analysis can take anywhere from hours to months to land.
 * Only entries explicitly marked "affected" are included (a CNA can list
 * "unaffected" versions in the same array — a patched sub-range carved out
 * of an otherwise-affected range — including those would be wrong).
 */
export function extractAffectedFallback(item: NvdCveItem): string[] {
  const humanize = (s: string) => s.replace(/_/g, " ").trim();

  const values = (item.affected ?? [])
    .flatMap((entry) => entry.affectedData ?? [])
    .filter((data) => !data.versions || data.versions.some((v) => (v.status ?? "affected") === "affected"))
    .map((data) => {
      const vendor = data.vendor ? humanize(data.vendor) : null;
      const product = data.product ? humanize(data.product) : null;
      return [vendor, product].filter(Boolean).join(" ").trim();
    })
    .filter(Boolean);

  return Array.from(new Set(values));
}

export interface NvdEnrichedReference {
  url: string;
  tags: string[];
}

export function extractReferences(item: NvdCveItem): NvdEnrichedReference[] {
  const byUrl = new Map<string, Set<string>>();
  for (const ref of item.references ?? []) {
    if (!ref.url) continue;
    const tags = byUrl.get(ref.url) ?? new Set<string>();
    for (const tag of ref.tags ?? []) tags.add(tag);
    byUrl.set(ref.url, tags);
  }
  return Array.from(byUrl.entries()).map(([url, tags]) => ({ url, tags: Array.from(tags) }));
}

export interface NvdCvssScores {
  cvss: number | null;
  cvssVersion: number | null;
  cvssV2: number | null;
  cvssV3: number | null;
  cvssV4: number | null;
  cvssVector: string | null;
}

/** Reads all available CVSS versions, and picks a "primary" score/vector preferring the highest version. */
export function extractCvssScores(item: NvdCveItem): NvdCvssScores {
  const metrics = item.metrics;
  const v2 = metrics?.cvssMetricV2?.[0]?.cvssData ?? null;
  const v3 = metrics?.cvssMetricV31?.[0]?.cvssData ?? metrics?.cvssMetricV30?.[0]?.cvssData ?? null;
  const v4 = metrics?.cvssMetricV40?.[0]?.cvssData ?? null;

  const primary = v4 ?? v3 ?? v2;

  return {
    cvss: primary?.baseScore ?? null,
    cvssVersion: primary ? parseFloat(primary.version) : null,
    cvssV2: v2?.baseScore ?? null,
    cvssV3: v3?.baseScore ?? null,
    cvssV4: v4?.baseScore ?? null,
    cvssVector: primary?.vectorString ?? null,
  };
}

export function extractDescription(item: NvdCveItem): string | null {
  return item.descriptions?.find((d) => d.lang === "en")?.value ?? null;
}
