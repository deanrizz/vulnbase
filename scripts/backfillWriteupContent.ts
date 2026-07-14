import "dotenv/config";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { extractArticleContent, excerptFromBlocks } from "@/lib/writeups/extractContent";
import { closeBrowser } from "@/lib/writeups/browser";
import { closeDb } from "@/lib/db";

/**
 * One-off backfill: existing writeups were stored with just a one-line RSS
 * teaser as their content (see lib/writeups/extractContent.ts's docstring
 * for why) — re-extracts full article content for everything already in the
 * table via the same Readability path new imports now use.
 */
async function main() {
  const rows = await db.select().from(schema.writeups);
  console.log(`[backfill-writeup-content] ${rows.length} writeups to reprocess`);

  let updated = 0;
  let failed = 0;

  for (const [i, row] of rows.entries()) {
    const extracted = await extractArticleContent(row.url);
    if (!extracted) {
      failed++;
      console.log(`[${i + 1}/${rows.length}] skip (extraction failed): ${row.title}`);
      continue;
    }

    const excerpt = excerptFromBlocks(extracted.blocks) ?? row.excerpt;
    await db
      .update(schema.writeups)
      .set({ contentBlocks: extracted.blocks, contentSource: extracted.source, excerpt })
      .where(eq(schema.writeups.id, row.id));

    updated++;
    console.log(`[${i + 1}/${rows.length}] updated (${extracted.blocks.length} blocks, source=${extracted.source}): ${row.title}`);

    // Be polite to source sites — this is a one-off backfill, not a hot path.
    await new Promise((r) => setTimeout(r, 500));
  }

  console.log(`[backfill-writeup-content] done. updated=${updated} failed=${failed}`);
}

main()
  .catch((err) => {
    console.error("[backfill-writeup-content] failed:", err);
    process.exitCode = 1;
  })
  .finally(() => Promise.all([closeDb(), closeBrowser()]));
