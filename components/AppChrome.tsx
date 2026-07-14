"use client";

import { usePathname } from "next/navigation";

/**
 * Hides the Sidebar/MobileTopBar on /login — showing nav links the visitor
 * can't use yet (middleware.ts bounces them straight back) would be
 * confusing, and there's no reason to pay for Sidebar's sync-status DB
 * fetch on an unauthenticated page.
 */
export default function AppChrome({
  sidebar,
  mobileTopBar,
  children,
}: {
  sidebar: React.ReactNode;
  mobileTopBar: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  if (pathname === "/login") {
    return <main className="min-h-screen">{children}</main>;
  }

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      {mobileTopBar}
      {sidebar}
      <main className="flex-1 min-w-0">{children}</main>
    </div>
  );
}
