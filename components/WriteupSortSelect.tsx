"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useNavProgress } from "./NavProgress";

const OPTIONS = [
  { value: "published-desc", label: "Newest First", sort: "published", dir: "desc" },
  { value: "published-asc", label: "Oldest First", sort: "published", dir: "asc" },
  { value: "title-asc", label: "Title (A–Z)", sort: "title", dir: "asc" },
  { value: "title-desc", label: "Title (Z–A)", sort: "title", dir: "desc" },
] as const;

export default function WriteupSortSelect() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { isPending, startNav } = useNavProgress();

  const currentSort = searchParams.get("sort") || "published";
  const currentDir = searchParams.get("dir") || "desc";
  const currentValue = `${currentSort}-${currentDir}`;

  function handleChange(value: string) {
    const opt = OPTIONS.find((o) => o.value === value);
    if (!opt) return;
    const params = new URLSearchParams(searchParams.toString());
    if (opt.sort === "published") params.delete("sort");
    else params.set("sort", opt.sort);
    if (opt.dir === "desc") params.delete("dir");
    else params.set("dir", opt.dir);
    params.delete("page");
    startNav(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  }

  return (
    <select
      value={currentValue}
      onChange={(e) => handleChange(e.target.value)}
      disabled={isPending}
      className="bg-panel border border-border rounded-[4px] px-2.5 py-2 text-[12.5px] text-text-primary focus:outline-none focus:border-accent disabled:opacity-60 transition-opacity"
    >
      {OPTIONS.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}
