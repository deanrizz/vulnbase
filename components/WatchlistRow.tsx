"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { removeTechnologyAction, editTechnologyAction, searchVendorProductsAction } from "@/app/watchlist/actions";
import type { VendorProduct } from "@/lib/nvd/cpeSearch";
import AlertToggle from "./AlertToggle";
import { timeAgo } from "@/lib/format";
import { severityColor, severityTint } from "./SeverityBadge";
import { useToast } from "./Toast";
import { PencilIcon, TrashIcon } from "./icons";
import type { Severity } from "@/lib/db/schema";

export default function WatchlistRow({
  id,
  product,
  version,
  alertEnabled,
  lastCheckedAt,
  matchCount,
  worstSeverity,
}: {
  id: number;
  product: string;
  version: string | null;
  alertEnabled: boolean;
  lastCheckedAt: Date | null;
  matchCount: number;
  worstSeverity: Severity | null;
}) {
  const { showToast } = useToast();
  const [removing, setRemoving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [, startTransition] = useTransition();
  const router = useRouter();

  async function handleRemove() {
    setRemoving(true);
    await removeTechnologyAction(id);
    showToast(`Stopped watching ${product}${version ? ` ${version}` : ""}.`);
    startTransition(() => router.refresh());
  }

  function handleSaved(newLabel: string) {
    setEditing(false);
    showToast(`Updated to ${newLabel}.`);
    startTransition(() => router.refresh());
  }

  if (editing) {
    return (
      <EditTechnologyRow
        id={id}
        product={product}
        version={version}
        onCancel={() => setEditing(false)}
        onSaved={handleSaved}
      />
    );
  }

  return (
    <tr className={`border-b border-border-subtle last:border-b-0 hover:bg-elevated transition-all ${removing ? "opacity-40" : ""}`}>
      <td className="px-3 py-2.5">
        <span className="font-mono text-[13px] text-text-primary truncate block max-w-[280px]">
          {product}
          {version ? ` ${version}` : ""}
        </span>
      </td>
      <td className="px-3 py-2.5">
        {matchCount > 0 ? (
          <span
            className="inline-flex items-center justify-center min-w-[28px] px-2 py-0.5 rounded-full text-[11px] font-bold font-mono"
            style={{
              backgroundColor: severityTint(worstSeverity ?? "info", 0.13),
              color: severityColor(worstSeverity ?? "info"),
            }}
          >
            {matchCount}
          </span>
        ) : (
          <span className="inline-flex items-center justify-center min-w-[28px] px-2 py-0.5 rounded-full text-[11px] font-bold font-mono bg-elevated text-text-disabled">
            0
          </span>
        )}
      </td>
      <td className="px-3 py-2.5 text-[12px] text-text-muted">{timeAgo(lastCheckedAt)}</td>
      <td className="px-3 py-2.5">
        <AlertToggle id={id} initialEnabled={alertEnabled} />
      </td>
      <td className="px-3 py-2.5 text-right">
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setEditing(true)}
            disabled={removing}
            className="text-text-faint hover:text-accent active:scale-90 transition-transform disabled:opacity-50"
            aria-label={`Edit ${product}`}
          >
            <PencilIcon width={14} height={14} />
          </button>
          <button
            type="button"
            onClick={handleRemove}
            disabled={removing}
            className="text-text-faint hover:text-critical active:scale-90 transition-transform disabled:opacity-50"
            aria-label={`Stop watching ${product}`}
          >
            <TrashIcon width={14} height={14} />
          </button>
        </div>
      </td>
    </tr>
  );
}

/**
 * Expanded edit row — same search-then-pick-a-version flow as
 * AddTechnologyPanel, prefilled with the entry's current technology/version.
 * Searching and picking a new candidate changes the tracked technology
 * itself; leaving it untouched and just editing the version field keeps the
 * existing vendor/product (the common "firmware upgrade" case).
 */
function EditTechnologyRow({
  id,
  product,
  version,
  onCancel,
  onSaved,
}: {
  id: number;
  product: string;
  version: string | null;
  onCancel: () => void;
  onSaved: (newLabel: string) => void;
}) {
  const [searchTerm, setSearchTerm] = useState(product);
  const [candidates, setCandidates] = useState<VendorProduct[] | null>(null);
  const [selected, setSelected] = useState<VendorProduct | null>(null);
  const [versionInput, setVersionInput] = useState(version ?? "*");
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!searchTerm.trim()) return;
    setSearching(true);
    setError(null);
    try {
      const results = await searchVendorProductsAction(searchTerm.trim());
      setCandidates(results);
    } catch {
      setError("Failed to look up products. Try a different name.");
    } finally {
      setSearching(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!versionInput.trim()) return;
    setSaving(true);
    setError(null);
    const result = await editTechnologyAction(id, selected, versionInput.trim());
    setSaving(false);
    if (!result.ok) {
      setError(result.error ?? "Failed to save.");
      return;
    }
    const label = selected ? selected.display : product;
    onSaved(`${label} ${versionInput.trim()}`);
  }

  return (
    <tr className="border-b border-border-subtle last:border-b-0 bg-accent/5">
      <td colSpan={5} className="px-3 py-3">
        <form onSubmit={handleSave} className="flex flex-col gap-2.5">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="flex-1 min-w-0 flex flex-col gap-1">
              <label className="text-[11px] uppercase tracking-wide text-text-faint font-semibold">Technology</label>
              {selected ? (
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[13px] font-semibold text-text-primary">{selected.display}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(null);
                      setCandidates(null);
                    }}
                    className="text-[11.5px] text-accent hover:underline active:opacity-70"
                  >
                    Change
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    autoFocus
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Product name"
                    className="flex-1 bg-panel border border-border rounded-[4px] px-2.5 py-1.5 text-[12.5px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
                  />
                  <button
                    type="button"
                    onClick={handleSearch}
                    disabled={searching}
                    className="px-3 py-1.5 rounded-[4px] border border-border text-text-secondary text-[12px] font-semibold hover:border-border-hover disabled:opacity-50 active:scale-95 transition-transform"
                  >
                    {searching ? "Searching…" : "Search"}
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-1 sm:w-[150px] shrink-0">
              <label className="text-[11px] uppercase tracking-wide text-text-faint font-semibold">Version</label>
              <input
                value={versionInput}
                onChange={(e) => setVersionInput(e.target.value)}
                placeholder="e.g. 24.0.0"
                className="bg-panel border border-border rounded-[4px] px-2.5 py-1.5 text-[12.5px] font-mono text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
              />
            </div>
          </div>

          {candidates && !selected && (
            <div className="flex flex-col gap-1 max-h-[200px] overflow-y-auto border border-border rounded-[4px] p-1.5 bg-panel">
              {candidates.length === 0 && (
                <p className="text-[12px] text-text-muted px-2 py-1">No products found for &quot;{searchTerm}&quot;.</p>
              )}
              {candidates.map((vp) => (
                <button
                  key={`${vp.part}:${vp.vendor}:${vp.product}`}
                  type="button"
                  onClick={() => setSelected(vp)}
                  className="flex items-center justify-between gap-3 text-left px-2.5 py-1.5 rounded-[3px] hover:bg-elevated active:scale-[0.98] transition-transform"
                >
                  <span className="text-[12.5px] text-text-primary truncate min-w-0">{vp.display}</span>
                  <span className="font-mono text-[11px] text-text-muted shrink-0">
                    {vp.vendor}:{vp.product}
                  </span>
                </button>
              ))}
            </div>
          )}

          {error && <p className="text-[12px] text-critical">{error}</p>}

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving || !versionInput.trim()}
              className="px-3.5 py-1.5 rounded-[4px] bg-accent-solid text-[#0d0f12] text-[12px] font-semibold disabled:opacity-50 active:scale-95 transition-transform disabled:active:scale-100"
            >
              {saving ? "Saving…" : "Save"}
            </button>
            <button
              type="button"
              onClick={onCancel}
              disabled={saving}
              className="px-3.5 py-1.5 rounded-[4px] border border-border text-text-secondary text-[12px] font-semibold hover:border-border-hover disabled:opacity-50 active:scale-95 transition-transform"
            >
              Cancel
            </button>
          </div>
        </form>
      </td>
    </tr>
  );
}
