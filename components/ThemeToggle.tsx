"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { SunIcon, MoonIcon } from "./icons";

export default function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const isDark = mounted && resolvedTheme === "dark";

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={mounted ? `Switch to ${isDark ? "light" : "dark"} mode` : "Toggle theme"}
      className="relative inline-flex items-center w-9 h-5 rounded-full border border-border bg-elevated transition-colors active:scale-90 shrink-0"
    >
      <span
        className={`absolute top-1/2 -translate-y-1/2 flex items-center justify-center w-3.5 h-3.5 rounded-full bg-text-secondary transition-all ${
          isDark ? "left-[3px]" : "left-[18px] bg-accent"
        }`}
      >
        {mounted && (isDark ? <MoonIcon width={9} height={9} className="text-bg" /> : <SunIcon width={9} height={9} className="text-[#0d0f12]" />)}
      </span>
    </button>
  );
}
