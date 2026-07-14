"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import type { Severity } from "@/lib/db/schema";
import { SEVERITY_ORDER, severityColor, severityLabel } from "@/components/SeverityBadge";
import { useNavProgress } from "@/components/NavProgress";
import HorizontalBarList from "./HorizontalBarList";

/**
 * Bars double as filter toggles for the same `severity` URL param FeedFilters'
 * chips drive — clicking a bar here has the identical effect as clicking its chip.
 */
export default function SeverityBarChart({ data }: { data: { severity: Severity; count: number }[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { startNav } = useNavProgress();

  const countBySeverity = new Map(data.map((d) => [d.severity, d.count]));
  const activeSeverities = new Set((searchParams.get("severity") ?? "").split(",").filter(Boolean));

  const rows = SEVERITY_ORDER.map((sev) => ({
    key: sev,
    label: severityLabel(sev),
    count: countBySeverity.get(sev) ?? 0,
    color: severityColor(sev),
  }));

  function toggleSeverity(key: string) {
    const params = new URLSearchParams(searchParams.toString());
    const set = new Set((params.get("severity") ?? "").split(",").filter(Boolean));
    if (set.has(key)) set.delete(key);
    else set.add(key);
    if (set.size > 0) params.set("severity", Array.from(set).join(","));
    else params.delete("severity");
    params.delete("page");
    startNav(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  }

  return <HorizontalBarList rows={rows} activeKeys={activeSeverities} onRowClick={toggleSeverity} />;
}
