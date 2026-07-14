export default function ChartCard({
  title,
  meta,
  actions,
  children,
}: {
  title: string;
  meta?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="border border-border rounded-[4px] bg-panel p-4">
      <div className="flex items-center justify-between mb-4 gap-3">
        <h2 className="text-[13px] font-bold text-text-heading shrink-0">{title}</h2>
        {actions ?? (meta && <span className="text-[11px] text-text-faint font-mono">{meta}</span>)}
      </div>
      {children}
    </div>
  );
}
