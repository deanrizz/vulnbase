"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { searchVendorProductsAction, addTechnologyAction } from "@/app/watchlist/actions";
import type { VendorProduct } from "@/lib/nvd/cpeSearch";
import { useToast } from "@/components/Toast";
import { PlusIcon } from "./icons";

export default function AddTechnologyPanel() {
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [product, setProduct] = useState("");
  const [candidates, setCandidates] = useState<VendorProduct[] | null>(null);
  const [selected, setSelected] = useState<VendorProduct | null>(null);
  const [version, setVersion] = useState("");
  const [searching, setSearching] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const router = useRouter();

  function reset() {
    setOpen(false);
    setProduct("");
    setCandidates(null);
    setSelected(null);
    setVersion("");
    setError(null);
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!product.trim()) return;
    setSearching(true);
    setError(null);
    try {
      const results = await searchVendorProductsAction(product.trim());
      setCandidates(results);
    } catch {
      setError("Failed to look up products. Try a different name.");
    } finally {
      setSearching(false);
    }
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !version.trim()) return;
    setAdding(true);
    setError(null);
    const result = await addTechnologyAction(selected, version.trim());
    setAdding(false);
    if (!result.ok) {
      setError(result.error ?? "Failed to add technology.");
      return;
    }
    const addedLabel = selected.display;
    const addedVersion = version.trim();
    reset();
    showToast(`Watching ${addedLabel}${addedVersion === "*" ? " (all versions)" : ` ${addedVersion}`}.`);
    startTransition(() => router.refresh());
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[4px] bg-accent-solid text-[#0d0f12] text-[12.5px] font-semibold hover:brightness-110 active:scale-95 transition-transform"
      >
        <PlusIcon /> Add Technology
      </button>
    );
  }

  // Step 2: product picked, ask for the version directly.
  if (selected) {
    return (
      <div className="border border-accent/40 rounded-[4px] bg-accent/5 p-4 mb-5 w-full sm:w-auto sm:min-w-[420px]">
        <div className="text-[12.5px] text-text-secondary mb-2">
          Product: <span className="font-semibold text-text-primary">{selected.display}</span>
        </div>
        <form onSubmit={handleAdd} className="flex flex-col sm:flex-row gap-2">
          <input
            autoFocus
            value={version}
            onChange={(e) => setVersion(e.target.value)}
            placeholder="Version, e.g. 24.0.0"
            className="flex-1 bg-panel border border-border rounded-[4px] px-3 py-2 text-[13px] font-mono text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
          />
          <button
            type="submit"
            disabled={adding || !version.trim()}
            className="px-3.5 py-2 rounded-[4px] bg-accent-solid text-[#0d0f12] text-[12.5px] font-semibold disabled:opacity-50 active:scale-95 transition-transform disabled:active:scale-100"
          >
            {adding ? "Adding…" : "Add"}
          </button>
          <button
            type="button"
            onClick={() => setSelected(null)}
            className="px-3.5 py-2 rounded-[4px] border border-border text-text-secondary text-[12.5px] font-semibold hover:border-border-hover active:scale-95 transition-transform"
          >
            Back
          </button>
        </form>
        <button
          type="button"
          onClick={() => setVersion("*")}
          className="text-[12px] text-accent hover:underline mt-2 active:opacity-70"
        >
          Or watch all versions (no specific version pin)
        </button>
        {error && <p className="text-[12.5px] text-critical mt-3">{error}</p>}
      </div>
    );
  }

  // Step 1: search by product name.
  return (
    <div className="border border-accent/40 rounded-[4px] bg-accent/5 p-4 mb-5 w-full sm:w-auto sm:min-w-[420px]">
      <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2">
        <input
          autoFocus
          value={product}
          onChange={(e) => setProduct(e.target.value)}
          placeholder="Product name, e.g. keycloak"
          className="flex-1 bg-panel border border-border rounded-[4px] px-3 py-2 text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
        />
        <button
          type="submit"
          disabled={searching}
          className="px-3.5 py-2 rounded-[4px] bg-accent-solid text-[#0d0f12] text-[12.5px] font-semibold disabled:opacity-50 active:scale-95 transition-transform disabled:active:scale-100"
        >
          {searching ? "Searching…" : "Search"}
        </button>
        <button
          type="button"
          onClick={reset}
          className="px-3.5 py-2 rounded-[4px] border border-border text-text-secondary text-[12.5px] font-semibold hover:border-border-hover active:scale-95 transition-transform"
        >
          Cancel
        </button>
      </form>

      {error && <p className="text-[12.5px] text-critical mt-3">{error}</p>}

      {candidates && (
        <div className="mt-3 flex flex-col gap-1 max-h-[280px] overflow-y-auto">
          {candidates.length === 0 && (
            <p className="text-[12.5px] text-text-muted">No products found for &quot;{product}&quot;.</p>
          )}
          {candidates.map((vp) => (
            <button
              key={`${vp.part}:${vp.vendor}:${vp.product}`}
              type="button"
              onClick={() => setSelected(vp)}
              className="flex items-center justify-between gap-3 text-left px-3 py-2 rounded-[3px] border border-border bg-panel hover:border-border-hover active:scale-[0.98] transition-transform"
            >
              <span className="text-[13px] text-text-primary truncate min-w-0">{vp.display}</span>
              <span className="font-mono text-[11px] text-text-muted shrink-0">
                {vp.vendor}:{vp.product}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
