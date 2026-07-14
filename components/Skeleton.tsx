export default function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-[3px] bg-elevated ${className}`} />;
}
