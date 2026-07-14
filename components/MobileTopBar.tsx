"use client";

import { useMobileNav } from "./MobileNav";
import { MenuIcon } from "./icons";

export default function MobileTopBar() {
  const { toggle } = useMobileNav();

  return (
    <div className="md:hidden flex items-center justify-between px-4 py-3 border-b border-border bg-panel sticky top-0 z-30">
      <div className="flex items-center gap-2">
        <div className="w-[20px] h-[20px] rounded-[3px] bg-accent shrink-0" />
        <span className="font-mono font-bold text-sm tracking-wide text-text-heading">VULNBASE</span>
      </div>
      <button
        type="button"
        onClick={toggle}
        aria-label="Open menu"
        className="p-1.5 -mr-1.5 text-text-secondary hover:text-text-primary active:scale-90 transition-transform"
      >
        <MenuIcon width={20} height={20} />
      </button>
    </div>
  );
}
