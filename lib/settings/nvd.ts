import { getEncryptedSetting, setEncryptedSetting, deleteSetting } from "@/lib/db/repo/settings";

const SETTINGS_KEY = "nvdApiKey";

export interface NvdKeyInfo {
  key: string | null;
  source: "db" | "env" | "none";
}

/** DB-stored key (Settings UI, encrypted at rest) takes priority over `.env`. */
export async function getNvdKeyInfo(): Promise<NvdKeyInfo> {
  const stored = await getEncryptedSetting<string>(SETTINGS_KEY);
  if (stored) return { key: stored, source: "db" };

  const envKey = process.env.NVD_API_KEY;
  if (envKey) return { key: envKey, source: "env" };

  return { key: null, source: "none" };
}

export async function getNvdApiKey(): Promise<string | null> {
  const { key } = await getNvdKeyInfo();
  return key;
}

export async function setNvdApiKey(key: string): Promise<void> {
  await setEncryptedSetting(SETTINGS_KEY, key);
}

export async function clearNvdApiKey(): Promise<void> {
  await deleteSetting(SETTINGS_KEY);
}
