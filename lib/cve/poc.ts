export type ReferenceSource = "github" | "gist" | "exploit-db" | "packetstorm" | "other";

const POC_HOST_PATTERNS: Array<{ pattern: RegExp; source: ReferenceSource }> = [
  { pattern: /(^|\.)gist\.github\.com$/i, source: "gist" },
  { pattern: /(^|\.)github\.com$/i, source: "github" },
  { pattern: /(^|\.)exploit-db\.com$/i, source: "exploit-db" },
  { pattern: /(^|\.)packetstormsecurity\.(com|org)$/i, source: "packetstorm" },
];

/** Classifies a reference URL's source, and whether it's a likely PoC/exploit link. */
export function classifyReference(url: string): { source: ReferenceSource; isPoc: boolean } {
  try {
    const host = new URL(url).hostname;
    for (const { pattern, source } of POC_HOST_PATTERNS) {
      if (pattern.test(host)) return { source, isPoc: true };
    }
  } catch {
    // Malformed URL — treat as a non-PoC "other" reference rather than throwing.
  }
  return { source: "other", isPoc: false };
}

/** CVEDB's `references[]` frequently contains duplicate URLs — dedupe before use. */
export function extractReferences(urls: string[]) {
  const unique = Array.from(new Set(urls));
  return unique.map((url) => ({ url, ...classifyReference(url) }));
}

export function hasPoc(urls: string[]): boolean {
  return urls.some((url) => classifyReference(url).isPoc);
}
