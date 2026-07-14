"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { bulkImportWatchlistAction } from "@/app/watchlist/actions";
import type { BulkAssetImportSummary } from "@/lib/db/repo/watchlist";
import { useToast } from "@/components/Toast";
import { ListIcon } from "@/components/icons";

const STATUS_META: Record<BulkAssetImportSummary["results"][number]["status"], { label: string; color: string }> = {
  added: { label: "Added", color: "var(--color-success)" },
  "already-tracked": { label: "Tracked", color: "var(--color-text-faint)" },
  unresolved: { label: "Unresolved", color: "var(--color-medium)" },
  failed: { label: "Failed", color: "var(--color-critical)" },
};

const PLACEHOLDER = `{
  "firmware_1": "FortiGate-201F v7.2.10",
  "version_1": "7.2.10",
  "firmware_2": "FortiGate-600E v7.4.11",
  "version_2": "7.4.11",
  ...
}`;

export default function BulkImportWatchlistPanel() {
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [running, setRunning] = useState(false);
  const [summary, setSummary] = useState<BulkAssetImportSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const router = useRouter();

  function reset() {
    setOpen(false);
    setText("");
    setSummary(null);
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setRunning(true);
    setSummary(null);
    setError(null);
    const result = await bulkImportWatchlistAction(text);
    setRunning(false);
    if (!result.ok) {
      setError(result.error ?? "Failed to import.");
      return;
    }
    setSummary(result.summary ?? null);
    if (result.summary && result.summary.added > 0) {
      showToast(`Added ${result.summary.added} technolog${result.summary.added === 1 ? "y" : "ies"} to watchlist.`);
      startTransition(() => router.refresh());
    } else {
      showToast("Nothing new added — see results below.", "error");
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[4px] bg-accent-solid text-[#0d0f12] text-[12.5px] font-semibold hover:brightness-110 active:scale-95 transition-transform"
      >
        <ListIcon /> Bulk Import (JSON)
      </button>
    );
  }

  return (
    <div className="border border-accent/40 rounded-[4px] bg-accent/5 p-4 mb-5 w-full">
      <p className="text-[12.5px] text-text-secondary mb-2">
        Paste a flat firmware inventory JSON — <code className="font-mono">firmware_N</code> /{" "}
        <code className="font-mono">version_N</code> pairs. Entries on the same firmware version are merged into one
        watchlist entry. Only recognized firmware families (currently Fortinet FortiGate → FortiOS) resolve
        automatically — anything else is reported as unresolved for manual add.
      </p>
      <form onSubmit={handleSubmit} className="flex flex-col gap-2">
        <textarea
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={PLACEHOLDER}
          rows={8}
          className="w-full bg-panel border border-border rounded-[4px] px-3 py-2 text-[12px] font-mono text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent resize-y"
        />
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="submit"
            disabled={running || !text.trim()}
            className="px-3.5 py-2 rounded-[4px] bg-accent-solid text-[#0d0f12] text-[12.5px] font-semibold disabled:opacity-50 active:scale-95 transition-transform disabled:active:scale-100"
          >
            {running ? "Importing…" : "Import"}
          </button>
          <button
            type="button"
            onClick={reset}
            disabled={running}
            className="px-3.5 py-2 rounded-[4px] border border-border text-text-secondary text-[12.5px] font-semibold hover:border-border-hover active:scale-95 transition-transform disabled:opacity-50"
          >
            {summary || error ? "Close" : "Cancel"}
          </button>
        </div>
      </form>

      {error && <p className="text-[12.5px] text-critical mt-3">{error}</p>}

      {summary && (
        <div className="mt-3 flex flex-col gap-1.5 max-h-[280px] overflow-y-auto">
          <div className="text-[12px] text-text-muted mb-1">
            {summary.added} added · {summary.alreadyTracked} already tracked · {summary.unresolved} unresolved ·{" "}
            {summary.failed} failed
          </div>
          {summary.results.map((r, i) => {
            const meta = STATUS_META[r.status];
            return (
              <div
                key={`${r.product}-${r.version}-${i}`}
                className="flex items-start gap-2 text-[11.5px] px-2 py-1.5 rounded-[3px] bg-panel border border-border"
              >
                <span
                  className="shrink-0 text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-[3px] mt-0.5"
                  style={{ color: meta.color, backgroundColor: `color-mix(in srgb, ${meta.color} 15%, transparent)` }}
                >
                  {meta.label}
                </span>
                <div className="min-w-0">
                  <div className="text-text-secondary truncate">
                    {r.product} {r.version}
                  </div>
                  {r.detail && <div className="text-text-faint">{r.detail}</div>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
