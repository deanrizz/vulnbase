import { promises as dns } from "node:dns";
import { isIP } from "node:net";

export class UnsafeUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeUrlError";
  }
}

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((p) => Number.isNaN(p) || p < 0 || p > 255)) return true;
  const [a, b] = parts;
  if (a === 0) return true; // "this" network
  if (a === 10) return true; // RFC1918
  if (a === 127) return true; // loopback
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a === 169 && b === 254) return true; // link-local, incl. cloud metadata 169.254.169.254
  if (a === 172 && b >= 16 && b <= 31) return true; // RFC1918
  if (a === 192 && b === 168) return true; // RFC1918
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmarking
  if (a >= 224) return true; // multicast + reserved + broadcast
  return false;
}

function isPrivateOrReservedIpv6(ip: string): boolean {
  const lower = ip.toLowerCase();
  if (lower === "::1" || lower === "::") return true; // loopback / unspecified
  if (lower.startsWith("::ffff:")) {
    const v4 = lower.slice("::ffff:".length);
    return isIP(v4) === 4 ? isPrivateOrReservedIpv4(v4) : true;
  }
  // fe80::/10 link-local, fc00::/7 unique-local
  if (/^fe[89ab][0-9a-f]:/.test(lower) || /^f[cd][0-9a-f]{2}:/.test(lower)) return true;
  return false;
}

function isPrivateOrReservedIp(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) return isPrivateOrReservedIpv4(ip);
  if (version === 6) return isPrivateOrReservedIpv6(ip);
  return true; // not a parseable IP -> treat as unsafe
}

/**
 * Blocks the common/opportunistic SSRF targets before we let a URL supplied
 * by a writeup submission, bulk import, or RSS feed item reach fetch() or a
 * headless browser: non-http(s) schemes, `localhost`, and any hostname that
 * resolves to a loopback/private-network/link-local address (including the
 * cloud instance metadata address 169.254.169.254).
 *
 * This does one DNS resolution and checks every returned address — it is
 * NOT a defense against DNS rebinding (a hostname whose answer changes
 * between this check and the actual connection a moment later). Closing
 * that fully would need connection-level IP pinning; this raises the bar
 * from "no check at all" to "blocks direct/obvious internal targets," which
 * covers the realistic case here (a malicious or accidental URL pointing
 * straight at an internal address), not a nation-state-grade attacker.
 */
export async function assertPublicHttpUrl(rawUrl: string): Promise<void> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new UnsafeUrlError(`Not a valid URL: ${rawUrl}`);
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new UnsafeUrlError(`Unsupported URL scheme: ${url.protocol}`);
  }

  const hostname = url.hostname.toLowerCase();
  if (hostname === "localhost" || hostname.endsWith(".localhost")) {
    throw new UnsafeUrlError(`Blocked local address: ${hostname}`);
  }

  if (isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new UnsafeUrlError(`Blocked private/reserved address: ${hostname}`);
    }
    return;
  }

  let addresses: string[];
  try {
    addresses = (await dns.lookup(hostname, { all: true })).map((r) => r.address);
  } catch {
    throw new UnsafeUrlError(`Could not resolve host: ${hostname}`);
  }

  if (addresses.length === 0) {
    throw new UnsafeUrlError(`Could not resolve host: ${hostname}`);
  }

  const blocked = addresses.find(isPrivateOrReservedIp);
  if (blocked) {
    throw new UnsafeUrlError(`Blocked private/reserved address: ${hostname} -> ${blocked}`);
  }
}
