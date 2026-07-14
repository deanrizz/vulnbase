import { db, schema } from "@/lib/db";
import type { UserRole } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";
import { hashPassword, verifyPasswordHash } from "@/lib/auth/password";

export interface PublicUser {
  id: string;
  username: string;
  role: UserRole;
  createdAt: Date;
}

function toPublic(row: typeof schema.users.$inferSelect): PublicUser {
  return { id: row.id, username: row.username, role: row.role, createdAt: row.createdAt };
}

export async function listUsers(): Promise<PublicUser[]> {
  const rows = await db.select().from(schema.users).orderBy(schema.users.createdAt);
  return rows.map(toPublic);
}

export async function getUserById(id: string): Promise<PublicUser | null> {
  const [row] = await db.select().from(schema.users).where(eq(schema.users.id, id));
  return row ? toPublic(row) : null;
}

export async function countAdmins(): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.users)
    .where(eq(schema.users.role, "admin"));
  return row?.count ?? 0;
}

/** Looks up a user by username and checks the password — returns the identity to embed in a session token, or null. */
export async function verifyUserCredentials(username: string, password: string): Promise<PublicUser | null> {
  const [row] = await db.select().from(schema.users).where(eq(schema.users.username, username.trim()));
  if (!row) return null;
  if (!verifyPasswordHash(password, row.passwordHash)) return null;
  return toPublic(row);
}

export async function createUser(username: string, password: string, role: UserRole): Promise<PublicUser> {
  const [row] = await db
    .insert(schema.users)
    .values({ username: username.trim(), passwordHash: hashPassword(password), role })
    .returning();
  return toPublic(row);
}

export async function deleteUser(id: string): Promise<void> {
  await db.delete(schema.users).where(eq(schema.users.id, id));
}

export async function updateUserRole(id: string, role: UserRole): Promise<void> {
  await db.update(schema.users).set({ role }).where(eq(schema.users.id, id));
}

export async function updateUserPassword(id: string, password: string): Promise<void> {
  await db.update(schema.users).set({ passwordHash: hashPassword(password) }).where(eq(schema.users.id, id));
}
