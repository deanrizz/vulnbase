"use client";

import { useState } from "react";
import { CheckIcon } from "./icons";

export default function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);

  async function handleClick() {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] border text-[12.5px] font-semibold transition-all active:scale-95 ${
        copied
          ? "border-success text-success bg-success/10"
          : "border-border text-text-secondary hover:border-border-hover hover:text-text-primary"
      }`}
    >
      {copied ? (
        <>
          <CheckIcon /> Copied!
        </>
      ) : (
        label
      )}
    </button>
  );
}
