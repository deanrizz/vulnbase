import "dotenv/config";
import { db, schema, closeDb } from "@/lib/db";
import { eq } from "drizzle-orm";
import { setEncryptedSetting } from "@/lib/db/repo/settings";

const CREDENTIAL_KEYS = ["nvdApiKey", "telegram"];

function looksAlreadyEncrypted(value: unknown): boolean {
  return typeof value === "string" && /^[0-9a-f]+:[0-9a-f]+:[0-9a-f]+$/i.test(value);
}

async function main() {
  for (const key of CREDENTIAL_KEYS) {
    const [row] = await db.select().from(schema.appSettings).where(eq(schema.appSettings.key, key));
    if (!row) {
      console.log(`${key}: no existing value, nothing to migrate`);
      continue;
    }
    if (looksAlreadyEncrypted(row.value)) {
      console.log(`${key}: already encrypted, skipping`);
      continue;
    }

    await setEncryptedSetting(key, row.value);
    console.log(`${key}: encrypted in place`);
  }
}

main()
  .catch((err) => {
    console.error("[migrate-encrypt-settings] failed:", err);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
