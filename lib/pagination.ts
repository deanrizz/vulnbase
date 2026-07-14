export const PAGE_SIZES = [25, 50, 100] as const;
export const DEFAULT_PAGE_SIZE = 50;

export function parsePageParams(params: { page?: string; pageSize?: string }) {
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = (PAGE_SIZES as readonly number[]).includes(Number(params.pageSize))
    ? Number(params.pageSize)
    : DEFAULT_PAGE_SIZE;
  return { page, pageSize };
}
