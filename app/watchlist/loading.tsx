import Skeleton from "@/components/Skeleton";

export default function WatchlistLoading() {
  return (
    <div className="pt-5 px-4 pb-14 sm:pt-7 sm:px-8">
      <div className="flex items-start justify-between mb-6 flex-wrap gap-3">
        <div>
          <Skeleton className="h-[26px] w-[140px] mb-2" />
          <Skeleton className="h-[16px] w-[320px]" />
        </div>
        <Skeleton className="h-[36px] w-[160px] rounded-[4px]" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-6 items-start">
        <div className="border border-border rounded-[4px] overflow-hidden">
          <div className="bg-elevated h-[38px]" />
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 px-3 py-3 border-b border-border-subtle last:border-b-0">
              <Skeleton className="h-[14px] w-[160px]" />
              <Skeleton className="h-[18px] w-[30px] rounded-full" />
              <Skeleton className="h-[14px] w-[70px]" />
              <Skeleton className="h-[18px] w-[32px] rounded-full" />
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-4">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="border border-border rounded-[4px] bg-panel p-4">
              <Skeleton className="h-[13px] w-[100px] mb-3" />
              <Skeleton className="h-[40px] w-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
