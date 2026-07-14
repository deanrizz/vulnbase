import { getNvdKeyInfo } from "@/lib/settings/nvd";
import { getTelegramConfig, maskToken, maskChatId } from "@/lib/settings/telegram";
import { listRssSources } from "@/lib/settings/rssSources";
import { getScrapeInterval } from "@/lib/settings/scrapeSchedule";
import { getCveSyncInterval } from "@/lib/settings/cveSyncSchedule";
import { getSyncState, SYNC_KEYS } from "@/lib/db/repo/syncState";
import { listUsers } from "@/lib/db/repo/users";
import { getCurrentSession } from "@/lib/auth/currentSession";
import { maskSecret } from "@/lib/format";
import NvdApiKeySection from "@/components/settings/NvdApiKeySection";
import TelegramSection from "@/components/settings/TelegramSection";
import RssSourcesSection from "@/components/settings/RssSourcesSection";
import ScrapeScheduleSection from "@/components/settings/ScrapeScheduleSection";
import CveSyncScheduleSection from "@/components/settings/CveSyncScheduleSection";
import WeeklyDigestSection from "@/components/settings/WeeklyDigestSection";
import UsersSection from "@/components/settings/UsersSection";
import McpSection from "@/components/settings/McpSection";

export default async function SettingsPage() {
  const [nvd, telegram, rssSources, scrapeInterval, rssSyncState, cveSyncInterval, cveSyncState, digestSyncState, users, session] =
    await Promise.all([
      getNvdKeyInfo(),
      getTelegramConfig(),
      listRssSources(),
      getScrapeInterval(),
      getSyncState(SYNC_KEYS.rssImport),
      getCveSyncInterval(),
      getSyncState(SYNC_KEYS.incremental),
      getSyncState(SYNC_KEYS.weeklyDigest),
      listUsers(),
      getCurrentSession(),
    ]);

  const baseUrl = process.env.APP_BASE_URL || "http://localhost:3000";

  return (
    <div className="pt-5 px-4 pb-14 sm:pt-7 sm:px-8 max-w-[720px]">
      <div className="mb-6">
        <h1 className="text-[20px] sm:text-[22px] font-bold text-text-heading">Settings</h1>
        <p className="text-[13px] text-text-muted mt-1">Integrations and background jobs.</p>
      </div>

      <div className="flex flex-col gap-4">
        <NvdApiKeySection
          configured={nvd.source !== "none"}
          source={nvd.source}
          masked={nvd.key ? maskSecret(nvd.key) : null}
        />

        <TelegramSection
          connected={telegram.source !== "none"}
          source={telegram.source}
          maskedToken={telegram.botToken ? maskToken(telegram.botToken) : null}
          maskedChatId={telegram.chatId ? maskChatId(telegram.chatId) : null}
        />

        <WeeklyDigestSection
          connected={telegram.source !== "none"}
          lastSent={digestSyncState?.lastSyncedAt ?? null}
        />

        <RssSourcesSection sources={rssSources} />

        <ScrapeScheduleSection interval={scrapeInterval} lastRun={rssSyncState?.lastSyncedAt ?? null} />

        <CveSyncScheduleSection interval={cveSyncInterval} lastRun={cveSyncState?.lastSyncedAt ?? null} />

        <UsersSection users={users} currentUserId={session?.userId ?? ""} />

        <McpSection baseUrl={baseUrl} />
      </div>
    </div>
  );
}
