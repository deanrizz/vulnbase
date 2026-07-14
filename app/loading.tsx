import Skeleton from "@/components/Skeleton";

export default function FeedLoading() {
  return (
    <div className="pt-5 px-4 pb-14 sm:pt-7 sm:px-8">
      <div className="mb-6">
        <Skeleton className="h-[26px] w-[180px] mb-2" />
        <Skeleton className="h-[16px] w-[320px]" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="border border-border rounded-[4px] px-4 py-3.5 bg-panel">
            <Skeleton className="h-[11px] w-[90px] mb-3" />
            <Skeleton className="h-[26px] w-[60px]" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-4 mb-6">
        <div className="border border-border rounded-[4px] bg-panel p-4">
          <Skeleton className="h-[13px] w-[160px] mb-4" />
          <Skeleton className="h-[110px] w-full" />
        </div>
        <div className="border border-border rounded-[4px] bg-panel p-4">
          <Skeleton className="h-[13px] w-[140px] mb-4" />
          <Skeleton className="h-[110px] w-full" />
        </div>
      </div>

      <Skeleton className="h-[42px] w-full mb-3" />
      <div className="flex gap-2 mb-4">
        {Array.from({ length: 7 }).map((_, i) => (
          <Skeleton key={i} className="h-[26px] w-[70px] rounded-full" />
        ))}
      </div>

      <div className="border border-border rounded-[4px] overflow-hidden">
        <div className="bg-elevated h-[38px]" />
        {Array.from({ length: 10 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-3 py-3 border-b border-border-subtle last:border-b-0">
            <Skeleton className="h-[14px] w-[110px]" />
            <Skeleton className="h-[18px] w-[70px] rounded-full" />
            <Skeleton className="h-[14px] w-[40px]" />
            <Skeleton className="h-[14px] w-[50px]" />
            <Skeleton className="h-[14px] w-[100px]" />
            <Skeleton className="h-[14px] w-[30px]" />
            <Skeleton className="h-[14px] w-[70px]" />
            <Skeleton className="h-[18px] w-[200px]" />
          </div>
        ))}
      </div>
    </div>
  );
}
