"use client";

import { useState, useTransition } from "react";
import { setAlertEnabledAction } from "@/app/watchlist/actions";

export default function AlertToggle({ id, initialEnabled }: { id: number; initialEnabled: boolean }) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [, startTransition] = useTransition();

  function handleClick() {
    const next = !enabled;
    setEnabled(next);
    startTransition(() => {
      setAlertEnabledAction(id, next);
    });
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      onClick={handleClick}
      className={`relative inline-flex items-center w-8 h-[18px] rounded-full border transition-colors active:scale-90 shrink-0 ${
        enabled ? "bg-accent/30 border-accent" : "bg-elevated border-border"
      }`}
    >
      <span
        className={`absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full transition-all ${
          enabled ? "left-[16px] bg-accent" : "left-[2px] bg-text-muted"
        }`}
      />
    </button>
  );
}
