"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { TREND_RANGES, TREND_RANGE_CONFIG, DEFAULT_TREND_RANGE, type TrendRange } from "@/lib/charts";
import { useNavProgress } from "@/components/NavProgress";

export default function TrendRangeSelect({ paramKey = "trend" }: { paramKey?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { startNav } = useNavProgress();

  const current = (searchParams.get(paramKey) as TrendRange | null) ?? DEFAULT_TREND_RANGE;

  function select(range: TrendRange) {
    const params = new URLSearchParams(searchParams.toString());
    if (range === DEFAULT_TREND_RANGE) params.delete(paramKey);
    else params.set(paramKey, range);
    startNav(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  }

  return (
    <div className="flex items-center gap-0.5 bg-elevated rounded-[4px] p-0.5 shrink-0">
      {TREND_RANGES.map((range) => (
        <button
          key={range}
          type="button"
          onClick={() => select(range)}
          className={`px-2 py-1 rounded-[3px] text-[11px] font-semibold transition-all active:scale-95 ${
            current === range
              ? "bg-accent-solid text-[#0d0f12]"
              : "text-text-secondary hover:text-text-primary"
          }`}
        >
          {TREND_RANGE_CONFIG[range].label}
        </button>
      ))}
    </div>
  );
}
