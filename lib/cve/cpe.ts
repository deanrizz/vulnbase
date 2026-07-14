/** cpe:2.3:{part}:{vendor}:{product}:{version}:{update}:{edition}:{language}:... */
export interface ParsedCpe {
  part: string;
  vendor: string;
  product: string;
  version: string;
  productDisplay: string;
  vendorDisplay: string;
}

export function parseCpe23(cpe: string): ParsedCpe | null {
  const parts = cpe.split(":");
  if (parts.length < 6 || parts[0] !== "cpe" || parts[1] !== "2.3") return null;

  const [, , part, vendor, product, version] = parts;
  const humanize = (s: string) => s.replace(/_/g, " ").trim();

  return {
    part,
    vendor,
    product,
    version,
    vendorDisplay: humanize(vendor),
    productDisplay: humanize(product),
  };
}

/** Parses a CPE 2.3 string's vendor/product components into "Vendor Product", for display. */
export function humanizeCpe(cpe: string): string | null {
  const parsed = parseCpe23(cpe);
  if (!parsed) return null;
  return `${parsed.vendorDisplay} ${parsed.productDisplay}`.trim();
}

/** Parses a CPE 2.3 string into "Product Version" (no vendor) — for a compact affected-versions list. */
export function humanizeCpeVersion(cpe: string): string | null {
  const parsed = parseCpe23(cpe);
  if (!parsed) return null;
  const hasVersion = parsed.version && parsed.version !== "*" && parsed.version !== "-";
  return hasVersion ? `${parsed.productDisplay} ${parsed.version}` : parsed.productDisplay;
}

export interface CpeRangeLike {
  criteria: string;
  versionStartIncluding: string | null;
  versionStartExcluding: string | null;
  versionEndIncluding: string | null;
  versionEndExcluding: string | null;
}

/**
 * Human-readable "Product <affected version range>". NVD frequently gives a
 * wildcarded CPE (version "*") paired with versionStart/End bounds carrying
 * the real affected range — this reads those bounds when present, and only
 * falls back to the CPE's own version segment when there's no range data.
 */
export function formatAffectedVersion(range: CpeRangeLike): string {
  const parsed = parseCpe23(range.criteria);
  const product = parsed?.productDisplay ?? range.criteria;

  const lower = range.versionStartIncluding
    ? `≥ ${range.versionStartIncluding}`
    : range.versionStartExcluding
      ? `> ${range.versionStartExcluding}`
      : null;
  const upper = range.versionEndExcluding
    ? `< ${range.versionEndExcluding}`
    : range.versionEndIncluding
      ? `≤ ${range.versionEndIncluding}`
      : null;

  if (lower || upper) {
    return `${product} ${[lower, upper].filter(Boolean).join(", ")}`;
  }

  const hasVersion = parsed?.version && parsed.version !== "*" && parsed.version !== "-";
  return hasVersion ? `${product} ${parsed!.version}` : product;
}
