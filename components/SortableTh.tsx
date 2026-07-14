"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import type { CveSortKey } from "@/lib/db/repo/cveQueries";
import { useNavProgress } from "./NavProgress";

export default function SortableTh({
  label,
  sortKey,
  style,
}: {
  label: string;
  sortKey: CveSortKey;
  style?: React.CSSProperties;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { isPending, startNav } = useNavProgress();

  const currentSort = (searchParams.get("sort") as CveSortKey) || "published";
  const currentDir = searchParams.get("dir") === "asc" ? "asc" : "desc";
  const active = currentSort === sortKey;

  function handleClick() {
    const params = new URLSearchParams(searchParams.toString());
    if (active) {
      params.set("dir", currentDir === "desc" ? "asc" : "desc");
    } else {
      if (sortKey === "published") params.delete("sort");
      else params.set("sort", sortKey);
      params.delete("dir");
    }
    params.delete("page");
    startNav(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  }

  return (
    <th
      style={style}
      className="px-3 py-2.5 text-[11px] uppercase tracking-wide font-semibold text-text-muted whitespace-nowrap"
    >
      <button
        type="button"
        onClick={handleClick}
        className={`flex items-center gap-1 hover:text-text-secondary active:scale-95 transition-transform ${active ? "text-accent" : ""}`}
      >
        {label}
        {active &&
          (isPending ? (
            <span
              aria-hidden
              className="w-2.5 h-2.5 rounded-full border-2 border-accent/30 border-t-accent animate-spin shrink-0"
            />
          ) : (
            <span className="text-[9px]">{currentDir === "desc" ? "▼" : "▲"}</span>
          ))}
      </button>
    </th>
  );
}
