"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { PAGE_SIZES, DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { formatNumber } from "@/lib/format";
import { useNavProgress } from "./NavProgress";

export default function Pagination({
  total,
  page,
  pageSize,
}: {
  total: number;
  page: number;
  pageSize: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { isPending, startNav } = useNavProgress();

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  const [pageInput, setPageInput] = useState(String(page));
  useEffect(() => setPageInput(String(page)), [page]);

  function updateParams(mutate: (params: URLSearchParams) => void) {
    const params = new URLSearchParams(searchParams.toString());
    mutate(params);
    startNav(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  }

  function goToPage(p: number) {
    if (p < 1 || p > totalPages) return;
    updateParams((params) => {
      if (p <= 1) params.delete("page");
      else params.set("page", String(p));
    });
  }

  function submitPageInput() {
    const parsed = Math.round(Number(pageInput));
    if (Number.isFinite(parsed)) {
      const clamped = Math.min(Math.max(parsed, 1), totalPages);
      if (clamped !== page) goToPage(clamped);
      else setPageInput(String(page));
    } else {
      setPageInput(String(page));
    }
  }

  function changePageSize(size: number) {
    updateParams((params) => {
      if (size === DEFAULT_PAGE_SIZE) params.delete("pageSize");
      else params.set("pageSize", String(size));
      params.delete("page");
    });
  }

  return (
    <div className="flex items-center justify-between mt-4 text-[12.5px] text-text-muted flex-wrap gap-y-2">
      <div className="flex items-center gap-2">
        <span>Show</span>
        <select
          value={pageSize}
          onChange={(e) => changePageSize(Number(e.target.value))}
          className="bg-panel border border-border rounded-[4px] px-2 py-1 text-[12.5px] text-text-primary focus:outline-none focus:border-accent"
        >
          {PAGE_SIZES.map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
        <span>per page</span>
      </div>

      <div className="flex items-center gap-3">
        <span className="font-mono hidden sm:inline">
          {total === 0
            ? "0 results"
            : `${formatNumber(start)}–${formatNumber(end)} of ${formatNumber(total)}`}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => goToPage(page - 1)}
            disabled={page <= 1 || isPending}
            className="px-2.5 py-1 rounded-[4px] border border-border text-text-secondary hover:border-border-hover active:scale-95 transition-transform disabled:opacity-40 disabled:cursor-not-allowed disabled:active:scale-100"
          >
            Prev
          </button>
          <span className="flex items-center gap-1 px-1 font-mono">
            <input
              type="text"
              inputMode="numeric"
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value.replace(/[^0-9]/g, ""))}
              onBlur={submitPageInput}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  (e.target as HTMLInputElement).blur();
                }
              }}
              className="w-10 bg-panel border border-border rounded-[4px] px-1.5 py-1 text-center text-text-primary focus:outline-none focus:border-accent"
            />
            <span>/ {totalPages}</span>
          </span>
          <button
            type="button"
            onClick={() => goToPage(page + 1)}
            disabled={page >= totalPages || isPending}
            className="px-2.5 py-1 rounded-[4px] border border-border text-text-secondary hover:border-border-hover active:scale-95 transition-transform disabled:opacity-40 disabled:cursor-not-allowed disabled:active:scale-100"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
