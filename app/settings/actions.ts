"use server";

import { revalidatePath } from "next/cache";
import { setNvdApiKey, clearNvdApiKey } from "@/lib/settings/nvd";
import { setTelegramConfig, clearTelegramConfig } from "@/lib/settings/telegram";
import { addRssSource, removeRssSource, type RssSourceType } from "@/lib/settings/rssSources";
import { setScrapeInterval, type ScrapeInterval } from "@/lib/settings/scrapeSchedule";
import { setCveSyncInterval, type CveSyncInterval } from "@/lib/settings/cveSyncSchedule";
import { importFromRssSources } from "@/lib/db/repo/writeups";
import { sendTelegramMessage, formatCveAlertMessage } from "@/lib/telegram/client";
import { listCves } from "@/lib/db/repo/cveQueries";
import { runIncrementalSync } from "@/scripts/sync";
import { rescheduleCveSync, rescheduleRssImport } from "@/lib/cron/scheduler";
import { sendWeeklyDigest } from "@/lib/telegram/weeklyDigest";
import { listUsers, createUser, deleteUser, updateUserRole, updateUserPassword, countAdmins } from "@/lib/db/repo/users";
import type { UserRole } from "@/lib/db/schema";
import { createSessionToken } from "@/lib/auth/session";
import { getCurrentSession } from "@/lib/auth/currentSession";
import { isUniqueViolation } from "@/lib/db/errors";

export async function saveNvdApiKeyAction(key: string): Promise<{ ok: boolean; error?: string }> {
  if (!key.trim()) return { ok: false, error: "API key cannot be empty." };
  await setNvdApiKey(key.trim());
  revalidatePath("/settings");
  return { ok: true };
}

export async function clearNvdApiKeyAction(): Promise<void> {
  await clearNvdApiKey();
  revalidatePath("/settings");
}

export async function saveTelegramAction(
  botToken: string,
  chatId: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!botToken.trim() || !chatId.trim()) {
    return { ok: false, error: "Both bot token and chat ID are required." };
  }
  await setTelegramConfig(botToken.trim(), chatId.trim());
  revalidatePath("/settings");
  revalidatePath("/watchlist");
  return { ok: true };
}

export async function disconnectTelegramAction(): Promise<void> {
  await clearTelegramConfig();
  revalidatePath("/settings");
  revalidatePath("/watchlist");
}

/**
 * Sends a realistic preview of what a real watchlist alert looks like —
 * pulls an actual CVE from the feed (preferring KEV, for the most complete
 * example) rather than a generic "it works" string, so the format itself
 * gets exercised, not just connectivity.
 */
export async function sendTestAlertAction(): Promise<{ ok: boolean; error?: string }> {
  const baseUrl = process.env.APP_BASE_URL || "http://localhost:3000";
  const { rows } = await listCves({ sortBy: "kev", sortDir: "desc", limit: 1 });
  const sample = rows[0];

  const message = sample
    ? formatCveAlertMessage({
        cveId: sample.cveId,
        severity: sample.severity,
        cvss: sample.cvss,
        epss: sample.epss,
        kev: sample.kev,
        hasPoc: sample.hasPoc,
        summary: sample.summary,
        product: "example-product 1.0.0",
        detailUrl: `${baseUrl}/cve/${sample.cveId}`,
        isTest: true,
      })
    : "🧪 <b>TEST ALERT</b>\nTelegram is configured correctly. (No CVEs in the database yet for a full preview.)";

  const result = await sendTelegramMessage(message);
  return { ok: result.ok, error: result.error };
}

export async function addRssSourceAction(
  type: RssSourceType,
  value: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!value.trim()) return { ok: false, error: "Value cannot be empty." };
  try {
    await addRssSource(type, value.trim());
    revalidatePath("/settings");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to add source." };
  }
}

export async function removeRssSourceAction(id: string): Promise<void> {
  await removeRssSource(id);
  revalidatePath("/settings");
}

export async function setScrapeIntervalAction(interval: ScrapeInterval): Promise<void> {
  await setScrapeInterval(interval);
  await rescheduleRssImport();
  revalidatePath("/settings");
}

export async function runRssImportNowAction(): Promise<{ imported: number; failed: number }> {
  const result = await importFromRssSources();
  revalidatePath("/settings");
  revalidatePath("/writeups");
  return result;
}

export async function setCveSyncIntervalAction(interval: CveSyncInterval): Promise<void> {
  await setCveSyncInterval(interval);
  await rescheduleCveSync();
  revalidatePath("/settings");
}

export async function runCveSyncNowAction(): Promise<{ fetched: number; upserted: number; new: number }> {
  const result = await runIncrementalSync();
  revalidatePath("/settings");
  revalidatePath("/");
  return { fetched: result.totalFetched, upserted: result.totalUpserted, new: result.newCveIds.length };
}

export async function sendWeeklyDigestNowAction(): Promise<{ ok: boolean; error?: string }> {
  const result = await sendWeeklyDigest();
  revalidatePath("/settings");
  return { ok: result.ok, error: result.error };
}

export async function createUserAction(
  username: string,
  password: string,
  role: UserRole,
): Promise<{ ok: boolean; error?: string }> {
  if (!username.trim() || !password) return { ok: false, error: "Username and password are required." };
  if (password.length < 8) return { ok: false, error: "Password must be at least 8 characters." };
  try {
    await createUser(username, password, role);
    revalidatePath("/settings");
    return { ok: true };
  } catch (err) {
    if (isUniqueViolation(err)) return { ok: false, error: "That username is already taken." };
    console.error("[createUserAction] failed:", err);
    return { ok: false, error: "Failed to create user." };
  }
}

export async function deleteUserAction(id: string): Promise<{ ok: boolean; error?: string }> {
  const session = await getCurrentSession();
  if (session?.userId === id) return { ok: false, error: "You can't delete your own account." };

  const target = (await listUsers()).find((u) => u.id === id);
  if (target?.role === "admin" && (await countAdmins()) <= 1) {
    return { ok: false, error: "Can't delete the last admin account." };
  }

  await deleteUser(id);
  revalidatePath("/settings");
  return { ok: true };
}

export async function updateUserRoleAction(id: string, role: UserRole): Promise<{ ok: boolean; error?: string }> {
  const target = (await listUsers()).find((u) => u.id === id);
  if (target?.role === "admin" && role !== "admin" && (await countAdmins()) <= 1) {
    return { ok: false, error: "Can't demote the last admin account." };
  }

  await updateUserRole(id, role);
  revalidatePath("/settings");
  return { ok: true };
}

export async function resetUserPasswordAction(
  id: string,
  password: string,
): Promise<{ ok: boolean; error?: string }> {
  if (password.length < 8) return { ok: false, error: "Password must be at least 8 characters." };
  await updateUserPassword(id, password);
  return { ok: true };
}

/** Long-lived Bearer token for the MCP server / other programmatic callers — see middleware.ts. */
export async function generateApiTokenAction(id: string): Promise<{ ok: boolean; token?: string; error?: string }> {
  const users = await listUsers();
  const user = users.find((u) => u.id === id);
  if (!user) return { ok: false, error: "User not found." };

  const token = await createSessionToken(user.id, user.role);
  return { ok: true, token };
}
