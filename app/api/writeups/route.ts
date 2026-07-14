import { NextRequest, NextResponse } from "next/server";
import { listWriteups } from "@/lib/db/repo/writeups";

/** GET /api/writeups?vuln_class=ssrf&q=...&limit=&offset= */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;

  const tag = sp.get("vuln_class") ?? undefined;
  const search = sp.get("q") ?? undefined;
  const limit = Math.min(Number(sp.get("limit") ?? 50) || 50, 200);
  const offset = Math.max(Number(sp.get("offset") ?? 0) || 0, 0);

  const { rows, total } = await listWriteups({ tag, search, limit, offset });

  return NextResponse.json({ writeups: rows, total, limit, offset });
}
