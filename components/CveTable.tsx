import type { ReactNode } from "react";
import type { schema } from "@/lib/db";
import SeverityBadge, { severityColor } from "./SeverityBadge";
import { CheckIcon } from "./icons";
import { formatDate, formatPercent } from "@/lib/format";
import CveRow from "./CveRow";
import SortableTh from "./SortableTh";

type CveRecord = (typeof schema.cves)["$inferSelect"];

export default function CveTable({
  cves,
  lastColumn,
}: {
  cves: CveRecord[];
  lastColumn?: { header: string; render: (cve: CveRecord) => ReactNode };
}) {
  return (
    <div className="border border-border rounded-[4px] overflow-x-auto">
      <table className="w-full border-collapse min-w-[960px] text-[13px]">
        <thead>
          <tr className="bg-elevated text-left">
            <Th style={{ width: 150 }}>CVE ID</Th>
            <SortableTh style={{ width: 90 }} label="Severity" sortKey="severity" />
            <SortableTh style={{ width: 60 }} label="CVSS" sortKey="cvss" />
            <SortableTh style={{ width: 70 }} label="EPSS" sortKey="epss" />
            <SortableTh style={{ width: 150 }} label="KEV" sortKey="kev" />
            <Th style={{ width: 50 }}>PoC</Th>
            <SortableTh style={{ width: 90 }} label="Published" sortKey="published" />
            <Th>{lastColumn?.header ?? "Affected Products"}</Th>
          </tr>
        </thead>
        <tbody>
          {cves.map((cve) => (
            <CveRow key={cve.cveId} href={`/cve/${cve.cveId}`}>
              <Td>
                <span className="font-mono font-semibold text-[13px] text-text-primary">
                  {cve.cveId}
                </span>
              </Td>
              <Td>
                <SeverityBadge severity={cve.severity} />
              </Td>
              <Td>
                <span
                  className="font-mono font-bold"
                  style={{ color: cve.cvss !== null ? severityColor(cve.severity) : undefined }}
                >
                  {cve.cvss !== null ? cve.cvss.toFixed(1) : "—"}
                </span>
              </Td>
              <Td>
                <span
                  className={`font-mono ${
                    (cve.epss ?? 0) >= 0.7
                      ? "text-critical"
                      : (cve.epss ?? 0) >= 0.3
                        ? "text-medium"
                        : "text-text-muted"
                  }`}
                >
                  {formatPercent(cve.epss)}
                </span>
              </Td>
              <Td>
                {cve.kev ? (
                  <span className="flex items-center gap-1.5 text-[11px] font-bold text-critical">
                    <span className="w-1.5 h-1.5 rounded-full bg-critical shrink-0" />
                    ACTIVELY EXPLOITED
                  </span>
                ) : (
                  <span className="text-text-disabled">—</span>
                )}
              </Td>
              <Td>
                {cve.hasPoc ? (
                  <CheckIcon className="text-low" />
                ) : (
                  <span className="text-text-disabled">—</span>
                )}
              </Td>
              <Td>
                <span className="text-text-muted text-[12px]">
                  {formatDate(cve.publishedTime)}
                </span>
              </Td>
              <Td nowrap={false}>
                {lastColumn ? (
                  lastColumn.render(cve)
                ) : (
                  <div className="flex flex-wrap gap-1">
                    {cve.affectedProducts.slice(0, 3).map((p) => (
                      <span
                        key={p}
                        className="font-mono text-[11px] px-1.5 py-0.5 rounded-[3px] bg-elevated border border-border text-text-secondary"
                      >
                        {p}
                      </span>
                    ))}
                    {cve.affectedProducts.length === 0 && (
                      <span className="text-text-disabled">—</span>
                    )}
                  </div>
                )}
              </Td>
            </CveRow>
          ))}
        </tbody>
      </table>
      {cves.length === 0 && (
        <div className="py-12 text-center text-text-muted text-[13px]">No CVEs match these filters.</div>
      )}
    </div>
  );
}

function Th({ children, style }: { children: ReactNode; style?: React.CSSProperties }) {
  return (
    <th
      style={style}
      className="px-3 py-2.5 text-[11px] uppercase tracking-wide font-semibold text-text-muted whitespace-nowrap"
    >
      {children}
    </th>
  );
}

function Td({ children, nowrap = true }: { children: ReactNode; nowrap?: boolean }) {
  return (
    <td className={`px-3 py-2.5 align-middle ${nowrap ? "whitespace-nowrap" : ""}`}>{children}</td>
  );
}
