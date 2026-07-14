import { getLastSyncInfo } from "@/lib/db/repo/cveQueries";
import { getCurrentSession } from "@/lib/auth/currentSession";
import { getUserById } from "@/lib/db/repo/users";
import { timeAgo } from "@/lib/format";
import NavLinks from "./NavLinks";
import ThemeToggle from "./ThemeToggle";
import SidebarShell from "./SidebarShell";
import LogoutButton from "./LogoutButton";
import { UserIcon } from "./icons";

export default async function Sidebar() {
  const [sync, session] = await Promise.all([getLastSyncInfo().catch(() => null), getCurrentSession()]);
  const synced = timeAgo(sync?.lastSyncedAt ?? null);
  const user = session ? await getUserById(session.userId) : null;

  return (
    <SidebarShell>
      <div className="flex items-center gap-2 px-5 py-4 border-b border-border">
        <div className="w-[22px] h-[22px] rounded-[3px] bg-accent shrink-0 flex items-center justify-center">
          <svg width="12" height="12" viewBox="0 0 12 12" className="text-bg">
            <rect x="0" y="0" width="5" height="5" fill="currentColor" />
            <rect x="7" y="0" width="5" height="5" fill="currentColor" />
            <rect x="0" y="7" width="5" height="5" fill="currentColor" />
            <rect x="7" y="7" width="5" height="5" fill="currentColor" />
          </svg>
        </div>
        <span className="font-mono font-bold text-sm tracking-wide text-text-heading">
          VULNBASE
        </span>
      </div>

      <div className="flex-1 overflow-y-auto">
        <NavLinks role={user?.role ?? "viewer"} />
      </div>

      <div className="px-5 py-4 border-t border-border flex flex-col gap-2.5">
        {user && (
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-border-subtle">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-6 h-6 rounded-full bg-elevated border border-border flex items-center justify-center shrink-0 text-text-muted">
                <UserIcon width={13} height={13} />
              </div>
              <div className="min-w-0">
                <div className="text-[12.5px] font-semibold text-text-primary truncate leading-tight">
                  {user.username}
                </div>
                <span
                  className={`inline-block text-[9.5px] uppercase font-bold tracking-wide leading-tight ${
                    user.role === "admin" ? "text-accent" : "text-text-faint"
                  }`}
                >
                  {user.role}
                </span>
              </div>
            </div>
            <LogoutButton />
          </div>
        )}
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] text-text-faint">v0.1.0</span>
          <ThemeToggle />
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-text-faint">
          <span className="w-1.5 h-1.5 rounded-full bg-success shrink-0" />
          local · synced {synced}
        </div>
      </div>
    </SidebarShell>
  );
}
