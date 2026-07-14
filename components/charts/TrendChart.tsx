"use client";

import { useRef, useState } from "react";
import { formatNumber } from "@/lib/format";
import { niceCeiling } from "@/lib/charts";
import type { DailyCount, TrendGranularity } from "@/lib/db/repo/cveQueries";

const WIDTH = 600;
const HEIGHT = 150;
const PAD_LEFT = 34;
const PAD_RIGHT = 8;
const PAD_TOP = 10;
const PAD_BOTTOM = 20;

export default function TrendChart({
  data,
  granularity = "day",
  color = "var(--color-accent)",
}: {
  data: DailyCount[];
  granularity?: TrendGranularity;
  color?: string;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const plotW = WIDTH - PAD_LEFT - PAD_RIGHT;
  const plotH = HEIGHT - PAD_TOP - PAD_BOTTOM;
  const max = niceCeiling(Math.max(...data.map((d) => d.count), 1));

  const xFor = (i: number) => PAD_LEFT + (data.length <= 1 ? 0 : (i / (data.length - 1)) * plotW);
  const yFor = (count: number) => PAD_TOP + plotH - (count / max) * plotH;

  const linePath = data.map((d, i) => `${i === 0 ? "M" : "L"} ${xFor(i).toFixed(2)} ${yFor(d.count).toFixed(2)}`).join(" ");
  const areaPath =
    data.length > 0
      ? `${linePath} L ${xFor(data.length - 1).toFixed(2)} ${(PAD_TOP + plotH).toFixed(2)} L ${xFor(0).toFixed(2)} ${(PAD_TOP + plotH).toFixed(2)} Z`
      : "";

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
    const svg = svgRef.current;
    if (!svg || data.length === 0) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * WIDTH;
    const ratio = Math.min(1, Math.max(0, (relX - PAD_LEFT) / plotW));
    const idx = Math.round(ratio * (data.length - 1));
    setHoverIndex(Math.min(data.length - 1, Math.max(0, idx)));
  }

  const gridValues = [0, max / 2, max];
  const hovered = hoverIndex !== null ? data[hoverIndex] : null;

  return (
    <div className="relative">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="w-full h-auto touch-none"
        onPointerMove={handlePointerMove}
        onPointerLeave={() => setHoverIndex(null)}
      >
        {gridValues.map((v) => (
          <g key={v}>
            <line
              x1={PAD_LEFT}
              x2={WIDTH - PAD_RIGHT}
              y1={yFor(v)}
              y2={yFor(v)}
              stroke="var(--color-border-subtle)"
              strokeWidth={1}
            />
            <text x={PAD_LEFT - 8} y={yFor(v) + 3} textAnchor="end" className="fill-text-faint" fontSize={9}>
              {formatNumber(Math.round(v))}
            </text>
          </g>
        ))}

        {areaPath && <path d={areaPath} fill={color} opacity={0.1} stroke="none" />}
        <path d={linePath} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

        {data.length > 0 && (
          <>
            <text x={xFor(0)} y={HEIGHT - 4} textAnchor="start" className="fill-text-faint" fontSize={9}>
              {formatBucketLabel(data[0].day, granularity)}
            </text>
            <text x={xFor(data.length - 1)} y={HEIGHT - 4} textAnchor="end" className="fill-text-faint" fontSize={9}>
              {formatBucketLabel(data[data.length - 1].day, granularity)}
            </text>
          </>
        )}

        {hoverIndex !== null && hovered && (
          <g>
            <line
              x1={xFor(hoverIndex)}
              x2={xFor(hoverIndex)}
              y1={PAD_TOP}
              y2={PAD_TOP + plotH}
              stroke="var(--color-border-hover)"
              strokeWidth={1}
            />
            <circle
              cx={xFor(hoverIndex)}
              cy={yFor(hovered.count)}
              r={4}
              fill={color}
              stroke="var(--color-panel)"
              strokeWidth={2}
            />
          </g>
        )}
      </svg>

      {hoverIndex !== null && hovered && (
        <div
          className="absolute -top-2 -translate-y-full -translate-x-1/2 pointer-events-none bg-panel border border-border rounded-[4px] px-2.5 py-1.5 text-[11.5px] shadow-lg whitespace-nowrap z-10"
          style={{ left: `${(xFor(hoverIndex) / WIDTH) * 100}%` }}
        >
          <div className="text-text-primary font-semibold tabular-nums">{formatNumber(hovered.count)} CVEs</div>
          <div className="text-text-faint">{formatBucketLabel(hovered.day, granularity)}</div>
        </div>
      )}
    </div>
  );
}

function formatBucketLabel(bucket: string, granularity: TrendGranularity): string {
  if (granularity === "month") {
    const d = new Date(`${bucket}-01T00:00:00`);
    return d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
  }
  const d = new Date(`${bucket}T00:00:00`);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
