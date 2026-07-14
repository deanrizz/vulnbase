"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useNavProgress } from "./NavProgress";

export default function SearchInput({
  paramKey = "q",
  placeholder = "Search...",
}: {
  paramKey?: string;
  placeholder?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { isPending, startNav } = useNavProgress();
  const [value, setValue] = useState(searchParams.get(paramKey) ?? "");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(paramKey, value);
    else params.delete(paramKey);
    params.delete("page");
    startNav(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  }

  return (
    <form onSubmit={submit} className="relative">
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        className="w-full bg-panel border border-border rounded-[4px] px-3.5 py-2.5 pr-9 text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent transition-colors"
      />
      {isPending && (
        <span
          aria-hidden
          className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border-2 border-border-hover border-t-accent animate-spin"
        />
      )}
    </form>
  );
}
