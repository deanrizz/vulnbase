import LoginForm from "@/components/LoginForm";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : "/";

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg px-4">
      <div className="w-full max-w-[340px] border border-border rounded-[4px] bg-panel p-6">
        <div className="flex items-center gap-2 mb-6">
          <div className="w-[22px] h-[22px] rounded-[3px] bg-accent shrink-0 flex items-center justify-center">
            <svg width="12" height="12" viewBox="0 0 12 12" className="text-bg">
              <rect x="0" y="0" width="5" height="5" fill="currentColor" />
              <rect x="7" y="0" width="5" height="5" fill="currentColor" />
              <rect x="0" y="7" width="5" height="5" fill="currentColor" />
              <rect x="7" y="7" width="5" height="5" fill="currentColor" />
            </svg>
          </div>
          <span className="font-mono font-bold text-sm tracking-wide text-text-heading">VULNBASE</span>
        </div>
        <LoginForm next={next} />
      </div>
    </div>
  );
}
