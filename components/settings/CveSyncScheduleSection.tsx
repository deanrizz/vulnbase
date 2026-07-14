"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { setCveSyncIntervalAction, runCveSyncNowAction } from "@/app/settings/actions";
import { CVE_SYNC_INTERVAL_LABELS, type CveSyncInterval } from "@/lib/settings/cveSyncSchedule.types";
import { timeAgo } from "@/lib/format";
import { useToast } from "@/components/Toast";
import { useProgressPolling } from "@/lib/progress/useProgressPolling";
import { PROGRESS_KEYS } from "@/lib/progress/store";
import ProgressBar from "@/components/ProgressBar";
import SectionCard from "./SectionCard";

const INTERVALS: CveSyncInterval[] = ["15m", "hourly", "4h", "6h", "daily"];

export default function CveSyncScheduleSection({
  interval,
  lastRun,
}: {
  interval: CveSyncInterval;
  lastRun: Date | null;
}) {
  const { showToast } = useToast();
  const [running, setRunning] = useState(false);
  const progress = useProgressPolling(PROGRESS_KEYS.cveSync, running);
  const router = useRouter();

  async function handleIntervalChange(next: CveSyncInterval) {
    await setCveSyncIntervalAction(next);
    showToast("CVE sync schedule updated.");
    router.refresh();
  }

  async function handleRunNow() {
    setRunning(true);
    const result = await runCveSyncNowAction();
    setRunning(false);
    showToast(`Synced ${result.upserted} CVE${result.upserted === 1 ? "" : "s"}, ${result.new} new.`, "success");
    router.refresh();
  }

  return (
    <SectionCard title="CVE Sync Schedule">
      <p className="text-[12.5px] text-text-muted mb-3">
        How often NVD is checked for new and updated CVEs (CVSS, KEV, references, etc.).
      </p>

      <div className="flex items-center gap-2 flex-wrap">
        <select
          value={interval}
          onChange={(e) => handleIntervalChange(e.target.value as CveSyncInterval)}
          className="bg-elevated border border-border rounded-[4px] px-2.5 py-2 text-[12.5px] text-text-primary focus:outline-none focus:border-accent"
        >
          {INTERVALS.map((i) => (
            <option key={i} value={i}>
              {CVE_SYNC_INTERVAL_LABELS[i]}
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
            {progress?.total ? ` / ${progress.total.toLocaleString()}` : ""} {progress?.label ?? "CVEs fetched"}
          </span>
        </div>
      )}
    </SectionCard>
  );
}
