"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { setScrapeIntervalAction, runRssImportNowAction } from "@/app/settings/actions";
import { SCRAPE_INTERVAL_LABELS, type ScrapeInterval } from "@/lib/settings/scrapeSchedule.types";
import { timeAgo } from "@/lib/format";
import { useToast } from "@/components/Toast";
import { useProgressPolling } from "@/lib/progress/useProgressPolling";
import { PROGRESS_KEYS } from "@/lib/progress/store";
import ProgressBar from "@/components/ProgressBar";
import SectionCard from "./SectionCard";

const INTERVALS: ScrapeInterval[] = ["15m", "hourly", "6h", "daily"];

export default function ScrapeScheduleSection({
  interval,
  lastRun,
}: {
  interval: ScrapeInterval;
  lastRun: Date | null;
}) {
  const { showToast } = useToast();
  const [running, setRunning] = useState(false);
  const progress = useProgressPolling(PROGRESS_KEYS.rssImport, running);
  const router = useRouter();

  async function handleIntervalChange(next: ScrapeInterval) {
    await setScrapeIntervalAction(next);
    showToast("Schedule updated.");
    router.refresh();
  }

  async function handleRunNow() {
    setRunning(true);
    const result = await runRssImportNowAction();
    setRunning(false);
    showToast(
      `Imported ${result.imported} new writeup${result.imported === 1 ? "" : "s"}${
        result.failed > 0 ? `, ${result.failed} feed${result.failed === 1 ? "" : "s"} failed` : ""
      }.`,
      result.failed > 0 && result.imported === 0 ? "error" : "success",
    );
    router.refresh();
  }

  return (
    <SectionCard title="Scrape Schedule">
      <p className="text-[12.5px] text-text-muted mb-3">
        How often RSS sources are checked for new writeups.
      </p>

      <div className="flex items-center gap-2 flex-wrap">
        <select
          value={interval}
          onChange={(e) => handleIntervalChange(e.target.value as ScrapeInterval)}
          className="bg-elevated border border-border rounded-[4px] px-2.5 py-2 text-[12.5px] text-text-primary focus:outline-none focus:border-accent"
        >
          {INTERVALS.map((i) => (
            <option key={i} value={i}>
              {SCRAPE_INTERVAL_LABELS[i]}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={handleRunNow}
          disabled={running}
          className="px-3.5 py-2 rounded-[4px] border border-border text-text-secondary text-[12.5px] font-semibold hover:border-border-hover disabled:opacity-50 active:scale-95 transition-transform disabled:active:scale-100"
        >
          {running ? "Running…" : "Run Now"}
        </button>
        {!running && <span className="text-[12px] text-text-muted ml-1">last run: {timeAgo(lastRun)}</span>}
      </div>

      {running && (
        <div className="flex flex-col gap-1.5 mt-3">
          <ProgressBar current={progress?.current ?? 0} total={progress?.total ?? null} />
          <span className="text-[11.5px] text-text-muted font-mono">
            {(progress?.current ?? 0).toLocaleString()}
            {progress?.total ? ` / ${progress.total.toLocaleString()}` : ""} {progress?.label ?? "writeups checked"}
          </span>
        </div>
      )}
    </SectionCard>
  );
}
