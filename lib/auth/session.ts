import { userRoleEnum, type UserRole } from "@/lib/db/schema";

/**
 * Session signing, built on Web Crypto (`crypto.subtle`) rather than
 * `node:crypto` so it works unmodified whichever runtime middleware.ts ends
 * up executing under (Node or Edge). The token embeds userId + role
 * directly (HMAC-signed, not encrypted) so a normal page load never needs a
 * DB round-trip just to check who's asking — only login itself hits the DB.
 */

export const SESSION_COOKIE_NAME = "vulnbase_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export interface SessionPayload {
  userId: string;
  role: UserRole;
}

function getSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set — see .env.example.");
  return secret;
}

function bufToHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function sign(payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(getSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return bufToHex(signature);
}

/** Manual constant-time comparison — no `node:crypto.timingSafeEqual` dependency, works in any runtime. */
function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function createSessionToken(userId: string, role: UserRole): Promise<string> {
  const issuedAt = Date.now().toString();
  const payload = `${userId}.${role}.${issuedAt}`;
  const signature = await sign(payload);
  return `${payload}.${signature}`;
}

export async function verifySessionToken(token: string | undefined | null): Promise<SessionPayload | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [userId, role, issuedAt, signature] = parts;
  if (!userId || !role || !issuedAt || !signature) return null;
  if (!userRoleEnum.includes(role as UserRole)) return null;

  const expected = await sign(`${userId}.${role}.${issuedAt}`);
  if (!timingSafeEqualStr(signature, expected)) return null;

  const issuedMs = Number(issuedAt);
  if (!Number.isFinite(issuedMs)) return null;
  if (Date.now() - issuedMs > SESSION_TTL_MS) return null;

  return { userId, role: role as UserRole };
}
