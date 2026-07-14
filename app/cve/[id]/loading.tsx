import Skeleton from "@/components/Skeleton";

export default function CveDetailLoading() {
  return (
    <div className="pt-5 px-4 pb-14 sm:pt-7 sm:px-8">
      <Skeleton className="h-[16px] w-[140px] mb-4" />

      <div className="border border-border rounded-[4px] bg-panel p-4 sm:p-5 mb-6">
        <div className="flex items-center gap-3 mb-3">
          <Skeleton className="h-[26px] w-[180px]" />
          <Skeleton className="h-[22px] w-[80px] rounded-[3px]" />
          <Skeleton className="h-[22px] w-[100px] rounded-full" />
        </div>
        <Skeleton className="h-[32px] w-full" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-6">
        <div className="flex flex-col gap-6 min-w-0">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="border border-border rounded-[4px] bg-panel p-4">
              <Skeleton className="h-[13px] w-[140px] mb-3" />
              <Skeleton className="h-[60px] w-full" />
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
