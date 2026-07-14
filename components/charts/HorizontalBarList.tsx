"use client";

import { useState } from "react";
import { formatNumber } from "@/lib/format";

export interface BarRow {
  key: string;
  label: string;
  count: number;
  color: string;
}

/** Ranked horizontal bars — severity breakdowns, per-asset counts, any single-metric category list. */
export default function HorizontalBarList({
  rows,
  activeKeys,
  onRowClick,
}: {
  rows: BarRow[];
  /** When provided (even empty), rows render as toggleable filters — clicked rows highlight, others dim. */
  activeKeys?: Set<string>;
  onRowClick?: (key: string) => void;
}) {
  const [hovered, setHovered] = useState<string | null>(null);
  const total = rows.reduce((sum, r) => sum + r.count, 0);
  const max = Math.max(1, ...rows.map((r) => r.count));
  const filterable = activeKeys !== undefined;
  const hasActiveFilter = filterable && activeKeys!.size > 0;

  if (rows.length === 0) {
    return <p className="text-[12.5px] text-text-disabled">No data yet.</p>;
  }

  return (
    <div className="flex flex-col gap-2.5">
      {rows.map((row) => {
        const widthPct = (row.count / max) * 100;
        const pct = total > 0 ? (row.count / total) * 100 : 0;
        const isHovered = hovered === row.key;
        const isActive = filterable && activeKeys!.has(row.key);
        const isDimmed = hasActiveFilter && !isActive;

        return (
          <div
            key={row.key}
            role={filterable ? "button" : undefined}
            tabIndex={filterable ? 0 : undefined}
            onClick={filterable ? () => onRowClick?.(row.key) : undefined}
            onKeyDown={
              filterable
                ? (e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onRowClick?.(row.key);
                    }
                  }
                : undefined
            }
            onPointerEnter={() => setHovered(row.key)}
            onPointerLeave={() => setHovered(null)}
            className={`flex items-center gap-3 transition-opacity active:scale-[0.99] ${
              filterable ? "cursor-pointer" : ""
            } ${isDimmed ? "opacity-45" : ""}`}
          >
            <span
              className={`w-[92px] shrink-0 text-[11.5px] truncate ${
                isActive ? "text-text-primary font-semibold" : "text-text-secondary"
              }`}
              title={row.label}
            >
              {row.label}
            </span>
            <div
              className={`flex-1 h-[14px] rounded-[4px] bg-elevated relative overflow-hidden ${
                isActive ? "ring-1 ring-inset ring-border-hover" : ""
              }`}
            >
              <div
                className="h-full transition-[width,opacity]"
                style={{
                  width: `${row.count > 0 ? Math.max(widthPct, 2) : 0}%`,
                  backgroundColor: row.color,
                  opacity: isHovered || isActive ? 1 : 0.85,
                  borderRadius: "0 4px 4px 0",
                }}
              />
            </div>
            <span className="w-[76px] shrink-0 text-right font-mono text-[12px] text-text-primary tabular-nums">
              {formatNumber(row.count)}
              {isHovered && total > 0 && <span className="text-text-faint ml-1">{pct.toFixed(0)}%</span>}
            </span>
          </div>
        );
      })}
    </div>
  );
}
