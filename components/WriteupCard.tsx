import Link from "next/link";
import type { schema } from "@/lib/db";
import { VULN_CLASS_LABELS, type VulnClass } from "@/lib/writeups/vulnClass";
import ContentSourceBadge from "@/components/ContentSourceBadge";
import { formatDate } from "@/lib/format";

type WriteupRecord = (typeof schema.writeups)["$inferSelect"];

export default function WriteupCard({ writeup }: { writeup: WriteupRecord }) {
  return (
    <Link
      href={`/writeups/${writeup.id}`}
      className="block border border-border rounded-[4px] bg-panel p-4 hover:border-border-hover transition-colors"
    >
      <div className="flex items-start justify-between gap-3 mb-2">
        <h3 className="text-[15px] font-semibold text-text-primary leading-snug">{writeup.title}</h3>
        {writeup.origin === "manually_curated" ? (
          <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-[3px] bg-accent/10 text-accent border border-accent/30">
            Curated
          </span>
        ) : (
          <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-[3px] bg-elevated text-text-muted border border-border">
            Auto-imported
          </span>
        )}
      </div>

      <div className="flex items-center gap-2 mb-2.5">
        <span className="w-4 h-4 rounded-[3px] bg-accent/70 flex items-center justify-center text-[9px] font-bold text-[#0d0f12] shrink-0">
          {writeup.faviconInitial ?? "?"}
        </span>
        <span className="text-[12px] text-text-muted truncate">
          {writeup.source ?? "Unknown source"}
          {writeup.author ? ` · ${writeup.author}` : ""}
          {writeup.publishedDate ? ` · ${formatDate(writeup.publishedDate)}` : ""}
        </span>
      </div>

      {writeup.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-2.5">
          {writeup.tags.map((tag) => (
            <span
              key={tag}
              className="font-mono text-[10.5px] px-1.5 py-0.5 rounded-[3px] bg-low/10 border border-low/30 text-low"
            >
              {VULN_CLASS_LABELS[tag as VulnClass] ?? tag}
            </span>
          ))}
        </div>
      )}

      {writeup.excerpt && (
        <p className="text-[13px] text-text-muted line-clamp-2 leading-relaxed">{writeup.excerpt}</p>
      )}

      {writeup.contentSource !== "none" && (
        <div className="mt-2.5">
          <ContentSourceBadge source={writeup.contentSource} />
        </div>
      )}
    </Link>
  );
}
