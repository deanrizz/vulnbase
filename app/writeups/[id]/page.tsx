import Link from "next/link";
import { notFound } from "next/navigation";
import { getWriteupById } from "@/lib/db/repo/writeups";
import { VULN_CLASS_LABELS, type VulnClass } from "@/lib/writeups/vulnClass";
import ContentBlocks from "@/components/ContentBlocks";
import ContentSourceBadge from "@/components/ContentSourceBadge";
import { ChevronLeftIcon, ExternalLinkIcon } from "@/components/icons";
import { formatDate } from "@/lib/format";

export default async function WriteupDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const writeup = await getWriteupById(id);
  if (!writeup) notFound();

  return (
    <div className="pt-5 px-4 pb-14 sm:pt-7 sm:px-8">
      <Link
        href="/writeups"
        className="inline-flex items-center gap-1 text-[13px] text-text-muted hover:text-accent mb-4"
      >
        <ChevronLeftIcon /> Back to Writeups
      </Link>

      <div className="border border-border rounded-[4px] bg-panel p-4 sm:p-5 mb-6">
        <div className="flex items-start gap-3">
          <span className="w-7 h-7 rounded-[4px] bg-accent/70 flex items-center justify-center text-[13px] font-bold text-[#0d0f12] shrink-0">
            {writeup.faviconInitial ?? "?"}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-3">
              <h1 className="text-[19px] font-bold text-text-heading leading-snug">{writeup.title}</h1>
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
            <div className="text-[12.5px] text-text-muted mt-1">
              {writeup.source ?? "Unknown source"}
              {writeup.author ? ` · ${writeup.author}` : ""}
              {writeup.publishedDate ? ` · ${formatDate(writeup.publishedDate)}` : ""}
            </div>

            {writeup.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2.5">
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

            <a
              href={writeup.url}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1 text-[12.5px] text-accent hover:underline mt-3"
            >
              Open Original <ExternalLinkIcon />
            </a>
          </div>
        </div>
      </div>

      <div className="border border-border rounded-[4px] bg-panel p-4 sm:p-5 min-w-0">
        {writeup.contentSource !== "none" && (
          <div className="flex justify-end mb-4">
            <ContentSourceBadge source={writeup.contentSource} />
          </div>
        )}
        {writeup.contentBlocks.length > 0 ? (
          <ContentBlocks blocks={writeup.contentBlocks} />
        ) : (
          <p className="text-[13px] text-text-muted">
            No excerpt available — see the original writeup for full content.
          </p>
        )}
      </div>
    </div>
  );
}
