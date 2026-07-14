import type { CpeRange, Priority, Severity } from "@/lib/db/schema";

export interface NormalizedCve {
  cveId: string;
  summary: string | null;
  cvss: number | null;
  cvssVersion: number | null;
  cvssV2: number | null;
  cvssV3: number | null;
  cvssV4: number | null;
  cvssVector: string | null;
  epss: number | null;
  rankingEpss: number | null;
  kev: boolean;
  ransomwareCampaign: string | null;
  proposeAction: string | null;
  cpes: string[];
  cpeRanges: CpeRange[];
  affectedProducts: string[];
  publishedTime: Date | null;
  severity: Severity;
  priority: Priority;
  hasPoc: boolean;
  cwe: string[] | null;
  cweEnrichedAt: Date | null;
}

export interface NormalizedReference {
  url: string;
  source: string;
  isPoc: boolean;
  tags: string[];
}
