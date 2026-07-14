import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * AES-256-GCM for secrets stored in app_settings (NVD API key, Telegram bot
 * token) — these live in the same Postgres database as everything else, so
 * encrypting them at rest means a DB dump/leak alone doesn't hand over live
 * credentials. Server-side only (Server Actions / repo layer, never
 * middleware) — needs `node:crypto`.
 *
 * ENCRYPTION_KEY must be a random 32-byte key (64 hex chars), NOT derived
 * from a human-chosen password — there's deliberately no scrypt/argon2
 * step here, since that's for stretching low-entropy secrets and this key
 * is already high-entropy random bytes generated once at setup.
 */

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const KEY_LENGTH = 32;

function getKey(): Buffer {
  const secret = process.env.ENCRYPTION_KEY;
  if (!secret) throw new Error("ENCRYPTION_KEY is not set — see .env.example.");
  const key = Buffer.from(secret, "hex");
  if (key.length !== KEY_LENGTH) {
    throw new Error(`ENCRYPTION_KEY must be ${KEY_LENGTH * 2} hex characters (${KEY_LENGTH} bytes).`);
  }
  return key;
}

/** Returns `iv:authTag:ciphertext`, all hex-encoded. */
export function encrypt(plaintext: string): string {
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, getKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${authTag.toString("hex")}:${ciphertext.toString("hex")}`;
}

export function decrypt(stored: string): string {
  const [ivHex, authTagHex, ciphertextHex] = stored.split(":");
  if (!ivHex || !authTagHex || !ciphertextHex) {
    throw new Error("Malformed encrypted value.");
  }

  const decipher = createDecipheriv(ALGORITHM, getKey(), Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(authTagHex, "hex"));
  const plaintext = Buffer.concat([decipher.update(Buffer.from(ciphertextHex, "hex")), decipher.final()]);
  return plaintext.toString("utf8");
}
