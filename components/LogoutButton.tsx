"use client";

import { useTransition } from "react";
import { logoutAction } from "@/app/login/actions";
import { LogoutIcon } from "./icons";

export default function LogoutButton() {
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      onClick={() => startTransition(() => logoutAction())}
      disabled={pending}
      aria-label="Log out"
      title="Log out"
      className="shrink-0 p-1.5 rounded-[4px] text-text-faint hover:text-critical hover:bg-critical/10 active:scale-90 transition-all disabled:opacity-50"
    >
      <LogoutIcon width={15} height={15} className={pending ? "animate-pulse" : ""} />
    </button>
  );
}
