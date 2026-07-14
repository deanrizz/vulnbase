import { db, schema } from "@/lib/db";
import type { Severity } from "@/lib/db/schema";
import { sql } from "drizzle-orm";
import { listWatchlistWithStats, getTopMatchesForWatchlistItem, type TopCveMatch } from "@/lib/db/repo/watchlist";
import { markSyncDone, SYNC_KEYS } from "@/lib/db/repo/syncState";
import { sendTelegramMessage, escapeHtml, SEVERITY_EMOJI, type TelegramSendResult } from "./client";

const TOP_CVES_PER_ITEM = 5;

export interface WeeklyDigestItem {
  product: string;
  version: string | null;
  total: number;
  worst: Severity | null;
  topCves: TopCveMatch[];
}

export interface WeeklyDigestData {
  items: WeeklyDigestItem[];
  totalUniqueCves: number;
}

/** Per-watchlist-entry match counts + top CVEs, plus the de-duplicated CVE count across the whole watchlist (a CVE can match more than one entry). */
export async function buildWeeklyDigestData(): Promise<WeeklyDigestData> {
  const items = await listWatchlistWithStats();

  const [row] = await db
    .select({ count: sql<number>`count(distinct ${schema.watchlistMatches.cveId})::int` })
    .from(schema.watchlistMatches);

  const withTopCves = await Promise.all(
    items.map(async (i) => ({
      product: i.product,
      version: i.version,
      total: i.matchSummary.total,
      worst: i.matchSummary.worst,
      topCves: i.matchSummary.total > 0 ? await getTopMatchesForWatchlistItem(i.id, TOP_CVES_PER_ITEM) : [],
    })),
  );

  return { items: withTopCves, totalUniqueCves: row?.count ?? 0 };
}

/** Right-pads a CVE ID / left-pads a CVSS score so rows line up in a Telegram <pre> block. */
function formatCveRow(cve: TopCveMatch): string {
  const id = cve.cveId.padEnd(16, " ");
  const cvss = (cve.cvss !== null ? cve.cvss.toFixed(1) : "—").padStart(4, " ");
  return `${id}${cvss}  ${cve.severity.toUpperCase()}`;
}

/**
 * Telegram HTML-formatted weekly digest:
 *
 *   📅 <b>Weekly Watchlist Digest</b>
 *
 *   Tracking N technologies · M unique CVEs matched
 *
 *   🔴 <b>Product Version</b> — K CVEs
 *   <pre>monospace CVE ID / CVSS / severity table, top 5</pre>
 *   +K-5 more → link
 *   ...
 *
 *   🔗 link
 */
export function formatWeeklyDigestMessage(data: WeeklyDigestData, watchlistUrl: string, trackedUrl: string): string {
  const blocks: string[] = [];

  blocks.push("📅 <b>Weekly Watchlist Digest</b>");

  if (data.items.length === 0) {
    blocks.push("No technologies are being tracked yet — add one from the Watchlist page.");
    blocks.push(`🔗 <a href="${watchlistUrl}">Open Watchlist in VulnBase</a>`);
    return blocks.join("\n\n");
  }

  blocks.push(
    `Tracking <b>${data.items.length}</b> technolog${data.items.length === 1 ? "y" : "ies"} · <b>${data.totalUniqueCves}</b> unique CVE${data.totalUniqueCves === 1 ? "" : "s"} matched`,
  );

  const sorted = [...data.items].sort((a, b) => b.total - a.total);
  for (const item of sorted) {
    const emoji = item.worst ? (SEVERITY_EMOJI[item.worst] ?? "⚪") : "⚪";
    const label = item.version ? `${item.product} ${item.version}` : item.product;
    const lines = [`${emoji} <b>${escapeHtml(label)}</b> — ${item.total} CVE${item.total === 1 ? "" : "s"}`];

    if (item.topCves.length > 0) {
      lines.push(`<pre>${item.topCves.map(formatCveRow).join("\n")}</pre>`);
      const remaining = item.total - item.topCves.length;
      if (remaining > 0) {
        lines.push(`+${remaining} more → <a href="${trackedUrl}?q=${encodeURIComponent(item.product)}">view in VulnBase</a>`);
      }
    }

    blocks.push(lines.join("\n"));
  }

  blocks.push(`🔗 <a href="${watchlistUrl}">Open Watchlist in VulnBase</a>`);

  return blocks.join("\n\n");
}

export async function sendWeeklyDigest(): Promise<TelegramSendResult> {
  const data = await buildWeeklyDigestData();
  const baseUrl = process.env.APP_BASE_URL || "http://localhost:3000";
  const message = formatWeeklyDigestMessage(data, `${baseUrl}/watchlist`, `${baseUrl}/tracked`);
  const result = await sendTelegramMessage(message);
  if (result.ok) await markSyncDone(SYNC_KEYS.weeklyDigest);
  return result;
}
