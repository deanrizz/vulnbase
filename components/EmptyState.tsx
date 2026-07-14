import Link from "next/link";
import { RadarIcon } from "./icons";

export default function EmptyState({
  title,
  description,
  ctaLabel,
  ctaHref,
}: {
  title: string;
  description: string;
  ctaLabel?: string;
  ctaHref?: string;
}) {
  return (
    <div className="border border-dashed border-border rounded-[4px] flex flex-col items-center justify-center gap-3 py-16 px-6 text-center">
      <div className="text-text-muted">
        <RadarIcon />
      </div>
      <div className="text-[15px] font-semibold text-text-primary">{title}</div>
      <p className="text-[13px] text-text-muted max-w-[360px]">{description}</p>
      {ctaLabel && ctaHref && (
        <Link
          href={ctaHref}
          className="mt-1 inline-flex items-center px-3.5 py-2 rounded-[4px] bg-accent-solid text-[#0d0f12] text-[12.5px] font-semibold hover:brightness-110 active:scale-95 transition-transform"
        >
          {ctaLabel}
        </Link>
      )}
    </div>
  );
}
