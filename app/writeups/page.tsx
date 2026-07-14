import { listWriteups, WRITEUP_SORT_KEYS, type WriteupSortKey } from "@/lib/db/repo/writeups";
import AddWriteupPanel from "@/components/AddWriteupPanel";
import BulkImportPanel from "@/components/BulkImportPanel";
import VulnClassFilter from "@/components/VulnClassFilter";
import WriteupCard from "@/components/WriteupCard";
import SearchInput from "@/components/SearchInput";
import WriteupSortSelect from "@/components/WriteupSortSelect";
import Pagination from "@/components/Pagination";
import { parsePageParams } from "@/lib/pagination";

export default async function WriteupsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const tag = typeof params.tag === "string" ? params.tag : undefined;
  const search = typeof params.q === "string" ? params.q : undefined;
  const { page, pageSize } = parsePageParams({
    page: typeof params.page === "string" ? params.page : undefined,
    pageSize: typeof params.pageSize === "string" ? params.pageSize : undefined,
  });
  const sortParam = typeof params.sort === "string" ? params.sort : undefined;
  const sortBy: WriteupSortKey = WRITEUP_SORT_KEYS.includes(sortParam as WriteupSortKey)
    ? (sortParam as WriteupSortKey)
    : "published";
  const sortDir = params.dir === "asc" ? "asc" : "desc";

  const { rows: writeups, total } = await listWriteups({
    tag,
    search,
    sortBy,
    sortDir,
    limit: pageSize,
    offset: (page - 1) * pageSize,
  });

  return (
    <div className="pt-5 px-4 pb-14 sm:pt-7 sm:px-8">
      <div className="mb-2">
        <h1 className="text-[20px] sm:text-[22px] font-bold text-text-heading">Writeups</h1>
        <p className="text-[13px] text-text-muted mt-1">
          Bug bounty writeup knowledge base — curated and auto-imported.
        </p>
      </div>

      <div className="flex flex-wrap justify-end gap-2 mb-4">
        <AddWriteupPanel />
        <BulkImportPanel />
      </div>

      <div className="mb-4 flex flex-col sm:flex-row gap-2">
        <div className="flex-1">
          <SearchInput paramKey="q" placeholder="Search writeup title or tags..." />
        </div>
        <WriteupSortSelect />
      </div>

      <div className="mb-5">
        <VulnClassFilter />
      </div>

      {writeups.length === 0 ? (
        <div className="border border-dashed border-border rounded-[4px] py-16 text-center text-[13px] text-text-muted">
          No writeups yet. Add one by URL, or wait for the next RSS import.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {writeups.map((w) => (
              <WriteupCard key={w.id} writeup={w} />
            ))}
          </div>
          <Pagination total={total} page={page} pageSize={pageSize} />
        </>
      )}
    </div>
  );
}
