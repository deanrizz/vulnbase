"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { verifyUserCredentials } from "@/lib/db/repo/users";
import { getRemainingDelay, recordFailedAttempt, clearAttempts } from "@/lib/auth/loginThrottle";

export async function loginAction(
  username: string,
  password: string,
  next: string,
): Promise<{ ok: boolean; error?: string }> {
  const remaining = getRemainingDelay(username);
  if (remaining > 0) {
    return { ok: false, error: `Too many attempts. Try again in ${Math.ceil(remaining / 1000)}s.` };
  }

  const user = await verifyUserCredentials(username, password);
  if (!user) {
    recordFailedAttempt(username);
    return { ok: false, error: "Incorrect username or password." };
  }
  clearAttempts(username);

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, await createSessionToken(user.id, user.role), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/");
}

export async function logoutAction(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
  redirect("/login");
}
