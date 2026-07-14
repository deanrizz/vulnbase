import type { Priority, Severity } from "@/lib/db/schema";

/** Standard CVSS score → severity bucket (matches NVD's qualitative rating). */
export function severityFromCvss(cvss: number | null): Severity {
  if (cvss === null) return "info";
  if (cvss >= 9.0) return "critical";
  if (cvss >= 7.0) return "high";
  if (cvss >= 4.0) return "medium";
  if (cvss > 0) return "low";
  return "info";
}

/**
 * Priority signal (distinct from CVSS severity): surfaces what's actually
 * worth acting on, factoring in real-world exploitation signals.
 *
 *  - CRITICAL: in CISA's KEV (actively exploited in the wild)
 *  - HIGH:     (EPSS >= 0.5 AND has PoC) or (CVSS >= 9.0 AND has PoC)
 *  - MEDIUM:   has PoC, or CVSS >= 9.0 alone
 *  - LOW:      everything else
 */
export function computePriority(input: {
  kev: boolean;
  epss: number | null;
  cvss: number | null;
  hasPoc: boolean;
}): Priority {
  const { kev, epss, cvss, hasPoc } = input;

  if (kev) return "CRITICAL";

  const epssHigh = (epss ?? 0) >= 0.5;
  const cvssCritical = (cvss ?? 0) >= 9.0;

  if ((epssHigh && hasPoc) || (cvssCritical && hasPoc)) return "HIGH";
  if (hasPoc || cvssCritical) return "MEDIUM";
  return "LOW";
}
