import type { ContentSource } from "@/lib/db/schema";

const META: Record<Exclude<ContentSource, "none">, { label: string; hint: string; color: string }> = {
  freedium: {
    label: "Full content",
    hint: "Fetched via Freedium — text and inline images extracted in full.",
    color: "var(--color-success)",
  },
  browser: {
    label: "Full content",
    hint: "Fetched via headless browser — text and inline images extracted in full.",
    color: "var(--color-low)",
  },
  fetch: {
    label: "Partial content",
    hint: "Fetched directly — full text, but inline images may be missing (only a cover image, if any).",
    color: "var(--color-medium)",
  },
};

export default function ContentSourceBadge({ source }: { source: ContentSource }) {
  if (source === "none") return null;
  const meta = META[source];

  return (
    <span
      title={meta.hint}
      className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-1.5 py-0.5 rounded-[3px] border cursor-help"
      style={{
        color: meta.color,
        borderColor: `color-mix(in srgb, ${meta.color} 40%, transparent)`,
        backgroundColor: `color-mix(in srgb, ${meta.color} 12%, transparent)`,
      }}
    >
      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: meta.color }} />
      {meta.label}
    </span>
  );
}
