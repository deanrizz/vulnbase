"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { submitWriteupAction } from "@/app/writeups/actions";
import { useToast } from "@/components/Toast";
import { PlusIcon } from "./icons";

export default function AddWriteupPanel() {
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) return;
    setFetching(true);
    setError(null);
    const result = await submitWriteupAction(url.trim());
    setFetching(false);
    if (!result.ok) {
      setError(result.error ?? "Failed to fetch writeup.");
      return;
    }
    setOpen(false);
    setUrl("");
    showToast("Writeup added.");
    startTransition(() => router.refresh());
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[4px] bg-accent-solid text-[#0d0f12] text-[12.5px] font-semibold hover:brightness-110 active:scale-95 transition-transform"
      >
        <PlusIcon /> Add Writeup
      </button>
    );
  }

  return (
    <div className="border border-accent/40 rounded-[4px] bg-accent/5 p-4 mb-5 w-full sm:w-auto sm:min-w-[420px]">
      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2">
        <input
          autoFocus
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://..."
          className="flex-1 bg-panel border border-border rounded-[4px] px-3 py-2 text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
        />
        <button
          type="submit"
          disabled={fetching}
          className="px-3.5 py-2 rounded-[4px] bg-accent-solid text-[#0d0f12] text-[12.5px] font-semibold disabled:opacity-50 active:scale-95 transition-transform disabled:active:scale-100"
        >
          {fetching ? "Fetching…" : "Fetch"}
        </button>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setError(null);
          }}
          className="px-3.5 py-2 rounded-[4px] border border-border text-text-secondary text-[12.5px] font-semibold hover:border-border-hover active:scale-95 transition-transform"
        >
          Cancel
        </button>
      </form>
      {error && <p className="text-[12.5px] text-critical mt-3">{error}</p>}
    </div>
  );
}
