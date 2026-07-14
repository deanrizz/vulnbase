import "dotenv/config";
import { enrichCveBatch, countCvesNeedingEnrichment } from "@/lib/cve/bulkEnrichment";
import { closeDb } from "@/lib/db";
import { formatNumber } from "@/lib/format";

async function main() {
  const limitArg = process.argv.find((a) => a.startsWith("--limit="));
  const limit = limitArg ? Number(limitArg.split("=")[1]) : 200;

  const before = await countCvesNeedingEnrichment();
  console.log(`[enrich] ${formatNumber(before)} CVE(s) still need NVD enrichment. Processing up to ${limit}...`);

  const result = await enrichCveBatch(limit);
  console.log(
    `[enrich] processed=${result.processed} enriched=${result.enriched} failed=${result.failed} remaining=${formatNumber(result.remaining)}`,
  );
}

// Avoid process.exit() — see note in scripts/backfill.ts.
main()
  .catch((err) => {
    console.error("[enrich] failed:", err);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
