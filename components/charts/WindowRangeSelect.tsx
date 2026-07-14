"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { WINDOW_RANGES, WINDOW_RANGE_CONFIG, DEFAULT_WINDOW_RANGE, type WindowRange } from "@/lib/charts";
import { useNavProgress } from "@/components/NavProgress";

export default function WindowRangeSelect({ paramKey }: { paramKey: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { startNav } = useNavProgress();

  const current = (searchParams.get(paramKey) as WindowRange | null) ?? DEFAULT_WINDOW_RANGE;

  function select(range: WindowRange) {
    const params = new URLSearchParams(searchParams.toString());
    if (range === DEFAULT_WINDOW_RANGE) params.delete(paramKey);
    else params.set(paramKey, range);
    startNav(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  }

  return (
    <div className="flex items-center gap-0.5 bg-elevated rounded-[4px] p-0.5 shrink-0">
      {WINDOW_RANGES.map((range) => (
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
          {WINDOW_RANGE_CONFIG[range].label}
        </button>
      ))}
    </div>
  );
}
