import "dotenv/config";
import { importFromRssSources } from "@/lib/db/repo/writeups";
import { closeBrowser } from "@/lib/writeups/browser";
import { closeDb } from "@/lib/db";

async function main() {
  const result = await importFromRssSources();
  console.log(`[rss-import] imported=${result.imported} failed=${result.failed}`);
}

// Avoid process.exit() — see note in scripts/backfill.ts.
main()
  .catch((err) => {
    console.error("[rss-import] failed:", err);
    process.exitCode = 1;
  })
  .finally(() => Promise.all([closeDb(), closeBrowser()]));
