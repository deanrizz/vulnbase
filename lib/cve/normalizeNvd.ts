import type { NvdCveItem } from "@/lib/nvd/types";
import {
  extractCwe,
  extractCpes,
  extractCpeRanges,
  extractReferences,
  extractCvssScores,
  extractDescription,
  extractAffectedFallback,
} from "@/lib/nvd/extract";
import { classifyReference } from "./poc";
import { computePriority, severityFromCvss } from "./priority";
import { humanizeCpe } from "./cpe";
import type { NormalizedCve, NormalizedReference } from "./types";

export interface EpssLookup {
  epss: number;
  percentile: number;
}

/**
 * Normalizes a raw NVD CVE item into our schema shape, joining in EPSS
 * (FIRST.org) and KEV (CISA) since NVD itself doesn't provide either. Unlike
 * the old CVEDB-based path, this populates CWE/CPE/CVSS-vector/references
 * directly — no separate lazy enrichment pass needed.
 */
export function normalizeNvdCve(
  item: NvdCveItem,
  epss: EpssLookup | undefined,
  isKev: boolean,
): { cve: NormalizedCve; references: NormalizedReference[] } {
  const cvss = extractCvssScores(item);
  const cwe = extractCwe(item);
  const cpes = extractCpes(item);
  const cpeRanges = extractCpeRanges(item);
  const nvdRefs = extractReferences(item);

  const references: NormalizedReference[] = nvdRefs.map((ref) => {
    const classified = classifyReference(ref.url);
    const nvdSaysExploit = ref.tags.includes("Exploit");
    return {
      url: ref.url,
      source: classified.source,
      isPoc: classified.isPoc || nvdSaysExploit,
      tags: ref.tags,
    };
  });
  const hasPoc = references.some((r) => r.isPoc);

  // NVD hasn't assigned CPE configurations for every CVE yet (can lag
  // publication by hours to months — see extractAffectedFallback's doc
  // comment) — fall back to the CNA's own affected-product list so this
  // isn't just empty until NVD catches up. Re-derived from CPE the moment
  // it does show up, since cpes.length > 0 takes priority every sync.
  const affectedProducts =
    cpes.length > 0
      ? Array.from(new Set(cpes.map(humanizeCpe).filter((v): v is string => Boolean(v)))).slice(0, 20)
      : extractAffectedFallback(item).slice(0, 20);

  const cve: NormalizedCve = {
    cveId: item.id,
    summary: extractDescription(item),
    cvss: cvss.cvss,
    cvssVersion: cvss.cvssVersion,
    cvssV2: cvss.cvssV2,
    cvssV3: cvss.cvssV3,
    cvssV4: cvss.cvssV4,
    cvssVector: cvss.cvssVector,
    epss: epss?.epss ?? null,
    rankingEpss: epss?.percentile ?? null,
    kev: isKev,
    ransomwareCampaign: null, // no NVD equivalent
    proposeAction: null, // no NVD equivalent
    cpes,
    cpeRanges,
    affectedProducts,
    publishedTime: item.published ? new Date(item.published) : null,
    severity: severityFromCvss(cvss.cvss),
    priority: computePriority({ kev: isKev, epss: epss?.epss ?? null, cvss: cvss.cvss, hasPoc }),
    hasPoc,
    cwe,
    // Data is complete as of this normalization — mark enrichment as already done.
    cweEnrichedAt: new Date(),
  };

  return { cve, references };
}
