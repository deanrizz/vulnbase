import Link from "next/link";
import { notFound } from "next/navigation";
import { getCveById, getCveReferences, getCveChangelog } from "@/lib/db/repo/cveQueries";
import type { CveChangeField } from "@/lib/db/schema";
import { ensureCweEnrichment } from "@/lib/cve/enrichment";
import { humanizeCpeVersion, formatAffectedVersion } from "@/lib/cve/cpe";
import { severityColor, severityTint } from "@/components/SeverityBadge";
import SeverityBadge from "@/components/SeverityBadge";
import CopyButton from "@/components/CopyButton";
import { ChevronLeftIcon, ExternalLinkIcon } from "@/components/icons";
import { formatPercent, timeAgo } from "@/lib/format";

export default async function CveDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const initial = await getCveById(id);
  if (!initial) notFound();

  const cve = await ensureCweEnrichment(initial);
  const references = await getCveReferences(id);
  const changelog = await getCveChangelog(id);

  const pocRefs = references.filter((r) => r.isPoc);
  const otherRefs = references.filter((r) => !r.isPoc);
  const color = severityColor(cve.severity);

  return (
    <div className="pt-5 px-4 pb-14 sm:pt-7 sm:px-8">
      <Link
        href="/"
        className="inline-flex items-center gap-1 text-[13px] text-text-muted hover:text-accent mb-4"
      >
        <ChevronLeftIcon /> Back to CVE Feed
      </Link>

      <div className="border border-border rounded-[4px] bg-panel p-4 sm:p-5 mb-6">
        <div className="flex flex-wrap items-center gap-3 mb-3">
          <h1 className="font-mono text-[20px] sm:text-[26px] font-bold text-text-heading break-all">{cve.cveId}</h1>
          <SeverityBadge severity={cve.severity} />
          {cve.cvss !== null && (
            <span
              className="font-mono font-bold text-[13px] px-2.5 py-1 rounded-full border"
              style={{ color, borderColor: severityTint(cve.severity, 0.4) }}
            >
              CVSS {cve.cvss.toFixed(1)}
            </span>
          )}
          <div className="w-full sm:w-auto sm:ml-auto flex gap-2">
            <CopyButton value={cve.cveId} label="Copy CVE ID" />
            {cve.cvssVector && <CopyButton value={cve.cvssVector} label="Copy CVSS Vector" />}
          </div>
        </div>

        {cve.cvssVector && (
          <div className="font-mono text-[12px] border border-border rounded-[3px] px-3 py-2 text-text-secondary bg-elevated">
            {cve.cvssVector}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-6">
        <div className="flex flex-col gap-6 min-w-0">
          <Section title="Description">
            <p className="text-[14px] leading-[1.6] text-text-body">{cve.summary ?? "No description available."}</p>
          </Section>

          {cve.cwe && cve.cwe.length > 0 && (
            <Section title="CWE Classification">
              <div className="flex flex-wrap gap-2">
                {cve.cwe.map((id) => (
                  <span
                    key={id}
                    className="font-mono text-[12px] px-2 py-1 rounded-[3px] bg-accent/10 border border-accent/30 text-accent"
                  >
                    {id}
                  </span>
                ))}
              </div>
            </Section>
          )}

          <Section title="Affected Products / CPEs">
            {cve.cpeRanges.length > 0 ? (
              <div className="flex flex-col gap-2.5">
                {cve.cpeRanges.map((range) => (
                  <div key={range.criteria + range.versionStartIncluding + range.versionEndExcluding}>
                    <div className="text-[13px] text-text-primary">{formatAffectedVersion(range)}</div>
                    <div className="font-mono text-[11px] text-text-faint mt-0.5">{range.criteria}</div>
                  </div>
                ))}
              </div>
            ) : cve.cpes.length > 0 ? (
              <div className="flex flex-col gap-2.5">
                {cve.cpes.map((cpe) => (
                  <div key={cpe}>
                    <div className="text-[13px] text-text-primary">{humanizeCpeVersion(cpe) ?? cpe}</div>
                    <div className="font-mono text-[11px] text-text-faint mt-0.5">{cpe}</div>
                  </div>
                ))}
              </div>
            ) : cve.affectedProducts.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {cve.affectedProducts.map((p) => (
                  <span
                    key={p}
                    className="font-mono text-[12px] px-2 py-1 rounded-[3px] bg-elevated border border-border text-text-secondary"
                  >
                    {p}
                  </span>
                ))}
              </div>
            ) : (
              <span className="text-text-disabled text-[13px]">No affected product data available.</span>
            )}
          </Section>

          <Section title="PoC / Exploit References">
            {pocRefs.length > 0 ? (
              <div className="flex flex-col">
                {pocRefs.map((ref) => (
                  <ReferenceRow key={ref.id} url={ref.url} badges={[ref.source, ...ref.tags]} />
                ))}
              </div>
            ) : (
              <span className="text-text-disabled text-[13px]">No known PoC references.</span>
            )}
          </Section>

          <Section title="References">
            {otherRefs.length > 0 ? (
              <div className="flex flex-col">
                {otherRefs.map((ref) => (
                  <ReferenceRow
                    key={ref.id}
                    url={ref.url}
                    badges={ref.tags.length > 0 ? ref.tags : [ref.source]}
                  />
                ))}
              </div>
            ) : (
              <span className="text-text-disabled text-[13px]">No additional references.</span>
            )}
          </Section>
        </div>

        <div className="flex flex-col gap-4">
          <Section title="EPSS Score">
            <div className="font-mono text-[30px] font-bold text-text-heading">
              {formatPercent(cve.epss)}
            </div>
            {cve.rankingEpss !== null && (
              <div className="text-[12px] text-text-muted mt-1">
                {(cve.rankingEpss * 100).toFixed(1)} percentile
              </div>
            )}
          </Section>

          <Section title="KEV Status">
            {cve.kev ? (
              <div className="border border-critical/40 bg-critical/10 rounded-[3px] px-3 py-2.5 text-[13px] text-critical font-semibold">
                Listed in CISA&apos;s Known Exploited Vulnerabilities catalog
              </div>
            ) : (
              <div className="border border-border rounded-[3px] px-3 py-2.5 text-[13px] text-text-muted">
                Not currently listed as actively exploited
              </div>
            )}
          </Section>

          {changelog.length > 0 && (
            <Section title="Change History">
              <div className="flex flex-col">
                {changelog.map((entry) => (
                  <ChangelogRow key={entry.id} field={entry.field} oldValue={entry.oldValue} newValue={entry.newValue} changedAt={entry.changedAt} />
                ))}
              </div>
            </Section>
          )}

        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border border-border rounded-[4px] bg-panel p-4">
      <h2 className="text-[13px] font-bold text-text-heading mb-3">{title}</h2>
      {children}
    </div>
  );
}

const CHANGE_FIELD_LABELS: Record<CveChangeField, string> = {
  cvss: "CVSS",
  kev: "KEV status",
  poc: "PoC availability",
};

function formatChangeValue(field: CveChangeField, value: string | null): string {
  if (field === "cvss") return value ?? "unscored";
  if (field === "kev") return value === "true" ? "Listed in KEV" : "Not in KEV";
  return value === "true" ? "Has PoC" : "No PoC";
}

function ChangelogRow({
  field,
  oldValue,
  newValue,
  changedAt,
}: {
  field: CveChangeField;
  oldValue: string | null;
  newValue: string | null;
  changedAt: Date;
}) {
  return (
    <div className="flex items-start justify-between gap-3 py-2.5 border-b border-border-subtle last:border-b-0">
      <div className="min-w-0">
        <div className="text-[11px] uppercase tracking-wide text-text-faint font-semibold mb-0.5">
          {CHANGE_FIELD_LABELS[field]}
        </div>
        <div className="text-[13px] text-text-primary">
          {formatChangeValue(field, oldValue)} <span className="text-text-faint">→</span>{" "}
          {formatChangeValue(field, newValue)}
        </div>
      </div>
      <div className="text-[11px] text-text-muted shrink-0 whitespace-nowrap">{timeAgo(changedAt)}</div>
    </div>
  );
}

function ReferenceRow({ url, badges }: { url: string; badges: Array<string | null> }) {
  const unique = Array.from(new Set(badges.filter((b): b is string => Boolean(b))));
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer noopener"
      className="flex items-center gap-2 py-2.5 border-b border-border-subtle last:border-b-0 text-[13px] text-text-primary hover:text-accent"
    >
      <span className="flex gap-1 shrink-0">
        {unique.map((badge) => (
          <span
            key={badge}
            className="font-mono text-[10px] uppercase px-1.5 py-0.5 rounded-[3px] bg-elevated border border-border text-text-muted whitespace-nowrap"
          >
            {badge}
          </span>
        ))}
      </span>
      <span className="truncate flex-1">{url}</span>
      <ExternalLinkIcon className="shrink-0 text-text-muted" />
    </a>
  );
}
