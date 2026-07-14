import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { encrypt, decrypt } from "@/lib/security/encryption";

export async function getSetting<T>(key: string): Promise<T | null> {
  const [row] = await db.select().from(schema.appSettings).where(eq(schema.appSettings.key, key));
  return (row?.value as T) ?? null;
}

export async function setSetting(key: string, value: unknown) {
  await db
    .insert(schema.appSettings)
    .values({ key, value, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: schema.appSettings.key,
      set: { value, updatedAt: new Date() },
    });
}

export async function deleteSetting(key: string) {
  await db.delete(schema.appSettings).where(eq(schema.appSettings.key, key));
}

/** For actual credentials (NVD API key, Telegram bot token) — same storage as getSetting/setSetting, but encrypted at rest (AES-256-GCM, see lib/security/encryption.ts). */
export async function getEncryptedSetting<T>(key: string): Promise<T | null> {
  const stored = await getSetting<string>(key);
  if (!stored) return null;
  try {
    return JSON.parse(decrypt(stored)) as T;
  } catch {
    return null;
  }
}

export async function setEncryptedSetting(key: string, value: unknown) {
  await setSetting(key, encrypt(JSON.stringify(value)));
}
