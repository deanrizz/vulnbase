"use client";

import type { ReactNode } from "react";
import { useMobileNav } from "./MobileNav";
import { CloseIcon } from "./icons";

/**
 * Drawer behavior for the sidebar — a fixed, slide-in panel with backdrop on
 * mobile; the same sticky in-flow sidebar as always on md+ screens. Sidebar
 * itself stays an async Server Component (it fetches sync status); this
 * wrapper just supplies the client-side open/close mechanics around
 * server-rendered children.
 */
export default function SidebarShell({ children }: { children: ReactNode }) {
  const { open, close } = useMobileNav();

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 bg-black/50 z-40 md:hidden"
          onClick={close}
          aria-hidden
        />
      )}
      <aside
        className={`w-[220px] shrink-0 border-r border-border bg-panel flex flex-col h-screen fixed md:sticky top-0 z-50 transition-transform duration-200 ease-out ${
          open ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        <button
          type="button"
          onClick={close}
          aria-label="Close menu"
          className="md:hidden absolute top-3 right-3 p-1.5 text-text-secondary hover:text-text-primary active:scale-90 transition-transform"
        >
          <CloseIcon width={18} height={18} />
        </button>
        {children}
      </aside>
    </>
  );
}
