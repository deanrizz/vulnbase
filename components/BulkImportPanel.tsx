"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { bulkImportWriteupsAction, type BulkImportSummary } from "@/app/writeups/actions";
import { useToast } from "@/components/Toast";
import { useProgressPolling } from "@/lib/progress/useProgressPolling";
import { PROGRESS_KEYS } from "@/lib/progress/store";
import ProgressBar from "@/components/ProgressBar";
import { ListIcon } from "./icons";

const STATUS_META: Record<BulkImportSummary["results"][number]["status"], { label: string; color: string }> = {
  imported: { label: "Added", color: "var(--color-success)" },
  skipped: { label: "Skipped", color: "var(--color-text-faint)" },
  failed: { label: "Failed", color: "var(--color-critical)" },
};

export default function BulkImportPanel() {
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [running, setRunning] = useState(false);
  const [summary, setSummary] = useState<BulkImportSummary | null>(null);
  const progress = useProgressPolling(PROGRESS_KEYS.bulkWriteupImport, running);
  const [, startTransition] = useTransition();
  const router = useRouter();

  const urlCount = text.split("\n").map((l) => l.trim()).filter(Boolean).length;

  function reset() {
    setOpen(false);
    setText("");
    setSummary(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (urlCount === 0) return;
    setRunning(true);
    setSummary(null);
    const result = await bulkImportWriteupsAction(text);
    setRunning(false);
    setSummary(result);
    if (result.imported > 0) {
      showToast(`Imported ${result.imported} writeup${result.imported === 1 ? "" : "s"}.`);
      startTransition(() => router.refresh());
    } else if (result.failed > 0) {
      showToast("No new writeups imported — see results below.", "error");
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[4px] bg-accent-solid text-[#0d0f12] text-[12.5px] font-semibold hover:brightness-110 active:scale-95 transition-transform"
      >
        <ListIcon /> Bulk Import
      </button>
    );
  }

  return (
    <div className="border border-accent/40 rounded-[4px] bg-accent/5 p-4 mb-5 w-full">
      <p className="text-[12.5px] text-text-secondary mb-2">
        Paste one article URL per line — each is fetched through the same pipeline as a single Add Writeup.
      </p>
      <form onSubmit={handleSubmit} className="flex flex-col gap-2">
        <textarea
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={"https://medium.com/@user/post-1\nhttps://medium.com/@user/post-2\n..."}
          rows={6}
          className="w-full bg-panel border border-border rounded-[4px] px-3 py-2 text-[12.5px] font-mono text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent resize-y"
        />
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="submit"
            disabled={running || urlCount === 0}
            className="px-3.5 py-2 rounded-[4px] bg-accent-solid text-[#0d0f12] text-[12.5px] font-semibold disabled:opacity-50 active:scale-95 transition-transform disabled:active:scale-100"
          >
            {running ? "Importing…" : `Import ${urlCount || ""} URL${urlCount === 1 ? "" : "s"}`}
          </button>
          <button
            type="button"
            onClick={reset}
            disabled={running}
            className="px-3.5 py-2 rounded-[4px] border border-border text-text-secondary text-[12.5px] font-semibold hover:border-border-hover active:scale-95 transition-transform disabled:opacity-50"
          >
            {summary ? "Close" : "Cancel"}
          </button>
        </div>
      </form>

      {running && (
        <div className="flex flex-col gap-1.5 mt-3">
          <ProgressBar current={progress?.current ?? 0} total={progress?.total ?? urlCount} />
          <span className="text-[11.5px] text-text-muted font-mono">
            {progress?.current ?? 0} / {progress?.total ?? urlCount} URLs processed
          </span>
        </div>
      )}

      {summary && (
        <div className="mt-3 flex flex-col gap-1.5 max-h-[240px] overflow-y-auto">
          <div className="text-[12px] text-text-muted mb-1">
            {summary.imported} added · {summary.skipped} already existed · {summary.failed} failed
          </div>
          {summary.results.map((r) => {
            const meta = STATUS_META[r.status];
            return (
              <div
                key={r.url}
                className="flex items-center gap-2 text-[11.5px] px-2 py-1.5 rounded-[3px] bg-panel border border-border"
              >
                <span
                  className="shrink-0 text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-[3px]"
                  style={{ color: meta.color, backgroundColor: `color-mix(in srgb, ${meta.color} 15%, transparent)` }}
                >
                  {meta.label}
                </span>
                <span className="truncate text-text-secondary" title={r.url}>
                  {r.title ?? r.url}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
