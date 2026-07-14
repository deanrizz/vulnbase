"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { VULN_CLASSES, VULN_CLASS_LABELS } from "@/lib/writeups/vulnClass";
import { useNavProgress } from "./NavProgress";

export default function VulnClassFilter() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { startNav } = useNavProgress();
  const active = searchParams.get("tag") ?? "";

  function select(tag: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (tag) params.set("tag", tag);
    else params.delete("tag");
    params.delete("page");
    startNav(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  }

  return (
    <div className="flex items-center flex-wrap gap-2">
      <Chip active={active === ""} onClick={() => select("")} label="All" />
      {VULN_CLASSES.map((cls) => (
        <Chip key={cls} active={active === cls} onClick={() => select(cls)} label={VULN_CLASS_LABELS[cls]} />
      ))}
    </div>
  );
}

function Chip({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-3 py-1 rounded-full text-[12px] font-semibold uppercase tracking-wide border transition-all active:scale-95 ${
        active
          ? "bg-accent/15 border-accent text-accent"
          : "border-border text-text-secondary hover:border-border-hover"
      }`}
    >
      {label}
    </button>
  );
}
