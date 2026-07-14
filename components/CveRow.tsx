"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useNavProgress } from "./NavProgress";

export default function CveRow({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const { startNav } = useNavProgress();

  return (
    <tr
      onClick={() => startNav(() => router.push(href))}
      className="cursor-pointer border-b border-border-subtle last:border-b-0 hover:bg-elevated active:bg-elevated/70 transition-colors"
    >
      {children}
    </tr>
  );
}
