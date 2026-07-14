export default function StatCard({
  label,
  value,
  valueClassName,
}: {
  label: string;
  value: string | number;
  valueClassName?: string;
}) {
  return (
    <div className="border border-border rounded-[4px] px-4 py-3.5 bg-panel">
      <div className="text-[11px] uppercase tracking-wide font-semibold text-text-muted mb-1.5">
        {label}
      </div>
      <div className={`font-mono text-[26px] font-bold text-text-heading ${valueClassName ?? ""}`}>
        {value}
      </div>
    </div>
  );
}
