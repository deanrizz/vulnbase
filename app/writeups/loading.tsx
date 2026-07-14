import Skeleton from "@/components/Skeleton";

export default function WriteupsLoading() {
  return (
    <div className="pt-5 px-4 pb-14 sm:pt-7 sm:px-8">
      <div className="flex items-start justify-between mb-6 flex-wrap gap-3">
        <div>
          <Skeleton className="h-[26px] w-[140px] mb-2" />
          <Skeleton className="h-[16px] w-[320px]" />
        </div>
        <Skeleton className="h-[36px] w-[150px] rounded-[4px]" />
      </div>

      <Skeleton className="h-[42px] w-full mb-4" />

      <div className="flex gap-2 mb-5">
        {Array.from({ length: 9 }).map((_, i) => (
          <Skeleton key={i} className="h-[26px] w-[70px] rounded-full" />
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="border border-border rounded-[4px] bg-panel p-4">
            <Skeleton className="h-[18px] w-[80%] mb-3" />
            <Skeleton className="h-[14px] w-[60%] mb-3" />
            <Skeleton className="h-[13px] w-full mb-1.5" />
            <Skeleton className="h-[13px] w-[70%]" />
          </div>
        ))}
      </div>
    </div>
  );
}
