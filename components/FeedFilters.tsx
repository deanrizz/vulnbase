"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import type { Severity } from "@/lib/db/schema";
import { formatNumber } from "@/lib/format";
import { useNavProgress } from "./NavProgress";
import SearchInput from "./SearchInput";

const SEVERITIES: Severity[] = ["critical", "high", "medium", "low", "info"];

export default function FeedFilters({ resultCount }: { resultCount: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { isPending, startNav } = useNavProgress();

  const activeSeverities = new Set((searchParams.get("severity") ?? "").split(",").filter(Boolean));
  const hasPoc = searchParams.get("poc") === "1";
  const kevOnly = searchParams.get("kev") === "1";

  function updateParams(mutate: (params: URLSearchParams) => void) {
    const params = new URLSearchParams(searchParams.toString());
    mutate(params);
    params.delete("page");
    startNav(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  }

  function toggleSeverity(sev: Severity) {
    updateParams((params) => {
      const set = new Set((params.get("severity") ?? "").split(",").filter(Boolean));
      if (set.has(sev)) set.delete(sev);
      else set.add(sev);
      if (set.size > 0) params.set("severity", Array.from(set).join(","));
      else params.delete("severity");
    });
  }

  function toggleFlag(key: "poc" | "kev") {
    updateParams((params) => {
      if (params.get(key) === "1") params.delete(key);
      else params.set(key, "1");
    });
  }

  return (
    <div className={`flex flex-col gap-3 transition-opacity ${isPending ? "opacity-60" : ""}`}>
      <SearchInput paramKey="q" placeholder="Search CVE ID, summary, product, or CPE..." />

      <div className="flex items-center flex-wrap gap-2">
        {SEVERITIES.map((sev) => (
          <Chip
            key={sev}
            active={activeSeverities.has(sev)}
            onClick={() => toggleSeverity(sev)}
            label={sev}
          />
        ))}
        <Chip active={hasPoc} onClick={() => toggleFlag("poc")} label="Has PoC" />
        <Chip active={kevOnly} onClick={() => toggleFlag("kev")} label="KEV Only" />
        <span className="ml-auto text-[12px] text-text-muted font-mono">
          {formatNumber(resultCount)} results
        </span>
      </div>
    </div>
  );
}

function Chip({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-3 py-1 rounded-full text-[12px] font-semibold uppercase tracking-wide border transition-all active:scale-95 ${
        active
          ? "bg-accent/15 border-accent text-accent"
          : "border-border text-text-secondary hover:border-border-hover"
      }`}
    >
      {label}
    </button>
  );
}
