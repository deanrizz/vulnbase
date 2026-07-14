import { getEncryptedSetting, setEncryptedSetting, deleteSetting } from "@/lib/db/repo/settings";
import { maskSecret } from "@/lib/format";

const SETTINGS_KEY = "telegram";

interface StoredTelegramConfig {
  botToken: string;
  chatId: string;
}

export interface TelegramConfig {
  botToken: string | null;
  chatId: string | null;
  /** Where the active config came from — DB (Settings UI, encrypted at rest) takes priority over `.env`. */
  source: "db" | "env" | "none";
}

/** DB-stored config (Settings UI) takes priority over `.env`, so a runtime change doesn't need a restart. */
export async function getTelegramConfig(): Promise<TelegramConfig> {
  const stored = await getEncryptedSetting<StoredTelegramConfig>(SETTINGS_KEY);
  if (stored?.botToken && stored?.chatId) {
    return { botToken: stored.botToken, chatId: stored.chatId, source: "db" };
  }

  const envToken = process.env.TELEGRAM_BOT_TOKEN;
  const envChatId = process.env.TELEGRAM_CHAT_ID;
  if (envToken && envChatId) {
    return { botToken: envToken, chatId: envChatId, source: "env" };
  }

  return { botToken: null, chatId: null, source: "none" };
}

export async function setTelegramConfig(botToken: string, chatId: string) {
  await setEncryptedSetting(SETTINGS_KEY, { botToken, chatId } satisfies StoredTelegramConfig);
}

export async function clearTelegramConfig() {
  await deleteSetting(SETTINGS_KEY);
}

export const maskToken = maskSecret;

export function maskChatId(chatId: string): string {
  if (chatId.length <= 4) return "•".repeat(chatId.length);
  return `${"•".repeat(chatId.length - 4)}${chatId.slice(-4)}`;
}
