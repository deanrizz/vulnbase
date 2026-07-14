import Skeleton from "@/components/Skeleton";

export default function WriteupDetailLoading() {
  return (
    <div className="pt-5 px-4 pb-14 sm:pt-7 sm:px-8">
      <Skeleton className="h-[16px] w-[140px] mb-4" />

      <div className="border border-border rounded-[4px] bg-panel p-4 sm:p-5 mb-6">
        <div className="flex items-start gap-3">
          <Skeleton className="h-7 w-7 rounded-[4px] shrink-0" />
          <div className="flex-1">
            <Skeleton className="h-[19px] w-[70%] mb-2" />
            <Skeleton className="h-[13px] w-[50%]" />
          </div>
        </div>
      </div>

      <div className="border border-border rounded-[4px] bg-panel p-4 sm:p-5">
        <Skeleton className="h-[14px] w-full mb-2" />
        <Skeleton className="h-[14px] w-full mb-2" />
        <Skeleton className="h-[14px] w-[80%]" />
      </div>
    </div>
  );
}
