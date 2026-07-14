"use client";

import { useState } from "react";
import { saveNvdApiKeyAction, clearNvdApiKeyAction } from "@/app/settings/actions";
import { useToast } from "@/components/Toast";
import SectionCard from "./SectionCard";

export default function NvdApiKeySection({
  configured,
  source,
  masked,
}: {
  configured: boolean;
  source: "db" | "env" | "none";
  masked: string | null;
}) {
  const { showToast } = useToast();
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const result = await saveNvdApiKeyAction(value);
    setSaving(false);
    if (result.ok) {
      setValue("");
      showToast("NVD API key saved.");
    } else {
      showToast(result.error ?? "Failed to save NVD API key.", "error");
    }
  }

  async function handleClear() {
    await clearNvdApiKeyAction();
    showToast("NVD API key cleared. Falling back to .env if set.");
  }

  return (
    <SectionCard title="NVD API Key">
      <p className="text-[12.5px] text-text-muted mb-3">
        Optional. Used only to lazily enrich a CVE with CWE classification and its CVSS vector
        when viewing a detail page. Without a key: 5 req/30s. With one: 50 req/30s.
      </p>

      <div className="flex items-center gap-2 mb-3">
        <span className={`w-1.5 h-1.5 rounded-full ${configured ? "bg-success" : "bg-text-disabled"}`} />
        <span className="text-[12.5px] text-text-secondary">
          {configured ? `Configured (${source === "db" ? "Settings" : "env"})` : "Not set"}
        </span>
        {configured && masked && (
          <span className="font-mono text-[11.5px] text-text-muted">{masked}</span>
        )}
      </div>

      <form onSubmit={handleSave} className="flex flex-wrap gap-2">
        <input
          type="password"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="New API key..."
          className="flex-1 bg-elevated border border-border rounded-[4px] px-3 py-2 text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
        />
        <button
          type="submit"
          disabled={saving || !value}
          className="px-3.5 py-2 rounded-[4px] bg-accent-solid text-[#0d0f12] text-[12.5px] font-semibold disabled:opacity-50 active:scale-95 transition-transform disabled:active:scale-100"
        >
          {saving ? "Saving…" : "Save"}
        </button>
        {source === "db" && (
          <button
            type="button"
            onClick={handleClear}
            className="px-3.5 py-2 rounded-[4px] border border-border text-text-secondary text-[12.5px] font-semibold hover:border-border-hover active:scale-95 transition-transform"
          >
            Clear
          </button>
        )}
      </form>
    </SectionCard>
  );
}
