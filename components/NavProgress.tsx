"use client";

import { createContext, useContext, useTransition, type ReactNode } from "react";

interface NavProgressValue {
  isPending: boolean;
  startNav: (fn: () => void) => void;
}

const NavProgressContext = createContext<NavProgressValue | null>(null);

export function NavProgressProvider({ children }: { children: ReactNode }) {
  const [isPending, startTransition] = useTransition();

  const value: NavProgressValue = {
    isPending,
    startNav: (fn: () => void) => startTransition(fn),
  };

  return (
    <NavProgressContext.Provider value={value}>
      <div
        aria-hidden
        className={`fixed top-0 left-0 right-0 h-[2px] z-[100] bg-transparent overflow-hidden transition-opacity duration-150 ${
          isPending ? "opacity-100" : "opacity-0"
        }`}
      >
        <div className="h-full w-1/3 bg-accent animate-nav-progress" />
      </div>
      {children}
    </NavProgressContext.Provider>
  );
}

/** Shared pending-navigation state + a startNav() that drives the app-wide top progress bar. */
export function useNavProgress(): NavProgressValue {
  const ctx = useContext(NavProgressContext);
  if (!ctx) throw new Error("useNavProgress must be used within NavProgressProvider");
  return ctx;
}
