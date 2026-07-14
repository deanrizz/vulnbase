/** Minimal shapes we read from NVD 2.0's `GET /rest/json/cves/2.0?cveId=...`. */

export interface NvdWeaknessDescription {
  lang: string;
  value: string; // e.g. "CWE-79"
}

export interface NvdWeakness {
  source: string;
  type: string;
  description: NvdWeaknessDescription[];
}

export interface NvdCvssData {
  version: string;
  vectorString: string;
  baseScore: number;
}

export interface NvdMetricEntry {
  source: string;
  type: string;
  cvssData: NvdCvssData;
}

export interface NvdMetrics {
  cvssMetricV40?: NvdMetricEntry[];
  cvssMetricV31?: NvdMetricEntry[];
  cvssMetricV30?: NvdMetricEntry[];
  cvssMetricV2?: NvdMetricEntry[];
}

export interface NvdCpeMatch {
  vulnerable: boolean;
  criteria: string; // full CPE 2.3 string — version segment is often "*" when a range below applies
  versionStartIncluding?: string;
  versionStartExcluding?: string;
  versionEndIncluding?: string;
  versionEndExcluding?: string;
}

export interface NvdConfigNode {
  operator: string;
  negate: boolean;
  cpeMatch: NvdCpeMatch[];
}

export interface NvdConfiguration {
  nodes: NvdConfigNode[];
}

export interface NvdReference {
  url: string;
  source?: string;
  tags?: string[]; // e.g. "Exploit", "Patch", "Vendor Advisory", "Issue Tracking"
}

export interface NvdDescription {
  lang: string;
  value: string;
}

/**
 * CNA-submitted affected-product info (CVE JSON 5.0 schema) — plain
 * vendor/product strings + a free-text version range, supplied directly by
 * whoever filed the CVE (GitHub Security Advisories, etc.) as part of the
 * original record. Distinct from `configurations`/CPE matching, which is
 * NVD's own analyst-assigned mapping and can lag well behind publication —
 * see extractAffectedFallback() in lib/nvd/extract.ts.
 */
export interface NvdAffectedVersion {
  version?: string;
  status?: string; // "affected" | "unaffected"
}

export interface NvdAffectedData {
  vendor?: string;
  product?: string;
  versions?: NvdAffectedVersion[];
}

export interface NvdAffectedEntry {
  source?: string;
  affectedData?: NvdAffectedData[];
}

export interface NvdCveItem {
  id: string;
  published?: string; // ISO datetime, no timezone (UTC implied)
  lastModified?: string;
  vulnStatus?: string;
  descriptions?: NvdDescription[];
  weaknesses?: NvdWeakness[];
  metrics?: NvdMetrics;
  configurations?: NvdConfiguration[];
  references?: NvdReference[];
  affected?: NvdAffectedEntry[];
}

export interface NvdCveResponse {
  vulnerabilities: Array<{ cve: NvdCveItem }>;
}
