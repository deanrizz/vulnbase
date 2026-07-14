export default function SectionCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="border border-border rounded-[4px] bg-panel p-4 sm:p-5">
      <h2 className="text-[14px] font-bold text-text-heading mb-3.5">{title}</h2>
      {children}
    </div>
  );
}
