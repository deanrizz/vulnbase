"use server";

import { revalidatePath } from "next/cache";
import { addManualWriteup, importFromRssSources } from "@/lib/db/repo/writeups";
import { isUniqueViolation } from "@/lib/db/errors";
import { startProgress, updateProgress, finishProgress, PROGRESS_KEYS } from "@/lib/progress/store";

export async function submitWriteupAction(url: string): Promise<{ ok: boolean; id?: string; error?: string }> {
  try {
    new URL(url);
  } catch {
    return { ok: false, error: "Not a valid URL." };
  }

  try {
    const { row } = await addManualWriteup(url);
    revalidatePath("/writeups");
    return { ok: true, id: row.id };
  } catch (err) {
    if (isUniqueViolation(err)) return { ok: false, error: "This URL has already been added." };
    console.error("[submitWriteupAction] failed:", err);
    return { ok: false, error: "Failed to add writeup." };
  }
}

export async function importRssNowAction(): Promise<{ imported: number; failed: number }> {
  const result = await importFromRssSources();
  revalidatePath("/writeups");
  return result;
}

export interface BulkImportItemResult {
  url: string;
  status: "imported" | "skipped" | "failed";
  title?: string;
  error?: string;
}

export interface BulkImportSummary {
  results: BulkImportItemResult[];
  imported: number;
  skipped: number;
  failed: number;
}

/** One URL per line (blank lines ignored). Each is processed through the same extraction pipeline as a single manual submit. */
export async function bulkImportWriteupsAction(urlsText: string): Promise<BulkImportSummary> {
  const urls = [...new Set(urlsText.split("\n").map((u) => u.trim()).filter(Boolean))];

  const results: BulkImportItemResult[] = [];
  let imported = 0;
  let skipped = 0;
  let failed = 0;

  startProgress(PROGRESS_KEYS.bulkWriteupImport, "URLs processed");
  updateProgress(PROGRESS_KEYS.bulkWriteupImport, 0, urls.length);

  for (const [i, url] of urls.entries()) {
    try {
      new URL(url);
    } catch {
      results.push({ url, status: "failed", error: "Not a valid URL." });
      failed++;
      updateProgress(PROGRESS_KEYS.bulkWriteupImport, i + 1, urls.length);
      continue;
    }

    try {
      const { row, isNew } = await addManualWriteup(url);
      if (isNew) {
        results.push({ url, status: "imported", title: row.title });
        imported++;
      } else {
        results.push({ url, status: "skipped", title: row.title, error: "Already in Writeups." });
        skipped++;
      }
    } catch (err) {
      if (isUniqueViolation(err)) {
        results.push({ url, status: "failed", error: "This URL has already been added." });
      } else {
        console.error(`[bulkImportWriteupsAction] failed for ${url}:`, err);
        results.push({ url, status: "failed", error: String(err) });
      }
      failed++;
    }
    updateProgress(PROGRESS_KEYS.bulkWriteupImport, i + 1, urls.length);
  }

  finishProgress(PROGRESS_KEYS.bulkWriteupImport);

  if (imported > 0) revalidatePath("/writeups");
  return { results, imported, skipped, failed };
}
