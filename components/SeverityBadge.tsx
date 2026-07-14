import type { Severity } from "@/lib/db/schema";

const SEVERITY_META: Record<Severity, { label: string; varName: string }> = {
  critical: { label: "Critical", varName: "critical" },
  high: { label: "High", varName: "high" },
  medium: { label: "Medium", varName: "medium" },
  low: { label: "Low", varName: "low" },
  info: { label: "Info", varName: "info" },
};

export const SEVERITY_ORDER: Severity[] = ["critical", "high", "medium", "low", "info"];

/** CSS var reference — resolves per-theme, unlike a baked-in hex string. */
export function severityColor(severity: Severity) {
  const meta = SEVERITY_META[severity] ?? SEVERITY_META.info;
  return `var(--color-${meta.varName})`;
}

export function severityLabel(severity: Severity) {
  return SEVERITY_META[severity]?.label ?? SEVERITY_META.info.label;
}

/** Translucent tint of a severity color — use instead of string-concatenating an alpha suffix onto severityColor(). */
export function severityTint(severity: Severity, alpha: number) {
  const meta = SEVERITY_META[severity] ?? SEVERITY_META.info;
  return `rgba(var(--color-${meta.varName}-rgb), ${alpha})`;
}

export default function SeverityBadge({ severity }: { severity: Severity }) {
  const meta = SEVERITY_META[severity] ?? SEVERITY_META.info;
  return (
    <span
      className="inline-flex items-center px-2 py-0.5 rounded-[3px] text-[11px] font-semibold uppercase tracking-wide border"
      style={{
        backgroundColor: `rgba(var(--color-${meta.varName}-rgb), 0.13)`,
        borderColor: `rgba(var(--color-${meta.varName}-rgb), 0.4)`,
        color: `var(--color-${meta.varName})`,
      }}
    >
      {meta.label}
    </span>
  );
}
