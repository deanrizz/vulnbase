import { NextRequest, NextResponse } from "next/server";
import { getCveById, getCveReferences } from "@/lib/db/repo/cveQueries";
import { ensureCweEnrichment } from "@/lib/cve/enrichment";

/** GET /api/cve/:id — single CVE detail, including references and lazily-enriched CWE. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const initial = await getCveById(id);
  if (!initial) {
    return NextResponse.json({ error: `CVE not found: ${id}` }, { status: 404 });
  }

  const cve = await ensureCweEnrichment(initial);
  const references = await getCveReferences(id);

  return NextResponse.json({ cve: { ...cve, references } });
}
