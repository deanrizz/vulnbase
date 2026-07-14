import type { UserRole } from "@/lib/db/schema";

/**
 * Route prefixes the "viewer" role can reach — Feed CVE, CVE detail,
 * Writeups, and Tracked CVEs (plus their REST equivalents, since the MCP
 * server and the pages themselves hit those). "admin" always has full
 * access. Checked in middleware.ts (the actual enforcement) and mirrored in
 * NavLinks to decide which tabs to render — hiding a tab a role can't reach
 * is a UX nicety, middleware is what actually blocks it.
 */
const VIEWER_ALLOWED_PREFIXES = ["/", "/cve", "/writeups", "/tracked", "/api/cve", "/api/writeups", "/api/stack"];

export function isPathAllowedForRole(pathname: string, role: UserRole): boolean {
  if (role === "admin") return true;
  return VIEWER_ALLOWED_PREFIXES.some((prefix) =>
    prefix === "/" ? pathname === "/" : pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}
