"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import type { UserRole } from "@/lib/db/schema";
import { isPathAllowedForRole } from "@/lib/auth/access";
import {
  FeedIcon,
  WriteupsIcon,
  WatchlistIcon,
  TrackedIcon,
  SettingsIcon,
} from "./icons";

const NAV_ITEMS = [
  { href: "/", label: "Feed CVE", icon: FeedIcon },
  { href: "/writeups", label: "Writeups", icon: WriteupsIcon },
  { href: "/watchlist", label: "Watchlist", icon: WatchlistIcon },
  { href: "/tracked", label: "Tracked CVEs", icon: TrackedIcon },
  { href: "/settings", label: "Settings", icon: SettingsIcon },
];

export default function NavLinks({ role }: { role: UserRole }) {
  const pathname = usePathname();
  const items = NAV_ITEMS.filter((item) => isPathAllowedForRole(item.href, role));

  return (
    <nav className="flex flex-col py-2">
      {items.map(({ href, label, icon: Icon }) => {
        const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`flex items-center gap-2.5 px-5 py-2.5 text-[13px] font-semibold border-l-2 transition-colors active:bg-elevated ${
              active
                ? "border-accent bg-accent/10 text-accent"
                : "border-transparent text-text-secondary hover:text-text-primary hover:bg-elevated"
            }`}
          >
            <Icon className="shrink-0" />
            {label}
            <LinkPendingDot />
          </Link>
        );
      })}
    </nav>
  );
}

function LinkPendingDot() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return <span aria-hidden className="ml-auto w-1.5 h-1.5 rounded-full bg-accent animate-pulse shrink-0" />;
}
