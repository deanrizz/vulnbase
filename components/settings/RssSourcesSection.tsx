"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { addRssSourceAction, removeRssSourceAction } from "@/app/settings/actions";
import type { RssSource, RssSourceType } from "@/lib/settings/rssSources.types";
import { useToast } from "@/components/Toast";
import SectionCard from "./SectionCard";

export default function RssSourcesSection({ sources }: { sources: RssSource[] }) {
  const { showToast } = useToast();
  const [type, setType] = useState<RssSourceType>("blog");
  const [value, setValue] = useState("");
  const [adding, setAdding] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const router = useRouter();

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setAdding(true);
    const result = await addRssSourceAction(type, value);
    setAdding(false);
    if (!result.ok) {
      showToast(result.error ?? "Failed to add source.", "error");
      return;
    }
    setValue("");
    showToast("RSS source added.");
    router.refresh();
  }

  async function handleRemove(id: string) {
    setRemovingId(id);
    await removeRssSourceAction(id);
    router.refresh();
    setRemovingId(null);
    showToast("RSS source removed.");
  }

  return (
    <SectionCard title="RSS Feed Sources">
      <p className="text-[12.5px] text-text-muted mb-3">
        Auto-imported into Writeups on the configured schedule below. Medium tag sources resolve to
        that tag&apos;s feed automatically.
      </p>

      {sources.length > 0 && (
        <div className="flex flex-col gap-1.5 mb-3">
          {sources.map((source) => (
            <div
              key={source.id}
              className={`flex items-center gap-2 px-3 py-2 rounded-[3px] bg-elevated border border-border transition-opacity ${
                removingId === source.id ? "opacity-40" : ""
              }`}
            >
              <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded-[3px] bg-panel border border-border text-text-muted shrink-0">
                {source.type === "medium_tag" ? "Medium Tag" : "Blog"}
              </span>
              <span className="font-mono text-[12px] text-text-secondary truncate flex-1">
                {source.value}
              </span>
              <button
                type="button"
                onClick={() => handleRemove(source.id)}
                disabled={removingId !== null}
                className="text-text-faint hover:text-critical text-[13px] font-semibold shrink-0 active:scale-90 transition-transform disabled:opacity-50"
              >
                {removingId === source.id ? "…" : "×"}
              </button>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleAdd} className="flex flex-col sm:flex-row gap-2">
        <select
          value={type}
          onChange={(e) => setType(e.target.value as RssSourceType)}
          className="bg-elevated border border-border rounded-[4px] px-2.5 py-2 text-[12.5px] text-text-primary focus:outline-none focus:border-accent"
        >
          <option value="blog">Blog (feed URL)</option>
          <option value="medium_tag">Medium Tag</option>
        </select>
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={type === "medium_tag" ? "bug-bounty" : "https://example.com/feed"}
          className="flex-1 bg-elevated border border-border rounded-[4px] px-3 py-2 text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
        />
        <button
          type="submit"
          disabled={adding || !value}
          className="px-3.5 py-2 rounded-[4px] bg-accent-solid text-[#0d0f12] text-[12.5px] font-semibold disabled:opacity-50 active:scale-95 transition-transform disabled:active:scale-100"
        >
          {adding ? "Adding…" : "Add"}
        </button>
      </form>
    </SectionCard>
  );
}
