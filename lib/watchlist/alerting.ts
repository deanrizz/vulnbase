import { refreshAllWatchlistMatches, getWatchlistItem } from "@/lib/db/repo/watchlist";
import { getCveById } from "@/lib/db/repo/cveQueries";
import { recordAlert } from "@/lib/db/repo/alerts";
import { sendTelegramMessage, formatCveAlertMessage } from "@/lib/telegram/client";

/**
 * Refreshes matches for every watchlist entry and pushes a Telegram alert
 * for each genuinely new match (skipped for entries with alerts disabled).
 * Intended to run after each incremental CVE sync.
 */
export async function syncWatchlistAndAlert(): Promise<{ alertsSent: number; alertsFailed: number }> {
  const baseUrl = process.env.APP_BASE_URL || "http://localhost:3000";
  const matchesByWatchlist = await refreshAllWatchlistMatches();

  let alertsSent = 0;
  let alertsFailed = 0;

  for (const [watchlistId, newCveIds] of matchesByWatchlist) {
    if (newCveIds.length === 0) continue;

    const item = await getWatchlistItem(watchlistId);
    if (!item || !item.alertEnabled) continue;

    for (const cveId of newCveIds) {
      const cve = await getCveById(cveId);
      if (!cve) continue;

      const message = formatCveAlertMessage({
        cveId: cve.cveId,
        severity: cve.severity,
        cvss: cve.cvss,
        epss: cve.epss,
        kev: cve.kev,
        hasPoc: cve.hasPoc,
        summary: cve.summary,
        product: item.version ? `${item.product} ${item.version}` : item.product,
        detailUrl: `${baseUrl}/cve/${cve.cveId}`,
      });

      const result = await sendTelegramMessage(message);
      if (result.ok) {
        // The alerts table is a record of what was *actually sent* to
        // Telegram (per the Recent Alerts UI) — failed sends are logged but
        // not recorded here, so a misconfigured bot doesn't pollute it.
        await recordAlert({
          cveId: cve.cveId,
          watchlistId: item.id,
          product: item.product,
          severity: cve.severity,
          telegramMessageId: result.messageId ?? null,
        });
        alertsSent++;
      } else {
        console.error(`[watchlist-alert] failed to send ${cveId}:`, result.error);
        alertsFailed++;
      }
    }
  }

  return { alertsSent, alertsFailed };
}
