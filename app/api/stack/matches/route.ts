import { NextRequest, NextResponse } from "next/server";
import { listCves } from "@/lib/db/repo/cveQueries";
import { getMatchedAssetMap } from "@/lib/db/repo/watchlist";
import type { Severity } from "@/lib/db/schema";

const VALID_SEVERITIES: Severity[] = ["critical", "high", "medium", "low", "info"];

/**
 * GET /api/stack/matches — CVEs matching a technology in the Watchlist
 * ("My Stack" exposure), each annotated with which asset triggered the match.
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;

  const search = sp.get("q") ?? undefined;
  const hasPoc = sp.get("has_poc") === "true";
  const kevOnly = sp.get("kev") === "true";
  const severityParam = sp.get("severity");
  const severities = severityParam
    ? (severityParam.split(",").filter((s) => VALID_SEVERITIES.includes(s as Severity)) as Severity[])
    : undefined;
  const limit = Math.min(Number(sp.get("limit") ?? 50) || 50, 200);
  const offset = Math.max(Number(sp.get("offset") ?? 0) || 0, 0);

  const assetMap = await getMatchedAssetMap();
  const matchedIds = Array.from(assetMap.keys());

  if (matchedIds.length === 0) {
    return NextResponse.json({ matches: [], total: 0, limit, offset });
  }

  const { rows, total } = await listCves({
    search,
    hasPoc: hasPoc || undefined,
    kevOnly: kevOnly || undefined,
    severities,
    cveIdIn: matchedIds,
    limit,
    offset,
  });

  const matches = rows.map((cve) => ({ ...cve, matchedAsset: assetMap.get(cve.cveId) ?? null }));

  return NextResponse.json({ matches, total, limit, offset });
}
