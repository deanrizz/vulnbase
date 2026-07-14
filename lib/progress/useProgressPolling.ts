"use client";

import { useEffect, useState } from "react";
import { getProgressAction } from "./actions";
import type { ProgressState } from "./store";

/** Polls the given progress key while `active`, for a live "N so far" readout on long-running Settings "Run Now" buttons. */
export function useProgressPolling(key: string, active: boolean): ProgressState | null {
  const [progress, setProgress] = useState<ProgressState | null>(null);

  useEffect(() => {
    if (!active) {
      setProgress(null);
      return;
    }

    let cancelled = false;
    const poll = async () => {
      const p = await getProgressAction(key);
      if (!cancelled) setProgress(p);
    };

    poll();
    const interval = setInterval(poll, 700);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [key, active]);

  return progress;
}
