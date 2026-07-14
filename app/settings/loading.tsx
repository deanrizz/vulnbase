import Skeleton from "@/components/Skeleton";

export default function SettingsLoading() {
  return (
    <div className="pt-5 px-4 pb-14 sm:pt-7 sm:px-8 max-w-[720px]">
      <div className="mb-6">
        <Skeleton className="h-[26px] w-[120px] mb-2" />
        <Skeleton className="h-[16px] w-[240px]" />
      </div>

      <div className="flex flex-col gap-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="border border-border rounded-[4px] bg-panel p-5">
            <Skeleton className="h-[14px] w-[140px] mb-3.5" />
            <Skeleton className="h-[38px] w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
