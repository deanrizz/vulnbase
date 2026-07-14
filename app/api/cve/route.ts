import { NextRequest, NextResponse } from "next/server";
import { listCves } from "@/lib/db/repo/cveQueries";
import type { Severity } from "@/lib/db/schema";

const VALID_SEVERITIES: Severity[] = ["critical", "high", "medium", "low", "info"];

/**
 * GET /api/cve?product=keycloak&has_poc=true&kev=true&severity=critical,high&q=...&limit=&offset=
 * Global CVE search — the primary data surface for the MCP server's search_cves tool.
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;

  const product = sp.get("product") ?? undefined;
  const search = sp.get("q") ?? undefined;
  const hasPoc = sp.get("has_poc") === "true";
  const kevOnly = sp.get("kev") === "true";

  const severityParam = sp.get("severity");
  const severities = severityParam
    ? (severityParam.split(",").filter((s) => VALID_SEVERITIES.includes(s as Severity)) as Severity[])
    : undefined;

  const limit = Math.min(Number(sp.get("limit") ?? 50) || 50, 200);
  const offset = Math.max(Number(sp.get("offset") ?? 0) || 0, 0);

  const { rows, total } = await listCves({
    product,
    search,
    hasPoc: hasPoc || undefined,
    kevOnly: kevOnly || undefined,
    severities,
    limit,
    offset,
  });

  return NextResponse.json({ cves: rows, total, limit, offset });
}
