import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/session";
import { isPathAllowedForRole } from "@/lib/auth/access";
import { getUserById } from "@/lib/db/repo/users";

export const runtime = "nodejs";

/**
 * Auth gate in front of the entire app — every page, every Server Action
 * (they POST to the page they're on, so this covers them too), and every
 * REST API route. Two roles: "admin" (everything) and "viewer" (Feed CVE,
 * Writeups, Tracked CVEs only — see lib/auth/access.ts). No self-signup;
 * accounts are created from Settings → Users by an existing admin.
 *
 * A Bearer token is accepted as an alternative to the session cookie, for
 * programmatic callers (the MCP server) that can't hold a browser cookie —
 * it's just a session token generated ahead of time (Settings → Users →
 * "Generate API token").
 *
 * Every request re-checks the user against the DB rather than trusting the
 * role embedded in the (still HMAC-verified) token — a deleted user or a
 * role change takes effect on their very next request instead of waiting
 * out the token's 30-day expiry.
 */
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/login" || pathname.startsWith("/login/")) {
    return NextResponse.next();
  }

  const authHeader = request.headers.get("authorization");
  const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;

  const claim =
    (bearerToken && (await verifySessionToken(bearerToken))) ||
    (await verifySessionToken(request.cookies.get(SESSION_COOKIE_NAME)?.value));

  const user = claim && (await getUserById(claim.userId).catch(() => null));

  if (!user) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (!isPathAllowedForRole(pathname, user.role)) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
