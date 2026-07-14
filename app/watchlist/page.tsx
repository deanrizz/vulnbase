import Link from "next/link";
import { listWatchlistWithStats } from "@/lib/db/repo/watchlist";
import { getRecentAlerts } from "@/lib/db/repo/alerts";
import { getTelegramConfig, maskChatId } from "@/lib/settings/telegram";
import AddTechnologyPanel from "@/components/AddTechnologyPanel";
import BulkImportWatchlistPanel from "@/components/BulkImportWatchlistPanel";
import WatchlistRow from "@/components/WatchlistRow";
import EmptyState from "@/components/EmptyState";
import { severityColor } from "@/components/SeverityBadge";
import { timeAgo } from "@/lib/format";

export default async function WatchlistPage() {
  const [items, alerts, telegram] = await Promise.all([
    listWatchlistWithStats(),
    getRecentAlerts(8),
    getTelegramConfig(),
  ]);

  const connected = telegram.source !== "none";

  return (
    <div className="pt-5 px-4 pb-14 sm:pt-7 sm:px-8">
      <div className="mb-2">
        <h1 className="text-[20px] sm:text-[22px] font-bold text-text-heading">Watchlist</h1>
        <p className="text-[13px] text-text-muted mt-1">
          Monitor your tech stack for newly matching CVEs.
        </p>
      </div>

      <div className="flex flex-wrap justify-end gap-2 mb-6">
        <AddTechnologyPanel />
        <BulkImportWatchlistPanel />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-6 items-start">
        <div>
          {items.length === 0 ? (
            <EmptyState
              title="No technologies monitored yet"
              description="Add your first technology to start monitoring for new CVEs."
            />
          ) : (
            <div className="border border-border rounded-[4px] overflow-x-auto">
              <table className="w-full border-collapse text-[13px]">
                <thead>
                  <tr className="bg-elevated text-left">
                    <Th>Product / Version</Th>
                    <Th>CVEs</Th>
                    <Th>Last Checked</Th>
                    <Th>Alerts</Th>
                    <Th />
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <WatchlistRow
                      key={item.id}
                      id={item.id}
                      product={item.product}
                      version={item.version}
                      alertEnabled={item.alertEnabled}
                      lastCheckedAt={item.lastCheckedAt}
                      matchCount={item.matchSummary.total}
                      worstSeverity={item.matchSummary.worst}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <div className="border border-border rounded-[4px] bg-panel p-4">
            <h2 className="text-[13px] font-bold text-text-heading mb-3">Telegram</h2>
            <div
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold mb-2 ${
                connected ? "text-success bg-success/10" : "text-text-muted bg-elevated"
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${connected ? "bg-success" : "bg-text-disabled"}`} />
              {connected ? "Connected" : "Not configured"}
            </div>
            {connected && telegram.chatId && (
              <div className="font-mono text-[12px] text-text-secondary">
                chat: {maskChatId(telegram.chatId)}
              </div>
            )}
            <Link href="/settings" className="text-[12px] text-accent hover:underline mt-2 inline-block">
              Manage in Settings
            </Link>
          </div>

          <div className="border border-border rounded-[4px] bg-panel p-4">
            <h2 className="text-[13px] font-bold text-text-heading mb-3">Recent Alerts</h2>
            {alerts.length === 0 ? (
              <p className="text-[12.5px] text-text-muted">No alerts sent yet.</p>
            ) : (
              <div className="flex flex-col gap-2.5">
                {alerts.map((alert) => (
                  <Link
                    key={alert.id}
                    href={`/cve/${alert.cveId}`}
                    className="flex items-start gap-2 group"
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0"
                      style={{ backgroundColor: severityColor(alert.severity) }}
                    />
                    <div className="min-w-0">
                      <div className="font-mono text-[12.5px] text-text-primary group-hover:text-accent truncate">
                        {alert.cveId}
                      </div>
                      <div className="text-[11px] text-text-muted truncate">
                        {alert.product} · {timeAgo(alert.sentAt)}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Th({ children }: { children?: React.ReactNode }) {
  return (
    <th className="px-3 py-2.5 text-[11px] uppercase tracking-wide font-semibold text-text-muted whitespace-nowrap">
      {children}
    </th>
  );
}
