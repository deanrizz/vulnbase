/**
 * Parses the flat numbered-key firmware inventory format some CMDB/asset
 * exports use, e.g.:
 *   { "firmware_1": "FortiGate-201F v7.2.10", "version_1": "7.2.10", ... }
 * into per-entry records, then resolves each to the NVD CPE product it
 * should actually be tracked against — the "firmware" string describes the
 * hardware model (e.g. "FortiGate-201F"), but NVD catalogs vulnerabilities
 * against the underlying software/OS product (e.g. "fortinet:fortios"), so a
 * naive keyword search on the hardware model alone would resolve to
 * hardware-only CPEs that never match any CVE.
 */

export interface AssetEntry {
  index: number;
  firmware: string | null;
  version: string | null;
}

const FIELD_KEYS = ["firmware", "version"] as const;
type FieldKey = (typeof FIELD_KEYS)[number];

/** Parses `{"field_N": value, ...}` into one AssetEntry per distinct N, sorted by N. */
export function parseFlatAssetJson(raw: Record<string, unknown>): AssetEntry[] {
  const byIndex = new Map<number, AssetEntry>();
  const keyPattern = new RegExp(`^(${FIELD_KEYS.join("|")})_(\\d+)$`);

  for (const [key, value] of Object.entries(raw)) {
    const match = key.match(keyPattern);
    if (!match || typeof value !== "string") continue;

    const field = match[1] as FieldKey;
    const index = Number(match[2]);
    const entry = byIndex.get(index) ?? ({ index, firmware: null, version: null } satisfies AssetEntry);
    entry[field] = value;
    byIndex.set(index, entry);
  }

  return Array.from(byIndex.values()).sort((a, b) => a.index - b.index);
}

export interface ResolvedProduct {
  part: string;
  vendor: string;
  product: string;
}

/**
 * Known hardware-model-prefix -> actual NVD CPE product mappings. Add more
 * entries here as bulk imports from other vendors come up (e.g. Palo Alto
 * PAN-OS, Cisco ASA) — anything not listed falls through to "unresolved"
 * rather than guessing, since a wrong CPE silently matches zero real CVEs.
 */
const FIRMWARE_ALIASES: Array<{ match: RegExp; resolved: ResolvedProduct }> = [
  { match: /^fortigate[-\s]/i, resolved: { part: "o", vendor: "fortinet", product: "fortios" } },
];

export function resolveProductFromFirmware(firmware: string): ResolvedProduct | null {
  const trimmed = firmware.trim();
  for (const alias of FIRMWARE_ALIASES) {
    if (alias.match.test(trimmed)) return alias.resolved;
  }
  return null;
}
