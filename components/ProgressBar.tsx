export default function ProgressBar({ current, total }: { current: number; total: number | null }) {
  const pct = total && total > 0 ? Math.min(100, Math.round((current / total) * 100)) : null;

  return (
    <div
      role="progressbar"
      aria-valuenow={pct ?? undefined}
      aria-valuemin={0}
      aria-valuemax={100}
      className="w-full h-1.5 rounded-full bg-elevated overflow-hidden"
    >
      <div
        className={`h-full bg-accent rounded-full ${pct !== null ? "transition-[width] duration-300 ease-out" : "animate-pulse"}`}
        style={{ width: `${pct ?? 8}%` }}
      />
    </div>
  );
}
